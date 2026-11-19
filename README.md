# Tesu Backend

Commerce API for the Tesu honey storefront. **.NET 10 · ASP.NET Core Minimal APIs · SQL Server · Dapper (no Entity Framework)**.

Replaces the storefront's "no database" arrangement, where orders lived inside Razorpay's `notes` field and a Google Sheet.

---

## Why this exists

The Next.js storefront works, but its commerce layer has four problems that cannot be fixed in the frontend:

| Problem | Where it bites | Fixed by |
|---|---|---|
| An order is confirmed **only** by the browser callback | Customer closes the tab after paying → order exists at Razorpay and nowhere else | `POST /api/webhooks/razorpay`, plus a `Payments` row written *before* redirecting |
| Customer details ride in Razorpay `notes` | Notes cap at ~256 chars/value; a 6-line cart is silently truncated in the record you ship from | `Orders` + `OrderLines`, snapshotted at purchase |
| `inStock` is hardcoded `true` | Unlimited overselling | `Inventory` with reservations and a movement ledger |
| Prices and shipping are TypeScript constants | Every price change is a deploy | `Products.UnitPrice`, `dbo.Settings`, editable from admin |

Plus GST, which had no representation at all.

GST is wired through the schema and the pricing engine, but the seller's own details (`gst.seller_gstin`, `gst.seller_legal_name`, `gst.seller_address`) are seeded empty in `dbo.Settings` and need filling in before the first invoice is issued.

---

## Prerequisites

- .NET 10 SDK
- SQL Server 2019+ (Express is fine locally; RDS in production)

## Getting started

```bash
# 1. Create the database and apply all migrations
export TESU_Database__ConnectionString="Server=.\SQLEXPRESS;Database=TesuShop;Trusted_Connection=True;TrustServerCertificate=True;"
dotnet run --project src/Tesu.Migrator

# 2. Create the first admin (password comes from the command line, never from a script)
dotnet run --project src/Tesu.Migrator -- --seed-admin \
  --Admin:Email=you@tesuhoney.com --Admin:Password='<a long random one>'

# 3. Run the API
dotnet run --project src/Tesu.Api
```

API docs at `/scalar/v1` in Development. Health check at `/health`.

```bash
dotnet test     # 72 tests: pricing/GST units + integration against real SQL Server
```

Integration tests build a throwaway `TesuShop_IntegrationTests` database from the same migration scripts that ship to production. They **skip** rather than fail if no SQL Server is reachable. Point them elsewhere with `TESU_TEST_SQL`.

---

## Layout

```
src/
  Tesu.Domain/            Pure logic, no I/O — pricing, GST, status rules, normalisers
    Pricing/              GstCalculator, OrderTotalsCalculator  ← port of the storefront's order.ts
    Common/               FinancialYear, IndiaTime, ContactNormalizer, PincodeStateResolver
  Tesu.Application/       Orchestration + repository interfaces
    Services/             CheckoutService, PaymentConfirmationService, CartPricingService, OtpAuthService
  Tesu.Infrastructure/    Dapper repositories, Razorpay REST client, hashing, JWT
  Tesu.Api/               Minimal API endpoints
  Tesu.Migrator/          DbUp runner + embedded SQL migrations
tests/Tesu.Tests/
```

Dependencies point inward: `Api → Infrastructure → Application → Domain`.

---

## Decisions worth knowing

**No ORM.** Every query is hand-written SQL; Dapper only maps rows. Look in `src/Tesu.Infrastructure/Data/` to see exactly what runs.

**Server-authoritative pricing.** Carried over from the storefront's `order.ts` and non-negotiable: the client says *what* it wants, never *what it costs*. `CartPricingService` re-reads prices, stock and quantity limits from the catalog on every request. A client that posts `"price": 1` is ignored.

**GST is extracted, not added.** Prices are tax-inclusive — ₹800 on the shelf is ₹800 at checkout. `taxable = inclusive / 1.05`, and tax is derived by subtraction so `taxable + tax` always reconciles to the amount charged. Seller is in Madhya Pradesh (state 23): shipping within MP is CGST+SGST, elsewhere IGST. Shipping is a composite supply and carries GST at the same rate as the goods.

**Idempotent payment confirmation.** The browser callback and the Razorpay webhook both call `PaymentConfirmationService`. `MarkCapturedAsync` is a conditional `UPDATE ... WHERE Status <> 'Captured'`; only the caller that actually changed a row commits stock and queues the email. Whichever arrives first wins, the other is a no-op. Covered by `Confirming_twice_does_not_decrement_stock_twice`.

**Stock cannot be oversold.** Reservation is a single `UPDATE ... WHERE OnHand - Reserved >= @qty`. Check and update are the same atomic statement, so ten concurrent shoppers cannot all claim the last five jars. Covered by `Concurrent_checkouts_never_oversell_the_last_jars`.

