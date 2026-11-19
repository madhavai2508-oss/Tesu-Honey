using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// Sends what the outbox has queued.
///
/// Until now nothing did. Orders were confirmed and sign-in codes were issued,
/// both wrote a row to dbo.OutboxMessages, and there the row stayed — which made
/// customer sign-in impossible, because the code never left the building. This is
/// the missing half.
///
/// Why a queue at all, rather than sending inline at the moment of the order: a
/// mail server that is slow or down must never be able to fail a checkout. The
/// message is committed in the same transaction as the order, so it cannot be
/// lost; delivery is somebody else's problem, retried on its own schedule.
///
/// With no SMTP host configured this does nothing but say so, once. Messages keep
/// queueing and go out whenever credentials arrive — including the backlog.
/// </summary>
public sealed class OutboxSender(
    IOutboxRepository outbox,
    ISmsSender sms,
    IOptionsMonitor<EmailOptions> options,
    IHostEnvironment env,
    ILogger<OutboxSender> log) : BackgroundService
{
    private readonly EmailOptions _email = options.CurrentValue;

    /// <summary>The gifting account, or an unconfigured one when the section is absent.</summary>
    private readonly EmailOptions _gifting = options.Get(EmailOptions.GiftingName);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_email.OutboxEnabled)
        {
            log.LogWarning("Outbox sending is switched off (Email:OutboxEnabled=false) — queued messages are left alone.");
            return;
        }

        if (!_email.IsConfigured)
        {
            /*
                Not an error, and deliberately not a warning on every pass.

                In development this is the normal state — nobody wants an SMTP
                server running to work on the cart. The codes are logged below
                instead, which is enough to sign in locally.
            */
            log.LogInformation(
                "No SMTP host configured — queued email will wait. " +
                "Set Email:Host, Email:Username and Email:Password to start sending.");
        }

        log.LogInformation(_gifting.IsConfigured
            ? "Corporate gifting mail has its own account; everything else uses the shop's."
            : "No GiftingEmail account configured — gifting alerts go out on the shop's mail account.");

        if (!sms.IsConfigured)
        {
            log.LogInformation(
                "No SMS provider configured — sign-in codes will wait. " +
                "Set Sms:Provider, Sms:AuthKey and Sms:Sender to start sending. " +
                "Delivery in India also needs DLT registration — see SmsOptions.");
        }

        // With neither channel configured in production this loop is just a query
        // every twenty seconds that can never do anything. In development it is
        // how the codes get logged, so it keeps running there.
        if (!_email.IsConfigured && !_gifting.IsConfigured && !sms.IsConfigured && !env.IsDevelopment()) return;

        var delay = TimeSpan.FromSeconds(Math.Max(5, _email.PollSeconds));

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await DrainAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception e)
            {
                // The loop itself must never die. A database blip should cost one
                // pass, not every email from now until the next deploy.
                log.LogError(e, "Outbox pass failed");
            }

            try
            {
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    private async Task DrainAsync(CancellationToken ct)
    {
        var batch = await outbox.ClaimDueAsync(_email.BatchSize, ct);
        if (batch.Count == 0) return;

        foreach (var message in batch)
        {
            try
            {
                await SendAsync(message, ct);
                await outbox.MarkSentAsync(message.OutboxMessageId, ct);
            }
            catch (Exception e)
            {
                /*
                    Back off further on each attempt: 1, 2, 4, 8 minutes.

                    A mail server that just refused a message is usually refusing
                    everything for a moment, and hammering it every twenty seconds
                    makes that worse. Doubling gives a transient outage room to end
                    on its own while still delivering within the hour.
                */
                var minutes = Math.Pow(2, Math.Max(0, message.AttemptCount - 1));
                var next = DateTime.UtcNow.AddMinutes(Math.Min(minutes, 60));

                await outbox.MarkFailedAsync(message.OutboxMessageId, Trim(e.Message), next, ct);

                log.LogWarning(e,
                    "Could not send {Template} to {Recipient} (attempt {Attempt} of {Max})",
                    message.TemplateKey, message.Recipient, message.AttemptCount, message.MaxAttempts);
            }
        }
    }

    private Task SendAsync(QueuedMessage message, CancellationToken ct) =>
        message.Channel.ToLowerInvariant() switch
        {
            "email" => SendEmailAsync(message, ct),
            "sms" => SendSmsAsync(message, ct),

            // WhatsApp is allowed by the schema but has no sender. Throwing marks
            // it failed, which is honest: it has not been delivered.
            _ => throw new NotSupportedException($"No sender for channel '{message.Channel}'.")
        };

    private async Task SendSmsAsync(QueuedMessage message, CancellationToken ct)
    {
        var (text, code) = SmsTemplates.Render(message.TemplateKey, message.PayloadJson);

        if (!sms.IsConfigured)
        {
            /*
                Development without a provider: write it to the log instead.

                This is what makes sign-in testable on a laptop, and it is the only
                place a code ever appears in plaintext. Guarded by IsDevelopment, so
                a production build cannot write a sign-in code to a log file.
            */
            if (!env.IsDevelopment())
            {
                throw new InvalidOperationException("No SMS provider is configured.");
            }

            log.LogInformation(
                "SMS (not sent - no provider configured) to {Recipient}: {Body}",
                message.Recipient, text);
            return;
        }

        await sms.SendAsync(message.Recipient, text, code, ct);

        log.LogInformation("Sent {Template} by SMS to a number ending {Tail}",
            message.TemplateKey,
            message.Recipient.Length <= 2 ? "**" : message.Recipient[^2..]);
    }

    private async Task SendEmailAsync(QueuedMessage message, CancellationToken ct)
    {
        var (html, text) = EmailTemplates.Render(message.TemplateKey, message.PayloadJson);
        var account = EmailOptions.ChooseFor(message.TemplateKey, _email, _gifting);

        if (!account.IsConfigured)
        {
            /*
                Development without SMTP: write it to the log instead of sending.

                Guarded by IsDevelopment, so a production build never writes the
                contents of a customer email into a log file.
            */
            if (!env.IsDevelopment())
            {
                throw new InvalidOperationException("No SMTP host is configured.");
            }

            log.LogInformation(
                "EMAIL (not sent — no SMTP configured)\n  to: {Recipient}\n  subject: {Subject}\n{Body}",
                message.Recipient, message.Subject, text);
            return;
        }

        using var smtp = new SmtpClient(account.Host, account.Port)
        {
            EnableSsl = account.UseSsl,
            Credentials = string.IsNullOrWhiteSpace(account.Username)
                ? null
                : new NetworkCredential(account.Username, account.Password)
        };

        using var mail = new MailMessage
        {
            From = new MailAddress(account.ResolvedFrom, account.FromName),
            Subject = message.Subject ?? "Dihat",
            Body = text,
            IsBodyHtml = false
        };

        mail.To.Add(message.Recipient);

        // Both parts on one message: clients that render HTML use it, everything
        // else — and every spam filter — reads the plain text.
        mail.AlternateViews.Add(
            AlternateView.CreateAlternateViewFromString(text, null, "text/plain"));
        mail.AlternateViews.Add(
            AlternateView.CreateAlternateViewFromString(html, null, "text/html"));

        await smtp.SendMailAsync(mail, ct);

        log.LogInformation("Sent {Template} to {Recipient}", message.TemplateKey, message.Recipient);
    }

    /// <summary>LastError is 400 characters wide; a stack-shaped message would overflow it.</summary>
    private static string Trim(string message) =>
        message.Length <= 380 ? message : message[..380];
}
