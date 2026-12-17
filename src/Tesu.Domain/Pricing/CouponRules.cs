namespace Tesu.Domain.Pricing;

public enum CouponDiscountType
{
    Percent = 0,
    Flat = 1,
    FreeShipping = 2
}

/// <summary>A coupon as stored, with everything needed to judge whether it applies.</summary>
public sealed record Coupon
{
    public int CouponId { get; init; }
    public required string Code { get; init; }
    public string? Description { get; init; }
    public CouponDiscountType DiscountType { get; init; }
    public decimal DiscountValue { get; init; }
    public decimal? MaxDiscountAmount { get; init; }
    public decimal MinOrderValue { get; init; }
    public int? MaxRedemptions { get; init; }
    public int? MaxPerCustomer { get; init; }
    public int RedemptionCount { get; init; }
    public DateTime? StartsAt { get; init; }
    public DateTime? EndsAt { get; init; }
    public bool IsActive { get; init; }

    /// <summary>Only for a customer who has never placed an order.</summary>
    public bool FirstOrderOnly { get; init; }

    /// <summary>Offered to shoppers at checkout. A code that is not listed still works when typed.</summary>
    public bool IsListed { get; init; }

    /// <summary>Each phone number may use it on one order only, whatever email is given.</summary>
    public bool OncePerPhone { get; init; }
}

/// <summary>
/// What a coupon did to a cart: the money off, whether shipping is waived, and —
/// when it does not apply — a sentence the shopper can act on.
/// </summary>
public sealed record CouponOutcome
{
    public Coupon? Coupon { get; init; }
    public decimal DiscountAmount { get; init; }
    public bool FreeShipping { get; init; }
    public string? Rejection { get; init; }

    public bool Applied => Coupon is not null && Rejection is null;

    public static CouponOutcome None => new();
    public static CouponOutcome Rejected(string why) => new() { Rejection = why };
}

/// <summary>
/// Whether a coupon may be used, and what it takes off.
///
/// Kept in the domain, away from any database, so the cart page and the checkout
/// cannot disagree about what a code is worth — the two ran on separate code paths
/// in the old storefront and that is exactly how a customer ends up seeing one
/// price and being charged another.
///
/// Every rejection returns a sentence written for the shopper. "Coupon invalid"
/// tells someone nothing they can act on; "this code needs an order of ₹999 or
/// more" tells them what to do next.
/// </summary>
public static class CouponRules
{
    /// <summary>Said by the cart and by the checkout's final check, so the two match word for word.</summary>
    public const string PhoneAlreadyUsed = "This code has already been used with this phone number.";

