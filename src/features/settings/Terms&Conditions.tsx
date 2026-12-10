import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../shared/theme/ThemeContext";
import {
  getPublishedLegalPolicies,
  LegalPolicyDocument,
} from "./legalPoliciesApi";

const documentLabels: Record<LegalPolicyDocument["type"], string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  cookies: "Cookies Policy",
  safety: "Community & Safety",
  refunds: "Refunds & Cancellation",
  other: "Additional policy",
};

const formatDate = (value: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

const TermsAndConditions: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { colors } = useTheme();
  const [documents, setDocuments] = useState<LegalPolicyDocument[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<LegalPolicyDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");

    getPublishedLegalPolicies()
      .then((publishedDocuments) => {
        if (active) setDocuments(publishedDocuments);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load published legal policies.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const renderDocument = (document: LegalPolicyDocument) => {
    const effectiveDate = formatDate(document.effectiveAt);
    return (
      <ScrollView
        key={`${document.type}-${document.versionNumber}`}
        style={styles.scroll}
        contentContainerStyle={styles.content}
      >
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            onPress={onBack}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
            <Text style={[styles.backText, { color: colors.primary }]}>
              Back to registration
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelectedDocument(null)}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={[styles.backText, { color: colors.primary }]}>
            All legal documents
          </Text>
        </Pressable>
        <Text style={[styles.documentTitle, { color: colors.text }]}>
          {document.title || documentLabels[document.type]}
        </Text>
        <Text style={[styles.metadata, { color: colors.textMuted }]}>
          Version {document.versionNumber}
          {effectiveDate ? ` · Effective ${effectiveDate}` : ""}
        </Text>
        {document.sections.map((section, index) => (
          <View
            key={`${section.sortOrder}-${section.title}-${index}`}
            style={styles.documentSection}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {section.title}
            </Text>
            {section.description ? (
              <Text style={[styles.sectionDescription, { color: colors.textMuted }]}>
                {section.description}
              </Text>
            ) : null}
            <Text selectable style={[styles.sectionContent, { color: colors.text }]}>
              {section.content}
            </Text>
          </View>
        ))}
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {selectedDocument ? (
        renderDocument(selectedDocument)
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
        >
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              onPress={onBack}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={20} color={colors.primary} />
              <Text style={[styles.backText, { color: colors.primary }]}>
                Back to registration
              </Text>
            </Pressable>
          ) : null}
          <Text style={[styles.title, { color: colors.text }]}>
            Legal documents
          </Text>
          <Text style={[styles.description, { color: colors.textMuted }]}>
            Only currently published Property Fit policies are shown.
          </Text>
          {loading ? (
            <ActivityIndicator
              accessibilityLabel="Loading published legal documents"
              color={colors.primary}
              style={styles.status}
            />
          ) : loadError ? (
            <View style={styles.status}>
              <Text style={[styles.statusText, { color: colors.text }]}>
                {loadError}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setReloadKey((key) => key + 1)}
                style={[styles.retryButton, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : documents.length === 0 ? (
            <Text style={[styles.statusText, { color: colors.textMuted }]}>
              No published legal policies are available yet.
            </Text>
          ) : (
            documents.map((document) => (
              <Pressable
                key={`${document.type}-${document.versionNumber}`}
                accessibilityRole="button"
                accessibilityLabel={`Read ${document.title || documentLabels[document.type]}`}
                onPress={() => setSelectedDocument(document)}
                style={[
                  styles.documentCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={styles.documentCopy}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>
                    {document.title || documentLabels[document.type]}
                  </Text>
                  <Text style={[styles.metadata, { color: colors.textMuted }]}>
                    Version {document.versionNumber}
                    {formatDate(document.effectiveAt)
                      ? ` · Effective ${formatDate(document.effectiveAt)}`
                      : ""}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={colors.textMuted}
                />
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 20,
  },
  status: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 14,
  },
  statusText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "700",
  },
  documentCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  documentCopy: {
    flex: 1,
    gap: 5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  metadata: {
    fontSize: 12,
    lineHeight: 18,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
    alignSelf: "flex-start",
  },
  backText: {
    fontSize: 14,
    fontWeight: "600",
  },
  documentTitle: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "700",
    marginBottom: 4,
  },
  documentSection: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 8,
  },
  sectionContent: {
    fontSize: 15,
    lineHeight: 23,
  },
});

export default TermsAndConditions;
