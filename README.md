# Tesu

Hester (`hester-fluid-demo.squarespace.com`) ke design system pe bani website.
Next.js 16 · React 19 · Tailwind v4 · shadcn/ui · TypeScript.

Products, orders aur payment **.NET backend** sambhalta hai — `../backend/`.

---

## Chalu kaise karein

Do cheezein chalni chahiye: backend, phir ye site.

```bash
# 1. Backend (alag terminal mein)
cd ../backend
dotnet run --project src/Tesu.Api      # http://localhost:5219

# 2. Ye site
npm install
npm run dev                            # http://localhost:3000
```

`.env.local` mein bas ek cheez chahiye:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5219
```

Razorpay ki keys ab yahan **nahi** hain — wo backend ke paas hain, kyunki secret
key browser ke paas nahi honi chahiye.

### ⚠️ Vercel pe deploy karne se pehle

**`NEXT_PUBLIC_API_URL` Vercel mein set karna ZAROORI hai**
(Settings → Environment Variables), warna build machine `localhost:5219` pe
connect karne ki koshish karegi — jahan kuch nahi hota.

Site build to phir bhi ho jaayegi (API na mile to catalog khaali chhod dete
hain, deploy fail nahi hota), par shop page pe products nahi aayenge aur build
log mein warning dikhegi:

```
[tesu] Shop products API se nahi aaya (...): fetch failed.
```

Ye warning dikhe to do cheezein check karo:
1. `NEXT_PUBLIC_API_URL` sahi hai?
2. API chalu hai aur internet se pahunchi jaa sakti hai? (`localhost` Vercel se
   kabhi nahi pahunchega — API ko AWS pe deploy karna hoga.)

---

## Content kahan badalna hai

| Kya | Kahan |
|---|---|
| Products, price, stock | **Admin portal** (database) — deploy ki zarurat nahi |
| Shipping rate, free-shipping limit, quantity limit | **Admin portal** (`dbo.Settings`) |
| Brand naam, contact, nav, homepage text, Our Story | `src/content/site.ts` |
| Recipes | `src/content/recipes.ts` |

Marketing ka text jaan-bujh ke code mein hai — wo git mein version-controlled
rehta hai aur review ho sakta hai. Sirf commerce ka data database mein gaya hai.

`src/content/products.ts` mein ab sirf `Product` type aur `formatPrice` bacha
hai; products khud API se aate hain.

Baaki jagah `TODO:` likha hai jahan abhi placeholder hai — `TODO` search karo.

**Photos**: `public/images/` mein daalo. Kaunsi file kahan jaati hai, wo
`public/images/README.md` mein likha hai. Jab tak photo nahi hai, us jagah
file ka naam likha ek halka box dikhega.

---

## Brand colour

`src/app/globals.css` ke sabse upar:

```css
--brand: #b78419;        /* logo ka gold — accents, borders */
--brand-deep: #8a6314;   /* text links (chhote text pe contrast ke liye) */
--brand-light: #e8bc54;  /* buttons aur selected tags */
--brand-tint: #f6f6f6;   /* halka neutral grey — placeholders */
```

`--brand` seedha logo file se sample kiya gaya hai. Baaki do isliye alag hain
kyunki contrast alag-alag jagah alag chahiye:

| | Contrast | Kahan |
|---|---|---|
| safed text on `#b78419` | 3.3:1 ✗ | AA (4.5:1) fail — isliye kahin use nahi |
| safed text on `#8a6314` | 5.2:1 ✓ | text links |
| gehra text on `#e8bc54` | 10.6:1 ✓ | buttons, selected tags |

Isi wajah se buttons halke gold pe **gehre text** ke saath hain, safed ke nahi.

**Background hamesha white rehta hai** — koi cream, beige ya black nahi.
Gold sirf accent hai. Sections ke liye `theme="bright"` (solid gold
background) sirf tab use hota hai jab peeche photo ho.

---

## Design system

Hester ke compiled CSS se nikaale gaye exact values:

| | |
|---|---|
| Font | Poppins — poori site pe bas yahi ek |
| Body | 300 weight, 17px, line-height 1.8 |
| Headings | 500 weight, line-height 1.4, koi CAPS nahi, letter-spacing 0 |
| Sizes | H1 68px · H2 47.6px · H3 37.4px · H4 20.4px |
| Buttons | radius 6.8px, padding 1.2em × 2.004em, weight 500, tracking 0.02em |
| Layout | max-width 1400px, side padding 4vw (mobile 6vw) |

### Section themes

Har section ko ek theme milti hai, aur us section ke andar ke colours
(text, button) apne aap us theme se aate hain — bilkul Hester ki tarah:

```tsx
<Section theme="white">   {/* safed bg, kaala text, brand button */}
<Section theme="bright">  {/* brand bg, safed text, safed button */}
<Section theme="tint">    {/* halka tint bg, kaala text, brand button */}
```

`height` prop se vertical spacing set hoti hai: `large` (poori screen),
`medium`, `small`, `auto`.

---

## Structure

