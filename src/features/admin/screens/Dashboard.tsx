import React, { useSyncExternalStore } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Dimensions,
} from "react-native";
import { useTheme } from "../../../shared/theme/ThemeContext";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { RootStackParamList } from "../../../shared/types/navigation";
import { useNotifications } from "../../../shared/hooks/useNotifications";
import { adminPropertyStore } from "../../../data/adminPropertyStore";
import { useManagedProperties } from "../../properties/useProperties";
import { getErrorMessage } from "../../../shared/queryClient";

type NavigationProp = StackNavigationProp<RootStackParamList>;

export function Dashboard() {
  const { colors } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const {
    notifications,
    unreadCount,
    isLoading: isNotificationsLoading,
    isError: isNotificationsError,
    error: notificationsError,
    refetch: refetchNotifications,
  } = useNotifications();
  const propertiesQuery = useManagedProperties();
  const databaseProperties = propertiesQuery.data ?? [];
  const isPropertiesLoading = propertiesQuery.isLoading;
  const isPropertiesError = propertiesQuery.isError;
  const propertiesError = propertiesQuery.error;
  const refetchProperties = propertiesQuery.refetch;
  const hasServerData = propertiesQuery.data !== undefined;
  const localProperties = useSyncExternalStore(
    adminPropertyStore.subscribe,
    adminPropertyStore.getSnapshot,
    adminPropertyStore.getSnapshot,
  );
  const formatServerMetric = (value: number) =>
    isPropertiesLoading
      ? "..."
      : isPropertiesError && !hasServerData
        ? "Unavailable"
        : value.toLocaleString();

  const stats = [
    {
      label: "Properties",
      value: formatServerMetric(databaseProperties.length),
      description: "Database property profiles",
      icon: "home" as const,
      tint: colors.primary,
    },
    {
      label: "Units available",
      value: formatServerMetric(
        databaseProperties.reduce(
          (total, property) => total + property.unitsAvailable,
          0,
        ),
      ),
      description: "Across database property profiles",
      icon: "business" as const,
      tint: "#10b981",
    },
    {
      label: "Categories",
      value: formatServerMetric(
        new Set(databaseProperties.map((property) => property.category)).size,
      ),
      description: "In database property profiles",
      icon: "timer" as const,
      tint: colors.warning,
    },
    {
      label: "Local drafts",
      value: localProperties.length.toLocaleString(),
      description: "Stored on this device",
      icon: "drafts" as const,
      tint: colors.primary,
    },
  ];

  const quickActions = [
    { label: "Add property", route: "PropertyCreation", icon: "add-circle" },

    { label: "Messages", route: "AdminMessages", icon: "mail" },
    {
      label: "Manual",
      route: "AdminManual",
      icon: "help-circle",
    },
    { label: "Reviews", route: "ReviewsManagement", icon: "star" },

    { label: "Settings", route: "AdminSettings", icon: "settings" },

    // { label: "Analytics", route: "Analytics", icon: "bar-chart" },

    {
      label: "Notifications",
      route: "AdminNotifications",
      icon: "notifications",
    },
  ] as const;

  const recentProperties = [...databaseProperties]
    .sort(
      (left, right) =>
        (Date.parse(right.createdAt ?? "") || 0) -
        (Date.parse(left.createdAt ?? "") || 0),
    )
    .slice(0, 3);

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      padding: 16,
      backgroundColor: colors.background,
    },
    header: {
      marginBottom: 20,
    },
    title: {
      fontSize: 24,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
    },
    subtitle: {
      fontSize: 14,
      color: colors.textMuted,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginBottom: 20,
      rowGap: 12,
      columnGap: 12,
    },
    statCard: {
      flexGrow: 1,
      flexBasis: "48%",
      minWidth: 132,
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 120,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
      elevation: 2,
    },
    statHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "600",
      textTransform: "capitalize",
    },
    statValue: {
      fontSize: 26,
      fontWeight: "700",
      color: colors.text,
      marginTop: 8,
    },
    statsDescription: {
      marginTop: 8,
      fontSize: 12,
      color: colors.textMuted,
    },
    statDelta: {
      marginTop: 8,
      fontSize: 12,
      color: "#10b981",
      fontWeight: "600",
    },
    section: {
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    viewAll: { color: colors.primary, fontSize: 12, fontWeight: "700" },
    alertList: {
      gap: 10,
    },
    alertItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      borderRadius: 8,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    alertText: {
      marginLeft: 10,
      flex: 1,
      fontSize: 13,
      color: colors.text,
    },
    alertUnread: { borderLeftWidth: 3, borderLeftColor: colors.primary },
    quickActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 5,
    },
    quickAction: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    quickActionText: {
      marginLeft: 8,
      color: colors.text,
      fontWeight: "600",
      fontSize: 13,
    },
    healthRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    healthName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "600",
    },
    healthMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    healthBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: "rgba(16,185,129,0.15)",
    },
    healthBadgeText: {
      fontSize: 11,
      color: "#10b981",
      fontWeight: "700",
    },
    healthValue: {
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: "600",
    },
  });

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.subtitle}>Overview of your property portfolio</Text>
      </View>
      <View style={styles.statsGrid}>
        {stats.map((item) => (
          <View key={item.label} style={styles.statCard}>
            <View style={styles.statHeader}>
              <Text style={styles.statLabel}>{item.label}</Text>
              <MaterialIcons name={item.icon} size={18} color={item.tint} />
            </View>
            <Text style={styles.statValue}>{item.value}</Text>
            <Text style={styles.statsDescription}>{item.description}</Text>
          </View>
        ))}
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick actions</Text>
        <View style={styles.quickActions}>
          {quickActions.map((action) => (
            <Pressable
              key={action.label}
              style={styles.quickAction}
              onPress={() => navigation.navigate(action.route)}
            >
              <Ionicons
                name={action.icon as any}
                size={18}
                color={colors.primary}
              />
              <Text style={styles.quickActionText}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Action center</Text>
          <Pressable onPress={() => navigation.navigate("AdminNotifications")}>
            <Text style={styles.viewAll}>
              {unreadCount > 0 ? `${unreadCount} unread` : "View all"}
            </Text>
          </Pressable>
        </View>
        <View style={styles.alertList}>
          {notifications.slice(0, 3).map((notification) => (
            <Pressable
              key={notification.id}
              style={[
                styles.alertItem,
                !notification.isRead && styles.alertUnread,
              ]}
              onPress={() =>
                navigation.navigate("AdminNotificationDetails", {
                  notificationId: notification.id,
                })
              }
            >
              <Ionicons
                name={
                  notification.isRead
                    ? "notifications-outline"
                    : "alert-circle"
                }
                size={18}
                color={
                  notification.isRead ? colors.textMuted : colors.warning
                }
              />
              <Text style={styles.alertText} numberOfLines={2}>
                {notification.title}: {notification.body}
              </Text>
              <MaterialIcons
                name="chevron-right"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          ))}
          {isNotificationsLoading && notifications.length === 0 ? (
            <Text style={styles.subtitle}>Loading notifications...</Text>
          ) : isNotificationsError ? (
            <Pressable onPress={() => void refetchNotifications()}>
              <Text style={styles.subtitle}>
                {getErrorMessage(
                  notificationsError,
                  "Unable to load notifications. Tap to retry.",
                )}
              </Text>
            </Pressable>
          ) : notifications.length === 0 ? (
            <Text style={styles.subtitle}>No notifications right now.</Text>
          ) : null}
        </View>
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent properties</Text>
        {isPropertiesError && (
          <View>
            <Text style={styles.subtitle}>
              {getErrorMessage(
                propertiesError,
                "Unable to load server properties. Please try again.",
              )}
            </Text>
            <Pressable onPress={() => void refetchProperties()}>
              <Text style={[styles.viewAll, { marginTop: 8 }]}>Try again</Text>
            </Pressable>
          </View>
        )}
        {recentProperties.length > 0 ? (
          recentProperties.map((property) => (
            <Pressable
              key={property.id}
              style={styles.healthRow}
              onPress={() =>
                navigation.navigate("PropertyDetails", { property })
              }
            >
              <Text style={styles.healthName}>{property.name}</Text>
              <Text style={styles.healthValue}>
                {property.category} · {property.unitsAvailable} units
              </Text>
            </Pressable>
          ))
        ) : isPropertiesError ? null : (
          <Text style={styles.subtitle}>
            {isPropertiesLoading
              ? "Loading properties..."
              : "No property profiles are available yet."}
          </Text>
        )}
      </View>
      <View style={{ height: 70, width: "100%" }} />
    </ScrollView>
  );
}
