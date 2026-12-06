import type { Locale } from "../i18n/translator";

export type GroupStatus = "open" | "drawn" | "revealed";

export interface User {
  id: string;
  name: string;
  email: string | null;
  avatar: string | null;
  santaAvatar: string;
  locale: Locale;
  hasTelegram: boolean;
}

export interface AppNotification {
  id: string;
  kind: string;
  groupId: string | null;
  groupName: string | null;
  params: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

export type RevealMode = "exchange" | "manual" | "never";

export interface ProductPreview {
  url: string;
  store: "kaspi" | "wildberries" | "ozon";
  found: boolean;
  title: string | null;
  imageUrl: string | null;
  price: number | null;
}

export interface GroupSummary {
  id: string;
  name: string;
  budget: number;
  drawAt: string;
  exchangeAt: string;
  status: GroupStatus;
  reveal: RevealMode;
  isOwner: boolean;
  inviteCode?: string;
  members?: number;
}

export interface Member {
  id: string;
  name: string;
  avatar: string | null;
  wishlistReady: boolean;
}

export interface GroupDetails extends GroupSummary {
  memberList: Member[];
}

export interface InvitePreview {
  name: string;
  budget: number;
  exchangeAt: string;
  status: GroupStatus;
}

export interface WishlistItem {
  id: string;
  title: string;
  note: string | null;
  url: string | null;
  store: string | null;
  price: number | null;
  imageUrl: string | null;
  createdAt: string;
}

export interface Wishlist {
  items: WishlistItem[];
  dontGive: string | null;
  sizes: string | null;
  letter: string | null;
}

export interface Recipient {
  receiver: { id: string; name: string; avatar: string | null };
  wishlist: Wishlist;
  boughtAt: string | null;
  receivedAt: string | null;
  thanks: string | null;
}

export interface SantaView {
  santaAvatar: string;
  bought: boolean;
  receivedAt: string | null;
  thanks: string | null;
}

export interface Progress {
  total: number;
  bought: number;
  received: number;
}

export interface Exclusion {
  id: string;
  a: string;
  b: string;
}

export interface ChatMessage {
  id: string;
  mine: boolean;
  body: string;
  createdAt: string;
  read: boolean;
}

export type ChatWith = "santa" | "recipient";

export interface Pair {
  giver?: { id: string; name: string; avatar: string | null };
  receiver?: { id: string; name: string; avatar: string | null };
  thanks: string | null;
}

export interface ChatSummary {
  last: ChatMessage | null;
  unread: number;
}

export type ChatOverview = Record<ChatWith, ChatSummary>;
