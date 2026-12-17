using System.Data.Common;
using Tesu.Application.Contracts;
using Tesu.Domain.Catalog;
using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;

namespace Tesu.Application.Abstractions;

public interface ISettingsRepository
{
    Task<IReadOnlyDictionary<string, string>> GetAllAsync(CancellationToken ct = default);
    Task<PricingRules> GetPricingRulesAsync(CancellationToken ct = default);
    Task UpsertAsync(string key, string value, string? updatedBy, CancellationToken ct = default);
}

/// <summary>Lookup data that drives the dropdowns in checkout and the admin portal.</summary>
public interface IReferenceRepository
{
    Task<IReadOnlyList<StateOption>> GetStatesAsync(CancellationToken ct = default);
    Task<StateOption?> GetStateAsync(string stateCode, CancellationToken ct = default);
    Task<PincodeInfo?> GetPincodeAsync(string pincode, CancellationToken ct = default);

    /// <summary>False while the serviceable-PIN list is empty, meaning "deliver everywhere".</summary>
    Task<bool> AnyServiceablePincodesAsync(CancellationToken ct = default);
}

public interface ICatalogRepository
{
    Task<IReadOnlyList<Product>> GetProductsAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<Product?> GetProductBySlugAsync(string slug, CancellationToken ct = default);
    Task<IReadOnlyList<Bundle>> GetBundlesAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<Bundle?> GetBundleByKeyAsync(string bundleKey, CancellationToken ct = default);
}

public interface ICartRepository
{
    Task<CartRecord?> GetByTokenAsync(Guid cartToken, CancellationToken ct = default);
    Task<CartRecord> CreateAsync(long? customerId, CancellationToken ct = default);
    Task UpsertLineAsync(long cartId, int? productId, int? bundleId, int qty, CancellationToken ct = default);
    Task RemoveLineAsync(long cartId, int? productId, int? bundleId, CancellationToken ct = default);
    Task ClearAsync(long cartId, CancellationToken ct = default);
    Task SetCouponAsync(long cartId, string? couponCode, CancellationToken ct = default);
    Task MarkCheckedOutAsync(long cartId, DbConnection conn, DbTransaction tx, CancellationToken ct = default);
}

public interface INumberSequenceRepository
{
    /// <summary>
    /// Allocates the next number in a series atomically. Must run inside the caller's
    /// transaction so a rolled-back order does not burn a number.
    /// </summary>
    Task<string> AllocateAsync(
        string sequenceName,
        string financialYear,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default);
}

/// <summary>Coupons, and the record of who has spent them.</summary>
public interface ICouponRepository
{
    Task<Coupon?> GetByCodeAsync(string code, CancellationToken ct = default);

    /// <summary>
    /// How many times this customer — or this email, for a guest — has used it, on orders that
    /// were really placed. An unpaid or cancelled attempt does not count.
    /// </summary>
    Task<int> CountRedemptionsAsync(
        int couponId, string? email, long? customerId, CancellationToken ct = default);

    /// <summary>Whether a placed order with this phone number (10 digits) has used it, whatever the email.</summary>
    Task<bool> IsUsedByPhoneAsync(int couponId, string phone, CancellationToken ct = default);

    /// <summary>
    /// Orders this customer (or this email, for a guest) has really placed: not abandoned
    /// payments, not cancelled. A first-order-only code is judged on this.
    /// </summary>
    Task<int> CountPriorOrdersAsync(string? email, long? customerId, CancellationToken ct = default);

    /// <summary>Codes offered to shoppers: listed, active, inside their dates, not used up.</summary>
    Task<IReadOnlyList<Coupon>> ListOfferedAsync(DateTime nowUtc, CancellationToken ct = default);

    /// <summary>
    /// Claims the coupon for an order. Takes the caller's transaction, so a code
    /// is never spent by an order that then rolls back.
    ///
    /// The claim is atomic: if the total limit was reached, or this customer or phone number is
    /// already at its limit, by an order that committed a moment ago, it throws a <c>CheckoutError</c> and the
    /// caller's transaction rolls the whole order back.
    /// </summary>
    Task RecordRedemptionAsync(
        int couponId, long orderId, long? customerId, string? email, decimal discountAmount,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default);
}

