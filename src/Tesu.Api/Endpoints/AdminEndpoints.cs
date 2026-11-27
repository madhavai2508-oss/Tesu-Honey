using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;
using Tesu.Infrastructure.Security;

namespace Tesu.Api.Endpoints;

public sealed record AdminLoginBody(string Email, string Password);
public sealed record ChangePasswordBody(string CurrentPassword, string NewPassword);
public sealed record StatusChangeBody(string Status, string? Note)
{
    /// <summary>
    /// Why, for a cancellation or a refund. Kept apart from <see cref="Note"/>:
    /// the note is running commentary on the timeline, the reason is the one line
    /// that has to survive onto a credit note or into a dispute.
    /// </summary>
    public string? Reason { get; init; }
}

public sealed record NotesBody(string? Notes);

/// <summary>
/// Undoing the last status move. The order number has to be typed back, which is
/// what stops a revert from being one stray click on the wrong row.
/// </summary>
public sealed record RevertBody(string Confirm, string? Reason);

/// <summary>Ids plus a target status. Used to work a batch of orders in one pass.</summary>
public sealed record BulkStatusBody(long[] OrderIds, string Status);
public sealed record StockAdjustBody(int QtyDelta, string Reason, string? Note);
public sealed record SettingBody(string Value);

/// <summary>
/// Admin portal API. Consumed by the /admin route group in the Next.js app.
/// </summary>
public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        MapAuth(app);
        MapOrders(app);
        MapCatalog(app);
        MapSettings(app);
    }

    private static void MapAuth(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/auth").WithTags("Admin auth");

        group.MapPost("/login", async (
            AdminLoginBody body,
            IAdminAuthRepository repo,
            AdminPasswordHasher hasher,
            JwtTokenService jwt,
            TokenHasher tokens,
            IOptions<SecurityOptions> options,
            TimeProvider clock,
            HttpContext http,
            CancellationToken ct) =>
        {
            var settings = options.Value;
            var now = clock.GetUtcNow().UtcDateTime;
            var account = await repo.FindByEmailAsync(body.Email ?? string.Empty, ct);

            // One message for every failure mode. Saying "no such user" versus "wrong
            // password" would let anyone enumerate valid admin addresses.
            const string GenericFailure = "Email or password is incorrect.";

            if (account is null || !account.IsActive)
            {
                return Results.Problem(GenericFailure, statusCode: StatusCodes.Status401Unauthorized);
            }

            if (account.LockedUntil is { } locked && locked > now)
            {
                return Results.Problem(
                    "This account is temporarily locked after too many failed attempts.",
                    statusCode: StatusCodes.Status423Locked);
            }

            var verification = hasher.Verify(account.PasswordHash, body.Password ?? string.Empty);

            if (verification == PasswordVerificationResult.Failed)
            {
                var failures = account.FailedLoginCount + 1;
                var lockUntil = failures >= settings.AdminMaxFailedLogins
                    ? now.AddMinutes(settings.AdminLockoutMinutes)
                    : (DateTime?)null;

                await repo.RecordLoginFailureAsync(account.AdminUserId, lockUntil, ct);
                return Results.Problem(GenericFailure, statusCode: StatusCodes.Status401Unauthorized);
            }

            await repo.RecordLoginSuccessAsync(account.AdminUserId, ct);

            var issued = jwt.IssueForAdmin(
                account.AdminUserId, account.PublicId, account.Email, account.Role, clock);

            await repo.StoreRefreshTokenAsync(
                account.AdminUserId,
                tokens.HashToken(issued.RefreshToken),
                now.AddDays(settings.RefreshTokenDays),
                http.Request.Headers.UserAgent.ToString(),
                http.Connection.RemoteIpAddress?.ToString(),
                ct);

            return Results.Ok(new
            {
                accessToken = issued.AccessToken,
                refreshToken = issued.RefreshToken,
                expiresAt = issued.AccessExpiresUtc,
                user = new { account.Email, account.Name, account.Role },
                // The seeded account must change its password before doing anything else.
                mustChangePassword = account.MustChangePassword
            });
        })
        .RequireRateLimiting("admin-login")
        .WithSummary("Admin sign-in.");

        /*
            Access token 15 minute chalta hai. Uske baad admin portal isse
            chupchaap naya token le leta hai, taaki kaam ke beech mein logout
            na ho.

            Refresh token har istemaal pe BADAL jaata hai (rotation): purana
            revoke ho jaata hai aur naya milta hai. Isliye agar koi purana
            token chura ke dobara use kare, wo pehle hi mar chuka hota hai.
        */
        group.MapPost("/refresh", async (
            RefreshBody body,
            IAdminAuthRepository repo,
            JwtTokenService jwt,
            TokenHasher tokens,
            IOptions<SecurityOptions> options,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(body.RefreshToken))
            {
                return Results.Problem("Refresh token missing.", statusCode: StatusCodes.Status401Unauthorized);
            }

            var now = clock.GetUtcNow().UtcDateTime;
            var replacement = TokenHasher.NewRefreshToken();

            var adminUserId = await repo.ConsumeRefreshTokenAsync(
                tokens.HashToken(body.RefreshToken),
                tokens.HashToken(replacement),
                now.AddDays(options.Value.RefreshTokenDays),
                ct);

            if (adminUserId is null)
            {
                // Unknown, expire ho chuka, ya pehle hi use ho chuka
                return Results.Problem("Session expired. Please sign in again.",
                    statusCode: StatusCodes.Status401Unauthorized);
            }

            var account = await repo.FindByIdAsync(adminUserId.Value, ct);
            if (account is null || !account.IsActive)
            {
                // Account band ho gaya — purana refresh token kaam nahi karega
                return Results.Problem("This account can no longer sign in.",
                    statusCode: StatusCodes.Status401Unauthorized);
            }

            var issued = jwt.IssueForAdmin(
                account.AdminUserId, account.PublicId, account.Email, account.Role, clock);

            return Results.Ok(new
            {
                issued.AccessToken,
                // Rotated token — client ko purana bhool jaana chahiye
                RefreshToken = replacement,
                ExpiresAt = issued.AccessExpiresUtc,
                user = new { account.Email, account.Name, account.Role }
            });
        })
        .WithSummary("Rotates an admin refresh token and issues a fresh access token.");

        group.MapPost("/change-password", async (
            ChangePasswordBody body,
            ClaimsPrincipal user,
            IAdminAuthRepository repo,
            AdminPasswordHasher hasher,
            HttpContext http,
            CancellationToken ct) =>
        {
            if (!int.TryParse(user.FindFirst("aid")?.Value, out var adminId)) return Results.Unauthorized();

            var account = await repo.FindByIdAsync(adminId, ct);
            if (account is null) return Results.Unauthorized();

            if (hasher.Verify(account.PasswordHash, body.CurrentPassword ?? string.Empty)
                == PasswordVerificationResult.Failed)
            {
                return Results.Problem("Your current password is incorrect.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if ((body.NewPassword?.Length ?? 0) < 12)
            {
                return Results.Problem("Choose a password of at least 12 characters.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            await repo.UpdatePasswordAsync(adminId, hasher.Hash(body.NewPassword!), body.NewPassword!, ct);
            await repo.WriteAuditAsync(adminId, account.Email, "Admin.PasswordChanged", "AdminUser",
                adminId.ToString(), null, null, http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new { ok = true });
        })
        .RequireAuthorization("Admin")
        .WithSummary("Changes the signed-in admin's password.");
    }

    private static void MapOrders(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/orders")
            .WithTags("Admin orders")
            .RequireAuthorization("Admin");

        group.MapGet("/", async (
            string? search, string? status, int page, int pageSize,
            string? sortBy, bool? sortDesc,
            IOrderRepository orders, CancellationToken ct) =>
        {
            OrderStatus? parsed = Enum.TryParse<OrderStatus>(status, true, out var s) ? s : null;

            var result = await orders.SearchAsync(new OrderSearchQuery
            {
                Search = search,
                Status = parsed,
                Page = page <= 0 ? 1 : page,
                PageSize = pageSize <= 0 ? 25 : pageSize,
                SortBy = sortBy,
                SortDescending = sortDesc ?? true
            }, ct);

            /*
                Each row carries the moves it is allowed to make.

                The list is where most orders get worked — opening a page to press
                one button is the slow path. Sending the legal moves per row lets
                the table offer them inline, while the rules themselves stay here on
                the server, computed from the same OrderStatusRules the detail page
                and the bulk endpoint use. The alternative — teaching the browser
                the transition map — would be a second copy of the rules, free to
                drift from the first.
            */
            return Results.Ok(new
            {
                result.Page,
                result.PageSize,
                result.TotalCount,
                result.TotalPages,
                Items = result.Items.Select(o => new
                {
                    o.OrderId,
                    o.PublicId,
                    o.OrderNumber,
                    o.Status,
                    o.CustomerName,
                    o.Email,
                    o.Phone,
                    o.ShipCity,
                    o.GrandTotal,
                    o.ItemCount,
                    o.PlacedAt,
                    o.PaidAt,
                    AllowedNextStatuses = Enum.TryParse<OrderStatus>(o.Status, true, out var current)
                        ? OrderStatusRules.NextStatuses(current, o.PaidAt).Select(x => x.ToString()).ToArray()
                        : [],

                    // The same status read two ways, because a list is scanned with
                    // two questions in mind: has the money arrived, and has the
                    // parcel gone. Derived, never stored — see OrderFacets.
                    PaymentState = Enum.TryParse<OrderStatus>(o.Status, true, out var forPayment)
                        ? OrderFacets.PaymentOf(forPayment, o.PaidAt)
                        : o.Status,
                    FulfilmentState = Enum.TryParse<OrderStatus>(o.Status, true, out var forGoods)
                        ? OrderFacets.FulfilmentOf(forGoods)
                        : o.Status
                })
            });
        })
        .WithSummary("Searches and pages the order book.");

        group.MapGet("/{orderId:long}", async (
            long orderId, IOrderRepository orders, IOrderDeskRepository desk, CancellationToken ct) =>
        {
            var order = await orders.GetByIdAsync(orderId, ct);
            if (order is null) return Results.NotFound();

            return Results.Ok(new
            {
                order.OrderId,
                order.OrderNumber,
                id = order.PublicId,
                status = order.Status.ToString(),
                // Tells the UI which buttons to render, instead of hardcoding the
                // workflow in two places.
                allowedNextStatuses = OrderStatusRules.NextStatuses(order.Status, order.PaidAt).Select(x => x.ToString()),
                customer = new { order.CustomerName, order.Email, order.Phone },
                shipTo = new
                {
                    order.ShipAddressLine, order.ShipCity,
                    order.ShipStateCode, order.ShipPincode
                },
                money = new
                {
                    order.ItemsSubtotal, order.ShippingCharge,
                    order.DiscountAmount, order.GrandTotal
                },
                gst = new
                {
                    order.PlaceOfSupplyCode, order.IsInterState, order.TaxableValue,
                    order.CgstAmount, order.SgstAmount, order.IgstAmount, order.TotalTaxAmount
                },
                lines = order.Lines,
                // The three things the portal could never see, though the tables
                // have recorded them since the first migration.
                timeline = await desk.GetTimelineAsync(orderId, ct),
                payment = await desk.GetPaymentAsync(orderId, ct),
                shipment = await desk.GetShipmentAsync(orderId, ct),
                order.CancelReason,
                order.PlacedAt,
                order.PaidAt,
                order.AdminNotes
            });
        })
        .WithSummary("Full order detail.");

        group.MapPost("/{orderId:long}/status", async (
            long orderId,
            StatusChangeBody body,
            ClaimsPrincipal user,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            IInventoryRepository inventory,
            IAdminAuthRepository audit,
            PaymentConfirmationService confirmation,
            HttpContext http,
            CancellationToken ct) =>
        {
            if (!Enum.TryParse<OrderStatus>(body.Status, true, out var target))
            {
                return Results.Problem($"'{body.Status}' is not a known status.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            var order = await orders.GetByIdAsync(orderId, ct);
            if (order is null) return Results.NotFound();

            if (!OrderStatusRules.CanTransition(order.Status, target, order.PaidAt))
            {
                return Results.Problem(
                    target == OrderStatus.Refunded && order.PaidAt is null
                        ? "Nothing was paid on this order, so there is nothing to refund."
                        : $"An order cannot go from {order.Status} to {target}.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var actor = user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";
            var moved = await orders.TransitionStatusAsync(
                orderId, order.Status, target, actor, body.Note, ct);

            if (!moved)
            {
                // Someone else changed it between our read and our write.
                return Results.Problem("That order was updated by someone else. Reload and try again.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            // Cancelling, or refunding, before dispatch puts the jars back on the shelf.
            if (OrderStatusRules.PutsStockBack(order.Status, target))
            {
                await inventory.ReleaseReservationAsync(orderId, target.ToString(), ct);
            }

            // A cancellation or a refund needs a reason on the order itself. The
            // timeline note is commentary; this is the line that has to survive
            // onto a credit note or into a dispute months later.
            if (target is OrderStatus.Cancelled or OrderStatus.Refunded
                && !string.IsNullOrWhiteSpace(body.Reason))
            {
                await desk.SaveCancelReasonAsync(orderId, body.Reason, ct);
            }

            /*
                Delivering a cash-on-delivery order is the moment the money arrives.

                It is banked here rather than on a separate "mark as paid" button
                because it is not a separate act: the courier handed over the parcel
                and took the cash in one motion, and asking someone to remember a
                second click is asking for a ledger that drifts from reality.

                The call itself is idempotent and ignores prepaid orders, so it is
                safe on every delivery regardless of how it was paid for.
            */
            if (target == OrderStatus.Delivered)
            {
                await confirmation.CollectCashAsync(orderId, actor, ct);
            }

            // Keep the parcel in step with the order.
            await desk.StampShipmentProgressAsync(orderId, target.ToString(), ct);

            int.TryParse(user.FindFirst("aid")?.Value, out var adminId);
            await audit.WriteAuditAsync(
                adminId == 0 ? null : adminId, actor, "Order.StatusChanged", "Order",
                orderId.ToString(), order.Status.ToString(), target.ToString(),
                http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new { ok = true, status = target.ToString() });
        })
        .WithSummary("Moves an order to the next status.");

        /*
            Working notes.

            The column has been on dbo.Orders from the start and the portal could
            only ever read it. Packing instructions, a phone call, "customer asked
            us to hold until Tuesday" — all of it had nowhere to live.
        */
        group.MapPut("/{orderId:long}/notes", async (
            long orderId,
            NotesBody body,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            CancellationToken ct) =>
        {
            var order = await orders.GetByIdAsync(orderId, ct);
            if (order is null) return Results.NotFound();

            await desk.SaveNotesAsync(orderId, body.Notes, ct);
            return Results.Ok(new { ok = true });
        })
        .RequireAuthorization("Admin")
        .WithSummary("Saves the admin's working notes on an order.");

        /*
            Put an order back where it was one move ago.

            This is the only place in the system that moves an order BACKWARDS,
            and it is deliberately awkward to reach. OrderStatusRules describes a
            one-way graph on purpose — an order that has shipped has shipped — so
            a revert is not a transition, it is an admission that the last one was
            a mistake. Four things guard it:

              1. The caller must type the order number back. A revert triggered by
                 a mis-click on the wrong row is the failure worth designing out.
              2. A reason is required, and lands in the timeline.
              3. Only Owner and Admin may do it; Staff work the queue forwards.
              4. The moves below are refused outright.

            IT ONLY EVER UNDOES FULFILMENT

            The status an order carries answers two questions at once — where the
            money is, and where the goods are (see OrderFacets). A revert may move
            the second and must never move the first. Money is not an opinion the
            admin holds about an order: it is what the gateway did, recorded in
            the Payments table, and no button here can make a captured payment
            uncaptured or an uncollected one paid.

            So the payment view is computed either side of the proposed move and
            the revert is refused outright if it would differ. That also means the
            fulfilment view has to actually change — undoing something that leaves
            the order exactly where it was is not an undo, and the timeline should
            not fill up with entries that did nothing.

            Cancelled and Refunded are exits, not steps, and are refused before
            any of that. Cancelling releases the reserved stock and putting the
            status back would not re-reserve it — the jars may already be sold.
            Reversing a refund would claim money came back that never did. Both
            need a fresh order instead.

            The shipment row is left exactly as it is. Reverting Shipped does not
            un-send a parcel; if the waybill was entered in error, it can be
            corrected on the dispatch panel, which is the honest way to say so.
        */
        group.MapPost("/{orderId:long}/revert", async (
            long orderId,
            RevertBody body,
            ClaimsPrincipal user,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            var order = await orders.GetByIdAsync(orderId, ct);
            if (order is null) return Results.NotFound();

            if (!string.Equals(body.Confirm?.Trim(), order.OrderNumber, StringComparison.OrdinalIgnoreCase))
            {
                return Results.Problem(
                    "Type the order number exactly to confirm the revert.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if (string.IsNullOrWhiteSpace(body.Reason))
            {
                return Results.Problem(
                    "A revert needs a reason — it will sit in the order's history.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if (order.Status is OrderStatus.Cancelled or OrderStatus.Refunded)
            {
                return Results.Problem(
                    $"A {order.Status.ToString().ToLowerInvariant()} order cannot be reverted. "
                    + "The stock and the money have already moved on. Place a fresh order instead.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var previous = await desk.GetPreviousStatusAsync(orderId, ct);
            if (previous is null || !Enum.TryParse<OrderStatus>(previous, true, out var target))
            {
                return Results.Problem(
                    "This order has not moved yet, so there is nothing to revert to.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            // Payment is the gateway's to state, not the admin's to undo.
            var paymentNow = OrderFacets.PaymentOf(order.Status, order.PaidAt);
            var paymentAfter = OrderFacets.PaymentOf(target, order.PaidAt);

            if (!string.Equals(paymentNow, paymentAfter, StringComparison.Ordinal))
            {
                return Results.Problem(
                    $"That would move the payment from {paymentNow} to {paymentAfter}. "
                    + "A revert only ever puts fulfilment back — whether the money arrived "
                    + "is the payment record's to say, not this button's.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            // And it has to actually put fulfilment back, or there is nothing to do.
            var fulfilmentNow = OrderFacets.FulfilmentOf(order.Status);
            var fulfilmentAfter = OrderFacets.FulfilmentOf(target);

            if (string.Equals(fulfilmentNow, fulfilmentAfter, StringComparison.Ordinal))
            {
                return Results.Problem(
                    $"The last change did not move fulfilment — it is {fulfilmentNow} either way, "
                    + "so there is nothing to put back.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var actor = user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";

            var moved = await orders.RevertStatusAsync(
                orderId, order.Status, target, actor,
                $"Reverted from {order.Status}: {body.Reason!.Trim()}", ct);

            if (!moved)
            {
                return Results.Problem("That order was updated by someone else. Reload and try again.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            int.TryParse(user.FindFirst("aid")?.Value, out var adminId);
            await audit.WriteAuditAsync(
                adminId == 0 ? null : adminId, actor, "Order.Reverted", "Order",
                orderId.ToString(), order.Status.ToString(), target.ToString(),
                http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new
            {
                ok = true,
                status = target.ToString(),
                from = order.Status.ToString(),
                fulfilment = fulfilmentAfter,
                fulfilmentFrom = fulfilmentNow
            });
        })
        .RequireAuthorization("AdminManage")
        .WithSummary("Puts an order's fulfilment back one step. Payment is never touched.");

        /*
            The tax invoice, for printing.

            A GET that can create something looks wrong, so it is worth saying why:
            the invoice is raised at payment and this only asks for it. The one case
            where it issues on read is an order that was paid before invoicing
            existed — the backfill covers those, and this is the safety net for any
            it missed. Either way the number is allocated once and never changes.

            An unpaid or cancelled order has no invoice, and gets a 404 rather than a
            document that looks like a tax invoice but is not one.
        */
        group.MapGet("/{orderId:long}/invoice", async (
            long orderId,
            InvoiceService invoices,
            CancellationToken ct) =>
        {
            var view = await invoices.GetForPrintAsync(orderId, ct);

            return view is null
                ? Results.NotFound(new { error = "No invoice for this order — it has not been paid." })
                : Results.Ok(view);
        })
        // The group already demands the Admin policy; anyone who can read an
        // order can read its bill.
        .WithSummary("The tax invoice for an order, ready to print.");

        /*
            Dispatch details.

            This is the one screen that turns a status into something a customer can
            use: a courier, a waybill and a link to follow it. Saving is an upsert,
            so a mistyped tracking number can be corrected without inventing a
            second parcel.
        */
        group.MapPut("/{orderId:long}/shipment", async (
            long orderId,
            SaveShipmentRequest body,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            CancellationToken ct) =>
        {
            var order = await orders.GetByIdAsync(orderId, ct);
            if (order is null) return Results.NotFound();

            var saved = await desk.SaveShipmentAsync(orderId, body, ct);
            return Results.Ok(saved);
        })
        .RequireAuthorization("AdminManage")
        .WithSummary("Records the courier and tracking number for an order.");

        /*
            The same status change, applied to a batch.

            Twenty parcels going out on a Tuesday should not be twenty page loads.
            Each order is still checked against the transition rules on its own, and
            the ones that cannot make the move are reported back by number rather
            than failing the whole batch — a mixed selection is normal, not an error.
        */
        group.MapPost("/bulk-status", async (
            BulkStatusBody body,
            ClaimsPrincipal user,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            IInventoryRepository inventory,
            CancellationToken ct) =>
        {
            if (!Enum.TryParse<OrderStatus>(body.Status, true, out var target))
            {
                return Results.Problem($"'{body.Status}' is not a known status.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if (body.OrderIds is null || body.OrderIds.Length == 0)
            {
                return Results.Problem("Select at least one order.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            var actor = user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";
            var moved = new List<string>();
            var skipped = new List<object>();

            foreach (var orderId in body.OrderIds.Distinct())
            {
                var order = await orders.GetByIdAsync(orderId, ct);
                if (order is null)
                {
                    skipped.Add(new { orderId, reason = "No longer exists" });
                    continue;
                }

                if (!OrderStatusRules.CanTransition(order.Status, target, order.PaidAt))
                {
                    skipped.Add(new
                    {
                        orderId,
                        order.OrderNumber,
                        reason = $"Cannot go from {order.Status} to {target}"
                    });
                    continue;
                }

                if (!await orders.TransitionStatusAsync(orderId, order.Status, target, actor, null, ct))
                {
                    skipped.Add(new { orderId, order.OrderNumber, reason = "Changed by someone else" });
                    continue;
                }

                if (OrderStatusRules.PutsStockBack(order.Status, target))
                {
                    await inventory.ReleaseReservationAsync(orderId, target.ToString(), ct);
                }

                await desk.StampShipmentProgressAsync(orderId, target.ToString(), ct);
                moved.Add(order.OrderNumber);
            }

            return Results.Ok(new { status = target.ToString(), moved, skipped });
        })
        .RequireAuthorization("Admin")
        .WithSummary("Moves several orders to the same status in one pass.");
    }

    private static void MapCatalog(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/catalog")
            .WithTags("Admin catalog")
            .RequireAuthorization("AdminManage");

        group.MapGet("/products", async (ICatalogRepository catalog, CancellationToken ct) =>
        {
            var products = await catalog.GetProductsAsync(includeInactive: true, ct);

            return Results.Ok(products.Select(p => new
            {
                p.ProductId, p.Slug, p.Name, p.UnitPrice, p.CompareAtPrice,
                p.HsnCode, p.GstRatePercent, p.IsActive, p.SortOrder,
                stock = new { p.Available, p.AllowBackorder, inStock = p.InStock }
            }));
        })
        .WithSummary("Products including inactive ones, with live stock.");

        group.MapPost("/products/{productId:int}/stock", async (
            int productId,
            StockAdjustBody body,
            ClaimsPrincipal user,
            IInventoryRepository inventory,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            if (body.QtyDelta == 0)
            {
                return Results.Problem("Enter a non-zero quantity.", statusCode: StatusCodes.Status400BadRequest);
            }

            var reason = string.IsNullOrWhiteSpace(body.Reason) ? "Adjustment" : body.Reason;
            var actor = user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";

            await inventory.AdjustAsync(productId, body.QtyDelta, reason, body.Note, actor, ct);

            int.TryParse(user.FindFirst("aid")?.Value, out var adminId);
            await audit.WriteAuditAsync(
                adminId == 0 ? null : adminId, actor, "Inventory.Adjusted", "Product",
                productId.ToString(), null, $"{body.QtyDelta:+#;-#;0} ({reason})",
                http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new { ok = true });
        })
        .WithSummary("Adds or removes stock, writing a ledger entry.");
    }

    private static void MapSettings(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/settings")
            .WithTags("Admin settings")
            .RequireAuthorization("AdminManage");

        group.MapGet("/", async (ISettingsRepository settings, CancellationToken ct) =>
            Results.Ok(await settings.GetAllAsync(ct)))
            .WithSummary("All store settings.");

        group.MapPut("/{key}", async (
            string key,
            SettingBody body,
            ClaimsPrincipal user,
            ISettingsRepository settings,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            var existing = await settings.GetAllAsync(ct);
            if (!existing.ContainsKey(key))
            {
                // Only known keys can be written, so a typo cannot create a silent
                // orphan setting that nothing reads.
                return Results.NotFound(new { error = $"'{key}' is not a known setting." });
            }

            // A ladder that does not parse would silently fall back to the flat rate
            // at checkout, so say so here instead of saving it.
            if (key == "shipping.slabs" && !ShippingSlab.TryParse(body.Value, out _, out var slabError))
            {
                return Results.Problem(slabError, statusCode: StatusCodes.Status400BadRequest);
            }

            var actor = user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";
            await settings.UpsertAsync(key, body.Value, actor, ct);

            int.TryParse(user.FindFirst("aid")?.Value, out var adminId);
            await audit.WriteAuditAsync(
                adminId == 0 ? null : adminId, actor, "Setting.Changed", "Setting",
                key, existing[key], body.Value, http.Connection.RemoteIpAddress?.ToString(), ct);

            return Results.Ok(new { ok = true, key, value = body.Value });
        })
        .WithSummary("Updates one setting, with an audit entry.");

        app.MapGet("/api/admin/dashboard", async (
            IOrderRepository orders, ICatalogRepository catalog, TimeProvider clock, CancellationToken ct) =>
        {
            var todayIst = Tesu.Domain.Common.IndiaTime.NowIst(clock).Date;
            var fromUtc = todayIst - Tesu.Domain.Common.IndiaTime.Offset;

            var today = await orders.SearchAsync(new OrderSearchQuery { FromUtc = fromUtc, PageSize = 200 }, ct);
            var pending = await orders.SearchAsync(new OrderSearchQuery { Status = OrderStatus.Paid, PageSize = 1 }, ct);
            var products = await catalog.GetProductsAsync(includeInactive: true, ct);

            var paidToday = today.Items.Where(o => o.PaidAt is not null).ToList();

            return Results.Ok(new
            {
                today = new
                {
                    orders = paidToday.Count,
                    revenue = paidToday.Sum(o => o.GrandTotal),
                    averageOrderValue = paidToday.Count > 0
                        ? Math.Round(paidToday.Sum(o => o.GrandTotal) / paidToday.Count, 2)
                        : 0m
                },
                awaitingFulfilment = pending.TotalCount,
                lowStock = products
                    .Where(p => p is { IsActive: true, AllowBackorder: false, Available: <= 5 })
                    .Select(p => new { p.Slug, p.Name, p.Available })
            });
        })
        .RequireAuthorization("Admin")
        .WithTags("Admin dashboard")
        .WithSummary("Today's revenue, fulfilment queue and low stock.");
    }
}
