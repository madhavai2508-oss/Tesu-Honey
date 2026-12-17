using Tesu.Infrastructure.Messaging;

namespace Tesu.Tests;

/// <summary>
/// Which mail account sends what.
///
/// Corporate gifting has its own Gmail app password so that revoking or rotating
/// it cannot silence a sign-in code or an order confirmation. These pin the rule
/// both ways: gifting mail moves to that account the moment it is configured, and
/// falls back to the shop's account when it is not.
/// </summary>
public class MailAccountTests
{
    private static readonly EmailOptions Shop = new() { Host = "smtp.gmail.com", Username = "shop@dihat.in" };
    private static readonly EmailOptions Gifting = new() { Host = "smtp.gmail.com", Username = "gifting@dihat.in" };
    private static readonly EmailOptions NotConfigured = new();

    [Theory]
    [InlineData("gifting.lead")]
    [InlineData("gifting.booking.confirmed")]
    [InlineData("gifting.booking.sales")]
    [InlineData("gifting.booking.cancelled")]
    public void Gifting_mail_uses_the_gifting_account(string templateKey) =>
        Assert.Same(Gifting, EmailOptions.ChooseFor(templateKey, Shop, Gifting));

    [Theory]
    [InlineData("otp.login")]
    [InlineData("order.confirmed")]
    [InlineData("order.alert")]
    public void Everything_else_stays_on_the_shops_account(string templateKey) =>
        Assert.Same(Shop, EmailOptions.ChooseFor(templateKey, Shop, Gifting));

    [Fact]
    public void Without_a_gifting_account_gifting_mail_still_goes_out() =>
        Assert.Same(Shop, EmailOptions.ChooseFor("gifting.lead", Shop, NotConfigured));

    [Fact]
    public void A_host_is_what_makes_an_account_configured()
    {
        Assert.False(NotConfigured.IsConfigured);
        Assert.False(new EmailOptions { Host = "   " }.IsConfigured);
        Assert.True(Gifting.IsConfigured);
    }

    [Fact]
    public void The_from_address_falls_back_to_the_username() =>
        Assert.Equal("gifting@dihat.in", Gifting.ResolvedFrom);
}
