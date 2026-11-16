using System.Security.Claims;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Infrastructure.Security;

namespace Tesu.Api.Endpoints;

public sealed record OtpRequestBody(string Email);
public sealed record OtpVerifyBody(Guid ChallengeId, string Code);
public sealed record RefreshBody(string RefreshToken);

/// <summary>
/// Passwordless customer sign-in by email.
///
/// Email is the only channel. Phone is captured at checkout as delivery contact and
/// is never a credential, which keeps the system free of TRAI/DLT SMS registration.
/// </summary>
public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Customer auth").RequireRateLimiting("otp");

        group.MapPost("/otp/request", async (
            OtpRequestBody body,
            OtpAuthService otp,
            IHostEnvironment env,
            HttpContext http,
            CancellationToken ct) =>
        {
            var ip = http.Connection.RemoteIpAddress?.ToString();
            var result = await otp.RequestAsync(body.Email, ip, ct);

            if (!result.Sent)
            {
                return result.RetryAfterSeconds is { } retry
                    ? Results.Json(new { error = result.Error, retryAfterSeconds = retry },
                        statusCode: StatusCodes.Status429TooManyRequests)
                    : Results.Problem(result.Error, statusCode: StatusCodes.Status400BadRequest);
            }

            /*
                In development the code comes back with the response.

                Without an SMS provider there is no way to receive it, and reading
                it out of the server log to test a sign-in is not a workflow — it is
                a reason nobody tests sign-in. The storefront shows it on screen.

                This is the one line where a plaintext code could leave the server,
                so the guard is here and it is on the environment, not on a setting
                somebody could flip by accident in production.
            */
            return Results.Ok(new
            {
                challengeId = result.ChallengeId,
                resendAfterSeconds = result.RetryAfterSeconds,
                devCode = env.IsDevelopment() ? result.Code : null
            });
        })
        .WithSummary("Emails a one-time sign-in code.");

        group.MapPost("/otp/verify", async (
            OtpVerifyBody body,
            OtpAuthService otp,
            JwtTokenService jwt,
            ICustomerAuthRepository repo,
            IOptions<SecurityOptions> options,
            TokenHasher hasher,
            TimeProvider clock,
            HttpContext http,
            CancellationToken ct) =>
        {
            var result = await otp.VerifyAsync(body.ChallengeId, body.Code, ct);

            if (!result.Success || result.Account is null)
            {
                return Results.Json(
                    new { error = result.Error, attemptsLeft = result.AttemptsLeft },
                    statusCode: StatusCodes.Status400BadRequest);
            }

            var account = result.Account;
            var tokens = jwt.IssueForCustomer(account.CustomerId, account.PublicId, clock);

            await repo.StoreRefreshTokenAsync(
                account.CustomerId,
                hasher.HashToken(tokens.RefreshToken),
                clock.GetUtcNow().UtcDateTime.AddDays(options.Value.RefreshTokenDays),
                http.Request.Headers.UserAgent.ToString(),
                http.Connection.RemoteIpAddress?.ToString(),
                ct);

            return Results.Ok(new
            {
                accessToken = tokens.AccessToken,
                refreshToken = tokens.RefreshToken,
                expiresAt = tokens.AccessExpiresUtc,
                customer = new { id = account.PublicId, name = account.Name, phone = account.Phone }
            });
        })
        .WithSummary("Exchanges a valid code for an access token.");

        group.MapPost("/refresh", async (
            RefreshBody body,
            ICustomerAuthRepository repo,
            JwtTokenService jwt,
            TokenHasher hasher,
            IOptions<SecurityOptions> options,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            var newToken = TokenHasher.NewRefreshToken();
            var expires = clock.GetUtcNow().UtcDateTime.AddDays(options.Value.RefreshTokenDays);

            var customerId = await repo.ConsumeRefreshTokenAsync(
                hasher.HashToken(body.RefreshToken), hasher.HashToken(newToken), expires, ct);

            if (customerId is null)
            {
                return Results.Problem("Session expired. Please sign in again.",
                    statusCode: StatusCodes.Status401Unauthorized);
            }

            // Reissue with the rotated refresh token — the old one is now revoked.
            var tokens = jwt.IssueForCustomer(customerId.Value, Guid.Empty, clock);

            return Results.Ok(new
            {
                accessToken = tokens.AccessToken,
                refreshToken = newToken,
                expiresAt = tokens.AccessExpiresUtc
            });
        })
        .WithSummary("Rotates a refresh token and issues a fresh access token.");
    }
}