```
src/
  app/
    page.tsx                 homepage — hero banner, products, gifting,
                             image break, gallery
    our-story/               brand story
    shop/                    product grid + gifting
    shop/[slug]/             product page
    recipes/                 recipe grid (abhi hidden)
    recipes/[slug]/          recipe page (abhi hidden)
    cart/                    cart
    checkout/                address + state dropdown + payment
    order-confirmed/         thank you
  components/
    section.tsx              Section + Container
    media.tsx                image + placeholder fallback
    responsive-media.tsx     desktop wide / mobile tall photo
    product-media.tsx        box se bottle (hover / scroll)
    gifting-section.tsx      combo chuno, combo photo dikhe
    site-header.tsx          logo center, nav split, cart
    site-footer.tsx
    product-card.tsx
    ui/                      shadcn components
  content/                   ← marketing text yahan (products nahi)
  lib/
    api.ts                   .NET backend se baat — saare fetch yahin se
    cart-types.ts            cart lines ka shape (koi price nahi)
    cart-store.tsx           cart (localStorage mein save hota hai)
    use-cart-pricing.ts      cart ka daam server se laata hai
    gifting.ts               combo se photo ka path banata hai
scripts/
  place-images.mjs           npm run images
```

---

## Product photo ka behaviour

Har product ki do photo hoti hai — `box` aur `bottle`.

| Kahan | Kya hota hai |
|---|---|
| Desktop / laptop (bada screen + mouse) | Box dikhta hai, hover pe bottle |
| Mobile / tab | Scroll ke saath box upar se bottle mein badalta hai — screen ke beech mein aadhi bottle + aadha box |
| "Reduce motion" on ho | Koi animation nahi, seedha bottle |
| Box ki photo na ho | Sirf bottle. Photo daalte hi effect apne aap chalu |

Code: `src/components/product-media.tsx`

---

## Gifting section

Homepage pe products ke just neeche. User flavours chunta hai aur us combo
ka gift-pack photo dikhta hai.

Photo ka path slugs se **apne aap** banta hai — alphabetical order, hyphen
se jude hue. `acacia` + `tulsi` → `/images/gifting/acacia-tulsi.webp`.
Naya combo add karne ke liye sirf image file daalni hai, code nahi chhedna.

Ek gift box mein **theek 2 flavours** aate hain (`gifting.minFlavours` /
`maxFlavours`), kyunki gift-pack ki photos sirf jodi ki hain.

Code: `src/components/gifting-section.tsx`, `src/lib/gifting.ts`

---

## Order kahan jaata hai

```
checkout form
   → POST {API}/api/checkout
        order DATABASE MEIN BAN JAATA HAI (payment se PEHLE), stock rok liya
        jaata hai, aur Razorpay order khulta hai. Total hamesha server pe
        catalog se banta hai — client ka bheja hua price kabhi trust nahi karte.
   → Razorpay ki payment window
   → do raste, dono order confirm kar sakte hain:
        a) browser ka callback  → POST {API}/api/checkout/verify
        b) Razorpay ka webhook  → POST {API}/api/webhooks/razorpay
```

Do raste isliye hain kyunki pehle sirf browser wala tha: user paise dekar tab
band kar de to order sirf Razorpay ke paas rehta tha, hamare paas kahin nahi.
Webhook browser se matlab nahi rakhta, isliye ab order kabhi kho nahi sakta.

Dono mein se jo pehle pahunche wahi confirm karta hai; doosra chup-chaap kuch
nahi karta. (Backend mein ek conditional UPDATE ye race decide karta hai, taaki
stock do baar na kate aur email do baar na jaaye.)

Orders ab SQL Server mein hain aur admin portal se dikhte hain — Google Sheet
nahi rahi. Confirmation email backend ke outbox se jaati hai.

Poori detail: `../backend/README.md`.

---

## Abhi baaki hai

- [ ] **Razorpay test keys** backend mein daalni hain (`TESU_Razorpay__KeyId` /
      `__KeySecret`) — inke bina checkout "Payments are not configured yet."
      bolega. Ab ye keys backend ki hain, is site ki nahi.
- [ ] **Stock daalna** — admin portal se. Abhi 0 hai, isliye sab "Sold out"
      dikhta hai. (Jaan-bujh ke — jhoothi stock dikhane se behtar hai.)
- [ ] **Shipping rate confirm karna** — abhi ₹99 flat aur ₹1500 se upar free.
      Ab ye admin settings mein hai, code mein nahi.
- [ ] **Admin portal ka UI** — API taiyaar hai (`/api/admin/*`), `/admin`
      pages banne baaki hain
- [ ] Asli phone number (abhi placeholder `+91 0000000000` hai) aur
      street address, plus Instagram / Facebook ke links
- [ ] Our Story ka draft text apne shabdon mein badalna, aur gallery ki
      4 photos ke alt texts (`src/content/site.ts` — `TODO` search karo)
- [ ] Banner 2 aur 3 abhi kahin lagi nahi hain (`public/images/` mein padi hain)
- [ ] Recipes page abhi hidden hai — `features.recipes` true karte hi wapas
- [ ] Three.js (baad mein add karna tay hua tha)

## Hata diya gaya

- **Newsletter** — section, form component aur `/api/newsletter` route,
  teenon hata diye gaye.
- **`/api/checkout` aur `/api/checkout/verify`** — ab backend mein hain.
- **`lib/order.ts`, `lib/razorpay.ts`, `lib/sheets.ts`, `lib/order-record.ts`**
  — inka kaam backend karta hai. Pricing ab client bundle mein hai hi nahi,
  isliye use badla nahi jaa sakta.
- **Google Sheets** — orders SQL Server mein jaate hain. `.env.local` mein
  purani values comment kar di hain; sheet se data nikal lo phir hata dena.
- **`docs/google-apps-script.js`** — ab use nahi hota, reference ke liye pada hai.
