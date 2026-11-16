namespace Tesu.Migrator;

/// <summary>
/// Marker type. Integration tests use <c>typeof(MigrationScripts).Assembly</c> to
/// find the embedded SQL scripts, so a test database is built from exactly the same
/// migrations that ship to production — never from a hand-maintained copy that can
/// drift.
/// </summary>
public sealed class MigrationScripts;
