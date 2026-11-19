using System.Reflection;
using DbUp;
using DbUp.Engine;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Tesu.Infrastructure.Configuration;
using Tesu.Infrastructure.Security;
using Tesu.Migrator;

/*
    Schema deployment.

        dotnet run --project src/Tesu.Migrator                  apply pending migrations
        dotnet run --project src/Tesu.Migrator -- --seed-admin  create the first Owner account
        dotnet run --project src/Tesu.Migrator -- --seed-demo-orders   sample orders for admin work
        dotnet run --project src/Tesu.Migrator -- --coupon --Coupon:Code=X --Coupon:Type=Percent --Coupon:Value=100
        dotnet run --project src/Tesu.Migrator -- --backfill-invoices [--dry-run]  bills for orders paid before invoicing existed
        dotnet run --project src/Tesu.Migrator -- --reset-all-orders --Confirm=DELETE-ALL-ORDERS   wipe ALL orders, numbering back to 0001

    Migrations are embedded SQL scripts applied in filename order and recorded in
    dbo.SchemaVersions, so this is safe to run on every deploy — already-applied
    scripts are skipped.
*/

var seedAdmin = args.Contains("--seed-admin");
var seedDemoOrders = args.Contains("--seed-demo-orders");
var resetDemoOrders = args.Contains("--reset-demo-orders");
var resetAllOrders = args.Contains("--reset-all-orders");
var upsertCoupon = args.Contains("--coupon");
var backfillInvoices = args.Contains("--backfill-invoices");
var dryRun = args.Contains("--dry-run");
var allowWeakPassword = args.Contains("--allow-weak-password");
var noForceChange = args.Contains("--no-force-change");
var resetPassword = args.Contains("--reset-password");

// The command-line provider expects --key=value pairs. Bare flags like
// --seed-admin would otherwise be treated as a key and swallow the argument after
// them, so they are handled here and kept out of the configuration binding.
string[] bareFlags =
[
    "--seed-admin", "--allow-weak-password", "--no-force-change", "--reset-password",
    "--seed-demo-orders", "--reset-demo-orders", "--reset-all-orders", "--coupon",
    "--backfill-invoices", "--dry-run",
];

var configArgs = args.Where(a => !bareFlags.Contains(a)).ToArray();

// The same .env the API reads (backend/.env), so these commands need no connection string typed in.
var dotEnvFile = DotEnv.Load(Directory.GetCurrentDirectory());

var configuration = new ConfigurationBuilder()
    .SetBasePath(Directory.GetCurrentDirectory())
    .AddJsonFile("appsettings.json", optional: true)
    .AddJsonFile("appsettings.Development.json", optional: true)
    .AddEnvironmentVariables("TESU_")
    .AddCommandLine(configArgs)
    .Build();

var connectionString = configuration["Database:ConnectionString"];
if (string.IsNullOrWhiteSpace(connectionString))
{
    Console.Error.WriteLine(
        "Database:ConnectionString is not set.\n" +
        "Set TESU_Database__ConnectionString, or pass --Database:ConnectionString=\"...\".");
    return 1;
}

// Say which database this run is about to touch (server and name only), before it touches anything.
{
    var target = new SqlConnectionStringBuilder(connectionString);
    Console.WriteLine($"Target database: {target.DataSource} / {target.InitialCatalog}  (settings from {dotEnvFile ?? "environment / appsettings"})");
}

if (upsertCoupon)
{
    // Coupons are commercial decisions, not schema — see Coupons.cs for why this
    // is a command rather than a migration.
    return await Coupons.UpsertAsync(
        connectionString,
        configuration["Coupon:Code"] ?? "",
        configuration["Coupon:Type"] ?? "Percent",
        decimal.TryParse(configuration["Coupon:Value"], out var couponValue) ? couponValue : 0m,
        configuration["Coupon:Description"],
        int.TryParse(configuration["Coupon:MaxRedemptions"], out var maxRedemptions) ? maxRedemptions : null,
        int.TryParse(configuration["Coupon:MaxPerCustomer"], out var maxPerCustomer) ? maxPerCustomer : null);
}

if (backfillInvoices)
{
    // Bills for supplies that already happened. Idempotent, and --dry-run shows
    // exactly which orders would get a number before any is spent.
    return await BackfillInvoices.RunAsync(connectionString, dryRun);
}

if (resetAllOrders)
{
    // Every order, not just demo ones — refuses without the confirm word.
    return await ResetAllOrders.RunAsync(connectionString, configuration["Confirm"]);
}

if (resetDemoOrders)
{
    // Clears only rows tagged as demo data; real orders are never matched.
    return await DemoOrders.ResetAsync(connectionString);
}

if (seedDemoOrders)
{
    // Sample orders for working on the admin portal. Inserts only, and it
    // refuses to run twice — see DemoOrders for the full set of guarantees.
    return await DemoOrders.SeedAsync(connectionString);
}

if (seedAdmin)
{
    return await SeedAdminAsync(
        connectionString,
        configuration,
        allowWeakPassword,
        forceChange: !noForceChange,
        resetPassword);
}

Console.WriteLine("Ensuring database exists...");
EnsureDatabase.For.SqlDatabase(connectionString);

