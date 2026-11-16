using Tesu.Application.Abstractions;
using Tesu.Domain.Catalog;
using Tesu.Domain.Common;
using Tesu.Domain.Orders;

namespace Tesu.Api.Endpoints;

/// <summary>
/// Lookup data for dropdowns and form auto-fill.
///
/// The point of these endpoints is that the frontend never hardcodes a list. Order
/// statuses, admin roles and stock reasons are all enforced by CHECK constraints and
/// the domain's status machine; serving the same values from here means a dropdown
/// cannot drift out of sync with what the database will actually accept.
/// </summary>
public static class ReferenceEndpoints
{
    public static void MapReferenceEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/reference").WithTags("Reference");

        group.MapGet("/states", async (IReferenceRepository reference, CancellationToken ct) =>
            Results.Ok(await reference.GetStatesAsync(ct)))
            .WithSummary("Indian states with GST codes, name-sorted for a dropdown.");

        /*
            Auto-fill for the checkout form. Returns a suggested state (and city, once
            a serviceable-PIN list is loaded) so the customer usually has nothing to
            pick. `confident` tells the UI whether to preselect silently or highlight
            the field for confirmation — the tax split depends on getting this right.
        */
        group.MapGet("/pincode/{pincode}", async (
            string pincode, IReferenceRepository reference, CancellationToken ct) =>
        {
            var trimmed = pincode?.Trim() ?? string.Empty;

            if (trimmed.Length != 6 || !trimmed.All(char.IsAsciiDigit))
            {
                return Results.BadRequest(new { error = "Enter a 6-digit PIN code." });
            }

            // A curated row beats the prefix heuristic whenever one exists.
            var known = await reference.GetPincodeAsync(trimmed, ct);
            if (known is not null)
            {
                return Results.Ok(new
                {
                    pincode = trimmed,
                    stateCode = known.StateCode,
                    stateName = known.StateName,
                    city = known.City,
                    serviceable = known.IsActive,
                    codAvailable = known.IsCodAvailable,
                    estimatedDays = known.EstimatedDays,
                    confident = true
                });
            }

            var guessed = PincodeStateResolver.Resolve(trimmed);
            var state = guessed is null ? null : await reference.GetStateAsync(guessed, ct);

            // With no serviceability list loaded, we deliver everywhere — the same as
            // the storefront does today.
            var hasList = await reference.AnyServiceablePincodesAsync(ct);

            return Results.Ok(new
            {
                pincode = trimmed,
                stateCode = state?.Code,
                stateName = state?.Name,
                city = (string?)null,
                serviceable = !hasList,
                codAvailable = false,
                estimatedDays = (byte?)null,
                // Derived from a PIN prefix, so the UI should let the customer confirm.
                confident = false
            });
        })
        .WithSummary("Suggests state and city for a PIN code, and reports serviceability.");

        /*
            Everything the checkout form needs to render, in one request: the state
            list plus the live shipping and quantity rules. Saves the page a waterfall
            of calls and guarantees the copy it shows ("Free shipping over ₹1,500")
            matches what the server will actually charge.
        */
        group.MapGet("/checkout-form", async (
            IReferenceRepository reference, ISettingsRepository settings, CancellationToken ct) =>
        {
            var states = await reference.GetStatesAsync(ct);
            var rules = await settings.GetPricingRulesAsync(ct);
            var all = await settings.GetAllAsync(ct);

            return Results.Ok(new
            {
                states,
                sellerStateCode = rules.SellerStateCode,
                shipping = new
                {
                    flatRate = rules.ShippingFlatRate,
                    freeAbove = rules.FreeShippingAbove,
                    slabs = rules.ShippingSlabs ?? []
                },
                limits = new
                {
                    maxQtyPerProduct = rules.MaxQtyPerProduct,
                    maxQtyPerBundle = rules.MaxQtyPerBundle
                },
                /*
                    Cash on delivery, and the ceiling it comes with.

                    Both are sent so the form can grey the option out with the real
                    reason on it, instead of accepting the order and refusing it a
                    click later. The server checks the same two values again — this
                    copy is for the wording, never for the decision.
                */
                cod = new
                {
                    enabled = all.GetValueOrDefault("cod.enabled", "true") == "true",
                    maxOrderValue = decimal.TryParse(
                        all.GetValueOrDefault("cod.max_order_value", "5000"), out var codCap)
                        ? codCap
                        : 5000m
                },

                // Phone is mandatory: it is how we reach someone about a delivery.
                // It is never used to sign in.
                requirePhone = all.GetValueOrDefault("checkout.require_phone", "true") == "true",
                storeOpen = all.GetValueOrDefault("store.is_open", "true") == "true",
                currency = all.GetValueOrDefault("store.currency", "INR")
            });
        })
        .WithSummary("One call with everything the checkout form needs to render.");

        /*
            Admin dropdowns. Sourced from the same enums and domain rules the API
            enforces, so the portal can never offer an option the server will reject.
        */
        app.MapGet("/api/admin/reference/lookups", () => Results.Ok(new
        {
            orderStatuses = Enum.GetValues<OrderStatus>().Select(s => new
            {
                value = s.ToString(),
                // Lets the UI build a status filter and know which moves are legal.
                allowedNext = OrderStatusRules.NextStatuses(s).Select(n => n.ToString())
            }),
            adminRoles = new[]
            {
                new { value = "Owner", description = "Everything, including other admins and settings" },
                new { value = "Admin", description = "Catalog, orders, coupons, customers" },
                new { value = "Staff", description = "Fulfilment only — view orders, mark packed and shipped" }
            },
            // Mirrors CK_InventoryMovements_Reason. Only the manual ones are offered;
            // Reserve, Sale and ReleaseReservation are written by the system.
            stockReasons = new[] { "Restock", "Adjustment", "Damage", "Return" },
            bundlePricingModes = Enum.GetNames<BundlePricingMode>(),
            discountTypes = new[] { "Percent", "Flat", "FreeShipping" },
            shipmentStatuses = new[]
            {
                "Pending", "Packed", "Dispatched", "InTransit",
                "OutForDelivery", "Delivered", "Failed", "Returned"
            }
        }))
        .RequireAuthorization("Admin")
        .WithTags("Admin reference")
        .WithSummary("Enum values and allowed transitions for admin dropdowns.");
    }
}
