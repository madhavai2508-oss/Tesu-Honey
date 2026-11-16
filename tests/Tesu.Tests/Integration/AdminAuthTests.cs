using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;
using Tesu.Infrastructure.Data;
using Tesu.Infrastructure.Security;

namespace Tesu.Tests.Integration;

/// <summary>
/// Admin sign-in aur token rotation.
///
/// Ye tests isliye hain kyunki refresh endpoint pehle likhna hi bhool gaya
/// tha — admin portal use call karta tha aur 404 milta tha, matlab har 15
/// minute mein admin logout ho jaata. Repository chal rahi thi, sirf endpoint
/// nahi tha; isliye ab dono taraf ka behaviour pinned hai.
/// </summary>
[Collection("Database")]
public sealed class AdminAuthTests(DatabaseFixture fixture)
{
    private AdminAuthRepository Repo => new(fixture.Db);

    private static TokenHasher Hasher => new(Options.Create(new SecurityOptions
    {
        OtpPepper = "test-pepper-value-for-integration-tests",
    }));

    private async Task<int> CreateAdminAsync(string role = "Owner")
    {
        var hasher = new AdminPasswordHasher();

        return await Repo.CreateAsync(
            email: $"admin-{Guid.NewGuid():N}@tesuhoney.com",
            name: "Test Admin",
            passwordHash: hasher.Hash("a-long-enough-password"),
            role: role,
            mustChangePassword: false);
    }

    [SkippableFact]
    public void Sahi_password_verify_hota_hai()
    {
        // Ye test database ko chhuta hi nahi — sirf hashing check karta hai,
        // isliye na async hai na fixture ka intezaar karta hai
        var hasher = new AdminPasswordHasher();
        var hash = hasher.Hash("a-long-enough-password");

        Assert.NotEqual(Microsoft.AspNetCore.Identity.PasswordVerificationResult.Failed,
            hasher.Verify(hash, "a-long-enough-password"));

        Assert.Equal(Microsoft.AspNetCore.Identity.PasswordVerificationResult.Failed,
            hasher.Verify(hash, "wrong-password"));
    }

    [SkippableFact]
    public async Task Password_kabhi_plaintext_mein_save_nahi_hota()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await CreateAdminAsync();

        var stored = await fixture.QuerySingleAsync<string>(
            "SELECT PasswordHash FROM dbo.AdminUsers WHERE AdminUserId = @id;", new { id });

        Assert.DoesNotContain("a-long-enough-password", stored, StringComparison.Ordinal);
        // PBKDF2 hash base64 mein aata hai aur lamba hota hai
        Assert.True(stored.Length > 40);
    }

    [SkippableFact]
    public async Task Refresh_token_har_istemaal_pe_badalta_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var adminId = await CreateAdminAsync();
        var hasher = Hasher;
        var expires = DateTime.UtcNow.AddDays(30);

        var first = TokenHasher.NewRefreshToken();
        await Repo.StoreRefreshTokenAsync(adminId, hasher.HashToken(first), expires, null, null);

        var second = TokenHasher.NewRefreshToken();
        var owner = await Repo.ConsumeRefreshTokenAsync(
            hasher.HashToken(first), hasher.HashToken(second), expires);

        Assert.Equal(adminId, owner);

        // Naya token chalta hai
        var third = TokenHasher.NewRefreshToken();
        Assert.Equal(adminId, await Repo.ConsumeRefreshTokenAsync(
            hasher.HashToken(second), hasher.HashToken(third), expires));
    }

    [SkippableFact]
    public async Task Purana_refresh_token_dobara_nahi_chalta()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var adminId = await CreateAdminAsync();
        var hasher = Hasher;
        var expires = DateTime.UtcNow.AddDays(30);

        var first = TokenHasher.NewRefreshToken();
        await Repo.StoreRefreshTokenAsync(adminId, hasher.HashToken(first), expires, null, null);

        var second = TokenHasher.NewRefreshToken();
        await Repo.ConsumeRefreshTokenAsync(hasher.HashToken(first), hasher.HashToken(second), expires);

        // Chura hua purana token — reject hona chahiye
        var replay = await Repo.ConsumeRefreshTokenAsync(
            hasher.HashToken(first), hasher.HashToken(TokenHasher.NewRefreshToken()), expires);

        Assert.Null(replay);
    }

    [SkippableFact]
    public async Task Expire_ho_chuka_token_nahi_chalta()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var adminId = await CreateAdminAsync();
        var hasher = Hasher;

        var token = TokenHasher.NewRefreshToken();
        // Kal hi expire ho gaya tha
        await Repo.StoreRefreshTokenAsync(
            adminId, hasher.HashToken(token), DateTime.UtcNow.AddDays(-1), null, null);

        var result = await Repo.ConsumeRefreshTokenAsync(
            hasher.HashToken(token), hasher.HashToken(TokenHasher.NewRefreshToken()),
            DateTime.UtcNow.AddDays(30));

        Assert.Null(result);
    }

    [SkippableFact]
    public async Task Refresh_token_hashed_hi_save_hota_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var adminId = await CreateAdminAsync();
        var hasher = Hasher;
        var token = TokenHasher.NewRefreshToken();

        await Repo.StoreRefreshTokenAsync(
            adminId, hasher.HashToken(token), DateTime.UtcNow.AddDays(30), null, null);

        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.OpenAsync();

        // Plaintext token database mein kahin nahi hona chahiye
        var plaintextRows = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM dbo.AdminRefreshTokens WHERE CAST(TokenHash AS VARCHAR(200)) = @token;",
            new { token });

        Assert.Equal(0, plaintextRows);
    }

    [SkippableFact]
    public async Task Galat_password_pe_account_lock_ho_jaata_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var adminId = await CreateAdminAsync();

        // Chaar baar galti — abhi lock nahi
        for (var i = 0; i < 4; i++)
        {
            await Repo.RecordLoginFailureAsync(adminId, null);
        }

        var lockUntil = DateTime.UtcNow.AddMinutes(15);
        var count = await Repo.RecordLoginFailureAsync(adminId, lockUntil);

        Assert.Equal(5, count);

        var account = await Repo.FindByIdAsync(adminId);
        Assert.NotNull(account!.LockedUntil);

        // Sahi login pe counter reset ho jaata hai
        await Repo.RecordLoginSuccessAsync(adminId);
        var after = await Repo.FindByIdAsync(adminId);

        Assert.Equal(0, after!.FailedLoginCount);
        Assert.Null(after.LockedUntil);
    }
}
