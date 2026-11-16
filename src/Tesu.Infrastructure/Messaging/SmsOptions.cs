namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// How sign-in codes reach a phone.
///
/// Two providers are supported because both are ordinary choices for an Indian
/// storefront and the difference between them is one HTTP call. Set
/// <see cref="Provider"/> to "msg91" or "twilio"; leave the host blank and nothing
/// is sent, exactly as with email.
///
/// ── Before ANY of this delivers a message ──────────────────────────────
/// India requires DLT registration for transactional SMS. Without it the
/// provider accepts the request and the operator silently drops the message,
/// which looks exactly like a bug and is not one. Three things are needed:
///
///   1. entity registration on a DLT portal (Jio, Airtel or VI — any one)
///   2. an approved 6-character sender ID, e.g. DIHATT
///   3. an approved template whose only variable is the code
///
/// MSG91 then gives a template id; Twilio needs the same template registered
/// against its Indian sender. Both ids go in the settings below.
/// </summary>
public sealed class SmsOptions
{
    /// <summary>"msg91" or "twilio".</summary>
    public string Provider { get; set; } = "msg91";

    /// <summary>MSG91 auth key, or the Twilio account SID.</summary>
    public string? AuthKey { get; set; }

    /// <summary>Twilio only: the auth token that pairs with the SID.</summary>
    public string? AuthToken { get; set; }

    /// <summary>
    /// MSG91: the DLT-approved template id.
    /// Twilio: the sending number or alphanumeric sender id.
    /// </summary>
    public string? Sender { get; set; }

    /// <summary>
    /// MSG91 only: the name of the variable inside the approved template that
    /// carries the code. Providers differ; ours is usually "otp" or "code".
    /// </summary>
    public string CodeVariable { get; set; } = "otp";

    /// <summary>Country code prefixed to the stored 10-digit number.</summary>
    public string CountryCode { get; set; } = "91";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(AuthKey);
}