/// <summary>Admin side of coupons: the Coupons screen.</summary>
public interface ICouponAdminRepository
{
    Task<IReadOnlyList<CouponAdminRow>> ListAsync(CancellationToken ct = default);
    Task<CouponAdminRow?> GetAsync(int couponId, CancellationToken ct = default);
    Task<bool> CodeExistsAsync(string code, CancellationToken ct = default);
    Task<int> CreateAsync(SaveCouponRequest coupon, CancellationToken ct = default);
    Task<bool> UpdateAsync(int couponId, SaveCouponRequest coupon, CancellationToken ct = default);

    /// <summary>Deletes a coupon nobody has used. Returns false if it does not exist; throws if it was used.</summary>
    Task<bool> DeleteUnusedAsync(int couponId, CancellationToken ct = default);
}

public interface IBlogRepository
{
    /// <summary>Published posts, newest first. What shoppers see.</summary>
    Task<IReadOnlyList<BlogPostSummary>> ListPublishedAsync(CancellationToken ct = default);
    /// <summary>One published post by its address, or null (a draft is "not found" to shoppers).</summary>
    Task<BlogPostRow?> GetPublishedAsync(string slug, CancellationToken ct = default);

    Task<IReadOnlyList<BlogPostRow>> ListAllAsync(CancellationToken ct = default);
    Task<BlogPostRow?> GetAsync(int blogPostId, CancellationToken ct = default);
    Task<bool> SlugExistsAsync(string slug, CancellationToken ct = default);
    Task<int> CreateAsync(string slug, SaveBlogPostRequest post, CancellationToken ct = default);
    Task<bool> UpdateAsync(int blogPostId, SaveBlogPostRequest post, CancellationToken ct = default);
    Task<bool> DeleteAsync(int blogPostId, CancellationToken ct = default);
}

public interface IOrderRepository
{
    /// <summary>
    /// Writes the order and its lines, returning both ids.
    ///
    /// The public id comes back from the same INSERT rather than a second read: the
    /// database generates it, and the caller needs it immediately to build the
    /// confirmation link. Fetching it separately would be a second round trip for
    /// something the first one already knew.
    /// </summary>
    Task<CreatedOrder> CreateAsync(NewOrder order, DbConnection conn, DbTransaction tx, CancellationToken ct = default);
    Task<Order?> GetByIdAsync(long orderId, CancellationToken ct = default);
    Task<Order?> GetByPublicIdAsync(Guid publicId, CancellationToken ct = default);

    /// <summary>
    /// Stamps PaidAt on an order that had none. Used when COD cash is collected;
    /// the WHERE clause makes a second call a no-op rather than a second payment.
    /// </summary>
    Task StampPaidAsync(long orderId, CancellationToken ct = default);
    Task<Order?> GetByProviderOrderIdAsync(string providerOrderId, CancellationToken ct = default);
    Task<PagedResult<OrderSummary>> SearchAsync(OrderSearchQuery query, CancellationToken ct = default);

    Task<bool> TransitionStatusAsync(
        long orderId,
        OrderStatus from,
        OrderStatus to,
        string changedBy,
        string? note,
        CancellationToken ct = default);

    /// <summary>
    /// Puts an order back to an earlier status, bypassing the forward-only rules
    /// on purpose.
    ///
    /// Deliberately a separate method rather than a flag on
    /// <see cref="TransitionStatusAsync"/>. That method throwing on a backwards
    /// move is a guard worth keeping loud: a caller has to come here, by name, to
    /// go the wrong way — there is no argument that quietly turns the rules off.
    ///
    /// The compare-and-swap on the current status is kept, so a revert still
    /// cannot overwrite someone else's change.
    /// </summary>
    Task<bool> RevertStatusAsync(
        long orderId,
        OrderStatus from,
        OrderStatus to,
        string changedBy,
        string note,
        CancellationToken ct = default);

