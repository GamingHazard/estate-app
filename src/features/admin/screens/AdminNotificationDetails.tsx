import React, { useEffect } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTheme } from "../../../shared/theme/ThemeContext";
import { useNotifications } from "../../../shared/hooks/useNotifications";
import {
  useManagedProperties,
  useProperties,
} from "../../properties/useProperties";
import { adminPropertyStore } from "../../../data/adminPropertyStore";
import { getErrorMessage } from "../../../shared/queryClient";
import { useAuth } from "../../auth/AuthContext";

export function AdminNotificationDetails() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const {
    getById,
    markAsRead,
    remove,
    isLoading,
    isError,
    error,
  } = useNotifications();
  const notification = getById(route.params?.notificationId);
  const { data: properties = [] } = useProperties();
  const { data: managedProperties = [] } = useManagedProperties();

  useEffect(() => {
    if (notification && !notification.isRead) {
      void markAsRead(notification.id).catch((markError) => {
        Alert.alert(
          "Unable to update notification",
          getErrorMessage(markError),
        );
      });
    }
  }, [notification, markAsRead]);

  const styles = StyleSheet.create({
    container: { flex: 1, padding: 16, backgroundColor: colors.background },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 16,
      marginBottom: 16,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 16,
    },
    icon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary + "20",
    },
    title: { color: colors.text, fontSize: 22, fontWeight: "700", flex: 1 },
    label: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 6,
    },
    message: { color: colors.text, fontSize: 16, lineHeight: 24 },
    meta: { color: colors.textMuted, fontSize: 14, marginTop: 8 },
    action: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      padding: 13,
      alignItems: "center",
      marginTop: 12,
    },
    deleteAction: {
      borderWidth: 1,
      borderColor: colors.destructive,
      borderRadius: 8,
      padding: 13,
      alignItems: "center",
      marginTop: 12,
    },
    actionText: { color: "white", fontWeight: "700" },
    deleteText: { color: colors.destructive, fontWeight: "700" },
  });

  if (!notification) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Notification unavailable</Text>
          <Text style={styles.meta}>
            {isLoading
              ? "Loading notification..."
              : isError
                ? getErrorMessage(error, "Unable to load this notification.")
                : "This notification may have been deleted or is no longer available."}
          </Text>
        </View>
      </View>
    );
  }

  const iconName = notification.category.includes("review")
    ? "rate-review"
    : notification.category.includes("message") ||
        notification.category.includes("support")
      ? "mail"
      : notification.category.includes("property")
        ? "home"
        : "info-outline";

  const deleteNotification = () => {
    Alert.alert("Delete notification", "Delete this notification?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void remove(notification.id)
            .then(() => navigation.goBack())
            .catch((deleteError) =>
              Alert.alert(
                "Unable to delete notification",
                getErrorMessage(deleteError),
              ),
            ),
      },
    ]);
  };

  const relatedPropertyId =
    typeof notification.data.propertyId === "string"
      ? notification.data.propertyId
      : typeof notification.data.relatedPropertyId === "string"
        ? notification.data.relatedPropertyId
        : undefined;
  const relatedApiProperty = relatedPropertyId
    ? [...properties, ...managedProperties].find(
        (property) => property.id === relatedPropertyId,
      )
    : undefined;
  const relatedLocalProperty = relatedPropertyId
    ? adminPropertyStore.getById(relatedPropertyId)
    : undefined;
  const conversationId =
    typeof notification.data.conversationId === "string"
      ? notification.data.conversationId
      : undefined;
  const dealId =
    typeof notification.data.dealId === "string"
      ? notification.data.dealId
      : undefined;
  const isDealNotification =
    Boolean(dealId) ||
    notification.category.toLowerCase().includes("deal") ||
    notification.eventType.toLowerCase().includes("deal");
  const canOpenProperty =
    Boolean(relatedPropertyId) &&
    (user?.role === "admin" ||
      Boolean(relatedApiProperty) ||
      Boolean(relatedLocalProperty));

  const openProperty = () => {
    if (!relatedPropertyId) return;
    if (user?.role === "admin") {
      const params = {
        propertyId: relatedPropertyId,
        propertySource: "server-marketplace",
      };
      if (route.name === "NotificationDetails") {
        navigation.navigate("MainTabs", {
          screen: "Admin",
          params: {
            screen: "AdminPropertyDetails",
            params,
          },
        });
      } else {
        navigation.navigate("AdminPropertyDetails", params);
      }
      return;
    }

    if (relatedApiProperty) {
      navigation.navigate("PropertyDetails", {
        property: relatedApiProperty,
      });
    } else if (relatedLocalProperty) {
      navigation.navigate("AdminPropertyDetails", {
        propertyId: relatedLocalProperty.id,
      });
    }
  };

  const openConversation = () => {
    if (user?.role === "user" && conversationId) {
      navigation.navigate("Chat Room", {
        conversationId,
        participantName: notification.category.includes("support")
          ? "Customer care"
          : "Property contact",
        participantAvatar: "",
        initialMessages: [],
      });
      return;
    }

    if (route.name === "NotificationDetails") {
      navigation.navigate("MainTabs", {
        screen: "Admin",
        params: { screen: "AdminMessages" },
      });
      return;
    }

    navigation.navigate("AdminMessages");
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.icon}>
            <MaterialIcons name={iconName} size={24} color={colors.primary} />
          </View>
          <Text style={styles.title}>{notification.title}</Text>
        </View>
        <Text style={styles.label}>Notification</Text>
        <Text style={styles.message}>{notification.body}</Text>
        <Text style={styles.meta}>
          {new Date(notification.createdAt).toLocaleString()}
        </Text>
        <Text style={styles.meta}>
          Category: {notification.category}
        </Text>
        {canOpenProperty && (
          <Pressable
            style={styles.action}
            onPress={openProperty}
          >
            <Text style={styles.actionText}>
              {notification.actionLabel || "Open related property"}
            </Text>
          </Pressable>
        )}
        {conversationId && (
          <Pressable style={styles.action} onPress={openConversation}>
            <Text style={styles.actionText}>Open conversation</Text>
          </Pressable>
        )}
        {isDealNotification && (
          <Pressable
            style={styles.action}
            onPress={() =>
              navigation.navigate("MainTabs", {
                screen: "Deals",
                params: { dealId },
              })
            }
          >
            <Text style={styles.actionText}>
              {dealId ? "View deal" : "View deals"}
            </Text>
          </Pressable>
        )}
        <Pressable style={styles.deleteAction} onPress={deleteNotification}>
          <Text style={styles.deleteText}>Delete notification</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
