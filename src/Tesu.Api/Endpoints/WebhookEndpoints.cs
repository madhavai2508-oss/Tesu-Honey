using System.Text.Json;
using Tesu.Application.Abstractions;
using Tesu.Application.Services;

namespace Tesu.Api.Endpoints;

/// <summary>
/// Razorpay's server-to-server notifications.
///
/// This endpoint is the fix for the storefront's most serious gap: today an order is
/// only ever confirmed by the browser callback, so if the customer closes the tab
/// after paying, the payment exists at Razorpay and nowhere else. The webhook arrives
/// regardless of what the browser did.
///
/// Set it up in the Razorpay dashboard against POST /api/webhooks/razorpay for the
/// events payment.captured, payment.failed and refund.processed.
/// </summary>
public static class WebhookEndpoints
{
    public static void MapWebhookEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/webhooks/razorpay", async (
            HttpRequest request,
            IPaymentGateway gateway,
            IWebhookRepository webhooks,
            PaymentConfirmationService confirmation,
            ILoggerFactory loggerFactory,
            CancellationToken ct) =>
        {
            var log = loggerFactory.CreateLogger("RazorpayWebhook");

            // The signature covers the exact bytes sent, so the body must be read raw.
            // Letting the JSON binder deserialise first would re-serialise differently
            // and every signature check would fail.
            using var reader = new StreamReader(request.Body);
            var rawBody = await reader.ReadToEndAsync(ct);

            var signature = request.Headers["X-Razorpay-Signature"].FirstOrDefault() ?? string.Empty;
            var eventId = request.Headers["X-Razorpay-Event-Id"].FirstOrDefault();

            var signatureValid = gateway.VerifyWebhookSignature(rawBody, signature);

            if (string.IsNullOrWhiteSpace(eventId))
            {
                log.LogWarning("Razorpay webhook arrived without an event id");
                return Results.BadRequest();
            }

            string eventType;
            JsonDocument document;
            try
            {
                document = JsonDocument.Parse(rawBody);
                eventType = document.RootElement.TryGetProperty("event", out var e)
                    ? e.GetString() ?? "unknown"
                    : "unknown";
            }
            catch (JsonException)
            {
                log.LogWarning("Razorpay webhook body was not valid JSON");
                return Results.BadRequest();
            }

            using (document)
            {
                // Record first, act second. Storing even invalid-signature events gives
                // us an audit trail if the webhook secret is ever misconfigured.
                var isNew = await webhooks.TryRecordAsync(
                    "Razorpay", eventId, eventType, rawBody, signatureValid, ct);

                if (!isNew)
                {
                    // Razorpay retries until it gets a 2xx. This is a duplicate of an
                    // event already handled, so acknowledge and stop.
                    log.LogInformation("Duplicate Razorpay event {EventId} ignored", eventId);
                    return Results.Ok();
                }

                if (!signatureValid)
                {
                    log.LogWarning("Razorpay webhook {EventId} failed signature verification", eventId);
                    await webhooks.MarkFailedAsync("Razorpay", eventId, "Invalid signature", ct);
                    return Results.Unauthorized();
                }

                try
                {
                    await HandleAsync(document.RootElement, eventType, confirmation, ct);
                    await webhooks.MarkProcessedAsync("Razorpay", eventId, ct);
                }
                catch (Exception ex)
                {
                    log.LogError(ex, "Failed to process Razorpay event {EventId} ({EventType})", eventId, eventType);
                    await webhooks.MarkFailedAsync("Razorpay", eventId, ex.Message, ct);

                    // 500 asks Razorpay to retry, which is what we want for a transient
                    // database problem.
                    return Results.StatusCode(StatusCodes.Status500InternalServerError);
                }
            }

            return Results.Ok();
        })
        .WithTags("Webhooks")
        .WithSummary("Razorpay payment notifications.")
        .ExcludeFromDescription();
    }

    private static async Task HandleAsync(
        JsonElement root, string eventType, PaymentConfirmationService confirmation, CancellationToken ct)
    {
        if (!root.TryGetProperty("payload", out var payload)) return;
        if (!payload.TryGetProperty("payment", out var paymentWrapper)) return;
        if (!paymentWrapper.TryGetProperty("entity", out var payment)) return;

        var providerOrderId = payment.TryGetProperty("order_id", out var o) ? o.GetString() : null;
        var providerPaymentId = payment.TryGetProperty("id", out var p) ? p.GetString() : null;
        var method = payment.TryGetProperty("method", out var m) ? m.GetString() : null;

        if (providerOrderId is null || providerPaymentId is null) return;

        switch (eventType)
        {
            case "payment.captured":
                await confirmation.ConfirmAsync(
                    providerOrderId, providerPaymentId, method, payment.GetRawText(), "webhook", ct);
                break;

            case "payment.failed":
                var reason = payment.TryGetProperty("error_description", out var d) ? d.GetString() : null;
                await confirmation.FailAsync(providerOrderId, reason, payment.GetRawText(), ct);
                break;

            // refund.processed is recorded in WebhookEvents for reconciliation; the
            // refund row itself is created when admin initiates it.
        }
    }
}
