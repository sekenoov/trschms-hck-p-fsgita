export const SANTA_AVATARS = ["moroz", "hood", "mitten", "bauble", "hat", "house"] as const;

export type SantaAvatar = (typeof SANTA_AVATARS)[number];

export const PEOPLE_AVATARS = ["irbis", "bear", "penguin", "deer", "fox", "owl", "snowman", "bunny"] as const;

export type PeopleAvatar = (typeof PEOPLE_AVATARS)[number];
