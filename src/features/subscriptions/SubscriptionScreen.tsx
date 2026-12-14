import React from "react";
import { useState } from "react";
import {
  ActivityIndicator,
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "../../shared/theme/ThemeContext";
import { RootStackParamList } from "../../shared/types/navigation";
import { useAuth } from "../auth/AuthContext";
import { getErrorMessage } from "../../shared/queryClient";
import {
  createSubscription,
  getCurrentSubscription,
  getSubscriptionHistory,
  getSubscriptionPlans,
  requestSubscriptionPlanChange,
} from "./subscriptionPlansApi";

export function SubscriptionScreen() {
  const { colors } = useTheme();
  const { user, isRestoringSession, openAuth } = useAuth();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();
  const [actionPlanId, setActionPlanId] = useState<string | null>(null);
  const [subscriptionActionError, setSubscriptionActionError] = useState("");
  const [subscriptionActionNotice, setSubscriptionActionNotice] = useState("");
  const canGoBack = navigation.canGoBack();
  const isNestedInAdmin = Boolean(navigation.getParent());
  const {
    data: subscriptionPlans,
    error,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["users", user?.id ?? "signed-out", "subscription-plans"],
    queryFn: getSubscriptionPlans,
    enabled: Boolean(user?.id) && !isRestoringSession,
  });
  const currentSubscriptionQuery = useQuery({
    queryKey: ["users", user?.id ?? "signed-out", "subscription-current"],
    queryFn: getCurrentSubscription,
    enabled: Boolean(user?.id) && !isRestoringSession,
  });
  const historyQuery = useQuery({
    queryKey: ["users", user?.id ?? "signed-out", "subscription-history"],
    queryFn: getSubscriptionHistory,
    enabled: Boolean(user?.id) && !isRestoringSession,
  });
  const currentSubscription = currentSubscriptionQuery.data;

  const handlePlanSelection = async (planId: string) => {
    if (
      !user?.id ||
      currentSubscriptionQuery.data === undefined ||
      currentSubscriptionQuery.isError ||
      currentSubscriptionQuery.isLoading ||
      currentSubscription?.pendingPlanChange
    ) {
      return;
    }
    setActionPlanId(planId);
    setSubscriptionActionError("");
    setSubscriptionActionNotice("");
    try {
      const subscription =
        currentSubscription?.status === "Active"
          ? await requestSubscriptionPlanChange(currentSubscription.id, planId)
          : await createSubscription(planId);
      queryClient.setQueryData(
        ["users", user.id, "subscription-current"],
        subscription,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["users", user.id, "subscription-current"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["users", user.id, "subscription-history"],
        }),
      ]);
      if (subscription.pendingPlanChange?.status === "PendingPayment") {
        setSubscriptionActionNotice("Your upgrade is recorded and will activate after payment processing is connected.");
      } else if (subscription.pendingPlanChange?.status === "Scheduled") {
        setSubscriptionActionNotice("Your downgrade is scheduled for the end of the current billing period.");
      } else {
        setSubscriptionActionNotice("Your subscription is active on the selected tier.");
      }
    } catch (requestError) {
      setSubscriptionActionError(
        getErrorMessage(requestError, "Could not update your subscription. Please try again."),
      );
    } finally {
      setActionPlanId(null);
    }
  };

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
    selectButton: {
      alignItems: "center",
      backgroundColor: colors.primary,
      borderRadius: 12,
      marginTop: 16,
      paddingVertical: 12,
      opacity: 1,
    },
    selectButtonText: {
      color: "#fff",
      fontSize: 15,
      fontWeight: "700",
    },
    statusContainer: {
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 28,
    },
    statusText: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: "center",
    },
    retryButton: {
      alignItems: "center",
      backgroundColor: colors.primary,
      borderRadius: 10,
      marginTop: 14,
      paddingHorizontal: 18,
      paddingVertical: 10,
    },
    retryButtonText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "700",
    },
    footer: {
      color: colors.textMuted,
      fontSize: 12,
      lineHeight: 18,
      textAlign: "center",
      marginTop: 18,
    },
    subscriptionCard: {
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      marginBottom: 16,
    },
    subscriptionHeading: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      marginBottom: 5,
    },
    historyTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "700",
      marginTop: 20,
      marginBottom: 8,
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
            Subscriptions are currently activated without payment collection.
            Payment processing is not connected yet.
          </Text>
        </View>

        {isRestoringSession || (Boolean(user) && isLoading) ? (
          <View style={styles.statusContainer}>
            <ActivityIndicator
              accessibilityLabel="Loading subscription plans"
              color={colors.primary}
            />
          </View>
        ) : !user ? (
          <View style={styles.statusContainer}>
            <Text style={styles.statusText}>
              Sign in to view available subscription plans.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={openAuth}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Sign in</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {currentSubscription ? (
              <View style={styles.subscriptionCard}>
                <Text style={styles.subscriptionHeading}>Current subscription</Text>
                <Text style={styles.statusText}>
                  {currentSubscription.plan.name} · {currentSubscription.status}
                  {currentSubscription.currentPeriodEnd
                    ? ` · renews ${new Date(currentSubscription.currentPeriodEnd).toLocaleDateString()}`
                    : " · no automatic expiry"}
                </Text>
                {currentSubscription.pendingPlanChange ? (
                  <Text style={[styles.statusText, { marginTop: 6 }]}>
                    {currentSubscription.pendingPlanChange.changeType} pending
                    {currentSubscription.pendingPlanChange.effectiveAt
                      ? ` for ${new Date(currentSubscription.pendingPlanChange.effectiveAt).toLocaleDateString()}`
                      : " until payment processing is available"}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {subscriptionActionError ? (
              <View style={styles.statusContainer}>
                <Text accessibilityRole="alert" style={styles.statusText}>
                  {subscriptionActionError}
                </Text>
              </View>
            ) : null}
            {subscriptionActionNotice ? (
              <View style={styles.subscriptionCard} accessibilityRole="summary">
                <Text style={styles.statusText}>{subscriptionActionNotice}</Text>
              </View>
            ) : null}
            {currentSubscriptionQuery.isError || isError ? (
              <View style={styles.statusContainer}>
                <Text style={styles.statusText}>
                  {currentSubscriptionQuery.isError && isError
                    ? `Could not verify your current subscription. ${getErrorMessage(
                        error,
                        "Unable to load subscription plans.",
                      )}`
                    : currentSubscriptionQuery.isError
                      ? "Could not verify your current subscription. Refresh before selecting a tier."
                      : getErrorMessage(
                          error,
                          subscriptionPlans
                            ? "Could not refresh plans."
                            : "Unable to load subscription plans.",
                        )}
                  {isError && subscriptionPlans
                    ? " Showing the last loaded plans."
                    : ""}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled:
                      isFetching || currentSubscriptionQuery.isFetching,
                  }}
                  disabled={
                    isFetching || currentSubscriptionQuery.isFetching
                  }
                  onPress={() => {
                    if (currentSubscriptionQuery.isError) {
                      void currentSubscriptionQuery.refetch();
                    }
                    if (isError) void refetch();
                  }}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </View>
            ) : subscriptionPlans?.length === 0 ? (
              <View style={styles.statusContainer}>
                <Text style={styles.statusText}>
                  No active subscription plans are available right now.
                </Text>
              </View>
            ) : null}
            {subscriptionPlans && subscriptionPlans.length > 0 ? (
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
                          name="pricetag-outline"
                          size={21}
                          color={colors.primary}
                        />
                      </View>
                      <View style={styles.planTitleWrap}>
                        <Text style={styles.planName}>{plan.name}</Text>
                        <Text style={styles.planDescription}>
                          {`${new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: plan.currency,
                          }).format(plan.price)} · ${plan.interval}`}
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
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${plan.name} tier`}
                      accessibilityState={{
                        disabled:
                          Boolean(actionPlanId) ||
                          currentSubscriptionQuery.isLoading ||
                          currentSubscriptionQuery.isError ||
                          Boolean(currentSubscription?.pendingPlanChange) ||
                          currentSubscription?.planId === plan.id,
                      }}
                      disabled={
                        Boolean(actionPlanId) ||
                        currentSubscriptionQuery.isLoading ||
                        currentSubscriptionQuery.isError ||
                        Boolean(currentSubscription?.pendingPlanChange) ||
                        currentSubscription?.planId === plan.id
                      }
                      onPress={() => void handlePlanSelection(plan.id)}
                      style={styles.selectButton}
                    >
                      <Text style={styles.selectButtonText}>
                        {actionPlanId === plan.id
                          ? "Updating..."
                          : currentSubscription?.planId === plan.id
                            ? "Current plan"
                            : currentSubscription?.status === "Active"
                              ? "Change tier"
                              : "Subscribe"}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            {historyQuery.data?.subscriptions.length ? (
              <>
                <Text style={styles.historyTitle}>Subscription history</Text>
                {historyQuery.data.subscriptions.map((subscription) => (
                  <View key={subscription.id} style={styles.subscriptionCard}>
                    <Text style={styles.subscriptionHeading}>{subscription.plan.name}</Text>
                    <Text style={styles.statusText}>
                      {subscription.status} · started{" "}
                      {subscription.startedAt
                        ? new Date(subscription.startedAt).toLocaleDateString()
                        : "unknown"}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}

        <Text style={styles.footer}>
          Plan availability and final benefits may change before subscriptions
          launch.
        </Text>
      </View>
    </ScrollView>
  );
}