    Task AppendStatusHistoryAsync(
        long orderId,
        OrderStatus? from,
        OrderStatus to,
        string changedBy,
        string? note,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default);
}

/// <summary>
/// The admin order desk: everything needed to WORK an order rather than just read
/// one. The tables behind these calls have existed since the first migration —
/// history, payments, shipments — they simply had no way out to the portal.
/// </summary>
public interface IOrderDeskRepository
{
    /// <summary>
    /// The status this order held before its most recent move, read from the
    /// history table. Null when it has never moved.
    /// </summary>
    Task<string?> GetPreviousStatusAsync(long orderId, CancellationToken ct = default);

    /// <summary>Every recorded transition, oldest first.</summary>
    Task<IReadOnlyList<OrderTimelineEntry>> GetTimelineAsync(long orderId, CancellationToken ct = default);

    /// <summary>The latest payment attempt, or null if the customer never reached the gateway.</summary>
    Task<OrderPaymentView?> GetPaymentAsync(long orderId, CancellationToken ct = default);

    Task<OrderShipmentView?> GetShipmentAsync(long orderId, CancellationToken ct = default);

    /// <summary>
    /// Creates the shipment row on first dispatch and updates it afterwards, so the
    /// admin can correct a mistyped tracking number without making a second parcel.
    /// </summary>
    Task<OrderShipmentView> SaveShipmentAsync(
        long orderId, SaveShipmentRequest request, CancellationToken ct = default);

    /// <summary>Free-text working notes. Replaces whatever was there.</summary>
    Task SaveNotesAsync(long orderId, string? notes, CancellationToken ct = default);

    /// <summary>
    /// Why an order was cancelled or refunded. Recorded separately from the status
    /// note because the invoice and any later dispute both need the reason, not the
    /// running commentary.
    /// </summary>
    Task SaveCancelReasonAsync(long orderId, string? reason, CancellationToken ct = default);

    /// <summary>
    /// Marks the shipment dispatched or delivered alongside the order's own status,
    /// so the two never drift apart.
    /// </summary>
    Task StampShipmentProgressAsync(long orderId, string orderStatus, CancellationToken ct = default);
}

public interface IPaymentRepository
{
    Task<long> CreateAsync(NewPayment payment, DbConnection conn, DbTransaction tx, CancellationToken ct = default);
    Task<PaymentRecord?> GetByProviderOrderIdAsync(string providerOrderId, CancellationToken ct = default);

    /// <summary>
    /// Moves a payment to Captured. Returns false when it was already captured, which
    /// is how the browser callback and the webhook race is settled — whichever loses
    /// simply does nothing.
    /// </summary>
    Task<bool> MarkCapturedAsync(
        string providerOrderId,
        string providerPaymentId,
        string? method,
        string? payloadJson,
        CancellationToken ct = default);

    Task MarkFailedAsync(string providerOrderId, string? reason, string? payloadJson, CancellationToken ct = default);

    /// <summary>
    /// Records cash handed over at the door. Written as Captured because it is —
    /// the money is in the courier's bag, not pending anywhere.
    /// </summary>
    Task RecordCashAsync(long orderId, long amountInPaise, string? actor, CancellationToken ct = default);
}

/// <summary>
/// Tax invoices. Issued once per order and never edited — a correction is a credit
/// note plus a fresh invoice, which is what GST requires.
/// </summary>
public interface IInvoiceRepository
{
    Task<InvoiceRecord?> GetByOrderIdAsync(long orderId, CancellationToken ct = default);

    /// <summary>
    /// Writes the invoice. Returns null when this order already had one — the unique
    /// constraint on OrderId decides, so two callers racing cannot both issue.
    /// </summary>
    Task<InvoiceRecord?> TryCreateAsync(
        InvoiceRecord invoice, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>Everything the printed bill needs, in one round trip.</summary>
    Task<InvoicePrintData?> GetPrintDataAsync(long orderId, CancellationToken ct = default);
}

public interface IWebhookRepository
{
    /// <summary>
    /// Stores an event. Returns false when this provider event id was already seen —
    /// the unique index is what makes redelivery harmless.
    /// </summary>
    Task<bool> TryRecordAsync(
        string provider,
        string providerEventId,
        string eventType,
        string payloadJson,
        bool signatureValid,
        CancellationToken ct = default);

