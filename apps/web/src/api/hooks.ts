import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import type { AppNotification, GroupDetails, GroupSummary, InvitePreview, RevealMode, User } from "./types";

export const keys = {
  me: ["me"] as const,
  groups: ["groups"] as const,
  group: (id: string) => ["group", id] as const,
  invite: (code: string) => ["invite", code] as const,
  notifications: ["notifications"] as const,
  telegramLink: ["telegramLink"] as const,
};

interface AuthResult {
  user: User;
  token: string;
}

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => {
      if (!api.tokens.get()) return null;
      try {
        return (await api.get<{ user: User }>("/me")).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          api.tokens.clear();
          return null;
        }
        throw error;
      }
    },
    staleTime: Infinity,
  });
}

function useAuthMutation<V>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (values: V) => api.post<AuthResult>(path, values),
    onSuccess: ({ user, token }) => {
      api.tokens.set(token);
      client.setQueryData(keys.me, user);
    },
  });
}

export const useSignIn = () => useAuthMutation<{ email: string; password: string }>("/auth/login");

export const useTelegramSignIn = () => useAuthMutation<{ initData: string }>("/auth/telegram");

export const useSignUp = () => useAuthMutation<{ email: string; password: string; name: string }>("/auth/register");

function endSession(client: QueryClient): void {
  api.tokens.clear();
  client.setQueryData(keys.me, null);
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== keys.me[0] });
}

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/auth/logout"),
    onSettled: () => endSession(client),
  });
}

export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Pick<User, "name" | "santaAvatar" | "avatar" | "locale">>) => api.patch<{ user: User }>("/me", patch),
    onSuccess: ({ user }) => client.setQueryData(keys.me, user),
  });
}

export function useDeleteMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete("/me"),
    onSuccess: () => endSession(client),
  });
}

export function useGroups() {
  return useQuery({ queryKey: keys.groups, queryFn: async () => (await api.get<{ groups: GroupSummary[] }>("/groups")).groups });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: keys.group(id),
    queryFn: async () => (await api.get<{ group: GroupDetails }>(`/groups/${id}`)).group,
    refetchInterval: 15_000,
  });
}

export interface GroupInput {
  name: string;
  budget: number;
  drawAt: string;
  exchangeAt: string;
  reveal: RevealMode;
}

export function useCreateGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: GroupInput) => (await api.post<{ group: GroupSummary }>("/groups", input)).group,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.groups }),
  });
}

export function useInvite(code: string) {
  return useQuery({
    queryKey: keys.invite(code),
    queryFn: async () => (await api.get<{ group: InvitePreview }>(`/invites/${encodeURIComponent(code)}`)).group,
    enabled: code.length >= 4,
    retry: false,
  });
}

export function useJoin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => (await api.post<{ group: GroupSummary }>(`/invites/${encodeURIComponent(code)}/join`)).group,
    onSuccess: () => client.invalidateQueries({ queryKey: keys.groups }),
  });
}

export function useTelegramLink(enabled: boolean) {
  return useQuery({
    queryKey: keys.telegramLink,
    queryFn: async () => (await api.get<{ url: string }>("/me/telegram")).url,
    enabled,
    retry: false,
    staleTime: 20 * 60_000,
  });
}

export function useUnlinkTelegram() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete<{ user: User }>("/me/telegram"),
    onSuccess: ({ user }) => {
      client.setQueryData(keys.me, user);
      client.invalidateQueries({ queryKey: keys.telegramLink });
    },
  });
}

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: keys.notifications,
    queryFn: () => api.get<{ items: AppNotification[]; unread: number }>("/notifications"),
    enabled,
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationsRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/notifications/read"),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.notifications }),
  });
}

export interface TelegramLoginStart {
  token: string;
  code: string;
  url: string;
  expiresAt: string;
}

export function useTelegramWebLogin() {
  const client = useQueryClient();
  const start = useMutation({ mutationFn: () => api.post<TelegramLoginStart>("/auth/telegram/start") });
  const poll = async (token: string): Promise<boolean> => {
    const result = await api.post<{ status: "pending" } | ({ status: "done" } & AuthResult)>("/auth/telegram/poll", { token });
    if (result.status !== "done") return false;
    api.tokens.set(result.token);
    client.setQueryData(keys.me, result.user);
    return true;
  };
  return { start, poll };
}
