# Tesu

Hester (`hester-fluid-demo.squarespace.com`) ke design system pe bani website.
Next.js 16 · React 19 · Tailwind v4 · shadcn/ui · TypeScript.

---

## Chalu kaise karein

```bash
npm install
npm run dev      # http://localhost:3000
```

Payment test karna ho to pehle keys daalo:

```bash
cp .env.example .env.local
# .env.local mein Razorpay ki test keys bhar do
```

---

## Content kahan badalna hai

**Code ko haath lagane ki zarurat nahi.** Saara text, image path aur link
sirf teen files mein hai:

| File | Kya hai isme |
|---|---|
| `src/content/site.ts` | Brand naam, contact, nav, homepage ka saara text, Our Story |
| `src/content/products.ts` | Saare products — naam, price, description, photo |
| `src/content/recipes.ts` | Saari recipes |

Har jagah `TODO:` likha hai jahan abhi placeholder hai. `TODO` search karo —
poori list mil jaayegi.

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
    checkout/                address + payment
    order-confirmed/         thank you
    api/checkout/            Razorpay order banata hai
    api/checkout/verify/     payment signature verify karta hai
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
  content/                   ← saara text yahan
  lib/
    cart-types.ts            cart lines (product + gift box)
    cart-store.tsx           cart (localStorage mein save hota hai)
    order.ts                 total server pe calculate hota hai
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

Payment ke baad ka poora rasta:

```
checkout form
   → /api/checkout
        total server pe products.ts se calculate hota hai (client ka price
        kabhi trust nahi karte), aur customer ki details Razorpay order ke
        `notes` mein chali jaati hain
   → Razorpay ki payment window
   → /api/checkout/verify
        1. signature verify (iske bina koi bhi nakli success bhej sakta hai)
        2. order Razorpay se wapas padha jaata hai — notes wahi milte hain
           jo humne khud likhe the, isliye unpe bharosa kiya jaa sakta hai
        3. Google Sheet mein row + confirmation email
```

Isi wajah se koi database nahi chahiye — order ki details Razorpay ke paas
hi rehti hain aur zaroorat padne pe wahin se aati hain.

Sheet aur email dono "fail ho jaayein to bhi chalega" hain. Payment ho chuka
hota hai, to unki dikkat se user ko error dikhana galat hoga — wo sirf server
log mein jaata hai.

### Sheet + email ka setup (ek hi cheez)
`docs/google-apps-script.js` kholo — usme step-by-step likha hai. Chhota sa
Apps Script apni Google Sheet mein paste karna hai, "web app" deploy karna
hai, aur uska URL + secret `.env.local` mein daalna hai.

Wahi ek script **dono** kaam karta hai — sheet mein row bhi daalta hai aur
customer ko confirmation email bhi bhejta hai (aapki copy ke saath).

Isliye koi alag email service (Resend / SendGrid) nahi chahiye, na koi
domain verification, na DNS records. Email seedha aapke Gmail se jaati hai,
to customer "Reply" dabaye to aapke inbox mein aata hai. Normal Gmail pe
roz 100 email ki limit hai (Google Workspace pe 1500) — shuruaat ke liye
kaafi zyada.

Google Cloud project ya service account bhi kuch nahi chahiye.

---

## Abhi baaki hai

- [ ] **Razorpay keys** `.env.local` mein — inke bina checkout nahi chalega
- [ ] **Shipping rate confirm karna** — abhi ₹99 flat aur ₹1500 se upar free
      hai, dono placeholder hain (`src/content/site.ts` ke `commerce` mein)
- [ ] Google Sheet ka webhook URL + secret (`docs/google-apps-script.js`)
      — isse orders sheet mein bhi aayenge aur email bhi jaayegi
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
