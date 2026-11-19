using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;
using Serilog;
using Microsoft.Data.SqlClient;
using Tesu.Api.Endpoints;
using Tesu.Infrastructure;
using Tesu.Infrastructure.Configuration;
using Tesu.Infrastructure.Security;

var builder = WebApplication.CreateBuilder(args);

/*
    .env: the settings and secrets of this deployment, in one gitignored file (see .env.example).

    Loaded into the process environment before the TESU_ provider below reads it, so the same file drives
    `dotnet run` on a laptop and the published API on the server (dotnet publish copies it next to the dll).
    A real environment variable still beats the file.
*/
var dotEnvFile = DotEnv.Load(builder.Environment.ContentRootPath);

/*
    Local secrets, for a developer's own machine.

    .gitignore has listed appsettings.Local.json as a secrets file since the first
    commit, but nothing ever read it — so the only places a key COULD go were the
    two files git tracks. That is precisely how a Razorpay secret ends up in a
    public repository.

    Optional, and absent everywhere but a laptop.
*/
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

// TESU_ prefixed environment variables override appsettings, which is how secrets
// arrive from AWS Secrets Manager / SSM without ever being written to disk. Added
// last, so a server's environment always beats a file.
builder.Configuration.AddEnvironmentVariables("TESU_");

builder.Host.UseSerilog((context, config) => config
    .ReadFrom.Configuration(context.Configuration)
    .Enrich.FromLogContext()
    .WriteTo.Console());

builder.Services.AddTesuInfrastructure(builder.Configuration);
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();

var security = builder.Configuration.GetSection(SecurityOptions.SectionName).Get<SecurityOptions>()
               ?? new SecurityOptions();

if (security.JwtSigningKey.Length < 32)
{
    throw new InvalidOperationException(
        "Security:JwtSigningKey must be at least 32 characters. Set TESU_Security__JwtSigningKey " +
        "from AWS Secrets Manager before starting the API.");
}

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = security.JwtIssuer,
            // Customers and admins get different audiences, so a customer token can
            // never be replayed against an admin endpoint.
            ValidAudiences = [JwtTokenService.CustomerAudience, JwtTokenService.AdminAudience],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(security.JwtSigningKey)),
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("Customer", policy => policy
        .RequireAuthenticatedUser()
        .RequireClaim("aud", JwtTokenService.CustomerAudience));

    options.AddPolicy("Admin", policy => policy
        .RequireAuthenticatedUser()
        .RequireRole("Owner", "Admin", "Staff"));

    // Staff are fulfilment-only: they can move orders along but must not touch
    // prices, coupons or settings.
    options.AddPolicy("AdminManage", policy => policy
        .RequireAuthenticatedUser()
        .RequireRole("Owner", "Admin"));

    options.AddPolicy("Owner", policy => policy
        .RequireAuthenticatedUser()
        .RequireRole("Owner"));
});

/*
    Rate limits. Checkout and OTP are the endpoints worth protecting: one creates
    gateway orders, the other sends SMS that costs real money per message.
*/
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy("otp", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(15) }));

    options.AddPolicy("checkout", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(5) }));

    options.AddPolicy("admin-login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(15) }));

    // Every accepted gifting lead emails the sales inbox. A person sends one, maybe
    // two after a correction, plus a next-step tap or two — this leaves room for an
    // office sharing one connection at an event without letting a script fill the inbox.
    options.AddPolicy(GiftingLeadEndpoints.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
        GiftingLeadEndpoints.ClientPartition(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(10) }));
});

/*
    CORS is an allow-list from configuration — never AllowAnyOrigin, because these
    endpoints carry credentials.
*/
const string CorsPolicy = "storefront";
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

builder.Services.AddCors(options => options.AddPolicy(CorsPolicy, policy =>
{
    if (allowedOrigins.Length > 0)
    {
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    }
}));

var app = builder.Build();

// Which database is this process talking to? Server and name only, never the password.
{
    var db = new SqlConnectionStringBuilder(builder.Configuration["Database:ConnectionString"] ?? "");
    app.Logger.LogInformation("Settings from {Source}. Database: {Server} / {Database}",
        dotEnvFile ?? "appsettings only (no .env found)", db.DataSource, db.InitialCatalog);
}

app.UseSerilogRequestLogging();
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseCors(CorsPolicy);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" })).ExcludeFromDescription();

app.MapCatalogEndpoints();
app.MapReferenceEndpoints();
app.MapCartEndpoints();
app.MapCouponEndpoints();
app.MapBlogEndpoints();
app.MapCheckoutEndpoints();
app.MapWebhookEndpoints();
app.MapAuthEndpoints();
app.MapAccountEndpoints();
app.MapTrackingEndpoints();
app.MapAdminEndpoints();
app.MapAdminProductEndpoints();
app.MapAdminAnalyticsEndpoints();
app.MapGiftingLeadEndpoints();

app.Run();

/// <summary>Exposed so integration tests can spin the API up in-process.</summary>
public partial class Program;
