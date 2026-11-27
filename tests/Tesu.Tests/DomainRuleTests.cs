using Tesu.Domain.Catalog;
using Tesu.Domain.Common;
using Tesu.Domain.Orders;

namespace Tesu.Tests;

public class BundleKeyTests
{
    [Fact]
    public void Flavour_order_does_not_change_the_key()
    {
        // The storefront's comboKey() sorts before joining, so Tulsi+Acacia and
        // Acacia+Tulsi are one gift box with one photo. This must match byte for byte
        // or the API will fail to find a bundle the storefront thinks exists.
        Assert.Equal(
            Bundle.BuildKey(["tulsi", "acacia"]),
            Bundle.BuildKey(["acacia", "tulsi"]));
    }

    [Fact]
    public void Key_is_sorted_lowercase_and_hyphen_joined() =>
        Assert.Equal("acacia-tulsi", Bundle.BuildKey(["Tulsi", "ACACIA"]));

    [Fact]
    public void Blank_entries_are_dropped() =>
        Assert.Equal("acacia-tulsi", Bundle.BuildKey(["tulsi", "  ", "acacia"]));
}

public class FinancialYearTests
{
    [Theory]
    [InlineData("2025-04-01", "25-26")]   // first day of the year
    [InlineData("2025-08-15", "25-26")]
    [InlineData("2026-03-31", "25-26")]   // last day
    [InlineData("2026-04-01", "26-27")]   // rolls over
    [InlineData("2026-01-15", "25-26")]   // January still belongs to the prior April
    public void Year_runs_april_to_march(string date, string expected) =>
        Assert.Equal(expected, FinancialYear.ForIstDate(DateTime.Parse(date)));

    [Fact]
    public void Boundary_is_evaluated_in_ist_not_utc()
    {
        // 31 March 2026, 20:30 UTC is already 1 April 2026 in India. An invoice raised
        // at that moment belongs to the new financial year and the new number series.
        // Reading this in UTC would file it under the old year and break the sequence.
        var utc = new DateTime(2026, 3, 31, 20, 30, 0, DateTimeKind.Utc);

        Assert.Equal("26-27", FinancialYear.ForUtc(utc));
    }
}

public class ContactNormalizerTests
{
    [Theory]
    [InlineData("9876543210", "9876543210")]
    [InlineData("+91 98765 43210", "9876543210")]
    [InlineData("+919876543210", "9876543210")]
    [InlineData("098765 43210", "9876543210")]
    [InlineData("98765-43210", "9876543210")]
    public void Indian_mobiles_reduce_to_ten_digits(string input, string expected) =>
        Assert.Equal(expected, ContactNormalizer.NormalizePhone(input));

    [Theory]
    [InlineData("12345")]            // too short
    [InlineData("5876543210")]       // Indian mobiles do not start with 5
    [InlineData("")]
    [InlineData(null)]
    public void Invalid_numbers_are_rejected(string? input) =>
        Assert.Null(ContactNormalizer.NormalizePhone(input));

    [Fact]
    public void Emails_are_lowercased_and_trimmed() =>
        Assert.Equal("hello@tesuhoney.com", ContactNormalizer.NormalizeEmail("  Hello@TesuHoney.com "));

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("missing@domain")]
    [InlineData("@nouser.com")]
    public void Malformed_emails_are_rejected(string input) =>
        Assert.Null(ContactNormalizer.NormalizeEmail(input));
}

public class OrderStatusRuleTests
{
    [Theory]
    [InlineData(OrderStatus.PendingPayment, OrderStatus.Paid)]
    [InlineData(OrderStatus.Paid, OrderStatus.Processing)]
    [InlineData(OrderStatus.Packed, OrderStatus.Shipped)]
    [InlineData(OrderStatus.Shipped, OrderStatus.Delivered)]
    public void Valid_transitions_are_allowed(OrderStatus from, OrderStatus to) =>
        Assert.True(OrderStatusRules.CanTransition(from, to));

    [Theory]
    [InlineData(OrderStatus.PendingPayment, OrderStatus.Delivered)]   // cannot skip payment
    [InlineData(OrderStatus.Delivered, OrderStatus.Paid)]             // cannot go backwards
    [InlineData(OrderStatus.Refunded, OrderStatus.Paid)]              // terminal
    [InlineData(OrderStatus.Paid, OrderStatus.Paid)]                  // no self-transition
    public void Invalid_transitions_are_blocked(OrderStatus from, OrderStatus to) =>
        Assert.False(OrderStatusRules.CanTransition(from, to));

    [Fact]
    public void Refund_needs_a_payment_to_undo()
    {
        var paid = new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc);

        // Cancelled before payment: nothing to give back.
        Assert.False(OrderStatusRules.CanTransition(OrderStatus.Cancelled, OrderStatus.Refunded, null));
        Assert.DoesNotContain(OrderStatus.Refunded, OrderStatusRules.NextStatuses(OrderStatus.Cancelled, null));

        // Cancelled after payment, or returned after payment: refundable.
        Assert.True(OrderStatusRules.CanTransition(OrderStatus.Cancelled, OrderStatus.Refunded, paid));
        Assert.True(OrderStatusRules.CanTransition(OrderStatus.Returned, OrderStatus.Refunded, paid));

        // Other moves are unaffected by PaidAt.
        Assert.True(OrderStatusRules.CanTransition(OrderStatus.Packed, OrderStatus.Shipped, null));
    }

    [Theory]
    [InlineData(OrderStatus.Paid, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Packed, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Paid, OrderStatus.Refunded, true)]        // never dispatched
    [InlineData(OrderStatus.Processing, OrderStatus.Refunded, true)]
    [InlineData(OrderStatus.Packed, OrderStatus.Refunded, true)]
    [InlineData(OrderStatus.Returned, OrderStatus.Refunded, false)]   // restock is manual
    [InlineData(OrderStatus.Cancelled, OrderStatus.Refunded, false)]  // already put back at cancel
    [InlineData(OrderStatus.Packed, OrderStatus.Shipped, false)]
    public void Stock_goes_back_only_when_the_jars_never_left(OrderStatus from, OrderStatus to, bool expected) =>
        Assert.Equal(expected, OrderStatusRules.PutsStockBack(from, to));
}

public class PincodeStateResolverTests
{
    [Theory]
    [InlineData("452010", "23")]   // Indore, Madhya Pradesh — the seller's own PIN
    [InlineData("400001", "27")]   // Mumbai, Maharashtra
    [InlineData("110001", "07")]   // New Delhi
    [InlineData("403001", "30")]   // Panaji, Goa — shares Maharashtra's 40x circle
    [InlineData("560001", "29")]   // Bengaluru, Karnataka
    public void Known_prefixes_resolve(string pincode, string expected) =>
        Assert.Equal(expected, PincodeStateResolver.Resolve(pincode));

    [Theory]
    [InlineData("12345")]     // too short
    [InlineData("abcdef")]
    [InlineData("999999")]    // unallocated range
    public void Unknown_or_malformed_pins_return_null_rather_than_guessing(string pincode) =>
        Assert.Null(PincodeStateResolver.Resolve(pincode));
}
