# Images

Ye folder **haath se nahi bharna**. Raw photos `D:\Nectabee rakhi\IMAGES\`
mein daalo aur project folder se ye chala do:

```bash
npm run images
```

Script (`scripts/place-images.mjs`) sab kuch khud kar deti hai — WebP mein
convert, sahi size pe resize, sahi naam aur folder. Pichhli baar isne
**51.6MB ko 2.4MB** kar diya tha (95% chhota).

Nayi photo aaye to script ki `jobs` list mein ek line jodo aur dobara chala do.

---

## Abhi kya-kya hai

### Products — `products/`
`{flavour}-bottle.webp` aur `{flavour}-box.webp`, chaaron flavours ke liye
(`tulsi`, `acacia`, `multifloral`, `barseem`). 1400×1750 (4:5).

Desktop pe box dikhta hai, hover pe bottle. Mobile pe scroll ke saath badalta hai.

### Gift combos — `gifting/`
6 photos, 1400×1120 (5:4). Naam **hamesha alphabetical order** mein:

```
acacia-barseem      acacia-multifloral   acacia-tulsi
barseem-multifloral barseem-tulsi        multifloral-tulsi
```

Gift box mein theek 2 flavours aate hain, isliye 6 jodi ki photos hi kaafi hain.
Single flavour ki photos nahi hain — isliye 2 chunne par hi
"Add gift box" button chalu hota hai.

### Banners
Har banner ke do version hain — desktop (16:9) aur mobile (9:16):

| File | Kahan lagi hai |
|---|---|
| `bottle-banner-wide.webp` / `bottle-banner-tall.webp` | **Homepage ka hero** |
| `banner-1-wide.webp` / `banner-1-tall.webp` | *abhi kahin nahi* |
| `banner-2-wide.webp` / `banner-2-tall.webp` | *abhi kahin nahi* |
| `banner-3-wide.webp` / `banner-3-tall.webp` | *abhi kahin nahi* |

> Hero ki photo mein koi text ya button chhapa hua **nahi** hai — heading,
> sub-line aur button asli HTML text hain jo photo ke neeche aate hain.
> Copy badalni ho to `src/content/site.ts` ke `home.hero` mein badlo,
> nayi photo banwane ki zarurat nahi.
>
> Banner 1 isse alag hai: uske desktop version mein text aur button photo ke
> andar hi chhape hue hain. Use dobara hero banana ho to uske chhape hue
> button ki position phir se maapni padegi.

### Baaki
| File | Kahan |
|---|---|
| `break-wide.webp` / `break-tall.webp` | Homepage ka image break (chaaron jars) |
| `story-wide.webp` / `story-tall.webp` | Our Story page |
| `gallery-1..4.webp` | Homepage ke neeche 4-photo grid, 1100×1100 |
| `dihat-logo.png` | Poora logo — "dihat" + "ROOTED IN RURAL INDIA". **Header mein isi ka use hai** |
| `dihat-wordmark.png` | Sirf "dihat", bina tagline ke — abhi kahin use nahi, chahiye to maujood hai |

> Poora logo use ho raha hai, isliye header mein logo ki height 68px hai
> (56px nahi). Aadhi height tagline le jaati hai — 56px pe "dihat" itna
> chhota pad jaata ki wordmark se halka lagne lagta.
>
> Logo badlo to **naya naam** rakhna, purani file ko overwrite mat karna.
> Overwrite karne pe URL wahi rehta hai, aur browser/CDN puraana logo cache
> se dikhate rehte hain — live site pe wo hafton chal sakta hai. Yahi hua
> tha jab tesu se dihat pe aaye: file badal di thi, par header mein purana
> logo hi dikh raha tha.

---

## Desktop aur mobile ke liye alag photo

Jahan `-wide` aur `-tall` dono hain, wahan `<ResponsiveMedia>` component
lagta hai. Browser `<picture>` ke through **sirf ek hi** photo download
karta hai — 768px se upar wide, neeche tall.

---

## Abhi bhi baaki

- Har photo ka **alt text** — `src/content/site.ts` mein `TODO:` search karo
  (gallery ke 4 aur story ka). Ye Google aur screen readers ke liye zaroori hai.
- Banner 2 aur 3 kahan lagane hain, ye tay karna hai.