var upgrader = DeployChanges.To
    .SqlDatabase(connectionString)
    .WithScriptsEmbeddedInAssembly(Assembly.GetExecutingAssembly())
    .WithTransactionPerScript()   // a failing script rolls back on its own, not the whole run
    .LogToConsole()
    .Build();

if (!upgrader.IsUpgradeRequired())
{
    Console.WriteLine("Database is already up to date.");
    return 0;
}

Console.WriteLine("Applying migrations...");
DatabaseUpgradeResult result = upgrader.PerformUpgrade();

if (!result.Successful)
{
    Console.Error.WriteLine($"Migration failed: {result.Error}");
    return 1;
}

Console.WriteLine("Database upgrade complete.");
return 0;

/*
    Creates (or resets) an admin account.

    Password kabhi code ya migration script mein nahi likha jaata — configuration
    se aata hai. Default 12 character maangta hai aur pehle login pe badalne ko
    kehta hai, taaki seeded credential ek hi baar kaam aaye.

    Do flags se ye default badla jaa sakta hai:

      --allow-weak-password   12 character wala check hata deta hai
      --no-force-change       pehle login pe password badalne ko nahi kehta
      --reset-password        account pehle se hai to uska password badal deta hai

    Ye flags JAAN-BUJH KE explicit hain. Command padhne wale ko turant dikhna
    chahiye ki kaunsi suraksha chhodi gayi hai — chupke se default dheela karne
    se ye baat kahin kho jaati.
*/
static async Task<int> SeedAdminAsync(
    string connectionString, IConfiguration configuration,
    bool allowWeakPassword, bool forceChange, bool resetPassword)
{
    var email = configuration["Admin:Email"];
    var name = configuration["Admin:Name"] ?? "Owner";
    var password = configuration["Admin:Password"];

    if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
    {
        Console.Error.WriteLine(
            "Admin seeding needs both Admin:Email and Admin:Password.\n" +
            "Example:\n" +
            "  dotnet run --project src/Tesu.Migrator -- --seed-admin \\\n" +
            "    --Admin:Email=you@tesuhoney.com --Admin:Password='<a long random one>'");
        return 1;
    }

    const int MinLength = 12;

    if (password.Length < MinLength && !allowWeakPassword)
    {
        Console.Error.WriteLine(
            $"Admin:Password must be at least {MinLength} characters.\n" +
            "Chhota password chahiye to --allow-weak-password lagao.");
        return 1;
    }

    if (password.Length < MinLength)
    {
        Console.WriteLine(
            $"WARNING: '{email}' ka password sirf {password.Length} character ka hai. " +
            "Ye admin portal prices, stock, orders aur refunds control karta hai — " +
            "public server pe aisa password guess kiya jaa sakta hai.");
    }

    var normalisedEmail = email.Trim().ToLowerInvariant();

    await using var conn = new SqlConnection(connectionString);
    await conn.OpenAsync();

    bool exists;
    await using (var check = new SqlCommand(
        "SELECT COUNT(*) FROM dbo.AdminUsers WHERE Email = @email;", conn))
    {
        check.Parameters.AddWithValue("@email", normalisedEmail);
        exists = (int)(await check.ExecuteScalarAsync() ?? 0) > 0;
    }

    var hasher = new AdminPasswordHasher();
    var hash = hasher.Hash(password);

    if (exists)
    {
        if (!resetPassword)
        {
            Console.WriteLine(
                $"Admin {email} already exists — nothing to do. " +
                "Password badalna hai to --reset-password lagao.");
            return 0;
        }

        // Lockout bhi saaf kar dete hain, warna purani failed attempts se
        // naya password bhi block ho sakta hai
        await using var update = new SqlCommand("""
            UPDATE dbo.AdminUsers
            SET    PasswordHash       = @hash,
                   PasswordPlain      = @plain,
                   MustChangePassword = @mustChange,
                   FailedLoginCount   = 0,
                   LockedUntil        = NULL,
                   IsActive           = 1,
                   UpdatedAt          = SYSUTCDATETIME()
            WHERE  Email = @email;
            """, conn);

        update.Parameters.AddWithValue("@email", normalisedEmail);
        update.Parameters.AddWithValue("@hash", hash);
        update.Parameters.AddWithValue("@plain", password);
        update.Parameters.AddWithValue("@mustChange", forceChange);

        await update.ExecuteNonQueryAsync();

        Console.WriteLine($"Reset password for {email}." +
            (forceChange ? " Pehle sign-in pe badalna padega." : ""));
        return 0;
    }

    await using var insert = new SqlCommand("""
        INSERT INTO dbo.AdminUsers (Email, Name, PasswordHash, PasswordPlain, Role, MustChangePassword)
        VALUES (@email, @name, @hash, @plain, 'Owner', @mustChange);
        """, conn);

    insert.Parameters.AddWithValue("@email", normalisedEmail);
    insert.Parameters.AddWithValue("@name", name);
    insert.Parameters.AddWithValue("@hash", hash);
    insert.Parameters.AddWithValue("@plain", password);
    insert.Parameters.AddWithValue("@mustChange", forceChange);

    await insert.ExecuteNonQueryAsync();

    Console.WriteLine($"Created Owner account {email}." +
        (forceChange ? " You must change this password at first sign-in." : ""));
    return 0;
}
