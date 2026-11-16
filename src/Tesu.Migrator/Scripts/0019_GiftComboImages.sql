/*
    Gift box ki ASLI photos.

    0014 aur 0017 ne bundles banate waqt ImageUrl mein ek hi generic
    photo daal di thi (do-jar walon ke liye purani `/images/gifting/`
    wali, baaki sab ke liye `gift-set.webp`). Ab har combination ki
    apni photo hai — 15 combo, 15 photos.

    Kaam ki jagah: ye URL cart aur checkout ki line pe dikhta hai jab
    server order ka hisaab bhejta hai. Frontend apni taraf se bhi wahi
    rasta banata hai (`comboImage()` in gift-collections.ts), isliye
    dono jagah ek hi photo aati hai.

    Naam ka niyam wahi purana: slug sort karke '-' se jode
    (`Bundle.BuildKey` / `comboKey()`). Isliye yahan koi nayi list
    nahi banayi — seedha BundleKey se rasta ban jaata hai.

    Idempotent: dobara chalane pe kuch nahi badalta.
*/
UPDATE dbo.Bundles
SET    ImageUrl  = '/images/gifting/combos/' + BundleKey + '.webp',
       UpdatedAt = SYSUTCDATETIME()
WHERE  ImageUrl IS NULL
   OR  ImageUrl <> '/images/gifting/combos/' + BundleKey + '.webp';
GO
