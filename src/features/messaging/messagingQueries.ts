import type { QueryClient, QueryFunction } from "@tanstack/react-query";
import { OFFLINE_QUERY_CACHE_MAX_AGE } from "../../shared/offlineQueryCache";
import { getConversations, getMessages } from "./messagingApi";

export const messagingQueryKeys = {
  root: ["messaging"] as const,
  conversations: (userId: string | null, archived: boolean) =>
    ["messaging", "conversations", userId, archived] as const,
  messages: (userId: string | null, conversationId: string | null) =>
    ["messaging", "messages", userId, conversationId] as const,
};

export const conversationsQueryOptions = (
  userId: string | null,
  archived: boolean,
) => ({
  queryKey: messagingQueryKeys.conversations(userId, archived),
  queryFn: () => getConversations(archived),
  enabled: Boolean(userId),
  staleTime: 30_000,
  gcTime: OFFLINE_QUERY_CACHE_MAX_AGE,
  refetchOnMount: "always" as const,
});

export const messagesQueryOptions = (
  userId: string | null,
  conversationId: string | null,
) => {
  const queryKey = messagingQueryKeys.messages(userId, conversationId);
  const queryFn: QueryFunction<
    Awaited<ReturnType<typeof getMessages>>,
    typeof queryKey,
    string | undefined
  > = ({ pageParam }) => {
    if (!conversationId) {
      throw new Error("A conversation is required to load messages.");
    }
    return getMessages(conversationId, pageParam);
  };
  return {
    queryKey,
    queryFn,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: Awaited<ReturnType<typeof getMessages>>) =>
      lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined,
    enabled: Boolean(userId && conversationId),
    staleTime: 30_000,
    gcTime: OFFLINE_QUERY_CACHE_MAX_AGE,
    refetchOnMount: false,
  };
};

export const clearMessagingQueriesForAccount = (
  queryClient: QueryClient,
  keepUserId?: string,
) => {
  queryClient.removeQueries({
    predicate: (query) =>
      query.queryKey[0] === messagingQueryKeys.root[0] &&
      (!keepUserId || query.queryKey[2] !== keepUserId),
  });
};
