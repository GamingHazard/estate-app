import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "../../shared/queryClient";

const REGISTERED_DEVICE_TOKEN_KEY = "registeredNotificationDeviceToken";
const NOTIFICATION_DEVICE_CLEANUP_KEY =
  "registeredNotificationDeviceCleanupKey";
const PENDING_NOTIFICATION_CLEANUP_KEY =
  "pendingNotificationDeviceCleanup";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  category: string;
  eventType: string;
  data: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
  actionLabel?: string;
};

export type NotificationsPage = {
  notifications: NotificationItem[];
  unreadCount: number;
  nextCursor: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseNotification = (value: unknown): NotificationItem => {
  if (!isRecord(value)) {
    throw new Error("The server returned an invalid notification.");
  }

  const id = value.id ?? value._id;
  const body = value.body ?? value.message;
  const eventType = value.eventType ?? value.type;
  const data = value.data ?? {};
  const createdAt = value.createdAt;
  const actionLabel = value.actionLabel;

  if (
    typeof id !== "string" ||
    typeof value.title !== "string" ||
    typeof body !== "string" ||
    typeof value.category !== "string" ||
    typeof eventType !== "string" ||
    !isRecord(data) ||
    typeof createdAt !== "string" ||
    (actionLabel !== undefined && typeof actionLabel !== "string")
  ) {
    throw new Error("The server returned an invalid notification.");
  }

  return {
    id,
    title: value.title,
    body,
    category: value.category,
    eventType,
    data,
    isRead: value.read === true || value.readAt != null,
    createdAt,
    actionLabel: typeof actionLabel === "string" ? actionLabel : undefined,
  };
};

const parseNotificationsPage = (value: unknown): NotificationsPage => {
  if (
    !isRecord(value) ||
    !Array.isArray(value.notifications) ||
    typeof value.unreadCount !== "number" ||
    !Number.isInteger(value.unreadCount) ||
    value.unreadCount < 0 ||
    (value.nextCursor !== null && typeof value.nextCursor !== "string")
  ) {
    throw new Error("The server returned an invalid notifications response.");
  }

  return {
    notifications: value.notifications.map(parseNotification),
    unreadCount: value.unreadCount,
    nextCursor: value.nextCursor,
  };
};

export const getNotifications = async (
  before?: string | null,
  limit = 50,
): Promise<NotificationsPage> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", before);
  const response = await apiRequest(
    "GET",
    `/notifications?${params.toString()}`,
  );
  return parseNotificationsPage(await response.json());
};

export const markNotificationRead = async (id: string) => {
  await apiRequest("PATCH", `/notifications/${encodeURIComponent(id)}/read`);
};

export const markAllNotificationsRead = async () => {
  await apiRequest("PATCH", "/notifications/read-all");
};

export const deleteNotification = async (id: string) => {
  await apiRequest("DELETE", `/notifications/${encodeURIComponent(id)}`);
};

export const deleteAllNotifications = async () => {
  await apiRequest("DELETE", "/notifications");
};

export const registerNotificationDeviceToken = async (
  token: string,
  platform: "ios" | "android",
) => {
  const previousToken = await AsyncStorage.getItem(
    REGISTERED_DEVICE_TOKEN_KEY,
  );
  if (previousToken && previousToken !== token) {
    await unregisterNotificationDeviceToken();
  }
  const response = await apiRequest("POST", "/notifications/device-token", {
    token,
    platform,
  });
  const payload: unknown = await response.json();
  if (
    !isRecord(payload) ||
    !isRecord(payload.deviceToken) ||
    typeof payload.cleanupCredential !== "string" ||
    payload.cleanupCredential.length === 0
  ) {
    throw new Error("The server returned an invalid device registration.");
  }
  await AsyncStorage.multiSet([
    [REGISTERED_DEVICE_TOKEN_KEY, token],
    [NOTIFICATION_DEVICE_CLEANUP_KEY, payload.cleanupCredential],
  ]);
  await AsyncStorage.removeItem(PENDING_NOTIFICATION_CLEANUP_KEY);
};

export const unregisterNotificationDeviceToken = async () => {
  const token = await AsyncStorage.getItem(REGISTERED_DEVICE_TOKEN_KEY);
  if (!token) {
    await AsyncStorage.multiRemove([
      NOTIFICATION_DEVICE_CLEANUP_KEY,
      PENDING_NOTIFICATION_CLEANUP_KEY,
    ]);
    return;
  }

  await AsyncStorage.setItem(PENDING_NOTIFICATION_CLEANUP_KEY, "true");
  const authToken = await AsyncStorage.getItem("authToken");
  const cleanupKey = await AsyncStorage.getItem(
    NOTIFICATION_DEVICE_CLEANUP_KEY,
  );
  if (cleanupKey) {
    await apiRequest("DELETE", "/notifications/device-token/cleanup", {
      token,
      cleanupCredential: cleanupKey,
    });
  } else if (authToken) {
    await apiRequest("DELETE", "/notifications/device-token", { token });
  } else {
    throw new Error("A device cleanup credential is not available.");
  }

  await AsyncStorage.multiRemove([
    REGISTERED_DEVICE_TOKEN_KEY,
    NOTIFICATION_DEVICE_CLEANUP_KEY,
    PENDING_NOTIFICATION_CLEANUP_KEY,
  ]);
};

export const retryPendingNotificationDeviceCleanup = async () => {
  const isPending = await AsyncStorage.getItem(
    PENDING_NOTIFICATION_CLEANUP_KEY,
  );
  if (isPending === "true") {
    await unregisterNotificationDeviceToken();
  }
};
