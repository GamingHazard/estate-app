import React, { useRef, useState } from "react";
import { useInternetConnection } from "../../shared/hooks/useInternetConnection";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../../shared/theme/ThemeContext";
import {
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../auth/AuthContext";
import { NavigationProp } from "../../shared/types";
import { getErrorMessage } from "../../shared/queryClient";
import { createSupportCase } from "../support/supportApi";

const MAX_SUPPORT_IMAGES = 5;
const MAX_SUPPORT_IMAGE_BYTES = 5 * 1024 * 1024;
const SUPPORT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const getSubmissionFingerprint = (
  subject: string,
  description: string,
  images: ImagePicker.ImagePickerAsset[],
) => {
  const content = JSON.stringify({
    subject,
    description,
    images: images.map((image) => image.uri),
  });
  let hash = 0x811c9dc5;
  for (let index = 0; index < content.length; index += 1) {
    hash = Math.imul(hash ^ content.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0).toString(16);
};

const faqs = [
  {
    question: "How do I reset my password?",
    answer:
      "Go to Account Settings > Account Recovery and follow the instructions to reset your password.",
  },
  {
    question: "How can I contact customer support?",
    answer:
      "You can reach us via email at support@estateapp.com or call our hotline at 1-800-ESTATE.",
  },
  {
    question: "How do I update my profile information?",
    answer:
      "Navigate to Profile > Edit Profile and update your information as needed.",
  },
  {
    question: "Where can I find my saved properties?",
    answer:
      "Go to the Saved tab from the main navigation to view all your saved properties.",
  },
  {
    question: "How do I enable notifications?",
    answer:
      "Open General Settings to choose notification categories and delivery channels. Push notifications also require device permission.",
  },
];

const CustomerCare: React.FC = () => {
  const isConnected = useInternetConnection();
  const { colors } = useTheme();
  const { user, openAuth } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (!user) {
      openAuth();
      return;
    }

    if (!isConnected) {
      Alert.alert(
        "No internet connection",
        "Connect to the internet before sending a support request.",
      );
      return;
    }

    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();
    if (!trimmedSubject || !trimmedDescription) {
      Alert.alert("Error", "Please fill in all fields.");
      return;
    }

    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const fingerprint = getSubmissionFingerprint(
        trimmedSubject,
        trimmedDescription,
        images,
      );
      const storageKey = `support-case-submission:${user.id}`;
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
        idempotencyKey = `support-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}`;
        await AsyncStorage.setItem(
          storageKey,
          JSON.stringify({ fingerprint, idempotencyKey }),
        );
      }

      const result = await createSupportCase(
        trimmedSubject,
        trimmedDescription,
        images,
        idempotencyKey,
      );
      if (result.deliveryStatus === "failed") {
        Alert.alert(
          "Request not sent",
          "The support service could not accept this request. Your form is still saved here; retry from My Support Requests.",
        );
        return;
      }

      let cleanupNotice = "";
      try {
        await AsyncStorage.removeItem(storageKey);
      } catch (storageError) {
        console.error("Unable to clear the local support retry key", storageError);
        cleanupNotice =
          " Check My Support Requests before retrying this exact request.";
      }
      setSubject("");
      setDescription("");
      setImages([]);
      if (result.deliveryStatus === "accepted") {
        Alert.alert(
          "Request submitted",
          `Support has accepted your request. Reference: ${result.caseId}.${cleanupNotice}`,
        );
      } else {
        Alert.alert(
          "Request received",
          `Your request is queued for delivery to support. Track its status under My Support Requests. Reference: ${result.caseId}.${cleanupNotice}`,
        );
      }
    } catch (error) {
      Alert.alert(
        "Unable to send request",
        `${getErrorMessage(error)} Your form is unchanged; retrying will safely reuse the same request key.`,
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const pickImage = async () => {
    const remaining = MAX_SUPPORT_IMAGES - images.length;
    if (remaining <= 0) {
      Alert.alert("Attachment limit", `Attach up to ${MAX_SUPPORT_IMAGES} images.`);
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 1,
      });
      if (!result.canceled && result.assets) {
        const valid = result.assets.filter((image) => {
          const mimeType = image.mimeType || "image/jpeg";
          return (
            SUPPORT_IMAGE_TYPES.has(mimeType) &&
            (image.fileSize === undefined ||
              image.fileSize <= MAX_SUPPORT_IMAGE_BYTES)
          );
        });
        if (valid.length !== result.assets.length) {
          Alert.alert(
            "Some images were skipped",
            "Only supported image types up to 5 MB can be attached.",
          );
        }
        setImages((current) =>
          [...current, ...valid].slice(0, MAX_SUPPORT_IMAGES),
        );
      }
    } catch (error) {
      Alert.alert(
        "Unable to choose images",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <Text style={[styles.header, { color: colors.primary }]}>
        Customer Care Services
      </Text>
      <Text style={[styles.subHeader, { color: colors.text }]}>
        Send a request to support and track delivery and replies in My Support Requests.
      </Text>

      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.attachButton, { borderColor: colors.primary }]}
          onPress={() => navigation.navigate("Support Cases")}
          accessibilityRole="button"
        >
          <Text style={{ color: colors.primary, fontWeight: "bold" }}>
            My Support Requests
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Report an Issue
        </Text>
        <View style={styles.formGroup}>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.card, color: colors.text },
            ]}
            placeholder="Subject"
            placeholderTextColor={colors.textMuted}
            value={subject}
            onChangeText={setSubject}
            maxLength={160}
          />
          <TextInput
            style={[
              styles.input,
              styles.textArea,
              { backgroundColor: colors.card, color: colors.text },
            ]}
            placeholder="Describe your issue"
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            maxLength={4000}
          />

          {/* Image Upload Btn */}
          <TouchableOpacity
            style={[styles.attachButton, { borderColor: colors.border }]}
            onPress={pickImage}
          >
            <Text style={{ color: colors.text, fontWeight: "bold" }}>
              Attach Images/Screenshots ({images.length}/{MAX_SUPPORT_IMAGES}){" "}
              <MaterialCommunityIcons
                name="camera-outline"
                color={colors.textMuted}
                size={20}
              />
            </Text>
          </TouchableOpacity>
          <View style={styles.imagePreviewContainer}>
            {images.map((image, idx) => (
              <TouchableOpacity
                key={`${image.uri}-${idx}`}
                style={styles.imagePreviewItem}
                onPress={() =>
                  setImages((current) =>
                    current.filter((_, imageIndex) => imageIndex !== idx),
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={`Remove attachment ${idx + 1}`}
              >
                <Image
                  source={{ uri: image.uri }}
                  style={styles.imagePreview}
                />
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={colors.text}
                  style={styles.removePreview}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[
              styles.submitButton,
              { backgroundColor: colors.bg, opacity: isSubmitting ? 0.6 : 1 },
            ]}
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
          >
            <Text style={{ color: "#fff", fontWeight: "bold" }}>
              {isSubmitting ? "Sending..." : "Submit"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Frequently Asked Questions
        </Text>
        {faqs.map((faq, idx) => (
          <View key={idx} style={styles.faqItem}>
            <TouchableOpacity
              onPress={() =>
                setExpandedIndex(expandedIndex === idx ? null : idx)
              }
            >
              <Text style={[styles.faqQuestion, { color: colors.primary }]}>
                {faq.question}
              </Text>
            </TouchableOpacity>
            {expandedIndex === idx && (
              <Text style={[styles.faqAnswer, { color: colors.text }]}>
                {faq.answer}
              </Text>
            )}
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.text, alignSelf: "center" },
          ]}
        >
          Contact Us
        </Text>
        <View
          style={{
            gap: 10,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            flexWrap: "wrap",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Ionicons name="mail-outline" size={20} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted }}>
              support@estateapp.com
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Ionicons name="call-outline" size={20} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted }}> +256 7xx-xxx-xxx</Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 4,
            }}
          >
            <MaterialCommunityIcons
              name="whatsapp"
              size={20}
              color={colors.textMuted}
            />
            <Text style={{ color: colors.textMuted }}> +256 7xx-xxx-xxx</Text>
          </View>
        </View>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
  },
  subHeader: {
    fontSize: 16,
    marginBottom: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 12,
  },
  formGroup: {
    marginBottom: 16,
  },
  input: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    marginBottom: 12,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  attachButton: {
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    marginBottom: 10,
  },
  imagePreviewContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 10,
  },
  imagePreview: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  imagePreviewItem: {
    position: "relative",
  },
  removePreview: {
    position: "absolute",
    top: 2,
    right: 8,
    backgroundColor: "#fff",
    borderRadius: 10,
  },
  submitButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 4,
  },
  faqItem: {
    marginBottom: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: "#ccc",
    paddingBottom: 8,
  },
  faqQuestion: {
    fontSize: 16,
    fontWeight: "500",
  },
  faqAnswer: {
    fontSize: 14,
    marginTop: 6,
  },
});

export default CustomerCare;