    Task MarkProcessedAsync(string provider, string providerEventId, CancellationToken ct = default);
    Task MarkFailedAsync(string provider, string providerEventId, string error, CancellationToken ct = default);
}

/// <summary>Admin ka product management — Shopify ke Products screen jaisa.</summary>
public interface IProductAdminRepository
{
    Task<IReadOnlyList<AdminProductRow>> ListAsync(string? search, CancellationToken ct = default);
    Task<AdminProductRow?> GetAsync(int productId, CancellationToken ct = default);
    Task<bool> SlugExistsAsync(string slug, int? exceptProductId = null, CancellationToken ct = default);

    Task<int> CreateAsync(CreateProductRequest request, string actor, CancellationToken ct = default);

    /// <summary>Sirf bheje gaye fields badalte hain. Kuch badla ya nahi, wo bataata hai.</summary>
    Task<bool> UpdateAsync(int productId, UpdateProductRequest request, CancellationToken ct = default);

    Task SetInventoryAsync(
        int productId, SetInventoryRequest request, string actor, CancellationToken ct = default);

    Task<bool> SetImageAsync(int productId, string role, string url, string? altText, CancellationToken ct = default);
}

/// <summary>Product events likhna aur unki report banana.</summary>
public interface IAnalyticsRepository
{
    Task RecordAsync(
        int? productId, int? bundleId, string eventType, Guid sessionId,
        int? qty, long? orderId, CancellationToken ct = default);

    Task<IReadOnlyList<ProductPerformanceRow>> GetProductPerformanceAsync(
        DateTime fromUtc, DateTime toUtc, CancellationToken ct = default);

    /// <summary>Purane events hata do — retention setting ke hisaab se.</summary>
    Task<int> PurgeOlderThanAsync(DateTime cutoffUtc, CancellationToken ct = default);
}

public interface IInventoryRepository
{
    /// <summary>
    /// Reserves stock for every line, all or nothing. Returns the slugs that could
    /// not be satisfied; an empty list means the reservation succeeded.
    /// </summary>
    Task<IReadOnlyList<string>> TryReserveAsync(
        IReadOnlyList<(int ProductId, int Qty)> items,
        long? orderId,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default);

    /// <summary>Converts a reservation into a sale once payment is captured.</summary>
    Task CommitReservationAsync(long orderId, CancellationToken ct = default);

    /// <summary>
    /// Puts an order's stock back: a hold that is still open is released, and jars
    /// already counted as sold (paid but never dispatched) return to OnHand.
    /// Idempotent — a second call finds nothing left to put back.
    /// </summary>
    Task ReleaseReservationAsync(long orderId, string reason, CancellationToken ct = default);

