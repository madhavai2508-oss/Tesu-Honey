using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Payments;

public sealed class RazorpayOptions
{
    public const string SectionName = "Razorpay";

    public string KeyId { get; set; } = string.Empty;
    public string KeySecret { get; set; } = string.Empty;

    /// <summary>
    /// Separate from KeySecret. Razorpay signs webhooks with the secret you set on
    /// the webhook itself in the dashboard, not with the API key secret.
    /// </summary>
    public string WebhookSecret { get; set; } = string.Empty;

    public string BaseUrl { get; set; } = "https://api.razorpay.com/v1";
}

/// <summary>
/// Razorpay over plain REST — the same choice the storefront made in lib/razorpay.ts:
/// no SDK, so there is one less dependency to track and swapping gateways stays a
/// contained change.
/// </summary>
public sealed class RazorpayClient(
    HttpClient http,
    IOptions<RazorpayOptions> options,
    ILogger<RazorpayClient> log) : IPaymentGateway
{
    private readonly RazorpayOptions _options = options.Value;

    public string PublicKeyId => _options.KeyId;

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_options.KeyId) && !string.IsNullOrWhiteSpace(_options.KeySecret);

    public async Task<GatewayOrder> CreateOrderAsync(
        long amountInPaise,
        string currency,
        string receipt,
        IReadOnlyDictionary<string, string> notes,
        CancellationToken ct = default)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{_options.BaseUrl}/orders")
        {
            Content = JsonContent.Create(new
            {
                amount = amountInPaise,
                currency,
                receipt,
                notes
            })
        };
        Authorize(request);

        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            log.LogError("Razorpay order create failed: {Status} {Body}", (int)response.StatusCode, body);
            throw new InvalidOperationException("We could not create the order. Please try again.");
        }

        var created = await response.Content.ReadFromJsonAsync<RazorpayOrderResponse>(ct)
            ?? throw new InvalidOperationException("Razorpay returned an empty order response.");

        return new GatewayOrder(created.Id, created.Amount, created.Currency);
    }

    /// <summary>
    /// Verifies HMAC-SHA256 over "order_id|payment_id", keyed with the API secret.
    /// Skipping this would let anyone post a fabricated success and get free honey —
    /// which is exactly why the storefront's verify route does the same check.
    /// </summary>
    public bool VerifyPaymentSignature(string orderId, string paymentId, string signature) =>
        VerifyHmac($"{orderId}|{paymentId}", signature, _options.KeySecret);

    /// <summary>Webhook bodies are signed over the exact raw bytes received.</summary>
    public bool VerifyWebhookSignature(string rawBody, string signature) =>
        VerifyHmac(rawBody, signature, _options.WebhookSecret);

    private static bool VerifyHmac(string payload, string signature, string secret)
    {
        if (string.IsNullOrEmpty(signature) || string.IsNullOrEmpty(secret)) return false;

        var expected = Convert.ToHexStringLower(
            HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(payload)));

        // Fixed-time comparison. A plain string equality check leaks, through timing,
        // how many leading characters were right, which is enough to forge a signature
        // byte by byte.
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected),
            Encoding.UTF8.GetBytes(signature.Trim()));
    }

    public async Task<GatewayRefund> CreateRefundAsync(
        string paymentId, long amountInPaise, string? reason, CancellationToken ct = default)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Post, $"{_options.BaseUrl}/payments/{paymentId}/refund")
        {
            Content = JsonContent.Create(new
            {
                amount = amountInPaise,
                notes = new Dictionary<string, string>
                {
                    ["reason"] = reason ?? "Refund issued from Tesu admin"
                }
            })
        };
        Authorize(request);

        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            log.LogError("Razorpay refund failed for {PaymentId}: {Status} {Body}",
                paymentId, (int)response.StatusCode, body);
            throw new InvalidOperationException("The refund could not be processed.");
        }

        var refund = await response.Content.ReadFromJsonAsync<RazorpayRefundResponse>(ct)
            ?? throw new InvalidOperationException("Razorpay returned an empty refund response.");

        return new GatewayRefund(refund.Id, refund.Amount, refund.Status);
    }

    private void Authorize(HttpRequestMessage request)
    {
        var credentials = Convert.ToBase64String(
            Encoding.UTF8.GetBytes($"{_options.KeyId}:{_options.KeySecret}"));

        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", credentials);
    }

    private sealed record RazorpayOrderResponse(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("amount")] long Amount,
        [property: JsonPropertyName("currency")] string Currency);

    private sealed record RazorpayRefundResponse(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("amount")] long Amount,
        [property: JsonPropertyName("status")] string Status);
}
