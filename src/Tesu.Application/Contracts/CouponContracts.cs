namespace Tesu.Application.Contracts;

/// <summary>A coupon as the admin screen shows it. Status is worked out by the screen from these fields.</summary>
public sealed record CouponAdminRow(
    int CouponId,
    string Code,
    string? Description,
    string DiscountType,
    decimal DiscountValue,
    decimal? MaxDiscountAmount,
    decimal MinOrderValue,
    int? MaxRedemptions,
    int? MaxPerCustomer,
    int RedemptionCount,
    DateTime? StartsAt,
    DateTime? EndsAt,
    bool IsActive,
    bool FirstOrderOnly,
    bool IsListed,
    bool OncePerPhone,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>
/// Everything an admin can set. Used for create and for update (a full replace, so clearing an
/// end date or a limit is just sending null). On update the code and discount type are ignored:
/// both are fixed once a coupon exists, so a code a customer already holds keeps meaning what it meant.
/// </summary>
public sealed record SaveCouponRequest(
    string Code,
    string? Description,
    string DiscountType,
    decimal DiscountValue,
    decimal? MaxDiscountAmount,
    decimal MinOrderValue,
    int? MaxRedemptions,
    int? MaxPerCustomer,
    DateTime? StartsAt,
    DateTime? EndsAt,
    bool IsActive,
    bool FirstOrderOnly,
    bool IsListed,
    /// <summary>Each phone number may use the code on one order only.</summary>
    bool OncePerPhone = false);

/// <summary>A coupon as a shopper sees it in the checkout list. No usage counts, no internals.</summary>
public sealed record OfferedCoupon(
    string Code,
    string? Description,
    string DiscountType,
    decimal DiscountValue,
    decimal? MaxDiscountAmount,
    decimal MinOrderValue,
    bool FirstOrderOnly,
    DateTime? EndsAt);
