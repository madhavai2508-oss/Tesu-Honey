namespace Tesu.Infrastructure.Configuration;

/// <summary>
/// Reads a <c>.env</c> file into the process environment, so the API and the Migrator start with the same
/// settings wherever they run: a laptop (<c>dotnet run</c>) or the server (the file sits next to the published
/// Tesu.Api.dll, copied there by <c>dotnet publish</c>).
///
/// The file is plain <c>KEY=value</c> lines. Keys use the <c>TESU_</c> prefix and <c>__</c> for nesting, exactly
/// like real environment variables (<c>TESU_Database__ConnectionString</c>), because that is what they become.
/// Real environment variables win over the file, so a server that sets one explicitly is never overridden.
///
/// Rules, kept deliberately small: blank lines and lines starting with # are skipped; an optional leading
/// "export " is ignored; the value is everything after the first "=", trimmed, with one pair of surrounding
/// quotes removed. No inline comments and no ${expansion}: secrets may contain # and $.
/// </summary>
public static class DotEnv
{
    public const string FileName = ".env";

    public static IReadOnlyDictionary<string, string> Parse(IEnumerable<string> lines)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var raw in lines)
        {
            var line = raw.Trim().TrimStart('﻿');
            if (line.Length == 0 || line[0] == '#') continue;
            if (line.StartsWith("export ", StringComparison.Ordinal)) line = line[7..].TrimStart();

            var eq = line.IndexOf('=');
            if (eq <= 0) continue;

            var key = line[..eq].Trim();
            var value = line[(eq + 1)..].Trim();
            if (value.Length >= 2 && (value[0] == '"' || value[0] == '\'') && value[^1] == value[0])
                value = value[1..^1];

            values[key] = value;
        }
        return values;
    }

    /// <summary>
    /// Finds <c>.env</c> in <paramref name="startDirectory"/> or up to <paramref name="levelsUp"/> folders above it
    /// (so running from backend/src/Tesu.Api finds backend/.env) and loads it. Returns the file it used, or null.
    /// </summary>
    public static string? Load(string startDirectory, int levelsUp = 4)
    {
        var dir = new DirectoryInfo(startDirectory);
        for (var i = 0; i <= levelsUp && dir is not null; i++, dir = dir.Parent)
        {
            var path = Path.Combine(dir.FullName, FileName);
            if (!File.Exists(path)) continue;

            foreach (var (key, value) in Parse(File.ReadAllLines(path)))
                if (Environment.GetEnvironmentVariable(key) is null)
                    Environment.SetEnvironmentVariable(key, value);
            return path;
        }
        return null;
    }
}
