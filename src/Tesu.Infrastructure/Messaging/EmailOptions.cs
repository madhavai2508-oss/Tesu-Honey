namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// SMTP settings for outgoing mail.
///
/// Absent by default, and that is a working state rather than a broken one: with
/// no host configured the sender does not run and messages stay queued. Nothing
/// is lost, and the day credentials are added the backlog goes out.
/// </summary>
public sealed class EmailOptions
{
    /// <summary>The shop's own mail account: order confirmations and sign-in codes.</summary>
    public const string GeneralSection = "Email";

    /// <summary>
    /// A second mail account, for corporate gifting only.
    ///
    /// Gifting alerts go out under their own app password ("Dihat Gift API"), so
    /// revoking or rotating it never silences a sign-in code or an order
    /// confirmation — and a gifting problem is visible on its own. Left empty,
    /// gifting mail simply goes through the shop's account.
    /// </summary>
    public const string GiftingSection = "GiftingEmail";

    /// <summary>The named options entry the gifting account is registered under.</summary>
    public const string GiftingName = "gifting";

    /// <summary>Every template whose key starts with this is sent from the gifting account.</summary>
    public const string GiftingTemplatePrefix = "gifting.";

    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public string? Username { get; set; }
    public string? Password { get; set; }

    /// <summary>The address customers see. Falls back to the username.</summary>
    public string? FromAddress { get; set; }
    public string FromName { get; set; } = "Dihat";

    public bool UseSsl { get; set; } = true;

    /// <summary>
    /// False stops this process from draining the outbox at all. Set it (Email:OutboxEnabled=false)
    /// whenever an API that is not the live one runs against a shared database: a development
    /// API with no SMTP "sends" by logging and then marks the row sent, which would swallow a
    /// real customer's email or sign-in code.
    /// </summary>
    public bool OutboxEnabled { get; set; } = true;

    /// <summary>How often the queue is checked, in seconds.</summary>
    public int PollSeconds { get; set; } = 20;

    /// <summary>How many messages are taken per pass.</summary>
    public int BatchSize { get; set; } = 20;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);

    public string ResolvedFrom => FromAddress ?? Username ?? "no-reply@dihat.in";

    /// <summary>
    /// Which account sends a given message: the gifting one for gifting templates
    /// when it is configured, the shop's account otherwise.
    /// </summary>
    public static EmailOptions ChooseFor(string templateKey, EmailOptions general, EmailOptions gifting) =>
        templateKey.StartsWith(GiftingTemplatePrefix, StringComparison.Ordinal) && gifting.IsConfigured
            ? gifting
            : general;
}
