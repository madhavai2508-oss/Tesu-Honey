using Tesu.Infrastructure.Configuration;
using Xunit;

namespace Tesu.Tests;

public class DotEnvTests
{
    [Fact]
    public void Reads_key_value_lines_and_skips_blanks_comments_and_junk()
    {
        var v = DotEnv.Parse(["# a comment", "", "   ", "TESU_A=1", "no equals sign", "=novalue", "export TESU_B=2"]);
        Assert.Equal(2, v.Count);
        Assert.Equal("1", v["TESU_A"]);
        Assert.Equal("2", v["TESU_B"]);
    }

    [Fact]
    public void A_value_is_everything_after_the_first_equals_sign_so_secrets_survive_intact()
    {
        var v = DotEnv.Parse([
            "TESU_Database__ConnectionString=Server=1.2.3.4,1433;Database=Shop;Password=p#ss$word=;",
            "TESU_S3__SecretAccessKey=ab/cd+ef",
        ]);
        Assert.Equal("Server=1.2.3.4,1433;Database=Shop;Password=p#ss$word=;", v["TESU_Database__ConnectionString"]);
        Assert.Equal("ab/cd+ef", v["TESU_S3__SecretAccessKey"]);
    }

    [Theory]
    [InlineData("TESU_X=\"quoted value\"", "quoted value")]
    [InlineData("TESU_X='single'", "single")]
    [InlineData("TESU_X=  padded  ", "padded")]
    [InlineData("TESU_X=\"unbalanced", "\"unbalanced")]
    [InlineData("TESU_X=", "")]
    public void Trims_the_value_and_removes_one_pair_of_matching_quotes(string line, string expected) =>
        Assert.Equal(expected, DotEnv.Parse([line])["TESU_X"]);

    [Fact]
    public void Ignores_a_byte_order_mark_on_the_first_line() =>
        Assert.Equal("1", DotEnv.Parse(["﻿TESU_A=1"])["TESU_A"]);

    [Fact]
    public void Loads_the_file_from_a_parent_folder_and_never_overrides_a_real_environment_variable()
    {
        var root = Directory.CreateTempSubdirectory("dotenv-test").FullName;
        var child = Directory.CreateDirectory(Path.Combine(root, "src", "Api")).FullName;
        File.WriteAllLines(Path.Combine(root, ".env"), ["TESU_DOTENV_TEST_NEW=from-file", "TESU_DOTENV_TEST_SET=from-file"]);
        Environment.SetEnvironmentVariable("TESU_DOTENV_TEST_SET", "real");
        try
        {
            Assert.Equal(Path.Combine(root, ".env"), DotEnv.Load(child));
            Assert.Equal("from-file", Environment.GetEnvironmentVariable("TESU_DOTENV_TEST_NEW"));
            Assert.Equal("real", Environment.GetEnvironmentVariable("TESU_DOTENV_TEST_SET"));
            Assert.Null(DotEnv.Load(Directory.CreateTempSubdirectory("dotenv-none").FullName, levelsUp: 0));
        }
        finally
        {
            Environment.SetEnvironmentVariable("TESU_DOTENV_TEST_NEW", null);
            Environment.SetEnvironmentVariable("TESU_DOTENV_TEST_SET", null);
            Directory.Delete(root, true);
        }
    }
}
