import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthContext";
import { createMessagingSocket } from "../messaging/messagingApi";
import { useNotificationPreferences } from "../settings/useNotificationPreferences";
import {
  notificationsQueryKey,
} from "../../shared/hooks/useNotifications";
import {
  registerNotificationDeviceToken,
  retryPendingNotificationDeviceCleanup,
  unregisterNotificationDeviceToken,
} from "./notificationsApi";
import { openNotificationDetails } from "../../app/navigation/navigationRef";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

export function NotificationLifecycle() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const {
    preferences,
    preferencesLoading,
    preferencesLoadError,
    preferencesSaveError,
  } = useNotificationPreferences(user?.id ?? null, user?.role ?? null);
  const handledResponse = useRef<{
    requestId: string;
    handledAt: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let retryInFlight = false;
    const retryCleanup = async () => {
      if (!active || retryInFlight) return;
      retryInFlight = true;
      try {
        await retryPendingNotificationDeviceCleanup();
      } catch (error) {
        console.error("Unable to retry notification device cleanup:", error);
      } finally {
        retryInFlight = false;
      }
    };

    void NetInfo.fetch()
      .then((state) => {
        if (state.isConnected) void retryCleanup();
      })
      .catch((error) => {
        console.error("Unable to check notification cleanup connectivity:", error);
      });
    const connectivitySubscription = NetInfo.addEventListener((state) => {
      if (state.isConnected) void retryCleanup();
    });
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void retryCleanup();
    });

    return () => {
      active = false;
      connectivitySubscription();
      appStateSubscription.remove();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;

    let active = true;
    let socket: Awaited<ReturnType<typeof createMessagingSocket>> | undefined;
    const refreshInbox = () => {
      void queryClient.invalidateQueries({
        queryKey: notificationsQueryKey(user.id),
      });
    };

    void createMessagingSocket()
      .then((connectedSocket) => {
        if (!active) {
          connectedSocket.disconnect();
          return;
        }
        socket = connectedSocket;
        socket.on("notification:new", refreshInbox);
      })
      .catch((error) => {
        console.error("Unable to connect notification updates:", error);
      });

    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") refreshInbox();
      },
    );

    const receivedSubscription =
      Notifications.addNotificationReceivedListener(refreshInbox);
    const handleNotificationResponse = (
      response: Notifications.NotificationResponse,
    ) => {
      const requestId = response.notification.request.identifier;
      const previousResponse = handledResponse.current;
      if (
        previousResponse?.requestId === requestId &&
        Date.now() - previousResponse.handledAt < 2000
      ) {
        return;
      }
      handledResponse.current = { requestId, handledAt: Date.now() };

      const data = response.notification.request.content.data;
      if (
        typeof data === "object" &&
        data !== null &&
        "notificationId" in data &&
        typeof data.notificationId === "string"
      ) {
        openNotificationDetails(data.notificationId);
      }
      refreshInbox();
    };
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse,
      );

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!active || !response) return;
        handleNotificationResponse(response);
      })
      .catch((error) => {
        console.error("Unable to restore the notification response:", error);
      });

    return () => {
      active = false;
      socket?.off("notification:new", refreshInbox);
      socket?.disconnect();
      appStateSubscription.remove();
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [queryClient, user?.id]);

  useEffect(() => {
    if (!user?.id || preferencesLoading || Platform.OS === "web") return;
    const platform = Platform.OS;
    if (platform !== "ios" && platform !== "android") return;

    let active = true;
    let synchronizationInFlight: Promise<void> | null = null;
    const synchronizePushToken = async () => {
      if (synchronizationInFlight) return synchronizationInFlight;
      synchronizationInFlight = (async () => {
        try {
          if (!preferences.notificationsEnabled) {
            await unregisterNotificationDeviceToken();
            return;
          }
          if (preferencesLoadError || preferencesSaveError) return;
          if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync("default", {
              name: "Property updates",
              importance: Notifications.AndroidImportance.DEFAULT,
            });
          }

          let permission = await Notifications.getPermissionsAsync();
          if (!permission.granted && permission.canAskAgain) {
            const promptKey = `pushPermissionPrompted:${user.id}`;
            const hasPrompted = await AsyncStorage.getItem(promptKey);
            if (!hasPrompted) {
              permission = await Notifications.requestPermissionsAsync();
              await AsyncStorage.setItem(promptKey, "true");
            }
          }
          if (!permission.granted || !active) return;

          const projectId = Constants.expoConfig?.extra?.eas?.projectId;
          if (typeof projectId !== "string" || projectId.length === 0) {
            throw new Error("The Expo EAS project ID is not configured.");
          }

          const pushToken = await Notifications.getExpoPushTokenAsync({
            projectId,
          });
          if (!active) return;
          await registerNotificationDeviceToken(pushToken.data, platform);
        } catch (error) {
          console.error("Unable to synchronize notification permission/token:", error);
        }
      })();
      try {
        await synchronizationInFlight;
      } finally {
        synchronizationInFlight = null;
      }
    };

    void synchronizePushToken();
    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") void synchronizePushToken();
      },
    );
    return () => {
      active = false;
      appStateSubscription.remove();
    };
  }, [
    preferences.notificationsEnabled,
    preferencesLoading,
    preferencesLoadError,
    preferencesSaveError,
    user?.id,
  ]);

  return null;
}
