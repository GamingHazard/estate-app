import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  TouchableOpacity,
  Modal,
  Linking,
  Alert,
  ActivityIndicator,
  TextInput,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions,
} from "react-native";
import { useTheme } from "../../shared/theme/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { RouteProp } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { RootStackParamList, NavigationProp } from "../../shared/types";
import {
  apiRequest,
  getErrorMessage,
  getQueryFn,
} from "../../shared/queryClient";
import {
  formatPropertyPrice,
  getListingPriceLabel,
  getPublishedListing,
  getPublicUnits,
  getUnitAvailabilityCounts,
  getPropertyDisplayLocation,
  PropertyListing,
} from "../../data/property";
import { useAuth } from "../auth/AuthContext";
import { useSavedProperties } from "./SavedPropertiesContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getOrCreatePropertyConversation } from "../messaging/messagingApi";
import { formatDealMoney, getDealTimeRemaining } from "../../data/deal";
import { getPropertyImageSource } from "../../shared/utils/propertyImages";

const QUICK_SPECIFICATION_PRIORITY = [
  "bedrooms",
  "beds",
  "bathrooms",
  "baths",
  "sqft",
  "square feet",
  "area",
  "lot size",
];

type PropertyDetailsScreenRouteProp = RouteProp<
  RootStackParamList,
  "PropertyDetails"
>;

type Props = {
  route: PropertyDetailsScreenRouteProp;
};

type PolicyDetail = {
  title: string;
  value?: string;
  details?: string;
};

type PropertyReview = {
  id: string;
  reviewerId: string;
  rating: number;
  comment: string;
  status?: "active" | "flagged" | "hidden";
  createdAt: string;
  reviewer?: {
    firstName?: string;
    lastName?: string;
    avatar?: { url?: string } | null;
  } | null;
};

type PropertyReviewsResponse = {
  reviews: PropertyReview[];
  myReview?: PropertyReview | null;
  summary: { averageRating: number; totalReviews: number };
};

const renderStars = (rating: number, size = 16, color = "#f5b301") =>
  Array.from({ length: 5 }).map((_, index) => {
    const isFilled = index < Math.round(rating);
    return (
      <Ionicons
        key={`${rating}-${index}`}
        name={isFilled ? "star" : "star-outline"}
        size={size}
        color={isFilled ? color : "#8a8a8a"}
      />
    );
  });

