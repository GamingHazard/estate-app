import { useCallback, useMemo } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../../features/auth/AuthContext";
import {
  deleteAllNotifications,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../features/notifications/notificationsApi";

export const notificationsQueryKey = (userId: string | null) =>
  ["notifications", userId] as const;

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => notificationsQueryKey(user?.id ?? null),
    [user?.id],
  );
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => getNotifications(pageParam, 50),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(user?.id),
    refetchOnMount: true,
    staleTime: 30_000,
  });

  const invalidateNotifications = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    [queryClient, queryKey],
  );
  const readOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: invalidateNotifications,
  });
  const readAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: invalidateNotifications,
  });
  const deleteOneMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: invalidateNotifications,
  });
  const deleteAllMutation = useMutation({
    mutationFn: deleteAllNotifications,
    onSuccess: invalidateNotifications,
  });

  const markAsRead = useCallback(
    (id: string) => readOneMutation.mutateAsync(id),
    [readOneMutation.mutateAsync],
  );
  const markAllAsRead = useCallback(
    () => readAllMutation.mutateAsync(),
    [readAllMutation.mutateAsync],
  );
  const remove = useCallback(
    (id: string) => deleteOneMutation.mutateAsync(id),
    [deleteOneMutation.mutateAsync],
  );
  const clearAll = useCallback(
    () => deleteAllMutation.mutateAsync(),
    [deleteAllMutation.mutateAsync],
  );
  const notifications = useMemo(
    () => query.data?.pages.flatMap((page) => page.notifications) ?? [],
    [query.data?.pages],
  );
  const getById = useCallback(
    (id: string) =>
      notifications.find((notification) => notification.id === id),
    [notifications],
  );

  const getUnread = useCallback(
    () => notifications.filter((notification) => !notification.isRead),
    [notifications],
  );

  return {
    notifications,
    unreadCount: query.data?.pages[0]?.unreadCount ?? 0,
    getUnread,
    getById,
    markAsRead,
    markAllAsRead,
    remove,
    clearAll,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isMutating:
      readOneMutation.isPending ||
      readAllMutation.isPending ||
      deleteOneMutation.isPending ||
      deleteAllMutation.isPending,
  };
}
