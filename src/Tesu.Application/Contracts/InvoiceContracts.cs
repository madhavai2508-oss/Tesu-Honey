namespace Tesu.Application.Contracts;

/// <summary>
/// An invoice as issued: the number, the date, and the seller and buyer as they
/// stood at that moment.
///
/// Everything here is a snapshot on purpose. If the business moves office or the
/// buyer's name is corrected next year, the invoice that was handed over must
/// still reprint exactly as issued — a tax invoice is a record of what happened,
/// not a view of what is true now.
/// </summary>
public sealed record InvoiceRecord
{
    public long InvoiceId { get; init; }
    public long OrderId { get; init; }
    public required string InvoiceNumber { get; init; }
    public required string FinancialYear { get; init; }
    public DateTime InvoiceDate { get; init; }

    public required string SellerLegalName { get; init; }
    public string? SellerGstin { get; init; }
    public required string SellerAddress { get; init; }
    public required string SellerStateCode { get; init; }

    public required string BuyerName { get; init; }
    public required string BuyerAddress { get; init; }
    public string? BuyerGstin { get; init; }
    public required string PlaceOfSupplyCode { get; init; }

    public decimal TaxableValue { get; init; }
    public decimal CgstAmount { get; init; }
    public decimal SgstAmount { get; init; }
    public decimal IgstAmount { get; init; }
    public decimal TotalTaxAmount { get; init; }
    public decimal GrandTotal { get; init; }
}

/// <summary>
/// Seller details that are NOT snapshotted, because they identify the business
/// rather than the transaction: how to reach support, and the FSSAI licence a
/// food seller must print. These are read live from dbo.Settings.
/// </summary>
public sealed record SellerContact
{
    public string? Fssai { get; init; }
    public string? City { get; init; }
    public string? State { get; init; }
    public string? Pincode { get; init; }
    public string? Email { get; init; }
    public string? Phone { get; init; }
    public string? Website { get; init; }
}

/// <summary>One printed row of the invoice, straight from the order line.</summary>
public sealed record InvoiceLine
{
    public required string ProductName { get; init; }
    public string? Size { get; init; }
    public string? HsnCode { get; init; }
    public int Qty { get; init; }
    public decimal UnitPrice { get; init; }

    /// <summary>
    /// Unit price times quantity, before any discount — the figure a customer
    /// checks first, because it is the only one they can do in their head.
    ///
    /// Read from the stored line rather than multiplied here. The two agree today;
    /// taking it from storage means they still agree the day a line is ever priced
    /// by anything other than a flat multiplication.
    /// </summary>
    public decimal GrossAmount { get; init; }

    public decimal Discount { get; init; }
    public decimal GstRatePercent { get; init; }

    /// <summary>Value the tax was computed on — line total, less discount, less its own GST.</summary>
    public decimal TaxableValue { get; init; }
    public decimal TaxAmount { get; init; }

    /// <summary>What the customer pays for this line: taxable value plus its tax.</summary>
    public decimal LineTotal { get; init; }
}

/// <summary>Everything the printed bill needs, assembled in one read.</summary>
public sealed record InvoiceView
{
    public required InvoiceRecord Invoice { get; init; }
    public required SellerContact Seller { get; init; }

    public required string OrderNumber { get; init; }
    public DateTime OrderPlacedAt { get; init; }
    public required string BuyerPhone { get; init; }
    public string? BuyerEmail { get; init; }
    public required string PlaceOfSupplyName { get; init; }
    public bool IsInterState { get; init; }

    public required IReadOnlyList<InvoiceLine> Lines { get; init; }

    public decimal ItemsSubtotal { get; init; }
    public decimal DiscountAmount { get; init; }
    public string? CouponCode { get; init; }
    public decimal ShippingCharge { get; init; }

    /// <summary>
    /// The few paise between the parts and the whole.
    ///
    /// Prices are stored GST-inclusive, so the tax is extracted rather than added,
    /// and each extraction is rounded to the paisa. Add the rounded pieces back up
    /// and they can land a paisa or two off the amount actually charged. Printing
    /// that gap as a round-off line is how the invoice stays arithmetically honest
    /// instead of quietly not adding up.
    /// </summary>
    public decimal RoundOff { get; init; }

    public required string PaymentStatus { get; init; }
    public string? PaymentMethod { get; init; }
    public string? PaymentReference { get; init; }
}

/// <summary>
/// The raw rows behind a printed bill, exactly as the database holds them.
///
/// Separate from <see cref="InvoiceView"/> because this is what storage can
/// answer; the view adds the things only the application knows — the seller's
/// contact block, and the round-off between the parts and the whole.
/// </summary>
public sealed record InvoicePrintData(
    InvoiceRecord Invoice,
    string OrderNumber,
    DateTime OrderPlacedAt,
    string BuyerPhone,
    string? BuyerEmail,
    decimal ItemsSubtotal,
    decimal DiscountAmount,
    string? CouponCode,
    decimal ShippingCharge,
    bool IsInterState,
    string OrderStatus,
    string? PlaceOfSupplyName,
    IReadOnlyList<InvoiceLine> Lines,
    string? PaymentMethod,
    string? PaymentReference,
    string? PaymentStatus);