**Gapless numbering.** Order, invoice and credit-note numbers come from `dbo.NumberSequences` via `UPDATE ... OUTPUT` inside the caller's transaction. GST requires invoice numbers with no gaps per financial year, and the year boundary is evaluated in **IST** — an order at 02:00 on 1 April is 20:30 UTC on 31 March, which would otherwise land in the wrong series.

**Email-only sign-in; phone is contact data.** Customers sign in with a code emailed to them — there is no SMS anywhere in the system, so no TRAI/DLT sender registration and no per-message cost. Phone is **required** at checkout and kept for delivery contact, but it is never a credential. Codes are stored as a keyed HMAC with a server-side pepper; a 6-digit code under plain SHA-256 falls to brute force instantly. Admin uses ASP.NET Core's `PasswordHasher` (PBKDF2, 100k iterations) against our own tables, since Identity's stores are EF-based.

**Guest orders get claimed — by verified email only.** Checkout stays guest-first. The first time someone verifies an email, past guest orders using that address are linked to the new account, and their name and phone are backfilled onto the profile.

Claiming deliberately never matches on phone. A phone number on an order is unverified free text, so matching on it would let anyone type a stranger's number and inherit their order history and delivery addresses. Covered by `An_unverified_phone_number_cannot_claim_someone_elses_orders`.

**Dropdowns are served, not hardcoded.** Order statuses, admin roles, stock reasons and discount types come from `/api/reference/*` and `/api/admin/reference/lookups`, generated from the same enums and `CHECK` constraints the API enforces. A dropdown therefore cannot offer an option the database will reject. The order-status lookup also returns each status's legal next moves, so the admin UI renders exactly the buttons that will work.

---

## API surface

### Storefront
| Method | Route | Notes |
|---|---|---|
| GET | `/api/catalog/products` | Shape mirrors `products.ts` |
| GET | `/api/catalog/products/{slug}` | |
| GET | `/api/catalog/bundles` | Gift-box combinations |
| GET | `/api/reference/states` | 36 states with GST codes, name-sorted for a dropdown |
| GET | `/api/reference/pincode/{pincode}` | Auto-fills state/city; `confident` flags a prefix guess |
| GET | `/api/reference/checkout-form` | States + live shipping/qty rules in one call |
| POST | `/api/cart/price` | Reprices a cart, returns notices for anything changed |
| POST | `/api/checkout` | Creates order, reserves stock, opens Razorpay order |
| POST | `/api/checkout/verify` | Browser callback; verifies signature |
| POST | `/api/webhooks/razorpay` | Server-to-server confirmation |
| GET | `/api/orders/{publicId}` | Confirmation page lookup (unguessable GUID) |

### Customer auth (email only)
`POST /api/auth/otp/request` — body `{ "email": "..." }` · `POST /api/auth/otp/verify` · `POST /api/auth/refresh` · `GET /api/me/orders`

### Admin
`POST /api/admin/auth/login` · `POST /api/admin/auth/change-password`
`GET /api/admin/orders` · `GET /api/admin/orders/{id}` · `POST /api/admin/orders/{id}/status`
`GET /api/admin/catalog/products` · `POST /api/admin/catalog/products/{id}/stock`
`GET|PUT /api/admin/settings` · `GET /api/admin/dashboard` · `GET /api/admin/reference/lookups`

Roles: **Owner** (everything) · **Admin** (catalog, orders, settings) · **Staff** (fulfilment only).

---

## Configuration

Everything reads from configuration; `TESU_` prefixed environment variables win. Nested keys use `__`.

### The `.env` file

`backend/.env` holds this deployment's settings and secrets (database connection string, Razorpay, JWT key, mail, S3 ...).
It is **gitignored**; `.env.example` is the committed template with every key and no values.

- **Local run:** `dotnet run` in `src/Tesu.Api` finds `backend/.env` by itself. There is no separate local database: a local run uses the same database as the live site, so what you do in the admin is real. A local run never sends the outbox's emails or sign-in codes (`appsettings.Development.json` turns that off), but payments use the live Razorpay keys.
- **Migrator:** `dotnet run --project src/Tesu.Migrator` reads the same file and prints `Target database: server / name` before it does anything.
- **Publish:** `dotnet publish` copies `backend/.env` into the publish folder next to `Tesu.Api.dll`, and the API loads it from there on the server. The publish folder and any zip of it contain secrets: never share or commit them.
- **Order of precedence** (later wins): `appsettings.json` -> `appsettings.{Environment}.json` -> `appsettings.Local.json` -> `.env` -> real environment variables -> command line.
- Format: one `KEY=value` per line, keys are `TESU_` + `Section__Key`, no quotes needed, `#` starts a comment line only (a `#` inside a value is kept).

