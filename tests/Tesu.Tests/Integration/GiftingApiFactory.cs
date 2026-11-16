using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Tesu.Infrastructure.Data;
using Tesu.Infrastructure.Messaging;
using Tesu.Infrastructure.Security;

namespace Tesu.Tests.Integration;

/// <summary>
/// The whole API, in-process, pointed at the integration test database.
///
/// Configuration arrives as TESU_ environment variables because Program.cs adds those
/// last, so they beat every appsettings file — including the ones that name the real
/// database and the real mail server. Two guards on top of that: the outbox sender and
/// the retention job are removed, so no email can leave a test run and nothing is
/// erased on a timer; and the host refuses to start unless it is really talking to
/// TesuShop_IntegrationTests.
/// </summary>
public sealed class GiftingApiFactory : WebApplicationFactory<Program>
{
    public const string IntakeKey = "integration-test-intake-key-0123456789";
    public const string CalSecret = "integration-test-cal-secret-0123456789";

    private static readonly string[] Variables =
    [
        "TESU_Database__ConnectionString", "TESU_Email__Host", "TESU_Gifting__IntakeKey",
        "TESU_Gifting__CalWebhookSecret", "TESU_Security__JwtSigningKey",
    ];

    public GiftingApiFactory(string connectionString)
    {
        Environment.SetEnvironmentVariable("TESU_Database__ConnectionString", connectionString);
        Environment.SetEnvironmentVariable("TESU_Email__Host", " ");
        Environment.SetEnvironmentVariable("TESU_Gifting__IntakeKey", IntakeKey);
        Environment.SetEnvironmentVariable("TESU_Gifting__CalWebhookSecret", CalSecret);
        Environment.SetEnvironmentVariable("TESU_Security__JwtSigningKey", "integration-test-jwt-signing-key-at-least-32-characters");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureTestServices(services =>
        {
            var background = services
                .Where(d => d.ServiceType == typeof(IHostedService)
                         && (d.ImplementationType == typeof(OutboxSender) || d.ImplementationType == typeof(GiftingLeadRetention)))
                .ToList();

            foreach (var descriptor in background) services.Remove(descriptor);
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        var connectionString = host.Services.GetRequiredService<IOptions<DatabaseOptions>>().Value.ConnectionString;
        if (!connectionString.Contains("TesuShop_IntegrationTests", StringComparison.OrdinalIgnoreCase))
        {
            host.Dispose();
            throw new InvalidOperationException("Refusing to run API tests against anything but the integration test database.");
        }

        return host;
    }

    /// <summary>An access token for an admin account that exists in the test database.</summary>
    public string AdminToken(int adminUserId, string role) =>
        Services.GetRequiredService<JwtTokenService>()
            .IssueForAdmin(adminUserId, Guid.NewGuid(), $"{role.ToLowerInvariant()}@dihat.test", role, TimeProvider.System)
            .AccessToken;

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        foreach (var name in Variables) Environment.SetEnvironmentVariable(name, null);
    }
}
