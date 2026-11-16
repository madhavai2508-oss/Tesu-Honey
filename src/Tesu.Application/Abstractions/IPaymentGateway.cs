namespace Tesu.Application.Abstractions;

public sealed record GatewayOrder(string Id, long AmountInPaise, string Currency);

public sealed record GatewayRefund(string Id, long AmountInPaise, string Status);

/// <summary>
/// The payment provider. Kept behind an interface because the storefront's Razorpay
/// integration is deliberately SDK-free REST — swapping or adding a gateway should
/// not reach into checkout logic.
/// </summary>
public interface IPaymentGateway
{
    /// <summary>Public key the browser needs to open the checkout widget.</summary>
    string PublicKeyId { get; }

    bool IsConfigured { get; }

    Task<GatewayOrder> CreateOrderAsync(
        long amountInPaise,
        string currency,
        string receipt,
        IReadOnlyDictionary<string, string> notes,
        CancellationToken ct = default);

    /// <summary>
    /// Verifies the signature the browser returns after payment. Constant-time
    /// comparison — a leaky compare here would let an attacker forge a success.
    /// </summary>
    bool VerifyPaymentSignature(string orderId, string paymentId, string signature);

    /// <summary>Verifies the signature on a server-to-server webhook body.</summary>
    bool VerifyWebhookSignature(string rawBody, string signature);

    Task<GatewayRefund> CreateRefundAsync(
        string paymentId,
        long amountInPaise,
        string? reason,
        CancellationToken ct = default);
}
