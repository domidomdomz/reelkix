export const FB_URL: string = import.meta.env.VITE_FB_URL || "https://facebook.com/reelkix";
export const IG_URL: string = import.meta.env.VITE_IG_URL || "https://instagram.com/reelkix";
export const TIKTOK_URL: string =
  import.meta.env.VITE_TIKTOK_URL || "https://www.tiktok.com/@reel.kix";

export const SOCIAL_LINKS = [
  { id: "facebook", label: "Facebook", href: FB_URL },
  { id: "instagram", label: "Instagram", href: IG_URL },
  { id: "tiktok", label: "TikTok", href: TIKTOK_URL },
] as const;

export type SocialId = (typeof SOCIAL_LINKS)[number]["id"];
