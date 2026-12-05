export const SANTA_AVATARS = ["moroz", "hood", "mitten", "bauble", "hat", "house"] as const;

export type SantaAvatar = (typeof SANTA_AVATARS)[number];
