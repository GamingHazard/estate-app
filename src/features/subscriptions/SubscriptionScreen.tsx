import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../shared/theme/ThemeContext";
import { RootStackParamList } from "../../shared/types/navigation";
import {
  subscriptionPlans,
  type SubscriptionPlan,
} from "./subscriptionPlans";

const planIcons: Record<
  SubscriptionPlan["id"],
  keyof typeof Ionicons.glyphMap
> = {
  starter: "business-outline",
  growth: "trending-up-outline",
  pro: "diamond-outline",
};

export function SubscriptionScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const canGoBack = navigation.canGoBack();
  const isNestedInAdmin = Boolean(navigation.getParent());

  const styles = StyleSheet.create({
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 16 + (isNestedInAdmin ? 0 : insets.top),
      paddingBottom: Math.max(insets.bottom, 24),
    },
    content: {
      width: "100%",
      maxWidth: 680,
      alignSelf: "center",
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 24,
    },
    backButton: {
      width: 42,
      height: 42,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      marginRight: 12,
    },
    backButtonDisabled: {
      opacity: 0.45,
    },
    topBarTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    hero: {
      marginBottom: 20,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 8,
    },
    title: {
      color: colors.text,
      fontSize: Math.min(32, Math.max(26, width * 0.075)),
      lineHeight: 38,
      fontWeight: "800",
      marginBottom: 8,
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 15,
      lineHeight: 22,
    },
    notice: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      marginBottom: 18,
    },
    noticeIcon: {
      marginRight: 10,
      marginTop: 1,
    },
    noticeText: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 19,
      flex: 1,
    },
    planList: {
      gap: 12,
    },
    planCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
    },
    planHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
    },
    planIconWrap: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    planTitleWrap: {
      flex: 1,
    },
    planName: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "700",
      marginBottom: 2,
    },
    planDescription: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginBottom: 12,
    },
    limitRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 6,
    },
    limitText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
      marginLeft: 9,
      flex: 1,
    },
    footer: {
      color: colors.textMuted,
      fontSize: 12,
      lineHeight: 18,
      textAlign: "center",
      marginTop: 18,
    },
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            accessibilityState={{ disabled: !canGoBack }}
            disabled={!canGoBack}
            onPress={() => navigation.goBack()}
            style={[
              styles.backButton,
              !canGoBack && styles.backButtonDisabled,
            ]}
          >
            <Ionicons name="arrow-back" size={21} color={colors.text} />
          </Pressable>
          <Text style={styles.topBarTitle}>Subscription plans</Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>For property owners</Text>
          <Text style={styles.title}>Find the right plan for your portfolio</Text>
          <Text style={styles.subtitle}>
            Compare the available profile and deal limits as your property
            business grows.
          </Text>
        </View>

        <View style={styles.notice} accessibilityRole="summary">
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.primary}
            style={styles.noticeIcon}
          />
          <Text style={styles.noticeText}>
            Plans are shown for comparison. Subscription purchase and billing
            are not available in the app yet.
          </Text>
        </View>

        <View style={styles.planList}>
          {subscriptionPlans.map((plan) => (
            <View
              key={plan.id}
              style={styles.planCard}
              accessibilityLabel={`${plan.name} plan`}
            >
              <View style={styles.planHeader}>
                <View style={styles.planIconWrap}>
                  <Ionicons
                    name={planIcons[plan.id]}
                    size={21}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.planTitleWrap}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planDescription}>
                    {plan.description}
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              {plan.limits.map((limit) => (
                <View key={limit} style={styles.limitRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={17}
                    color={colors.primary}
                  />
                  <Text style={styles.limitText}>{limit}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        <Text style={styles.footer}>
          Plan availability and final benefits may change before subscriptions
          launch.
        </Text>
      </View>
    </ScrollView>
  );
}
