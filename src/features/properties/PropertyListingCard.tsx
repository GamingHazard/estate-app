import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme } from "../../shared/theme/ThemeContext";
import {
  formatListingPrice,
  getListingPriceLabel,
  getPrimaryPropertyImage,
  getPropertyCardFacts,
  getPropertyDisplayLocation,
  getPublishedListing,
  Property,
} from "../../data/property";
import { useAuth } from "../auth/AuthContext";
import { getPropertyImageSource } from "../../shared/utils/propertyImages";

type PropertyFeatureIcon = React.ComponentProps<typeof Ionicons>["name"];
type PropertyFactIcon =
  React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const getFeatureIcon = (feature: string): PropertyFeatureIcon => {
  const normalizedFeature = feature.toLowerCase();

  if (/pool|swim/.test(normalizedFeature)) return "water-outline";
  if (/gym|fitness/.test(normalizedFeature)) return "barbell-outline";
  if (/parking|garage|car/.test(normalizedFeature)) return "car-outline";
  if (/balcony|patio|terrace/.test(normalizedFeature)) return "sunny-outline";
  if (/furnish|bedroom|bed/.test(normalizedFeature)) return "bed-outline";
  if (/garden|lawn|yard/.test(normalizedFeature)) return "leaf-outline";
  if (/air.?condition|\bac\b/.test(normalizedFeature)) return "snow-outline";
  if (/security|gated|guard/.test(normalizedFeature)) {
    return "shield-checkmark-outline";
  }
  if (/wi.?fi|internet/.test(normalizedFeature)) return "wifi-outline";
  if (/generator|electric|power/.test(normalizedFeature)) return "flash-outline";

  return "checkmark-circle-outline";
};

const getFactIcon = (title: string): PropertyFactIcon => {
  const normalizedTitle = title.toLowerCase();

  if (/bedroom/.test(normalizedTitle)) return "bed-outline";
  if (/bathroom|shower/.test(normalizedTitle)) return "shower-head";
  if (/area|square|acreage|plot size|\bsqm\b/.test(normalizedTitle)) {
    return "arrow-expand-all";
  }
  if (/parking/.test(normalizedTitle)) return "parking";

  return "information-outline";
};

type Props = {
  property: Property;
  saved: boolean;
  savePending: boolean;
  saveQueued: boolean;
  onPress: () => void;
  onToggleSaved: () => void;
};

export default function PropertyListingCard({
  property,
  saved,
  savePending,
  saveQueued,
  onPress,
  onToggleSaved,
}: Props) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const isPropertyOwner = Boolean(
    user?.id &&
      property.ownerId &&
      String(user.id) === String(property.ownerId),
  );
  const listing = getPublishedListing(property);
  const primaryImage = getPrimaryPropertyImage(property);
  const facts = getPropertyCardFacts(property);
  const location = [property.estate, property.city].filter(Boolean).join(", ");

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      onPress={onPress}
      activeOpacity={0.92}
      accessibilityRole="button"
      accessibilityLabel={`Open ${property.name}`}
    >
      <View style={styles.imageWrap}>
        <Image
          source={getPropertyImageSource(primaryImage?.url)}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.imageOverlay} />
        <View style={styles.badgeRow}>
          <View
            style={[styles.purposeBadge, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.purposeText}>
              {(listing?.purpose ?? "rent").toUpperCase()}
            </Text>
          </View>
          {!isPropertyOwner && (
            <TouchableOpacity
              style={styles.saveButton}
              onPress={onToggleSaved}
              disabled={savePending}
              accessibilityRole="button"
              accessibilityState={{ disabled: savePending, busy: savePending }}
              accessibilityLabel={
                saveQueued
                  ? `Saved property change pending sync. ${
                      saved ? "Remove saved property" : "Save property"
                    }`
                  : saved
                    ? "Remove saved property"
                    : "Save property"
              }
            >
              <Ionicons
                name={saved ? "bookmark" : "bookmark-outline"}
                size={20}
                color="white"
              />
              {saveQueued && (
                <View style={styles.saveQueuedBadge}>
                  <Ionicons name="cloud-upload-outline" size={11} color="white" />
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
        {property.images.length > 1 && (
          <View style={styles.photoCount}>
            <Ionicons name="images-outline" size={13} color="white" />
            <Text style={styles.photoCountText}>{property.images.length}</Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
          >
            {property.name}
          </Text>
          <Text
            style={[styles.type, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {property.propertyType}
          </Text>
        </View>
        <View style={styles.locationRow}>
          <Ionicons
            name="location-outline"
            size={15}
            color={colors.textMuted}
          />
          <Text
            style={[styles.location, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {location || getPropertyDisplayLocation(property)}
          </Text>
        </View>
        <Text style={[styles.price, { color: colors.primary }]}>
          {listing
            ? getListingPriceLabel(listing)
            : formatListingPrice(listing)}
        </Text>
        {facts.length > 0 && (
          <View style={styles.factRow}>
            {facts.map((fact, index) => (
              <View key={`${fact.title}-${index}`} style={styles.factItem}>
                <MaterialCommunityIcons
                  name={getFactIcon(fact.title)}
                  size={14}
                  color={colors.text}
                />
                <Text
                  style={[styles.fact, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {fact.value}
                </Text>
              </View>
            ))}
          </View>
        )}
        {property.features.length > 0 && (
          <View style={styles.features}>
            {property.features.slice(0, 2).map((feature, index) => (
              <View key={`${feature}-${index}`} style={styles.featureItem}>
                <Ionicons
                  name={getFeatureIcon(feature)}
                  size={14}
                  color={colors.textMuted}
                />
                <Text
                  style={[styles.featureText, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {feature}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
    maxWidth: 720,
    alignSelf: "center",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 1.6,
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.08)",
  },
  badgeRow: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  purposeBadge: {
    borderRadius: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  purposeText: {
    color: "white",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  saveButton: {
    position: "relative",
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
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
  photoCount: {
    position: "absolute",
    right: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  photoCountText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
  },
  content: {
    padding: 14,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
  },
  type: {
    maxWidth: "35%",
    fontSize: 11,
    textTransform: "capitalize",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },
  location: {
    flex: 1,
    fontSize: 13,
  },
  price: {
    fontSize: 20,
    fontWeight: "800",
    marginTop: 13,
  },
  factRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 9,
  },
  factItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  fact: {
    flexShrink: 1,
    fontSize: 12,
  },
  features: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  featureText: {
    flex: 1,
    fontSize: 12,
  },
});
