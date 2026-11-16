using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Gifting;

namespace Tesu.Api.Endpoints;

public sealed record GiftingNextStepBody(string? Action);
public sealed record GiftingLeadStatusBody(string Status, string? Note);
public sealed record GiftingLeadAssigneeBody(string? AssignedTo);
public sealed record GiftingLeadNotesBody(string? Notes);
public sealed record GiftingLeadEraseBody(string? Confirm);

/// <summary>
/// Configuration for the corporate gifting intake.
///
/// The gifting page does not call these endpoints from the browser. Its own
/// server route receives the form and forwards it here, so the API address
/// stays off the page and no CORS entry is needed for every preview domain.
///
/// <see cref="IntakeKey"/> is the secret that forwarding server sends. When set,
/// the public endpoints refuse any request without it — a bot that finds the
/// API cannot post leads straight into the sales inbox. It also lets the rate
/// limiter trust the visitor's IP the forwarder passes along; without it every
/// lead would appear to come from the site's own server and share one limit.
/// Empty (local development) leaves the endpoints open.
/// </summary>
public sealed class GiftingIntakeOptions
{
    public const string SectionName = "Gifting";
    public const string KeyHeader = "X-Gifting-Intake-Key";
    public const string ClientIpHeader = "X-Gifting-Client-Ip";

    public string IntakeKey { get; set; } = string.Empty;

    /// <summary>The secret set on the Cal.com webhook. Empty turns the webhook endpoint off.</summary>
    public string CalWebhookSecret { get; set; } = string.Empty;
}

public static class GiftingLeadEndpoints
{
    public const string RateLimitPolicy = "gifting-lead";

    public static void MapGiftingLeadEndpoints(this IEndpointRouteBuilder app)
    {
        MapPublic(app);
        MapCalWebhook(app);
        MapAdmin(app);
    }

    private static void MapPublic(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/gifting-leads")
            .WithTags("Corporate gifting")
            .RequireRateLimiting(RateLimitPolicy)
            .AddEndpointFilter(async (context, next) =>
                HasValidIntakeKey(context.HttpContext) is false
                    ? Results.Problem("Missing or invalid intake key.", statusCode: StatusCodes.Status401Unauthorized)
                    : await next(context));

        group.MapPost("/", async (
            GiftingLeadInput input,
            GiftingLeadService service,
            ILoggerFactory logs,
            CancellationToken ct) =>
        {
            if (!string.IsNullOrWhiteSpace(input.Website))
            {
                /*
                    The hidden field was filled, so this is a bot. It gets exactly
                    what a person gets — a 201 and a route — so it has no signal
                    to adapt to. Nothing is stored and nobody is emailed.
                */
                logs.CreateLogger("Tesu.Api.GiftingLeads").LogWarning("Gifting lead honeypot filled; discarded");
                return Results.Created((string?)null, new { id = Guid.NewGuid(), route = "B", tier = "standard", slotLimitReached = false });
            }

            var result = await service.SubmitAsync(input, ct);

            if (result.Lead is null)
            {
                return Results.ValidationProblem(new Dictionary<string, string[]>
                {
                    [result.Field!] = [$"'{result.Field}' is missing or not a value the form offers."]
                });
            }

            // Only what the thank-you screen needs. The rule that fired and the
            // lead number stay server-side.
            return Results.Created((string?)null, new
            {
                id = result.Lead.PublicId,
                route = result.Lead.Route,
                tier = result.Lead.Tier,
                // The thank-you screen offers a callback instead of the calendar.
                slotLimitReached = result.Lead.SlotLimitReached,
            });
        })
        .WithSummary("Stores a corporate gifting requirement, decides its route and alerts the sales team.");

        group.MapPatch("/{publicId:guid}/next-step", async (
            Guid publicId,
            GiftingNextStepBody body,
            GiftingLeadService service,
            CancellationToken ct) =>
        {
            // The public id is an unguessable GUID handed only to the visitor who
            // submitted, which is what makes it safe to accept here without sign-in.
            return await service.RecordNextStepAsync(publicId, body.Action, ct) switch
            {
                null => Results.BadRequest(new { error = "Unknown action." }),
                false => Results.NotFound(),
                true => Results.Ok(new { ok = true }),
            };
        })
        .WithSummary("Records the next step a visitor chose on the thank-you screen.");
    }

