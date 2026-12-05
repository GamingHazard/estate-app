import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  RouteProp,
  useFocusEffect,
  useRoute,
} from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../auth/AuthContext";
import { RootStackParamList } from "../../shared/types";
import { useTheme } from "../../shared/theme/ThemeContext";
import { getErrorMessage } from "../../shared/queryClient";
import {
  getSupportCase,
  retrySupportCaseDelivery,
  SupportCase,
  SupportDeliveryStatus,
} from "./supportApi";

const deliveryLabel: Record<SupportDeliveryStatus, string> = {
  pending: "Waiting to send",
  sending: "Sending to support",
  accepted: "Submitted to support",
  failed: "Delivery failed",
};

const SupportCaseDetailsScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user, openAuth } = useAuth();
  const route =
    useRoute<RouteProp<RootStackParamList, "Support Case Details">>();
  const { caseId } = route.params;
  const [supportCase, setSupportCase] = useState<SupportCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const shouldPollRef = useRef(false);

  const loadCase = useCallback(async (manual = false) => {
    if (!user) return;
    if (manual) setRefreshing(true);
    try {
      setError("");
      const currentCase = await getSupportCase(caseId);
      shouldPollRef.current = ["pending", "sending"].includes(
        currentCase.deliveryStatus,
      );
      setSupportCase(currentCase);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [caseId, user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = async () => {
        if (active) await loadCase();
      };
      if (user) void refresh();
      const interval = setInterval(() => {
        if (shouldPollRef.current) void refresh();
      }, 5000);
      return () => {
        active = false;
        clearInterval(interval);
      };
    }, [loadCase, user]),
  );

  const retryDelivery = async () => {
    if (!supportCase || retrying) return;
    setRetrying(true);
    try {
      const result = await retrySupportCaseDelivery(supportCase.caseId);
      await loadCase();
      if (result.deliveryStatus === "failed") {
        Alert.alert(
          "Unable to retry delivery",
          "The support service still cannot accept this request. Try again later.",
        );
        return;
      }
      if (result.deliveryStatus === "accepted") {
        Alert.alert(
          "Already submitted",
          "Support has already accepted this request.",
        );
        return;
      }
      Alert.alert(
        "Retry queued",
        "We’ll update this request when delivery is confirmed.",
      );
    } catch (retryError) {
      Alert.alert("Unable to retry delivery", getErrorMessage(retryError));
    } finally {
      setRetrying(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text, marginBottom: 16 }}>
          Sign in to view this support request.
        </Text>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: colors.primary }]}
          onPress={openAuth}
        >
          <Text style={styles.buttonText}>Sign in</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading && !supportCase) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadCase(true)}
          tintColor={colors.primary}
        />
      }
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {supportCase ? (
        <>
          <View
            style={[
              styles.summary,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.subject, { color: colors.text }]}>
              {supportCase.subject}
            </Text>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {deliveryLabel[supportCase.deliveryStatus]}
            </Text>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              Case status: {supportCase.status}
            </Text>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              Reference: {supportCase.caseId}
            </Text>
            {supportCase.deliveryStatus === "failed" ? (
              <View style={styles.failure}>
                <Text style={styles.error}>
                  We couldn’t confirm delivery to support.
                </Text>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { backgroundColor: colors.primary, opacity: retrying ? 0.6 : 1 },
                  ]}
                  onPress={() => void retryDelivery()}
                  disabled={retrying}
                >
                  <Text style={styles.buttonText}>
                    {retrying ? "Retrying..." : "Retry delivery"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Conversation
          </Text>
          {supportCase.messages.map((message) => {
            const fromSupport = message.sender === "support";
            return (
              <View
                key={message.id}
                style={[
                  styles.message,
                  {
                    alignSelf: fromSupport ? "flex-start" : "flex-end",
                    backgroundColor: fromSupport ? colors.card : colors.primary,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: fromSupport ? colors.textMuted : "#fff",
                    fontSize: 12,
                    fontWeight: "600",
                    marginBottom: 5,
                  }}
                >
                  {fromSupport ? "Support" : "You"}
                </Text>
                <Text style={{ color: fromSupport ? colors.text : "#fff" }}>
                  {message.body}
                </Text>
                <Text
                  style={[
                    styles.messageDate,
                    { color: fromSupport ? colors.textMuted : "#E8E8E8" },
                  ]}
                >
                  {new Date(message.createdAt).toLocaleString()}
                </Text>
              </View>
            );
          })}

          {supportCase.attachments.map((url) => (
            <Image key={url} source={{ uri: url }} style={styles.attachment} />
          ))}

          <View style={styles.readOnly}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={{ color: colors.textMuted, flex: 1 }}>
              This request is read-only in the app. For a separate live chat,
              use the Messages tab.
            </Text>
          </View>
        </>
      ) : (
        <Text style={{ color: colors.textMuted }}>
          This support request could not be loaded.
        </Text>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    flexGrow: 1,
    gap: 12,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  summary: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 7,
  },
  subject: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 4,
  },
  meta: {
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  message: {
    maxWidth: "88%",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  messageDate: {
    alignSelf: "flex-end",
    fontSize: 11,
    marginTop: 8,
  },
  attachment: {
    width: 180,
    height: 180,
    borderRadius: 10,
    resizeMode: "cover",
  },
  failure: {
    gap: 10,
    marginTop: 8,
  },
  button: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
  },
  readOnly: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    padding: 12,
    backgroundColor: "rgba(120,120,120,0.12)",
  },
  error: {
    color: "#B42318",
  },
});

export default SupportCaseDetailsScreen;
