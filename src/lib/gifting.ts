import { gifting } from "@/content/site";

/**
 * Chune hue products se ek stable key banata hai.
 * Order maayne nahi rakhta — Tulsi+Acacia aur Acacia+Tulsi, dono ki
 * ek hi key banti hai, isliye ek hi photo dono ke liye kaafi hai.
 */
export function comboKey(slugs: string[]): string {
  return [...slugs].sort().join("-");
}

/** Us combo ki gift-pack photo ka path */
export function comboImage(slugs: string[]): string {
  const key = comboKey(slugs);
  return (
    gifting.imageOverrides[key] ??
    `/images/gifting/${key}.${gifting.imageExtension}`
  );
}
