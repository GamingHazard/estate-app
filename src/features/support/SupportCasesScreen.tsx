import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../auth/AuthContext";
import { NavigationProp } from "../../shared/types";
import { useTheme } from "../../shared/theme/ThemeContext";
import { getErrorMessage } from "../../shared/queryClient";
import {
  getSupportCases,
  SupportCase,
  SupportDeliveryStatus,
} from "./supportApi";

const deliveryLabel: Record<SupportDeliveryStatus, string> = {
  pending: "Waiting to send",
  sending: "Sending to support",
  accepted: "Submitted to support",
  failed: "Delivery failed",
};

const SupportCasesScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user, openAuth } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const hasPendingRef = useRef(false);

  const loadCases = useCallback(async (manual = false) => {
    if (!user) return;
    if (manual) setRefreshing(true);
    try {
      setError("");
      const currentCases = await getSupportCases();
      hasPendingRef.current = currentCases.some((supportCase) =>
        ["pending", "sending"].includes(supportCase.deliveryStatus),
      );
      setCases(currentCases);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = async (manual = false) => {
        if (!active) return;
        await loadCases(manual);
      };
      if (user) void refresh();
      const interval = setInterval(() => {
        if (hasPendingRef.current) {
          void refresh();
        }
      }, 5000);
      return () => {
        active = false;
        clearInterval(interval);
      };
    }, [loadCases, user]),
  );

  if (!user) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text, marginBottom: 16 }}>
          Sign in to view your support requests.
        </Text>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          onPress={openAuth}
        >
          <Text style={styles.primaryButtonText}>Sign in</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.listContent,
        !cases.length && styles.emptyList,
      ]}
      data={cases}
      keyExtractor={(item) => item.caseId}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadCases(true)}
          tintColor={colors.primary}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            My Support Requests
          </Text>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {loading && !cases.length && (
            <ActivityIndicator color={colors.primary} />
          )}
        </View>
      }
      ListEmptyComponent={
        !loading ? (
          <View style={styles.empty}>
            {error ? (
              <>
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  Your support requests could not be loaded. Pull down to retry.
                </Text>
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={() => void loadCases(true)}
                >
                  <Text style={styles.primaryButtonText}>Retry</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={42}
                  color={colors.textMuted}
                />
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  You have no support requests yet.
                </Text>
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={() => navigation.navigate("Customer Care")}
                >
                  <Text style={styles.primaryButtonText}>Contact support</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        ) : null
      }
      renderItem={({ item }) => {
        const latestMessage = item.messages[item.messages.length - 1];
        return (
          <TouchableOpacity
            style={[
              styles.caseCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() =>
              navigation.navigate("Support Case Details", {
                caseId: item.caseId,
              })
            }
            accessibilityRole="button"
          >
            <View style={styles.caseHeading}>
              <Text
                style={[styles.caseSubject, { color: colors.text }]}
                numberOfLines={2}
              >
                {item.subject}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </View>
            <Text style={[styles.caseMeta, { color: colors.textMuted }]}>
              {deliveryLabel[item.deliveryStatus]} · {item.status}
            </Text>
            {latestMessage ? (
              <Text
                style={[styles.preview, { color: colors.textMuted }]}
                numberOfLines={2}
              >
                {latestMessage.sender === "support" ? "Support: " : "You: "}
                {latestMessage.body}
              </Text>
            ) : null}
            <Text style={[styles.date, { color: colors.textMuted }]}>
              Updated {new Date(item.updatedAt).toLocaleString()}
            </Text>
          </TouchableOpacity>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  emptyList: {
    justifyContent: "center",
  },
  header: {
    marginBottom: 12,
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
  },
  caseCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  caseHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  caseSubject: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  caseMeta: {
    fontSize: 13,
    marginTop: 8,
  },
  preview: {
    fontSize: 14,
    marginTop: 8,
  },
  date: {
    fontSize: 12,
    marginTop: 10,
  },
  empty: {
    alignItems: "center",
    gap: 14,
  },
  emptyText: {
    fontSize: 15,
    textAlign: "center",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  primaryButton: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  error: {
    color: "#B42318",
  },
});

export default SupportCasesScreen;