    /// <summary>
    /// Cal.com calls this when a consultation is booked, moved or cancelled.
    ///
    /// It sits outside the intake-key group — Cal.com cannot send that header — and
    /// is guarded instead by the signature Cal.com computes with the webhook secret.
    /// With no secret configured the endpoint does not exist. Every event that passes
    /// the signature check is answered 200, matched or not: Cal.com retries anything
    /// else, and a booking that matched no lead will not match on the tenth attempt.
    /// </summary>
    private static void MapCalWebhook(IEndpointRouteBuilder app)
    {
        app.MapPost("/api/gifting-leads/cal-webhook", async (
            HttpContext http,
            GiftingConsultationService consultations,
            IConfiguration config,
            TimeProvider clock,
            ILoggerFactory logs,
            CancellationToken ct) =>
        {
            var secret = config[$"{GiftingIntakeOptions.SectionName}:{nameof(GiftingIntakeOptions.CalWebhookSecret)}"];
            if (string.IsNullOrEmpty(secret)) return Results.NotFound();

            const int MaxBody = 256_000;
            if (http.Request.ContentLength > MaxBody) return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);

            using var buffer = new MemoryStream();
            await http.Request.Body.CopyToAsync(buffer, ct);
            if (buffer.Length > MaxBody) return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
            var body = buffer.ToArray();

            if (!CalWebhook.IsSignatureValid(body, http.Request.Headers[CalWebhook.SignatureHeader], secret))
            {
                return Results.Unauthorized();
            }

            var log = logs.CreateLogger("Tesu.Api.CalWebhook");
            var booking = CalWebhook.Parse(Encoding.UTF8.GetString(body));
            if (booking is null)
            {
                log.LogInformation("Cal.com event acknowledged without action (ping or unrecognised shape)");
                return Results.Ok(new { outcome = "ignored" });
            }

            var outcome = await consultations.HandleAsync(booking, clock.GetUtcNow().UtcDateTime, ct);
            return Results.Ok(new { outcome = outcome.ToString().ToLowerInvariant() });
        })
        .WithTags("Corporate gifting")
        .WithSummary("Cal.com webhook: records booked, moved and cancelled consultations against their leads.");
    }

    private static void MapAdmin(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/gifting-leads")
            .WithTags("Admin gifting leads")
            .RequireAuthorization("Admin");

        group.MapGet("/", async (
            string? status,
            string? route,
            string? q,
            DateTime? from,
            DateTime? to,
            int? page,
            int? pageSize,
            IGiftingLeadRepository leads,
            CancellationToken ct) =>
        {
            if (status is not null && !GiftingLeadOptions.Statuses.Contains(status))
            {
                return Results.BadRequest(new { error = $"Unknown status '{status}'." });
            }

            if (route is not null && route is not ("A" or "B"))
            {
                return Results.BadRequest(new { error = "route must be A or B." });
            }

            return Results.Ok(await leads.SearchAsync(new GiftingLeadSearchQuery
            {
                Status = status,
                Route = route,
                Search = q,
                FromUtc = from,
                ToUtc = to,
                Page = page ?? 1,
                PageSize = pageSize ?? 50,
            }, ct));
        })
        .WithSummary("The gifting lead inbox, newest first.");

        group.MapGet("/{id:long}", async (long id, IGiftingLeadRepository leads, CancellationToken ct) =>
            await leads.GetAsync(id, ct) is { } lead ? Results.Ok(lead) : Results.NotFound())
            .WithSummary("One lead with its timeline.");

        group.MapPost("/{id:long}/status", async (
            long id,
            GiftingLeadStatusBody body,
            ClaimsPrincipal user,
            IGiftingLeadRepository leads,
            CancellationToken ct) =>
        {
            if (!GiftingLeadOptions.Statuses.Contains(body.Status ?? ""))
            {
                return Results.BadRequest(new { error = $"Status must be one of: {string.Join(", ", GiftingLeadOptions.Statuses)}." });
            }

            var note = Cap(body.Note, 1000);
            return await leads.SetStatusAsync(id, body.Status!, note, Actor(user), ct)
                ? Results.Ok(new { ok = true })
                : Results.NotFound();
        })
        .WithSummary("Moves a lead along the sales pipeline, with an optional note.");

        group.MapPut("/{id:long}/assignee", async (
            long id,
            GiftingLeadAssigneeBody body,
            ClaimsPrincipal user,
            IGiftingLeadRepository leads,
            CancellationToken ct) =>
            await leads.AssignAsync(id, Cap(body.AssignedTo, 120), Actor(user), ct)
                ? Results.Ok(new { ok = true })
                : Results.NotFound())
            .WithSummary("Sets who is handling a lead. Empty clears it.");

        group.MapPut("/{id:long}/notes", async (
            long id,
            GiftingLeadNotesBody body,
            ClaimsPrincipal user,
            IGiftingLeadRepository leads,
            CancellationToken ct) =>
            await leads.SetNotesAsync(id, Cap(body.Notes, 2000), Actor(user), ct)
                ? Results.Ok(new { ok = true })
                : Results.NotFound())
            .WithSummary("Replaces the team's internal notes on a lead.");

        group.MapPost("/{id:long}/erase", async (
            long id,
            GiftingLeadEraseBody body,
            ClaimsPrincipal user,
            IGiftingLeadRepository leads,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            // Typing the lead number back is what stops an erasure being one stray
            // click on the wrong row. It cannot be undone.
            if (!string.Equals(body.Confirm?.Trim(), GiftingLeadNumbers.Format(id), StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { error = $"Type {GiftingLeadNumbers.Format(id)} to confirm." });
            }

            var actor = Actor(user);
            if (!await leads.EraseAsync(id, actor, ct))
            {
                return Results.NotFound(new { error = "No such lead, or it was already erased." });
            }

            int.TryParse(user.FindFirst("aid")?.Value, out var adminId);
            await audit.WriteAuditAsync(
                adminId == 0 ? null : adminId, actor, "GiftingLead.Erased", "GiftingLead",
                id.ToString(System.Globalization.CultureInfo.InvariantCulture), null, null,
                http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new { ok = true });
        })
        .RequireAuthorization("AdminManage")
        .WithSummary("Permanently erases a lead's personal details, keeping only its non-personal answers.");
    }

    /// <summary>
    /// The rate-limit partition for a gifting request: the visitor's IP as the
    /// forwarding server reports it when the request carries the intake key,
    /// otherwise the connection's own address.
    /// </summary>
    public static string ClientPartition(HttpContext http)
    {
        if (HasValidIntakeKey(http) is true &&
            http.Request.Headers[GiftingIntakeOptions.ClientIpHeader].ToString() is { Length: > 0 and <= 64 } forwarded)
        {
            return forwarded;
        }

        return http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }

    /// <summary>
    /// True: a key is configured and the request carries it. False: a key is
    /// configured and the request does not. Null: no key is configured.
    /// </summary>
    private static bool? HasValidIntakeKey(HttpContext http)
    {
        var expected = http.RequestServices.GetRequiredService<IConfiguration>()
            [$"{GiftingIntakeOptions.SectionName}:{nameof(GiftingIntakeOptions.IntakeKey)}"];

        if (string.IsNullOrEmpty(expected)) return null;

        var supplied = http.Request.Headers[GiftingIntakeOptions.KeyHeader].ToString();

        // Constant-time, so response timing cannot be used to guess the key a byte at a time.
        return CryptographicOperations.FixedTimeEquals(
            SHA256.HashData(Encoding.UTF8.GetBytes(supplied)),
            SHA256.HashData(Encoding.UTF8.GetBytes(expected)));
    }

    private static string Actor(ClaimsPrincipal user) => user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";

    private static string? Cap(string? value, int max)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length > max ? trimmed[..max] : trimmed;
    }
}