| Key | Purpose |
|---|---|
| `Database:ConnectionString` | SQL Server |
| `Razorpay:KeyId` / `KeySecret` | API credentials |
| `Razorpay:WebhookSecret` | **Different from KeySecret** — set on the webhook in the Razorpay dashboard |
| `Security:JwtSigningKey` | ≥32 chars. API refuses to start without it |
| `Security:OtpPepper` | Server-side secret for OTP hashing |
| `GiftingEmail:*` | A second mail account used only for corporate gifting (its own Gmail app password). Empty = gifting mail goes out on `Email:*` |
| `S3:BucketName` | Bucket for blog pictures. Empty = picture upload in the admin is refused with "Picture storage is not set up yet" |
| `S3:Region` | Default `ap-south-1` (Mumbai) |
| `S3:AccessKeyId` / `SecretAccessKey` | An IAM user that may only `s3:PutObject` on `blog/*`. **The secret never goes in git.** Empty = the AWS SDK's usual lookup (IAM role, `AWS_*` variables) |
| `S3:PublicBaseUrl` | Optional, e.g. `https://cdn.dihat.in` when CloudFront fronts the bucket. Empty = the bucket's own address |
| `Cors:AllowedOrigins` | Array. Never `*` — these endpoints carry credentials |

`appsettings.Development.json` holds local-only values. **No production secret belongs in this repo.**

### The IIS deployment (tesu-api.indusanalytics.co.in)

That box is not AWS and has no secret store, so the two required secrets live in
`src/Tesu.Api/appsettings.Production.json` — gitignored, and copied into the publish output.
`TESU_*` environment variables still win over it, so moving to a real secret store later
changes nothing here.

**Without those two keys the API does not start at all.** `Program.cs` throws on a short
`JwtSigningKey`, IIS turns that into an *HTTP Error 500.30 — ASP.NET Core app failed to start*
HTML page, and every route — `/health` included — answers 500. The storefront and the admin
portal then show generic failures, because an HTML error page is not the JSON they expect.
If the whole API looks dead after a deploy, check `appsettings.Production.json` reached the
server before looking anywhere else.

---

## Deploying on AWS

- **API** → ECS Fargate or Elastic Beanstalk, behind an ALB with TLS
- **Database** → RDS for SQL Server (Express edition covers early volumes). Private subnet, security group open only to the API
- **Secrets** → Secrets Manager or SSM Parameter Store, injected as `TESU_*` environment variables
- **Images** → S3 + CloudFront
- **Email** → SES, with SPF and DKIM on `tesuhoney.com`. This carries both sign-in codes and order confirmations. No SMS provider is needed, and no DLT registration
- **Migrations** → run `Tesu.Migrator` as a one-off task in the deploy pipeline before the new API version goes live
- **Webhook** → point Razorpay at `https://api.tesuhoney.com/api/webhooks/razorpay` for `payment.captured`, `payment.failed`, `refund.processed`

The storefront stays on Vercel; only the API and database move to AWS.

---

## Storefront changes needed

1. Point fetches at the API instead of the Next.js route handlers; delete `src/app/api/checkout/*`.
2. Read products from `/api/catalog/products` rather than `src/content/products.ts`.
3. Call `/api/cart/price` on cart load and render `notices` — the server may drop or trim lines.
4. Keep `localStorage` as the optimistic mirror; treat the API as the source of truth at checkout.

### Checkout form

Load `/api/reference/checkout-form` once on mount — it returns the state list plus the live shipping and quantity rules, so the copy on the page always matches what the server will charge.

**A State field has to be added.** GST needs the ship-to state and the current form only collects city and PIN. Suggested flow:

- Customer types the 6-digit PIN → call `/api/reference/pincode/{pin}`
- Preselect the returned state in the dropdown
- When `confident` is `false` the value came from a PIN-prefix heuristic, so leave the dropdown visible and let the customer correct it. Getting this wrong charges CGST+SGST where IGST was due
- When `serviceable` is `false`, block checkout with a "we don't deliver there yet" message

**Phone stays required.** It is how you reach someone about a delivery. It is not a login — sign-in is by email code only, so there is no "verify your number" step.

### Admin portal

`GET /api/admin/reference/lookups` returns every dropdown the portal needs — order statuses with their legal next transitions, roles, stock reasons, discount types, shipment statuses. Render from this rather than hardcoding lists, and the UI can never offer a move the API will reject with a 409.

---

## Not built yet

Phase 2 candidates, in rough priority order:

- Invoice/credit-note **PDF rendering** (tables and numbering exist; nothing draws the document)
- **Coupon redemption wiring** — the schema, apportionment and tests are done, but no endpoint applies a code yet
- **Outbox worker** — messages are queued transactionally; nothing drains the queue to SES yet. Until it exists, sign-in codes sit in `dbo.OutboxMessages` unsent, so this gates customer login going live
- **Reservation-expiry job** — `Carts.ReservedUntil` is set but no background service releases stale holds
- Full **product CRUD** from admin (currently price/stock only)
- **Refunds** from admin → Razorpay (`CreateRefundAsync` exists and is unused)
- Shipment tracking beyond the schema; Shiprocket/Delhivery integration
