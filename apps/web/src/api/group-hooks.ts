import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { keys, type GroupInput } from "./hooks";
import type { ChatMessage, ChatOverview, ChatWith, Exclusion, GroupDetails, Pair, ProductPreview, Progress, Recipient, RevealMode, SantaView, Wishlist, WishlistItem } from "./types";

const POLL = 4000;

export const groupKeys = {
  wishlist: (id: string) => ["group", id, "wishlist"] as const,
  recipient: (id: string) => ["group", id, "recipient"] as const,
  santa: (id: string) => ["group", id, "santa"] as const,
  progress: (id: string) => ["group", id, "progress"] as const,
  exclusions: (id: string) => ["group", id, "exclusions"] as const,
  pairs: (id: string) => ["group", id, "pairs"] as const,
  chats: (id: string) => ["group", id, "chats"] as const,
  chat: (id: string, chatWith: ChatWith) => ["group", id, "chat", chatWith] as const,
};

export function useWishlist(id: string) {
  return useQuery({ queryKey: groupKeys.wishlist(id), queryFn: () => api.get<Wishlist>(`/groups/${id}/wishlist`) });
}

export type ItemInput = Pick<WishlistItem, "title" | "note" | "url" | "store" | "price" | "imageUrl">;

export function useProductPreview() {
  return useMutation({ mutationFn: async (url: string) => (await api.post<{ product: ProductPreview }>("/wishlist/preview", { url })).product });
}

export function useRemindWishlist(id: string) {
  return useMutation({ mutationFn: () => api.post<{ notified: number }>(`/groups/${id}/remind-wishlist`) });
}

export function useSetReveal(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reveal: RevealMode) => api.put(`/groups/${id}/reveal`, { reveal }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.group(id), exact: true });
      client.invalidateQueries({ queryKey: keys.groups });
    },
  });
}

function useWishlistMutation<V>(id: string, run: (values: V) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: groupKeys.wishlist(id) });
      client.invalidateQueries({ queryKey: keys.group(id), exact: true });
    },
  });
}

export const useAddItem = (id: string) => useWishlistMutation(id, (input: ItemInput) => api.post(`/groups/${id}/wishlist`, input));

export const useUpdateItem = (id: string) =>
  useWishlistMutation(id, ({ itemId, ...input }: ItemInput & { itemId: string }) => api.patch(`/groups/${id}/wishlist/${itemId}`, input));

export const useRemoveItem = (id: string) => useWishlistMutation(id, (itemId: string) => api.delete(`/groups/${id}/wishlist/${itemId}`));

export const usePreferences = (id: string) =>
  useWishlistMutation(id, (prefs: Partial<Pick<Wishlist, "dontGive" | "sizes" | "letter">>) => api.put(`/groups/${id}/preferences`, prefs));

export function useRecipient(id: string, enabled: boolean) {
  return useQuery({ queryKey: groupKeys.recipient(id), queryFn: () => api.get<Recipient>(`/groups/${id}/recipient`), enabled, refetchInterval: POLL * 5 });
}

export function useSanta(id: string, enabled: boolean) {
  return useQuery({ queryKey: groupKeys.santa(id), queryFn: () => api.get<SantaView>(`/groups/${id}/santa`), enabled, refetchInterval: POLL * 5 });
}

export function useSetBought(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (bought: boolean) => api.put(`/groups/${id}/bought`, { bought }),
    onSuccess: () => client.invalidateQueries({ queryKey: groupKeys.recipient(id) }),
  });
}

export function useSetReceived(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { received: boolean; thanks?: string | null }) => api.put(`/groups/${id}/received`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: groupKeys.santa(id) }),
  });
}

export function useProgress(id: string, enabled: boolean) {
  return useQuery({ queryKey: groupKeys.progress(id), queryFn: () => api.get<Progress>(`/groups/${id}/progress`), enabled, refetchInterval: POLL * 5 });
}

export function useRemind(id: string) {
  return useMutation({ mutationFn: () => api.post<{ notified: number }>(`/groups/${id}/remind`) });
}

export function useOpenPairs(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`/groups/${id}/reveal`),
    onSuccess: () => client.invalidateQueries({ queryKey: ["group", id] }),
  });
}

export function usePairs(id: string, enabled: boolean) {
  return useQuery({ queryKey: groupKeys.pairs(id), queryFn: async () => (await api.get<{ pairs: Pair[] }>(`/groups/${id}/pairs`)).pairs, enabled });
}

export function useExclusions(id: string, enabled: boolean) {
  return useQuery({
    queryKey: groupKeys.exclusions(id),
    queryFn: async () => (await api.get<{ exclusions: Exclusion[] }>(`/groups/${id}/exclusions`)).exclusions,
    enabled,
  });
}

export function useAddExclusion(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (pair: { a: string; b: string }) => api.post(`/groups/${id}/exclusions`, pair),
    onSuccess: () => client.invalidateQueries({ queryKey: groupKeys.exclusions(id) }),
  });
}

export function useRemoveExclusion(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (exclusionId: string) => api.delete(`/groups/${id}/exclusions/${exclusionId}`),
    onSuccess: () => client.invalidateQueries({ queryKey: groupKeys.exclusions(id) }),
  });
}

export function useRemoveMember(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api.delete(`/groups/${id}/members/${userId}`),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.group(id) });
      client.invalidateQueries({ queryKey: keys.groups });
    },
  });
}

export function useRunDraw(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ participants: number }>(`/groups/${id}/draw`),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["group", id] });
      client.invalidateQueries({ queryKey: keys.groups });
    },
  });
}

export function useChats(id: string, enabled: boolean) {
  return useQuery({ queryKey: groupKeys.chats(id), queryFn: async () => (await api.get<{ chats: ChatOverview }>(`/groups/${id}/chats`)).chats, enabled, refetchInterval: POLL });
}

export function useChat(id: string, chatWith: ChatWith) {
  return useQuery({
    queryKey: groupKeys.chat(id, chatWith),
    queryFn: async () => (await api.get<{ messages: ChatMessage[] }>(`/groups/${id}/chat/${chatWith}`)).messages,
    refetchInterval: POLL,
  });
}

export function useSendMessage(id: string, chatWith: ChatWith) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => (await api.post<{ message: ChatMessage }>(`/groups/${id}/chat/${chatWith}`, { body })).message,
    onSuccess: (message) => {
      client.setQueryData<ChatMessage[]>(groupKeys.chat(id, chatWith), (list = []) => [...list, message]);
      client.invalidateQueries({ queryKey: groupKeys.chats(id) });
    },
  });
}

export function useUpdateGroup(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: GroupInput) => api.patch<{ group: GroupDetails }>(`/groups/${id}`, input),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.group(id) });
      client.invalidateQueries({ queryKey: keys.groups });
    },
  });
}