    Task AdjustAsync(int productId, int qtyDelta, string reason, string? note, string? actor, CancellationToken ct = default);
}

public interface IOutboxRepository
{
    /// <summary>
    /// Queues a message. Takes the caller's transaction so the notification is
    /// committed with the order — an order can never be confirmed without its email
    /// being at least queued.
    /// </summary>
    Task EnqueueAsync(OutboxMessage message, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    Task EnqueueAsync(OutboxMessage message, CancellationToken ct = default);

    /// <summary>
    /// Claims up to <paramref name="batchSize"/> messages that are due, marking them
    /// Sending in the same statement that reads them.
    ///
    /// Read-then-update would let two workers pick up the same message and send a
    /// customer two copies. The UPDATE…OUTPUT below is one statement, so only one
    /// worker can ever win a row.
    /// </summary>
    Task<IReadOnlyList<QueuedMessage>> ClaimDueAsync(
        int batchSize, CancellationToken ct = default);

    Task MarkSentAsync(long messageId, CancellationToken ct = default);

    /// <summary>
    /// Records a failure and schedules the retry. Past MaxAttempts the message is
    /// parked as Failed rather than retried forever — a permanently bad address
    /// should stop costing attempts and start being visible.
    /// </summary>
    Task MarkFailedAsync(
        long messageId, string error, DateTime nextAttemptUtc, CancellationToken ct = default);
}

public interface IGiftingLeadRepository
{
    /// <summary>
    /// The newest lead with these exact answers received since <paramref name="sinceUtc"/>,
    /// or null. Takes a range lock that lasts until the transaction ends, so two
    /// identical submissions racing each other cannot both find nothing and both insert.
    /// </summary>
    Task<GiftingLeadCreated?> FindRecentAsync(
        byte[] fingerprint, DateTime sinceUtc, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>
    /// How many requests from this phone since <paramref name="sinceUtc"/> were offered
    /// the consultation booking. Range-locked to the end of the transaction, so two
    /// requests sent together cannot both squeeze under the daily limit.
    /// </summary>
    Task<int> CountSlotOffersSinceAsync(
        string phone, DateTime sinceUtc, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>Other requests from this phone number, newest first, erased ones left out.</summary>
    Task<IReadOnlyList<GiftingLeadSibling>> GetSiblingsAsync(
        string phone, long? exceptLeadId, DbConnection conn, DbTransaction? tx, CancellationToken ct = default);

    /// <summary>Inserts the lead and its "created" timeline entry.</summary>
    Task<GiftingLeadCreated> InsertAsync(
        NewGiftingLead lead, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>Records the buyer's choice on the thank-you screen. False when there is no such lead.</summary>
    Task<bool> RecordNextStepAsync(Guid publicId, string consultationStatus, string action, CancellationToken ct = default);

    Task<PagedResult<GiftingLeadSummary>> SearchAsync(GiftingLeadSearchQuery query, CancellationToken ct = default);

    Task<GiftingLeadDetail?> GetAsync(long giftingLeadId, CancellationToken ct = default);

    /// <summary>False when there is no such lead.</summary>
    Task<bool> SetStatusAsync(long giftingLeadId, string status, string? note, string changedBy, CancellationToken ct = default);

    Task<bool> AssignAsync(long giftingLeadId, string? assignedTo, string changedBy, CancellationToken ct = default);

    Task<bool> SetNotesAsync(long giftingLeadId, string? notes, string changedBy, CancellationToken ct = default);

    /// <summary>
    /// The lead a Cal.com booking belongs to: by the reference passed in the booking
    /// link, then by the booking's own uid (a reschedule or cancellation), then by the
    /// attendee's email or phone on a lead received since <paramref name="sinceUtc"/>.
    /// Erased leads never match. Takes an update lock until the transaction ends, so a
    /// webhook delivered twice at once is recorded once.
    /// </summary>
    Task<GiftingBookingLead?> FindForBookingAsync(
        GiftingBooking booking, string? attendeePhone10, DateTime sinceUtc,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>Marks the lead booked with the meeting's time and link, and adds the timeline entry.</summary>
    Task RecordBookingAsync(
        long giftingLeadId, GiftingBooking booking, string timelineText,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>
    /// Clears the meeting when the cancelled booking is still the lead's current one.
    /// False when it is not — an old booking that a reschedule already replaced.
    /// </summary>
    Task<bool> RecordCancellationAsync(
        long giftingLeadId, GiftingBooking booking, DbConnection conn, DbTransaction tx, CancellationToken ct = default);

    /// <summary>
    /// Overwrites a lead's personal details, scrubs them from its timeline and its
    /// sent emails, and drops any email about it still waiting to go. False when there
    /// is no such lead or it was already erased.
    /// </summary>
    Task<bool> EraseAsync(long giftingLeadId, string changedBy, CancellationToken ct = default);

    /// <summary>Erases every lead received before the cutoff. Returns how many.</summary>
    Task<int> EraseReceivedBeforeAsync(DateTime cutoffUtc, string changedBy, CancellationToken ct = default);
}
