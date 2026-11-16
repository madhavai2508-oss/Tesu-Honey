using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Microsoft.Extensions.Options;

namespace Tesu.Infrastructure.Messaging;

/// <summary>Sends one text message. Throws on failure, so the outbox retries it.</summary>
public interface ISmsSender
{
    bool IsConfigured { get; }

    Task SendAsync(string phone, string text, string? code, CancellationToken ct = default);
}

/// <summary>
/// SMS over HTTP, for whichever of the two providers is configured.
///
/// The two are genuinely different shapes, not just different URLs. MSG91 sends
/// the DLT template id plus the variables to fill it — the words themselves live
/// on the provider, approved by the operator, and are not ours to change at send
/// time. Twilio sends the body text. So MSG91 gets the raw code and Twilio gets
/// the sentence, and <see cref="SendAsync"/> takes both.
///
/// Nothing here logs the code. A sign-in code in a log file is a sign-in code
/// anyone with log access can use.
/// </summary>
public sealed class SmsSender(HttpClient http, IOptions<SmsOptions> options) : ISmsSender
{
    private readonly SmsOptions _sms = options.Value;

    public bool IsConfigured => _sms.IsConfigured;

    public Task SendAsync(string phone, string text, string? code, CancellationToken ct = default)
    {
        var to = Msisdn(phone);

        return _sms.Provider.Trim().ToLowerInvariant() switch
        {
            "twilio" => SendViaTwilioAsync(to, text, ct),
            _ => SendViaMsg91Async(to, code ?? text, ct)
        };
    }

    /// <summary>
    /// Stored numbers are ten digits with no country code — that is how checkout
    /// normalises them. Every provider wants the full international number.
    /// </summary>
    private string Msisdn(string phone) =>
        phone.StartsWith(_sms.CountryCode, StringComparison.Ordinal) && phone.Length > 10
            ? phone
            : _sms.CountryCode + phone;

    private async Task SendViaMsg91Async(string to, string code, CancellationToken ct)
    {
        /*
            MSG91's OTP flow: the message body is the approved DLT template, held on
            their side; we send the template id and the variables that fill it.

            This is why the wording of the SMS cannot be changed here. Changing it
            means editing the template on the DLT portal and waiting for approval —
            which is the operator's rule, not the provider's.
        */
        var payload = new Dictionary<string, string>
        {
            ["template_id"] = _sms.Sender ?? "",
            ["mobile"] = to,
            [_sms.CodeVariable] = code
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://control.msg91.com/api/v5/otp");
        request.Headers.TryAddWithoutValidation("authkey", _sms.AuthKey);
        request.Content = JsonContent.Create(payload);

        using var response = await http.SendAsync(request, ct);
        await EnsureAcceptedAsync(response, ct);
    }

    private async Task SendViaTwilioAsync(string to, string text, CancellationToken ct)
    {
        // Twilio takes the SID and token as basic auth, and form-encoded fields.
        var sid = _sms.AuthKey ?? "";

        using var request = new HttpRequestMessage(
            HttpMethod.Post, $"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json");

        request.Headers.Authorization = new AuthenticationHeaderValue(
            "Basic",
            Convert.ToBase64String(Encoding.UTF8.GetBytes($"{sid}:{_sms.AuthToken}")));

        request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["To"] = "+" + to,
            ["From"] = _sms.Sender ?? "",
            ["Body"] = text
        });

        using var response = await http.SendAsync(request, ct);
        await EnsureAcceptedAsync(response, ct);
    }

    /// <summary>
    /// Turns a refusal into an exception carrying the provider's own words.
    ///
    /// The body matters more than the status here: both providers answer a bad
    /// template id or an unregistered sender with a 200 and an error inside the
    /// JSON. "Sent successfully" with nothing arriving is the single most
    /// confusing failure in Indian SMS, so the response text goes into the
    /// message and ends up in the outbox row's LastError.
    /// </summary>
    private static async Task EnsureAcceptedAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var body = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"SMS provider returned {(int)response.StatusCode}: {body}");
        }

        if (body.Contains("\"type\":\"error\"", StringComparison.OrdinalIgnoreCase) ||
            body.Contains("\"status\":\"failed\"", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"SMS provider rejected the message: {body}");
        }
    }
}
