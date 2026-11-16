using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// Erases the personal details of corporate gifting leads once they are older than
/// <c>gifting.retention_months</c> (24 by default; 0 switches it off).
///
/// A lead is personal data collected for one purpose: planning a gift order. Two
/// seasons on, it has done that job, and keeping a stranger's phone number beyond
/// it is a liability rather than an asset. What erasure keeps — quantities, recipient
/// groups, routes, outcomes — is exactly what next year's planning needs.
///
/// Runs a few minutes after start-up, then twice a day. Idempotent: an erased lead is
/// never touched again, so overlapping instances cost a query, not a double erasure.
/// </summary>
public sealed class GiftingLeadRetention(
    IGiftingLeadRepository leads,
    ISettingsRepository settings,
    TimeProvider clock,
    ILogger<GiftingLeadRetention> log) : BackgroundService
{
    private static readonly TimeSpan FirstRun = TimeSpan.FromMinutes(3);
    private static readonly TimeSpan Interval = TimeSpan.FromHours(12);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(FirstRun, clock, stoppingToken);

            while (!stoppingToken.IsCancellationRequested)
            {
                await RunOnceAsync(stoppingToken);
                await Task.Delay(Interval, clock, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Shutting down.
        }
    }

    /// <summary>One pass. Public so it can be exercised without waiting for the timer.</summary>
    public async Task<int> RunOnceAsync(CancellationToken ct)
    {
        try
        {
            var config = await settings.GetAllAsync(ct);
            var months = int.TryParse(config.GetValueOrDefault("gifting.retention_months", "24"), out var m) ? m : 24;
            if (months <= 0) return 0;

            var cutoff = clock.GetUtcNow().UtcDateTime.AddMonths(-months);
            var erased = await leads.EraseReceivedBeforeAsync(cutoff, "retention", ct);

            if (erased > 0)
            {
                log.LogInformation("Erased {Count} gifting lead(s) received before {Cutoff:yyyy-MM-dd}", erased, cutoff);
            }

            return erased;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // A failed pass must not stop the host; the next one tries again.
            log.LogError(ex, "Gifting lead retention pass failed");
            return 0;
        }
    }
}
