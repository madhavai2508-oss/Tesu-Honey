using System.Security.Cryptography;
using System.Text.Json;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;

namespace Tesu.Infrastructure.Security;

public sealed class OtpCodeHasher(TokenHasher hasher) : IOtpCodeHasher
{
    public string NewCode(int length) => TokenHasher.NewNumericCode(length);

    public byte[] Hash(string channel, string destination, string code) =>
        hasher.HashOtp(channel, destination, code);

    /// <summary>
    /// Constant-time comparison. Comparing hashes with SequenceEqual would return as
    /// soon as two bytes differ, and that timing difference is measurable.
    /// </summary>
    public bool FixedTimeEquals(byte[] a, byte[] b) => CryptographicOperations.FixedTimeEquals(a, b);
}

/// <summary>
/// Queues sign-in codes through the outbox rather than calling the mail provider
/// inline, so a slow SES call cannot hold up the HTTP response and a transient
/// failure is retried instead of losing the code.
/// </summary>
public sealed class OutboxOtpSender(IOutboxRepository outbox) : IOtpSender
{
    public Task SendAsync(string destination, string code, CancellationToken ct = default) =>
        outbox.EnqueueAsync(new OutboxMessage
        {
            /*
                Email, for now.

                The SMS path is complete — sender, templates, retry — and waiting on
                DLT registration. When that clears, this line and
                OtpAuthService.Channel are the two places that change.
            */
            Channel = "email",
            Recipient = destination,
            TemplateKey = "otp.login",
            Subject = "Your Dihat sign-in code",
            PayloadJson = JsonSerializer.Serialize(new { code }),
            RelatedEntityType = "OtpChallenge"
        }, ct);
}
