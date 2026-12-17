using System.Text.Json;
using Tesu.Infrastructure.Messaging;

namespace Tesu.Tests;

/// <summary>
/// The email the shop gets for every paid order.
///
/// It is what someone packs and ships from, so these pin that every detail needed
/// for that arrives, that a test order cannot be mistaken for a real one, and that
/// text a customer typed into checkout arrives as text, never as markup.
/// </summary>
public class OrderAlertTemplateTests
{
    private static string Payload(bool test = false, string name = "Rahul Sharma", decimal discount = 0m, string? coupon = null) =>
        JsonSerializer.Serialize(new
        {
            orderNumber = "TESU-26-27-0142",
            orderId = 142,
            test,
            paidAtIst = "14 Dec 2026, 5:42 PM",
            paymentId = "pay_PqR8x2LmN",
            method = "upi",
            name,
            email = "rahul@example.com",
            phone = "9876543210",
            address = "12, MG Road, Vijay Nagar",
            city = "Indore",
            state = "Madhya Pradesh",
            pincode = "452010",
            buyerGstin = (string?)null,
            lines = new[] { new { name = "Tulsi Honey · 500 g", qty = 2, amount = 1600m } },
            subtotal = 1600m,
            shipping = 0m,
            discount,
            couponCode = coupon,
            total = 1600m - discount,
            tax = 76.19m
        });

    [Fact]
    public void Carries_everything_needed_to_pack_and_ship()
    {
        var (html, text) = EmailTemplates.Render("order.alert", Payload());

        foreach (var part in new[] { html, text })
        {
            Assert.Contains("TESU-26-27-0142", part, StringComparison.Ordinal);
            Assert.Contains("Rahul Sharma", part, StringComparison.Ordinal);
            Assert.Contains("9876543210", part, StringComparison.Ordinal);
            Assert.Contains("rahul@example.com", part, StringComparison.Ordinal);
            Assert.Contains("452010", part, StringComparison.Ordinal);
            Assert.Contains("Madhya Pradesh", part, StringComparison.Ordinal);
            Assert.Contains("1,600.00", part, StringComparison.Ordinal);
            Assert.Contains("76.19", part, StringComparison.Ordinal);
            Assert.Contains("pay_PqR8x2LmN", part, StringComparison.Ordinal);
            Assert.Contains("https://dihat.in/admin/orders/142", part, StringComparison.Ordinal);
        }

        Assert.Contains("Tulsi Honey · 500 g x 2", text, StringComparison.Ordinal);
        Assert.DoesNotContain("TEST", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_test_order_says_so_and_says_not_to_ship()
    {
        var (html, text) = EmailTemplates.Render("order.alert", Payload(test: true));

        Assert.StartsWith("TEST ORDER", text, StringComparison.Ordinal);
        Assert.Contains("Do not ship", text, StringComparison.Ordinal);
        Assert.Contains("TEST ORDER - NOT PAID", html, StringComparison.Ordinal);
        Assert.Contains("Do not ship", html, StringComparison.Ordinal);
    }

    [Fact]
    public void A_discount_shows_with_its_coupon_code()
    {
        var (_, text) = EmailTemplates.Render("order.alert", Payload(discount: 160m, coupon: "OFFER10"));

        Assert.Contains("Discount (OFFER10): - Rs 160.00", text, StringComparison.Ordinal);
        Assert.Contains("Total paid: Rs 1,440.00", text, StringComparison.Ordinal);
    }

    [Fact]
    public void No_discount_line_when_there_is_no_discount()
    {
        var (_, text) = EmailTemplates.Render("order.alert", Payload());

        Assert.DoesNotContain("Discount", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_name_typed_at_checkout_cannot_inject_markup()
    {
        var (html, _) = EmailTemplates.Render("order.alert", Payload(name: "<a href=\"https://evil.example\">Rahul</a>"));

        Assert.DoesNotContain("<a href=\"https://evil.example\"", html, StringComparison.Ordinal);
        Assert.Contains("&lt;a href=", html, StringComparison.Ordinal);
    }

    [Fact]
    public void Lakh_amounts_use_indian_grouping()
    {
        var payload = Payload().Replace("\"total\":1600", "\"total\":100000", StringComparison.Ordinal);
        var (_, text) = EmailTemplates.Render("order.alert", payload);

        Assert.Contains("Total paid: Rs 1,00,000.00", text, StringComparison.Ordinal);
    }
}
