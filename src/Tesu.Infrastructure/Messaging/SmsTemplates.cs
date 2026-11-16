using System.Text.Json;

namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// The words that go in a text message.
///
/// Short on purpose. An SMS is billed per 160 characters and read on a lock
/// screen, so the code belongs at the front where it is visible before the message
/// is even opened.
///
/// Both halves are returned because the two providers want different things: a
/// DLT provider like MSG91 fills an approved template and only needs the code,
/// while Twilio sends the body verbatim. The text here is what Twilio sends and
/// what the development log shows; on MSG91 the approved template wins and this
/// text is never transmitted.
/// </summary>
public static class SmsTemplates
{
    public static (string Text, string? Code) Render(string templateKey, string payloadJson)
    {
        using var doc = JsonDocument.Parse(payloadJson);
        var root = doc.RootElement;

        return templateKey switch
        {
            "otp.login" => SignInCode(Str(root, "code")),
            "order.confirmed" => (
                $"Thank you! Dihat order {Str(root, "orderNumber")} is confirmed. " +
                "Track it at dihat.in/orders", null),
            _ => ($"Dihat: {templateKey}", null)
        };
    }

    private static (string, string?) SignInCode(string code) =>
        ($"{code} is your Dihat sign-in code. It expires in 10 minutes. " +
         "Do not share it with anyone.", code);

    private static string Str(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) ? v.GetString() ?? "" : "";
}
