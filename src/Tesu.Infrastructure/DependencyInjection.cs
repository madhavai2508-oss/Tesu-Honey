using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Tesu.Application.Abstractions;
using Tesu.Application.Services;
using Tesu.Infrastructure.Data;
using Tesu.Infrastructure.Messaging;
using Tesu.Infrastructure.Payments;
using Tesu.Infrastructure.Security;

namespace Tesu.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddTesuInfrastructure(
        this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<DatabaseOptions>(configuration.GetSection(DatabaseOptions.SectionName));
        services.Configure<RazorpayOptions>(configuration.GetSection(RazorpayOptions.SectionName));
        services.Configure<SecurityOptions>(configuration.GetSection(SecurityOptions.SectionName));
        services.Configure<Tesu.Infrastructure.Storage.S3Options>(configuration.GetSection(Tesu.Infrastructure.Storage.S3Options.SectionName));
        services.AddSingleton<IBlogImageStore, Tesu.Infrastructure.Storage.S3BlogImageStore>();

        /* The test-checkout allow-list, bound once here and handed to the service
           as a plain object — the Application layer has no dependency on the
           Options abstraction and should not gain one for this. Empty unless a
           server explicitly sets it. */
        services.AddSingleton(
            configuration.GetSection(Tesu.Application.Services.TestCheckoutOptions.SectionName)
                .Get<Tesu.Application.Services.TestCheckoutOptions>()
            ?? new Tesu.Application.Services.TestCheckoutOptions());

        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IDbConnectionFactory, SqlConnectionFactory>();

        // Repositories — stateless, so a singleton each is fine; connections are
        // opened per call and disposed immediately.
        services.AddSingleton<ISettingsRepository, SettingsRepository>();
        services.AddSingleton<ICatalogRepository, CatalogRepository>();
        services.AddSingleton<IReferenceRepository, ReferenceRepository>();
        services.AddSingleton<IProductAdminRepository, ProductAdminRepository>();
        services.AddSingleton<IAnalyticsRepository, AnalyticsRepository>();
        services.AddSingleton<ICartRepository, CartRepository>();
        services.AddSingleton<ICouponRepository, CouponRepository>();
        services.AddSingleton<ICouponAdminRepository, CouponAdminRepository>();
        services.AddSingleton<IBlogRepository, BlogRepository>();
        services.AddSingleton<IOrderRepository, OrderRepository>();
        services.AddSingleton<IOrderDeskRepository, OrderDeskRepository>();
        services.AddSingleton<IPaymentRepository, PaymentRepository>();
        services.AddSingleton<IWebhookRepository, WebhookRepository>();
        services.AddSingleton<IInventoryRepository, InventoryRepository>();
        services.AddSingleton<IOutboxRepository, OutboxRepository>();
        services.AddSingleton<INumberSequenceRepository, NumberSequenceRepository>();
        services.AddSingleton<IInvoiceRepository, InvoiceRepository>();
        services.AddSingleton<ICustomerAuthRepository, CustomerAuthRepository>();
        services.AddSingleton<IAdminAuthRepository, AdminAuthRepository>();
        services.AddSingleton<IGiftingLeadRepository, GiftingLeadRepository>();

        // Security
        services.AddSingleton<TokenHasher>();
        services.AddSingleton<AdminPasswordHasher>();
        services.AddSingleton<JwtTokenService>();
        services.AddSingleton<IOtpCodeHasher, OtpCodeHasher>();
        services.AddSingleton<IOtpSender, OutboxOtpSender>();

        // Payments. A typed HttpClient gets pooled connections and sane defaults
        // instead of a static HttpClient with a stale DNS cache.
        services.AddHttpClient<IPaymentGateway, RazorpayClient>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(20);
        });

        /*
            Outgoing mail.

            The sender is a hosted service, so it lives for the life of the process
            and drains the queue on its own schedule. Without Email:Host it starts,
            says so, and stays out of the way — nothing else in the app changes.
        */
        services.Configure<EmailOptions>(configuration.GetSection(EmailOptions.GeneralSection));

        /* Corporate gifting sends under its own app password when one is set; the
           section is absent on most machines, and then gifting mail uses the account
           above. See EmailOptions.GiftingSection. */
        services.Configure<EmailOptions>(
            EmailOptions.GiftingName, configuration.GetSection(EmailOptions.GiftingSection));
        services.Configure<SmsOptions>(configuration.GetSection("Sms"));

        // A typed HttpClient, for the same reason the payment gateway uses one:
        // pooled connections and a real timeout instead of a static HttpClient
        // holding a stale DNS entry.
        services.AddHttpClient<ISmsSender, SmsSender>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(15);
        });

        services.AddHostedService<OutboxSender>();
        services.AddHostedService<GiftingLeadRetention>();

        // Application services
        services.AddScoped<CartPricingService>();
        services.AddScoped<CheckoutService>();
        services.AddScoped<InvoiceService>();
        services.AddScoped<PaymentConfirmationService>();
        services.AddScoped<OtpAuthService>();
        services.AddScoped<GiftingLeadService>();
        services.AddScoped<GiftingConsultationService>();

        return services;
    }
}