    public static CouponOutcome Evaluate(
        Coupon? coupon,
        decimal goodsSubtotal,
        DateTime nowUtc,
        int timesUsedByThisCustomer = 0,
        int priorOrders = 0,
        bool usedByThisPhone = false)
    {
        if (coupon is null)
        {
            return CouponOutcome.Rejected("That code was not recognised.");
        }

        if (!coupon.IsActive)
        {
            return CouponOutcome.Rejected("That code is no longer available.");
        }

        if (coupon.StartsAt is { } starts && nowUtc < starts)
        {
            return CouponOutcome.Rejected("That code is not active yet.");
        }

        if (coupon.EndsAt is { } ends && nowUtc >= ends)
        {
            return CouponOutcome.Rejected("That code has expired.");
        }

        if (coupon.MaxRedemptions is { } cap && coupon.RedemptionCount >= cap)
        {
            return CouponOutcome.Rejected("That code has been fully claimed.");
        }

        if (coupon.FirstOrderOnly && priorOrders > 0)
        {
            return CouponOutcome.Rejected("That code is for first orders only.");
        }

        if (coupon.MaxPerCustomer is { } perCustomer && timesUsedByThisCustomer >= perCustomer)
        {
            return CouponOutcome.Rejected(
                perCustomer == 1
                    ? "You have already used that code."
                    : $"That code can only be used {perCustomer} times per customer.");
        }

        if (coupon.OncePerPhone && usedByThisPhone)
        {
            return CouponOutcome.Rejected(PhoneAlreadyUsed);
        }

        if (goodsSubtotal < coupon.MinOrderValue)
        {
            return CouponOutcome.Rejected(
                $"That code needs an order of {coupon.MinOrderValue:0} or more.");
        }

        // FreeShipping takes nothing off the goods — it waives the delivery charge,
        // which the totals calculator applies separately.
        if (coupon.DiscountType == CouponDiscountType.FreeShipping)
        {
            return new CouponOutcome { Coupon = coupon, DiscountAmount = 0m, FreeShipping = true };
        }

        var raw = coupon.DiscountType == CouponDiscountType.Percent
            ? goodsSubtotal * coupon.DiscountValue / 100m
            : coupon.DiscountValue;

        if (coupon.MaxDiscountAmount is { } ceiling && raw > ceiling)
        {
            raw = ceiling;
        }

        // A discount can never exceed the goods and never becomes a payout. The
        // totals calculator clamps this again — a rule about money is worth
        // stating in both places.
        var discount = Math.Clamp(GstCalculator.Round(raw), 0m, goodsSubtotal);

        /*
            A discount that covers the goods entirely also carries the delivery.

            Otherwise "100% off" would still ask the customer for ₹99, which is not
            what the words say.

            What it does NOT do is take the bill to zero. The totals calculator
            keeps <see cref="OrderTotalsCalculator.MinimumChargeableTotal"/> on the
            order — a single rupee — so the payment stays a real payment with a
            gateway reference behind it. "Everything free" here means everything
            but that rupee, and the checkout says so.
        */
        var coversEverything = discount >= goodsSubtotal && goodsSubtotal > 0m;

        return new CouponOutcome
        {
            Coupon = coupon,
            DiscountAmount = discount,
            FreeShipping = coversEverything
        };
    }

    /// <summary>
    /// Whether a coupon as an admin typed it can be saved. Returns field -> message; empty means fine.
    /// The database has CHECK constraints for most of this, but a constraint failure is a 500 with
    /// a SQL message. This says what to fix.
    /// </summary>
    public static Dictionary<string, string[]> ValidateDefinition(
        string? code, string? discountType, decimal discountValue, decimal? maxDiscountAmount,
        decimal minOrderValue, int? maxRedemptions, int? maxPerCustomer,
        DateTime? startsAt, DateTime? endsAt, bool checkCode = true)
    {
        var errors = new Dictionary<string, string[]>();

        if (checkCode && (string.IsNullOrWhiteSpace(code)
            || !System.Text.RegularExpressions.Regex.IsMatch(code.Trim().ToUpperInvariant(), "^[A-Z0-9_-]{3,40}$")))
        {
            errors["code"] = ["Use 3 to 40 letters, digits, - or _ (no spaces)."];
        }

        if (!Enum.TryParse<CouponDiscountType>(discountType, true, out var type)
            || !Enum.IsDefined(type))
        {
            errors["discountType"] = ["Choose Percent, Flat or FreeShipping."];
            return errors;
        }

        switch (type)
        {
            case CouponDiscountType.Percent when discountValue is <= 0 or > 100:
                errors["discountValue"] = ["A percentage must be above 0 and at most 100."];
                break;
            case CouponDiscountType.Flat when discountValue <= 0:
                errors["discountValue"] = ["A flat discount must be more than 0."];
                break;
            case CouponDiscountType.FreeShipping when discountValue != 0:
                errors["discountValue"] = ["Free shipping takes no value; leave it 0."];
                break;
        }

        if (maxDiscountAmount is <= 0) errors["maxDiscountAmount"] = ["The cap must be more than 0, or empty for none."];
        if (maxDiscountAmount is not null && type != CouponDiscountType.Percent)
            errors["maxDiscountAmount"] = ["A cap only applies to a percentage coupon."];
        if (minOrderValue < 0) errors["minOrderValue"] = ["The minimum order cannot be negative."];
        if (maxRedemptions is < 1) errors["maxRedemptions"] = ["Total uses must be at least 1, or empty for unlimited."];
        if (maxPerCustomer is < 1) errors["maxPerCustomer"] = ["Uses per customer must be at least 1, or empty for unlimited."];
        if (startsAt is not null && endsAt is not null && endsAt <= startsAt)
            errors["endsAt"] = ["The end must be after the start."];

        return errors;
    }
}
