import React, { useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "../auth/AuthContext";
import { useTheme } from "../../shared/theme/ThemeContext";
import { getErrorMessage } from "../../shared/queryClient";
import { submitFeedback } from "./feedbackApi";

const getFeedbackFingerprint = (feedback: string) => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < feedback.length; index += 1) {
    hash = Math.imul(hash ^ feedback.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0).toString(16);
};

const FeedbackScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user, openAuth } = useAuth();
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const canSend = feedback.trim().length > 0 && !isSubmitting;

  const handleSend = async () => {
    if (!user) {
      openAuth();
      return;
    }

    const trimmedFeedback = feedback.trim();
    if (!trimmedFeedback || submittingRef.current) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const fingerprint = getFeedbackFingerprint(trimmedFeedback);
      const storageKey = `feedback-submission:${user.id}`;
      const storedValue = await AsyncStorage.getItem(storageKey);
      let idempotencyKey: string | null = null;
      if (storedValue) {
        try {
          const stored = JSON.parse(storedValue);
          if (
            stored?.fingerprint === fingerprint &&
            typeof stored?.idempotencyKey === "string"
          ) {
            idempotencyKey = stored.idempotencyKey;
          }
        } catch {
          idempotencyKey = null;
        }
      }

      if (!idempotencyKey) {
        idempotencyKey = `feedback-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}`;
        await AsyncStorage.setItem(
          storageKey,
          JSON.stringify({ fingerprint, idempotencyKey }),
        );
      }

      const result = await submitFeedback(trimmedFeedback, idempotencyKey);
      let cleanupNotice = "";
      try {
        await AsyncStorage.removeItem(storageKey);
      } catch (storageError) {
        console.error("Unable to clear the local feedback retry key", storageError);
        cleanupNotice =
          " Your feedback was received, but local retry data could not be cleared.";
      }

      setFeedback("");
      Alert.alert(
        result.deliveryStatus === "accepted"
          ? "Feedback sent"
          : "Feedback received",
        result.deliveryStatus === "accepted"
          ? `Thanks for helping us improve the app.${cleanupNotice}`
          : `Thanks for helping us improve the app. Your feedback is queued for delivery.${cleanupNotice}`,
      );
    } catch (error) {
      Alert.alert(
        "Unable to send feedback",
        `${getErrorMessage(error)} Your draft is unchanged; retrying will safely reuse the same request key.`,
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: colors.text }]}>
          Help us improve
        </Text>

        <TextInput
          accessibilityLabel="Feedback"
          accessibilityHint="Share an idea or suggestion to improve the app."
          style={[
            styles.input,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder="What's on your mind?"
          placeholderTextColor={colors.textMuted}
          value={feedback}
          onChangeText={setFeedback}
          multiline
          maxLength={1000}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[
            styles.sendButton,
            {
              backgroundColor: colors.primary,
              opacity: canSend ? 1 : 0.5,
            },
          ]}
          onPress={handleSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend, busy: isSubmitting }}
        >
          <Text style={styles.sendButtonText}>
            {isSubmitting ? "Sending..." : "Send"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 18,
  },
  input: {
    minHeight: 200,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    lineHeight: 22,
  },
  sendButton: {
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    paddingHorizontal: 20,
  },
  sendButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});

export default FeedbackScreen;
