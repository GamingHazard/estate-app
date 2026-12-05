import { createNavigationContainerRef } from "@react-navigation/native";
import { RootStackParamList } from "../../shared/types/navigation";

export const navigationRef =
  createNavigationContainerRef<RootStackParamList>();

let pendingNotificationId: string | null = null;

export const openNotificationDetails = (notificationId: string) => {
  if (!navigationRef.isReady()) {
    pendingNotificationId = notificationId;
    return;
  }
  const routeNames = navigationRef.getRootState()?.routeNames ?? [];
  if (!routeNames.includes("NotificationDetails")) {
    pendingNotificationId = notificationId;
    return;
  }

  navigationRef.navigate("NotificationDetails", { notificationId });
};

export const handleNavigationReady = () => {
  if (!navigationRef.isReady()) return;
  const routeNames = navigationRef.getRootState()?.routeNames ?? [];
  if (
    !pendingNotificationId ||
    !routeNames.includes("NotificationDetails")
  ) {
    return;
  }

  const notificationId = pendingNotificationId;
  pendingNotificationId = null;
  navigationRef.navigate("NotificationDetails", { notificationId });
};