const PropertyDetailsScreen = ({ route }: Props) => {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTheme();
  const { user, openAuth } = useAuth();
  const {
    isSaved,
    isSavePending,
    isSaveQueued,
    toggleSaved,
  } = useSavedProperties();
  const { width } = useWindowDimensions();
  const galleryHeight = Math.min(360, Math.max(220, width * 0.72));
  const insets = useSafeAreaInsets();
  const { property, deal: routeDeal } = route.params;
  const publishedListing = getPublishedListing(property);
  const listingPurpose = publishedListing?.purpose ?? "rent";
  const publicUnits = getPublicUnits(property.units, listingPurpose);
  const unitCounts =
    property.unitCounts?.[listingPurpose] ??
    getUnitAvailabilityCounts(property.units, listingPurpose);
  const totalListedUnits =
    unitCounts.total || property.units.length || property.unitsAvailable;
  const availableUnits =
    property.unitCounts?.[listingPurpose]?.available ??
    (property.units.length ? unitCounts.available : property.unitsAvailable);
  const dealNow = Date.now();
  const dealStartsAt = routeDeal ? new Date(routeDeal.startsAt).getTime() : NaN;
  const dealEndsAt = routeDeal?.endsAt
    ? new Date(routeDeal.endsAt).getTime()
    : null;
  const displayDeal =
    routeDeal?.propertyId === String(property.id) &&
    routeDeal.isActive &&
    Number.isFinite(dealStartsAt) &&
    dealStartsAt <= dealNow &&
    (dealEndsAt === null ||
      (Number.isFinite(dealEndsAt) && dealEndsAt >= dealNow))
      ? routeDeal
      : undefined;
  const galleryRef = useRef<ScrollView | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(
    publicUnits[0]?.id ?? publicUnits[0]?.unitNumber ?? null,
  );
  const [selectedImage, setSelectedImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [draftRating, setDraftRating] = useState(5);
  const [draftComment, setDraftComment] = useState("");
  const [isEditingReview, setIsEditingReview] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const propertyReviewsQuery = useQuery({
    queryKey: ["properties", String(property.id), "reviews", user?.id ?? "anonymous"],
    queryFn: getQueryFn<PropertyReviewsResponse>({
      on401: "throw",
      authenticated: Boolean(user),
      path: `/properties/${encodeURIComponent(String(property.id))}/reviews`,
    }),
  });

  const selectedUnit =
    publicUnits.find(
      (unit) => (unit.id ?? unit.unitNumber) === selectedUnitId,
    ) ?? null;
  const isPropertyOwner = Boolean(
    user?.id &&
      property.ownerId &&
      String(user.id) === String(property.ownerId),
  );
  const openPropertyChat = async () => {
    if (!user) {
      openAuth();
      return;
    }
    const propertyId = String(property.id || (property as any)._id || "");
    if (!propertyId) {
      Alert.alert("Unable to start chat", "This property has no valid identifier.");
      return;
    }
    try {
      const { conversation } = await getOrCreatePropertyConversation(propertyId);
      const participant =
        conversation.participants.find(
          (candidate) => String(candidate._id) !== String(user.id),
        ) || conversation.participants[0];
      navigation.navigate("Chat Room", {
        conversationId: conversation.id,
        participantName:
          [participant?.firstName, participant?.lastName].filter(Boolean).join(" ") ||
          "Property owner",
        participantAvatar: participant?.avatar?.url || "",
        participantGender: participant?.gender,
        initialMessages: [],
      });
    } catch (error) {
      console.error("Unable to open property conversation:", error);
      Alert.alert("Unable to start chat", "Please try again.");
    }
  };
  const displayListing: PropertyListing | undefined = publishedListing
    ? {
        ...publishedListing,
        price:
          selectedUnit?.price ?? selectedUnit?.rent ?? publishedListing.price,
        billingPeriod:
          selectedUnit?.billingPeriod ?? publishedListing.billingPeriod,
      }
    : undefined;
  const galleryImages = useMemo(() => {
    const images = selectedUnit?.images.length
      ? selectedUnit.images
      : property.images;
    const sourceImages = images.length ? images : [{ url: "" }];

    return sourceImages.map((image, index) => ({
      url: image.url,
      name: image.title || `Photo ${index + 1}`,
    }));
  }, [property.images, selectedUnit]);
  const specifications = useMemo(() => {
    const byTitle = new Map(
      property.specifications.map((specification) => [
        specification.title.trim().toLowerCase(),
        specification,
      ]),
    );

    selectedUnit?.specifications.forEach((specification) => {
      byTitle.set(specification.title.trim().toLowerCase(), specification);
    });

    return Array.from(byTitle.values());
  }, [property.specifications, selectedUnit]);
  const quickSpecifications = useMemo(() => {
    const prioritized = QUICK_SPECIFICATION_PRIORITY.map((title) =>
      specifications.find(
        (specification) => specification.title.trim().toLowerCase() === title,
      ),
    ).filter((specification) => specification && specification.value.trim());
    const selected = [...prioritized];

    for (const specification of specifications) {
      if (selected.length >= 4) break;
      if (
        specification.value.trim() &&
        !selected.some(
          (item) =>
            item?.title.trim().toLowerCase() ===
            specification.title.trim().toLowerCase(),
        )
      ) {
        selected.push(specification);
      }
    }

    return selected.slice(0, 4);
  }, [specifications]);
  const detailedSpecifications = specifications.filter(
    (specification) =>
      !quickSpecifications.some(
        (quickSpecification) =>
          quickSpecification?.title.trim().toLowerCase() ===
          specification.title.trim().toLowerCase(),
      ),
  );
  const policyDetails: PolicyDetail[] = [];
  const petPolicy = property.policies?.pets ?? property.policies?.petPolicy;
  const parkingPolicy =
    property.policies?.parking ?? property.policies?.parkingPolicy;

  if (petPolicy) {
    policyDetails.push({
      title: "Pets",
      value:
        petPolicy.allowed === undefined
          ? undefined
          : petPolicy.allowed
            ? "Allowed"
            : "Not allowed",
      details: petPolicy.details,
    });
  }
  if (parkingPolicy) {
    policyDetails.push({
      title: "Parking",
      value:
        parkingPolicy.allowed === undefined
          ? undefined
          : parkingPolicy.allowed
            ? "Allowed"
            : "Not allowed",
      details: parkingPolicy.details,
    });
  }
  const leasePolicy =
    property.policies?.lease ?? property.policies?.leasePolicy;
  if (leasePolicy) {
    policyDetails.push({
      title: "Lease",
      value: leasePolicy,
    });
  }
  const otherPolicies =
    property.policies?.other ?? property.policies?.otherPolicies;
  otherPolicies?.forEach((policy) => {
    policyDetails.push({
      title: policy.title || "Other",
      value: policy.body,
    });
  });
  const visiblePolicies = policyDetails.filter((policy) =>
    Boolean(policy.value?.trim() || policy.details?.trim()),
  );
  const reviewsResponse = propertyReviewsQuery.data;
  const propertyReviews = reviewsResponse?.reviews ?? [];
  const myReview =
    reviewsResponse?.myReview ??
    propertyReviews.find(
      (review) => String(review.reviewerId) === String(user?.id),
    );
  const propertyRatingSummary = reviewsResponse?.summary ?? {
    averageRating: 0,
    totalReviews: 0,
  };
  const hasLongDescription = property.description.trim().length > 180;

  const openImageModal = (image: { url: string; name: string }) => {
    setSelectedImage(image);
    setModalVisible(true);
  };

  const closeImageModal = () => {
    setModalVisible(false);
    setSelectedImage(null);
  };

  const submitPropertyReview = async () => {
    if (!user) {
      openAuth();
      return;
    }
    if (isPropertyOwner) return;

    setIsSubmittingReview(true);
    try {
      const payload = {
        rating: draftRating,
        comment: draftComment.trim(),
      };
      if (myReview) {
        await apiRequest("PATCH", `/property-reviews/${myReview.id}`, payload);
      } else {
        await apiRequest(
          "POST",
          `/properties/${encodeURIComponent(String(property.id))}/reviews`,
          payload,
        );
      }
      setIsEditingReview(false);
      await propertyReviewsQuery.refetch();
    } catch (error) {
      Alert.alert(
        myReview ? "Unable to update review" : "Unable to submit review",
        getErrorMessage(error, "Please try again."),
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const deletePropertyReview = () => {
    if (!myReview) return;
    Alert.alert("Delete review", "This will permanently remove your review.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest("DELETE", `/property-reviews/${myReview.id}`);
            setDraftRating(5);
            setDraftComment("");
            setIsEditingReview(false);
            await propertyReviewsQuery.refetch();
          } catch (error) {
            Alert.alert(
              "Unable to delete review",
              getErrorMessage(error, "Please try again."),
            );
          }
        },
      },
    ]);
  };

  const handleToggleSaved = () => {
    if (isPropertyOwner) return;
    if (!user) {
      openAuth();
      return;
    }
    void toggleSaved(property);
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const slideSize = width;
    const offset = event.nativeEvent.contentOffset.x;
    const index = Math.round(offset / slideSize);
    setCurrentImageIndex(index);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      >
        <View style={[styles.galleryContainer, { height: galleryHeight }]}>
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={[styles.gallery, { width, height: galleryHeight }]}
            onScroll={handleScroll}
            scrollEventThrottle={16}
          >
            {galleryImages.map((image, index) => (
              <TouchableOpacity
                key={`${image.url}-${index}`}
                activeOpacity={0.95}
                onPress={() => openImageModal(image)}
                accessibilityLabel={`Open ${image.name}`}
              >
                <View
                  style={[
                    styles.galleryImageContainer,
                    { width, height: galleryHeight },
                  ]}
                >
                  <Image
                    source={getPropertyImageSource(image.url)}
                    style={[
                      styles.galleryImage,
                      { width, height: galleryHeight },
                    ]}
                    resizeMode="cover"
                  />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[
              styles.galleryControl,
              styles.backButton,
              { top: insets.top + 12 },
            ]}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color="white" />
          </TouchableOpacity>
          {!isPropertyOwner && (
            <TouchableOpacity
              style={[
                styles.galleryControl,
                styles.bookmarkButton,
                { top: insets.top + 12 },
              ]}
              onPress={handleToggleSaved}
              disabled={isSavePending(property.id)}
              accessibilityRole="button"
              accessibilityState={{
                disabled: isSavePending(property.id),
                busy: isSavePending(property.id),
              }}
              accessibilityLabel={
                isSaveQueued(property.id)
                  ? `Saved property change pending sync. ${
                      isSaved(property.id)
                        ? "Remove saved property"
                        : "Save property"
                    }`
                  : isSaved(property.id)
                    ? "Remove saved property"
                    : "Save property"
              }
            >
              <Ionicons
                name={isSaved(property.id) ? "bookmark" : "bookmark-outline"}
                size={22}
                color="white"
              />
              {isSaveQueued(property.id) && (
                <View style={styles.saveQueuedBadge}>
                  <Ionicons
                    name="cloud-upload-outline"
                    size={12}
                    color="white"
                  />
                </View>
              )}
            </TouchableOpacity>
          )}
          <View style={styles.galleryCaption}>
            <Text style={styles.imageName}>
              {galleryImages[currentImageIndex]?.name}
            </Text>
            <Text style={styles.photoCount}>
              {currentImageIndex + 1} / {galleryImages.length}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.detailsContainer,
            { width: "100%", maxWidth: 900, alignSelf: "center" },
          ]}
        >
          <View style={styles.summaryHeader}>
            <View style={styles.summaryTitleContainer}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>
                {publishedListing?.purpose === "sale" ? "For sale" : "For rent"}{" "}
                · {property.propertyType}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                {property.name}
              </Text>
            </View>
            {totalListedUnits > 0 && (
              <View
                style={[
                  styles.availabilityBadge,
                  { backgroundColor: colors.card },
                ]}
              >
                <View
                  style={[
                    styles.availabilityDot,
                    { backgroundColor: colors.primary },
                  ]}
                />
                <Text style={[styles.availabilityText, { color: colors.text }]}>
                  {availableUnits} of {totalListedUnits} listed units available
                </Text>
              </View>
            )}
          </View>

          <View style={styles.locationRow}>
            <Ionicons
              name="location-sharp"
              size={17}
              color={colors.textMuted}
            />
            <Text style={[styles.location, { color: colors.textMuted }]}>
              {getPropertyDisplayLocation(property)}
            </Text>
          </View>

          {displayDeal ? (
            <View
              style={[
                styles.dealDetails,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.dealLabel, { color: colors.primary }]}>
                {displayDeal.title}
              </Text>
              <View style={styles.dealPriceRow}>
                <Text style={[styles.dealOriginalPrice, { color: colors.textMuted }]}>
                  {formatDealMoney(
                    displayDeal.pricingSnapshot.basePrice,
                    displayDeal.pricingSnapshot.currency,
                  )}
                  {displayDeal.pricingSnapshot.billingPeriod
                    ? ` / ${displayDeal.pricingSnapshot.billingPeriod}`
                    : ""}
                </Text>
                <Text style={[styles.price, { color: colors.primary }]}>
                  {formatDealMoney(
                    displayDeal.pricingSnapshot.dealPrice,
                    displayDeal.pricingSnapshot.currency,
                  )}
                  {displayDeal.pricingSnapshot.billingPeriod
                    ? ` / ${displayDeal.pricingSnapshot.billingPeriod}`
                    : ""}
                </Text>
              </View>
              <Text style={[styles.dealRemaining, { color: colors.textMuted }]}>
                {getDealTimeRemaining(displayDeal.endsAt)}
              </Text>
            </View>
          ) : (
            <View style={styles.priceRow}>
              <Text style={[styles.price, { color: colors.primary }]}>
                {displayListing
                  ? getListingPriceLabel(displayListing)
                  : `${formatPropertyPrice(selectedUnit?.rent ?? property.pricePerUnit)} / unit`}
              </Text>
            </View>
          )}
          {(displayListing?.serviceFee ?? property.serviceFee ?? 0) > 0 && (
            <Text style={[styles.serviceFee, { color: colors.textMuted }]}>
              Service fee:{" "}
              {formatPropertyPrice(
                displayListing?.serviceFee ?? property.serviceFee ?? 0,
              )}
            </Text>
          )}

          {totalListedUnits > 0 && publicUnits.length === 0 && (
            <Text style={[styles.bodyText, { color: colors.textMuted }]}>
              No units are currently available for this listing.
            </Text>
          )}

          {publicUnits.length > 1 && (
            <View style={styles.unitSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Select a unit
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.unitTabsContent}
              >
                {publicUnits.map((unit) => {
                  const unitId = unit.id ?? unit.unitNumber;
                  const isSelected = selectedUnitId === unitId;

                  return (
                    <TouchableOpacity
                      key={unitId}
                      onPress={() => {
                        setSelectedUnitId(unitId);
                        setCurrentImageIndex(0);
                        galleryRef.current?.scrollTo({ x: 0, animated: false });
                      }}
                      style={[
                        styles.unitTab,
                        {
                          backgroundColor: isSelected
                            ? colors.primary
                            : colors.card,
                          borderColor: isSelected
                            ? colors.primary
                            : colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Select unit ${unit.unitNumber}, ${unit.unitType}`}
                    >
                      <Text
                        style={{ color: isSelected ? "#fff" : colors.text }}
                      >
                        {unit.unitNumber} · {unit.unitType}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {quickSpecifications.length > 0 && (
            <View style={[styles.quickFacts, { borderColor: colors.border }]}>
              {quickSpecifications.map((specification) => (
                <View key={specification!.title} style={styles.quickFact}>
                  <Text
                    style={[styles.quickFactValue, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {specification!.value}
                  </Text>
                  <Text
                    style={[styles.quickFactLabel, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {specification!.title}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {!!selectedUnit?.description?.trim() && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                About this unit
              </Text>
              <Text style={[styles.bodyText, { color: colors.text }]}>
                {selectedUnit.description}
              </Text>
            </View>
          )}

          {!!property.description.trim() && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                About this property
              </Text>
              <Text
                style={[styles.bodyText, { color: colors.text }]}
                numberOfLines={
                  hasLongDescription && !descriptionExpanded ? 4 : undefined
                }
              >
                {property.description}
              </Text>
              {hasLongDescription && (
                <TouchableOpacity
                  onPress={() =>
                    setDescriptionExpanded((expanded) => !expanded)
                  }
                  style={styles.inlineAction}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.inlineActionText, { color: colors.primary }]}
                  >
                    {descriptionExpanded ? "Show less" : "Read more"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {property.features.length > 0 && (
            <View
              style={[
                styles.section,
                styles.dividedSection,
                { borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Features
              </Text>
              <View style={styles.featureGrid}>
                {property.features.map((feature, index) => (
                  <View
                    key={`${feature}-${index}`}
                    style={[
                      styles.featureItem,
                      { backgroundColor: colors.card },
                    ]}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={17}
                      color={colors.primary}
                    />
                    <Text style={[styles.featureText, { color: colors.text }]}>
                      {feature}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View
            style={[
              styles.section,
              styles.dividedSection,
              { borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Location
            </Text>
            <Text style={[styles.bodyText, { color: colors.textMuted }]}>
              {getPropertyDisplayLocation(property)}
            </Text>
            {Number.isFinite(property.location.lat) &&
              Number.isFinite(property.location.lng) &&
              (property.location.lat !== 0 || property.location.lng !== 0) && (
                <TouchableOpacity
                  style={[styles.mapButton, { borderColor: colors.border }]}
                  onPress={() =>
                    Linking.openURL(
                      `https://www.google.com/maps/search/?api=1&query=${property.location.lat},${property.location.lng}`,
                    )
                  }
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="map-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.inlineActionText, { color: colors.primary }]}
                  >
                    Open map
                  </Text>
                </TouchableOpacity>
              )}
          </View>

          {detailedSpecifications.length > 0 && (
            <View
              style={[
                styles.section,
                styles.dividedSection,
                { borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {selectedUnit && property.units.length > 1
                  ? "Unit details"
                  : "Property details"}
              </Text>
              <View style={styles.specificationList}>
                {detailedSpecifications.map((specification) => (
                  <View
                    key={specification.id ?? specification.title}
                    style={[
                      styles.specificationRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.specificationLabel,
                        { color: colors.textMuted },
                      ]}
                    >
                      {specification.title}
                    </Text>
                    <Text
                      style={[
                        styles.specificationValue,
                        { color: colors.text },
                      ]}
                    >
                      {specification.value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {visiblePolicies.length > 0 && (
            <View
              style={[
                styles.section,
                styles.dividedSection,
                { borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Policies
              </Text>
              <View style={styles.specificationList}>
                {visiblePolicies.map((policy, index) => (
                  <View
                    key={`${policy!.title}-${index}`}
                    style={[
                      styles.specificationRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.specificationLabel,
                        { color: colors.textMuted },
                      ]}
                    >
                      {policy!.title}
                    </Text>
                    <Text
                      style={[
                        styles.specificationValue,
                        { color: colors.text },
                      ]}
                    >
                      {[policy!.value, policy!.details]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View
            style={[
              styles.section,
              styles.dividedSection,
              { borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Property reviews
            </Text>
            <View style={styles.propertyRatingSummary}>
              <View style={styles.ratingStarsRow}>
                {renderStars(propertyRatingSummary.averageRating, 17)}
              </View>
              <Text style={[styles.propertyRatingScore, { color: colors.text }]}>
                {propertyRatingSummary.averageRating.toFixed(1)}
              </Text>
              <Text style={{ color: colors.textMuted }}>
                ({propertyRatingSummary.totalReviews}{" "}
                {propertyRatingSummary.totalReviews === 1 ? "review" : "reviews"})
              </Text>
            </View>
            <Text style={[styles.unverifiedLabel, { color: colors.textMuted }]}>
              Reviews are from signed-in users and are not transaction-verified.
            </Text>

            {propertyReviewsQuery.isLoading ? (
              <ActivityIndicator color={colors.primary} style={styles.reviewLoading} />
            ) : propertyReviewsQuery.isError ? (
              <View style={styles.reviewMessage}>
                <Text style={{ color: colors.textMuted }}>
                  Property reviews could not be loaded.
                </Text>
                <TouchableOpacity onPress={() => void propertyReviewsQuery.refetch()}>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    Try again
                  </Text>
                </TouchableOpacity>
              </View>
            ) : propertyReviews.length ? (
              <View style={styles.propertyReviewList}>
                {propertyReviews.map((review) => {
                  const reviewerName = [
                    review.reviewer?.firstName,
                    review.reviewer?.lastName,
                  ]
                    .filter(Boolean)
                    .join(" ") || "Estate user";
                  return (
                    <View
                      key={review.id}
                      style={[
                        styles.propertyReviewCard,
                        { borderColor: colors.border, backgroundColor: colors.card },
                      ]}
                    >
                      <View style={styles.propertyReviewHeader}>
                        <Text style={[styles.propertyReviewAuthor, { color: colors.text }]}>
                          {reviewerName}
                        </Text>
                        <Text style={[styles.propertyReviewDate, { color: colors.textMuted }]}>
                          {new Date(review.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                      <View style={styles.ratingStarsRow}>
                        {renderStars(review.rating, 14)}
                      </View>
                      {review.comment ? (
                        <Text style={[styles.propertyReviewComment, { color: colors.text }]}>
                          {review.comment}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={[styles.reviewMessage, { color: colors.textMuted }]}>
                No reviews yet. Be the first to share feedback.
              </Text>
            )}

            {isPropertyOwner ? (
              <Text style={[styles.reviewMessage, { color: colors.textMuted }]}>
                Property owners cannot review their own property.
              </Text>
            ) : !user ? (
              <TouchableOpacity
                style={[styles.reviewActionButton, { backgroundColor: colors.primary }]}
                onPress={openAuth}
                accessibilityRole="button"
              >
                <Text style={styles.reviewActionButtonText}>Sign in to review</Text>
              </TouchableOpacity>
            ) : myReview && !isEditingReview ? (
              <View style={styles.ownReviewActions}>
                <Text style={[styles.reviewMessage, { color: colors.textMuted }]}>
                  {myReview.status && myReview.status !== "active"
                    ? "Your review is awaiting moderation."
                    : "You've already reviewed this property."}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setDraftRating(myReview.rating);
                    setDraftComment(myReview.comment);
                    setIsEditingReview(true);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={deletePropertyReview} accessibilityRole="button">
                  <Text style={{ color: colors.destructive, fontWeight: "700" }}>Delete</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.reviewComposer}>
                <Text style={[styles.reviewComposerTitle, { color: colors.text }]}>
                  {myReview ? "Edit your review" : "Leave a review"}
                </Text>
                <View style={styles.reviewStarSelector}>
                  {Array.from({ length: 5 }, (_, index) => {
                    const rating = index + 1;
                    return (
                      <TouchableOpacity
                        key={rating}
                        onPress={() => setDraftRating(rating)}
                        accessibilityRole="button"
                        accessibilityLabel={`${rating} star${rating === 1 ? "" : "s"}`}
                      >
                        <Ionicons
                          name={rating <= draftRating ? "star" : "star-outline"}
                          size={26}
                          color="#f5b301"
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={draftComment}
                  onChangeText={setDraftComment}
                  placeholder="Share your feedback (optional)"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={1000}
                  style={[
                    styles.reviewCommentInput,
                    { color: colors.text, borderColor: colors.border },
                  ]}
                />
                <TouchableOpacity
                  style={[
                    styles.reviewActionButton,
                    { backgroundColor: colors.primary, opacity: isSubmittingReview ? 0.65 : 1 },
                  ]}
                  onPress={() => void submitPropertyReview()}
                  disabled={isSubmittingReview}
                  accessibilityRole="button"
                >
                  <Text style={styles.reviewActionButtonText}>
                    {isSubmittingReview
                      ? "Submitting..."
                      : myReview
                        ? "Save changes"
                        : "Submit review"}
                  </Text>
                </TouchableOpacity>
                {myReview ? (
                  <TouchableOpacity
                    onPress={() => setIsEditingReview(false)}
                    disabled={isSubmittingReview}
                  >
                    <Text style={[styles.cancelReviewText, { color: colors.textMuted }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {!isPropertyOwner && (
        <View
          style={[
            styles.actionBar,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {property.ownerId ? (
            <View style={styles.contactActionsRow}>
              <TouchableOpacity
                style={[styles.contactButton, { backgroundColor: colors.primary }]}
                onPress={() => void openPropertyChat()}
                accessibilityRole="button"
              >
                <Ionicons name="chatbubble-outline" size={21} color="white" />
                <Text style={styles.contactButtonText}>Message owner</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.contactButton, { backgroundColor: colors.card }]}
                onPress={() =>
                  navigation.navigate("Lister Profile", {
                    userId: String(property.ownerId),
                  })
                }
                accessibilityRole="button"
              >
                <Ionicons name="person-circle-outline" size={21} color={colors.text} />
                <Text style={[styles.contactButtonText, { color: colors.text }]}>View lister</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.contactUnavailable,
                { backgroundColor: colors.card },
              ]}
            >
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={colors.textMuted}
              />
              <Text
                style={[
                  styles.contactUnavailableText,
                  { color: colors.textMuted },
                ]}
              >
                Lister profile unavailable
              </Text>
            </View>
          )}
        </View>
      )}

      <Modal
        animationType="slide"
        transparent
        visible={modalVisible}
        onRequestClose={closeImageModal}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={[styles.closeButton, { top: insets.top + 16 }]}
            onPress={closeImageModal}
            accessibilityRole="button"
            accessibilityLabel="Close image"
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>
          {selectedImage && (
            <View style={styles.modalContent}>
              <Image
                source={getPropertyImageSource(selectedImage.url)}
                style={styles.modalImage}
              />
              <Text style={styles.modalImageName}>{selectedImage.name}</Text>
            </View>
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gallery: {
    height: 300,
  },
  galleryImageContainer: {
    height: 300,
  },
  galleryImage: {
    height: 300,
  },
  imageName: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  detailsContainer: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 28,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  galleryContainer: {
    position: "relative",
    height: 300,
  },
  galleryControl: {
    position: "absolute",
    zIndex: 2,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    left: 16,
  },
  bookmarkButton: {
    right: 16,
  },
  saveQueuedBadge: {
    position: "absolute",
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d97706",
  },
  galleryCaption: {
    position: "absolute",
    bottom: 14,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  photoCount: {
    color: "white",
    fontSize: 13,
    fontWeight: "600",
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryTitleContainer: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  availabilityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 6,
    marginTop: 2,
  },
  availabilityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: "600",
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    lineHeight: 31,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    marginTop: 10,
  },
  location: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
    marginTop: 18,
  },
  price: {
    fontSize: 27,
    fontWeight: "700",
  },
  dealDetails: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
  },
  dealLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  dealPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 5,
  },
  dealOriginalPrice: {
    fontSize: 14,
    textDecorationLine: "line-through",
  },
  dealRemaining: {
    fontSize: 12,
    marginTop: 5,
  },
  priceUnit: {
    fontSize: 14,
  },
  serviceFee: {
    fontSize: 13,
    marginTop: 4,
  },
  unitSection: {
    marginTop: 22,
  },
  unitTabsContent: {
    gap: 9,
    paddingBottom: 2,
  },
  unitTab: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  quickFacts: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginTop: 22,
    paddingVertical: 15,
    gap: 8,
  },
  quickFact: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    gap: 4,
  },
  quickFactValue: {
    fontSize: 15,
    fontWeight: "700",
  },
  quickFactLabel: {
    fontSize: 11,
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 10,
  },
  section: {
    marginTop: 25,
  },
  dividedSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 21,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 23,
  },
  inlineAction: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  inlineActionText: {
    fontSize: 14,
    fontWeight: "700",
  },
  featureGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 6,
  },
  featureText: {
    flexShrink: 1,
    fontSize: 13,
  },
  mapButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 12,
  },
  specificationList: {
    gap: 0,
  },
  specificationRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
  },
  specificationLabel: {
    flex: 1,
    fontSize: 14,
  },
  specificationValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
  },
  ratingStarsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  propertyRatingSummary: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
  },
  propertyRatingScore: {
    fontSize: 18,
    fontWeight: "700",
  },
  unverifiedLabel: {
    fontSize: 12,
    marginTop: 6,
  },
  reviewLoading: {
    marginTop: 16,
  },
  reviewMessage: {
    marginTop: 12,
    fontSize: 13,
  },
  propertyReviewList: {
    gap: 10,
    marginTop: 14,
  },
  propertyReviewCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  propertyReviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  propertyReviewAuthor: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
  propertyReviewDate: {
    fontSize: 11,
  },
  propertyReviewComment: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  reviewComposer: {
    gap: 10,
    marginTop: 18,
  },
  reviewComposerTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  reviewStarSelector: {
    flexDirection: "row",
    gap: 8,
  },
  reviewCommentInput: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 8,
    padding: 11,
    textAlignVertical: "top",
  },
  reviewActionButton: {
    alignSelf: "flex-start",
    minHeight: 42,
    borderRadius: 8,
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewActionButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  ownReviewActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
  },
  cancelReviewText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  actionBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 11,
  },
  contactActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  contactButton: {
    minHeight: 50,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 6,
    paddingHorizontal: 16,
  },
  contactButtonText: {
    flex: 1,
    color: "white",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  contactUnavailable: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 6,
    paddingHorizontal: 12,
  },
  contactUnavailableText: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    right: 20,
    zIndex: 1,
  },
  modalContent: {
    width: "100%",
    height: "80%",
    alignItems: "center",
  },
  modalImage: {
    width: "100%",
    height: "80%",
    resizeMode: "contain",
  },
  modalImageName: {
    color: "white",
    fontSize: 16,
    marginTop: 15,
  },
});

export default PropertyDetailsScreen;
