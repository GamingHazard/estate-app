import React, {
  useEffect,
  useMemo,
  useSyncExternalStore,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { useTheme } from "../../../shared/theme/ThemeContext";
import { useAuth } from "../../auth/AuthContext";
import {
  apiRequest,
  getErrorMessage,
  getQueryFn,
  uploadRequest,
} from "../../../shared/queryClient";
import {
  AdminProperty,
  adaptAdminPropertyForMarketplace,
  adminPropertyStore,
} from "../../../data/adminPropertyStore";
import {
  OccupancyStatus,
  PropertyImage,
  PropertyUnit,
  getListingPriceLabel,
  getUnitAvailabilityCounts,
  getPropertyDisplayLocation,
  matchesUnitNumberFilter,
  MarketplacePropertyRecord,
  parsePropertyListResponse,
  Property,
  UnitAvailabilityStatus,
} from "../../../data/property";
import {
  PropertySource,
  RootStackParamList,
} from "../../../shared/types/navigation";
import { getPropertyImageSource } from "../../../shared/utils/propertyImages";
import { managedPropertiesQueryKey } from "../../properties/useProperties";

type Props = {
  propertyId: string;
  propertySource?: PropertySource;
  propertySnapshot?: Property | AdminProperty;
};
const MAX_BULK_UNIT_SELECTION = 500;
const selectManagedProperties = (response: unknown) =>
  parsePropertyListResponse(response).properties;

const isLegacyAdminProperty = (
  property: Property | AdminProperty | undefined,
  source: PropertySource,
): property is AdminProperty =>
  source === "local" && property !== undefined && "price_per_unit" in property;

export function MarketplacePropertyDetails({
  propertyId,
  propertySource,
  propertySnapshot,
}: Props) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const queryClient = useQueryClient();
  const localProperties = useSyncExternalStore(
    adminPropertyStore.subscribe,
    adminPropertyStore.getSnapshot,
    adminPropertyStore.getSnapshot,
  );
  const marketplaceProperties = useSyncExternalStore(
    adminPropertyStore.subscribeMarketplace,
    adminPropertyStore.getMarketplaceSnapshot,
    adminPropertyStore.getMarketplaceSnapshot,
  );
  const legacyProperty = user?.id
    ? localProperties.find(
        (item) => item.id === propertyId && item.ownerId === user.id,
      )
    : undefined;
  const cachedMarketplaceProperty = user?.id
    ? marketplaceProperties.find(
        (item) => item.id === propertyId && item.ownerId === user.id,
      )
    : undefined;
  const resolvedSource =
    propertySource ??
    (cachedMarketplaceProperty
      ? "marketplace"
      : legacyProperty
        ? "local"
        : "server-marketplace");
  const localProperty = useMemo(
    () =>
      resolvedSource === "local"
        ? legacyProperty
          ? adaptAdminPropertyForMarketplace(legacyProperty)
          : undefined
        : resolvedSource === "marketplace"
          ? cachedMarketplaceProperty
          : undefined,
    [cachedMarketplaceProperty, legacyProperty, resolvedSource],
  );
  const snapshotProperty = useMemo(
    () =>
      isLegacyAdminProperty(propertySnapshot, resolvedSource)
        ? adaptAdminPropertyForMarketplace(propertySnapshot)
        : propertySnapshot,
    [propertySnapshot, resolvedSource],
  );
  const ownedSnapshotProperty =
    resolvedSource === "server-marketplace" &&
    user?.id &&
    snapshotProperty?.ownerId === user.id
      ? snapshotProperty
      : undefined;
  const serverQuery = useQuery({
    queryKey: managedPropertiesQueryKey(user?.id),
    queryFn: getQueryFn({
      on401: "throw",
      authenticated: true,
      path: "/properties/marketplace/manage",
    }),
    enabled: resolvedSource === "server-marketplace" && Boolean(user?.id),
    select: selectManagedProperties,
  });
  const serverProperty = serverQuery.data?.find(
    (item) => item.id === propertyId && item.ownerId === user?.id,
  );
  const property =
    resolvedSource === "server-marketplace"
      ? (serverProperty ?? ownedSnapshotProperty)
      : (localProperty ?? ownedSnapshotProperty);
  const [draft, setDraft] = useState<
    MarketplacePropertyRecord | Property | null
  >(property ?? null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isApproving, setIsApproving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [unitNumberFilter, setUnitNumberFilter] = useState("");
  const [floorFilter, setFloorFilter] = useState("");
  const [unitTypeFilter, setUnitTypeFilter] = useState("");
  const [occupancyFilter, setOccupancyFilter] = useState<
    "all" | OccupancyStatus
  >("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | UnitAvailabilityStatus
  >("all");
  const [showArchivedUnits, setShowArchivedUnits] = useState(false);
  const [selectedUnitIds, setSelectedUnitIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [bulkOccupancyStatus, setBulkOccupancyStatus] = useState<
    OccupancyStatus | ""
  >("");
  const [bulkAvailabilityStatus, setBulkAvailabilityStatus] = useState<
    UnitAvailabilityStatus | ""
  >("");
  const [isUpdatingUnits, setIsUpdatingUnits] = useState(false);
  const [unitPhotoUploadId, setUnitPhotoUploadId] = useState<string | null>(
    null,
  );
  const [unitPage, setUnitPage] = useState(0);
  const [expandedUnitIds, setExpandedUnitIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [unitsExpanded, setUnitsExpanded] = useState(false);

  useEffect(() => {
    setDraft(property ?? null);
  }, [property]);

  useEffect(() => {
    setSelectedImageIndex(0);
  }, [propertyId]);

  useEffect(() => {
    setUnitNumberFilter("");
    setFloorFilter("");
    setUnitTypeFilter("");
    setOccupancyFilter("all");
    setAvailabilityFilter("all");
    setShowArchivedUnits(false);
    setSelectedUnitIds(new Set());
    setUnitPage(0);
    setExpandedUnitIds(new Set());
    setUnitsExpanded(false);
  }, [propertyId]);

  if (!property || !draft) {
    if (serverQuery.isLoading && !ownedSnapshotProperty) return null;
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, padding: 20 },
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>
          {serverQuery.isError ? "Unable to load listing" : "Listing not found"}
        </Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>
          {serverQuery.isError
            ? getErrorMessage(
                serverQuery.error,
                "Unable to load this property profile. Please try again.",
              )
            : "This property listing may have been removed or is no longer available."}
        </Text>
        {serverQuery.isError && (
          <Pressable onPress={() => void serverQuery.refetch()}>
            <Text style={[styles.muted, { color: colors.primary }]}>
              Try again
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const listing = draft.listings[0];
  const isLocalProperty = resolvedSource !== "server-marketplace";
  const canModerate =
    isLocalProperty ||
    ["admin", "propertyManager", "landlord"].includes(user?.role ?? "");
  const approveProperty = async () => {
    if (isApproving || draft.moderationStatus === "approved") return;
    setIsApproving(true);
    try {
      if (resolvedSource === "local") {
        adminPropertyStore.updateStatus(draft.id, "active");
      } else if (resolvedSource === "marketplace") {
        adminPropertyStore.updateMarketplaceModeration(draft.id, "approved");
      } else {
        await apiRequest(
          "PATCH",
          `/properties/marketplace/${draft.id}/moderation`,
          { status: "approved" },
        );
        await queryClient.invalidateQueries({
          queryKey: managedPropertiesQueryKey(user?.id),
        });
        await queryClient.invalidateQueries({ queryKey: ["properties"] });
      }
    } catch (error) {
      Alert.alert(
        "Approval failed",
        getErrorMessage(error, "Unable to approve this property. Please try again."),
      );
    } finally {
      setIsApproving(false);
    }
  };
  const updateArchiveStatus = async (isArchived: boolean) => {
    if (isArchiving || Boolean(draft.isArchived) === isArchived) return;
    setIsArchiving(true);
    try {
      const archivedAt = isArchived ? new Date().toISOString() : null;
      if (resolvedSource === "local") {
        adminPropertyStore.update(draft.id, { isArchived, archivedAt });
      } else if (resolvedSource === "marketplace") {
        adminPropertyStore.updateMarketplace(draft.id, {
          isArchived,
          archivedAt,
        });
      } else {
        await apiRequest(
          "PATCH",
          `/properties/marketplace/${draft.id}/${isArchived ? "archive" : "unarchive"}`,
          {},
        );
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: managedPropertiesQueryKey(user?.id),
        }),
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["deals"] }),
      ]);
    } catch (error) {
      Alert.alert(
        isArchived ? "Archive failed" : "Restore failed",
        getErrorMessage(
          error,
          isArchived
            ? "Unable to archive this property. Please try again."
            : "Unable to restore this property. Please try again.",
        ),
      );
    } finally {
      setIsArchiving(false);
    }
  };
  const confirmArchiveChange = () => {
    const shouldArchive = !draft.isArchived;
    Alert.alert(
      shouldArchive ? "Archive property?" : "Unarchive property?",
      shouldArchive
        ? "This will hide the property from public listings."
        : "This will show the property in public listings again if it is approved and published.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: shouldArchive ? "Archive" : "Unarchive",
          style: shouldArchive ? "destructive" : "default",
          onPress: () => void updateArchiveStatus(shouldArchive),
        },
      ],
    );
  };
  const images = (draft.images ?? []).filter((image) => Boolean(image.url));
  const selectedImage = images[selectedImageIndex] ?? images[0];
  const specifications = (draft.specifications ?? []).filter(
    (specification) =>
      specification.title?.trim() || specification.value?.trim(),
  );
  const features = (draft.features ?? []).filter(
    (feature) => typeof feature === "string" && feature.trim(),
  );
  const policies = draft.policies ?? {};
  const petPolicy = policies.pets ?? policies.petPolicy;
  const parkingPolicy = policies.parking ?? policies.parkingPolicy;
  const leasePolicy = policies.lease ?? policies.leasePolicy;
  const otherPolicies = policies.other ?? policies.otherPolicies ?? [];
  const hasPolicies = Boolean(
    petPolicy || parkingPolicy || leasePolicy || otherPolicies.length,
  );
  const coordinates =
    draft.location &&
    Number.isFinite(draft.location.lat) &&
    Number.isFinite(draft.location.lng) &&
    (draft.location.lat !== 0 || draft.location.lng !== 0)
      ? `${draft.location.lat.toFixed(5)}, ${draft.location.lng.toFixed(5)}`
      : "Not provided";
  const renderSection = (
    title: string,
    icon: React.ComponentProps<typeof Ionicons>["name"],
    content: React.ReactNode,
  ) => (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.sectionHeader}>
        <Ionicons name={icon} size={20} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {title}
        </Text>
      </View>
      {content}
    </View>
  );
  const renderDetail = (label: string, value: string) => (
    <View
      key={label}
      style={[styles.detailRow, { borderBottomColor: colors.border }]}
    >
      <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
      <Text style={[styles.detailValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
  const renderPolicy = (
    label: string,
    policy: { allowed?: boolean; details?: string } | undefined,
    positiveLabel: string,
    negativeLabel: string,
  ) => (
    <View key={label} style={styles.policyBlock}>
      {renderDetail(
        label,
        policy?.allowed === undefined
          ? "Not specified"
          : policy.allowed
            ? positiveLabel
            : negativeLabel,
      )}
      {policy?.details?.trim() ? (
        <Text style={[styles.policyDetails, { color: colors.textMuted }]}>
          {policy.details.trim()}
        </Text>
      ) : null}
    </View>
  );
  const listingPurpose = listing?.purpose ?? "rent";
  const unitCounts = getUnitAvailabilityCounts(draft.units, listingPurpose);
  const activeUnits = draft.units.filter(
    (unit) => unit.isArchived !== true && !unit.archivedAt,
  );
  const occupiedUnitCount = activeUnits.filter(
    (unit) => unit.occupancyStatus === "occupied",
  ).length;
  const vacantUnitCount = activeUnits.filter(
    (unit) => unit.occupancyStatus === "vacant",
  ).length;
  const unknownOccupancyUnitCount = activeUnits.filter(
    (unit) =>
      !unit.occupancyStatus ||
      unit.occupancyStatus === "unknown",
  ).length;
  const availableUnitCount = activeUnits.filter((unit) => {
    const availability =
      unit.availabilityStatus ??
      (unit.isAvailable ? "available" : "unavailable");
    return availability === "available";
  }).length;
  const unavailableUnitCount = activeUnits.filter(
    (unit) => {
      const availability =
        unit.availabilityStatus ??
        (unit.isAvailable ? "available" : "unavailable");
      return availability === "unavailable";
    },
  ).length;
  const archivedUnitCount = draft.units.length - activeUnits.length;
  const combinedUnitPrices = activeUnits.reduce<Record<string, number>>(
    (totals, unit) => {
      const price =
        typeof unit.price === "number" && unit.price > 0
          ? unit.price
          : unit.rent;
      if (!Number.isFinite(price) || price <= 0) return totals;
      const currency = unit.currency ?? listing?.currency ?? "UGX";
      totals[currency] = (totals[currency] ?? 0) + price;
      return totals;
    },
    {},
  );
  const combinedUnitPriceLabels = Object.entries(combinedUnitPrices).map(
    ([currency, total]) =>
      `${currency} ${total.toLocaleString("en-US")}${listingPurpose === "rent" ? "/month" : ""}`,
  );
  const floorOptions = Array.from(
    new Set(
      draft.units
        .map((unit) => unit.floor?.trim())
        .filter((floor): floor is string => Boolean(floor)),
    ),
  ).sort((left, right) => left.localeCompare(right));
  const filteredUnits = draft.units.filter((unit) => {
    const archived = unit.isArchived === true || Boolean(unit.archivedAt);
    if (archived !== showArchivedUnits) return false;
    if (
      floorFilter &&
      (unit.floor ?? "").trim().toLowerCase() !== floorFilter.toLowerCase()
    ) {
      return false;
    }
    if (
      unitTypeFilter &&
      !unit.unitType.toLowerCase().includes(unitTypeFilter.trim().toLowerCase())
    ) {
      return false;
    }
    if (!matchesUnitNumberFilter(unit.unitNumber, unitNumberFilter)) {
      return false;
    }
    if (
      occupancyFilter !== "all" &&
      (unit.occupancyStatus ?? "unknown") !== occupancyFilter
    ) {
      return false;
    }
    const availability =
      unit.availabilityStatus ??
      (unit.isAvailable ? "available" : "unavailable");
    return availabilityFilter === "all" || availability === availabilityFilter;
  });
  const unitPageSize = 20;
  const unitPageCount = Math.max(
    1,
    Math.ceil(filteredUnits.length / unitPageSize),
  );
  const visibleUnits = filteredUnits.slice(
    unitPage * unitPageSize,
    (unitPage + 1) * unitPageSize,
  );
  const selectableFilteredUnits = filteredUnits.filter(
    (unit) => unit.isArchived !== true && !unit.archivedAt,
  );
  const canManageUnits =
    isLocalProperty ||
    (Boolean(user?.id) && String(draft.ownerId) === String(user?.id));

  const refreshUnitQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: managedPropertiesQueryKey(user?.id),
      }),
      queryClient.invalidateQueries({ queryKey: ["properties"] }),
    ]);
  };

  const updateLocalUnits = (units: PropertyUnit[]) => {
    const counts = getUnitAvailabilityCounts(units, listingPurpose);
    if (resolvedSource === "marketplace") {
      adminPropertyStore.updateMarketplace(draft.id, {
        units,
        unitsAvailable: counts.available,
        unitCounts: { [listingPurpose]: counts },
      });
      return;
    }
    if (resolvedSource !== "local" || !legacyProperty) return;

    const detailedUnits = units.map((unit) => ({
      floor: unit.floor ?? "",
      unitNumber: unit.unitNumber,
      rent: unit.price ?? unit.rent,
      unitType: unit.unitType,
      occupancyStatus: unit.occupancyStatus,
      availabilityStatus: unit.availabilityStatus,
      isArchived: unit.isArchived,
      archivedAt: unit.archivedAt ?? null,
      specifications: unit.specifications.map((specification) => ({
        label: specification.title,
        value: specification.value,
      })),
      images: unit.images.map((image) => ({
        name: image.title || "Unit image",
        url: image.url,
        public_id: image.publicId || "",
      })),
    }));
    adminPropertyStore.update(draft.id, {
      detailedUnits,
      units: detailedUnits,
      units_available: counts.available,
      customizeUnits: detailedUnits.length > 1,
    });
  };

  const applyBulkUnitStatus = async () => {
    const unitIds = Array.from(selectedUnitIds);
    if (!unitIds.length) {
      Alert.alert("Select units", "Select one or more units to update.");
      return;
    }
    if (unitIds.length > MAX_BULK_UNIT_SELECTION) {
      Alert.alert(
        "Too many units",
        `Update a maximum of ${MAX_BULK_UNIT_SELECTION} units at a time. Refine the filters and try again.`,
      );
      return;
    }
    if (!bulkOccupancyStatus && !bulkAvailabilityStatus) {
      Alert.alert("Choose a status", "Choose occupancy or availability to update.");
      return;
    }
    setIsUpdatingUnits(true);
    try {
      if (isLocalProperty) {
        const updatedUnits = draft.units.map((unit) => {
          if (!unitIds.includes(unit.id ?? unit.unitNumber)) return unit;
          return {
            ...unit,
            ...(bulkOccupancyStatus
              ? { occupancyStatus: bulkOccupancyStatus }
              : {}),
            ...(bulkAvailabilityStatus
              ? {
                  availabilityStatus: bulkAvailabilityStatus,
                  isAvailable: bulkAvailabilityStatus === "available",
                }
              : {}),
          };
        });
        updateLocalUnits(updatedUnits);
      } else {
        await apiRequest(
          "PATCH",
          `/properties/marketplace/${draft.id}/units/bulk`,
          {
            unitIds,
            ...(bulkOccupancyStatus
              ? { occupancyStatus: bulkOccupancyStatus }
              : {}),
            ...(bulkAvailabilityStatus
              ? { availabilityStatus: bulkAvailabilityStatus }
              : {}),
          },
        );
        await refreshUnitQueries();
      }
      setSelectedUnitIds(new Set());
      setBulkOccupancyStatus("");
      setBulkAvailabilityStatus("");
    } catch (error) {
      Alert.alert(
        "Unit update failed",
        getErrorMessage(error, "Unable to update the selected units."),
      );
    } finally {
      setIsUpdatingUnits(false);
    }
  };

  const setUnitArchived = async (unit: PropertyUnit, isArchived: boolean) => {
    const unitId = unit.id ?? unit.unitNumber;
    if (isLocalProperty) {
      const updatedUnits = draft.units.map((item) =>
        (item.id ?? item.unitNumber) === unitId
          ? {
              ...item,
              isArchived,
              archivedAt: isArchived ? new Date().toISOString() : null,
            }
          : item,
      );
      updateLocalUnits(updatedUnits);
      setSelectedUnitIds((current) => {
        const next = new Set(current);
        next.delete(unitId);
        return next;
      });
      return;
    }

    setIsUpdatingUnits(true);
    try {
      await apiRequest(
        "PATCH",
        `/properties/marketplace/${draft.id}/units/${unitId}/${isArchived ? "archive" : "restore"}`,
        {},
      );
      await refreshUnitQueries();
      setSelectedUnitIds((current) => {
        const next = new Set(current);
        next.delete(unitId);
        return next;
      });
    } catch (error) {
      Alert.alert(
        isArchived ? "Archive failed" : "Restore failed",
        getErrorMessage(
          error,
          isArchived ? "Unable to archive this unit." : "Unable to restore this unit.",
        ),
      );
    } finally {
      setIsUpdatingUnits(false);
    }
  };

  const confirmUnitArchive = (unit: PropertyUnit) => {
    const isArchived = unit.isArchived === true || Boolean(unit.archivedAt);
    Alert.alert(
      isArchived ? "Restore unit?" : "Archive unit?",
      isArchived
        ? "This will make the unit visible in the listing again if it is available."
        : "This hides the unit from public listings but keeps its record.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isArchived ? "Restore" : "Archive",
          style: isArchived ? "default" : "destructive",
          onPress: () => void setUnitArchived(unit, !isArchived),
        },
      ],
    );
  };

  const saveUnitImages = async (
    unit: PropertyUnit,
    images: PropertyImage[],
    newAssets: Array<{ uri: string; fileName?: string | null }> = [],
  ) => {
    const unitId = unit.id ?? unit.unitNumber;
    setUnitPhotoUploadId(unitId);
    try {
      if (isLocalProperty) {
        updateLocalUnits(
          draft.units.map((item) =>
            (item.id ?? item.unitNumber) === unitId
              ? { ...item, images }
              : item,
          ),
        );
        return;
      }

      const files: Array<{ uri: string; fileName?: string | null }> = [];
      const imageReferences = images.map((image, index) => {
        if (/^https?:\/\//i.test(image.url)) {
          return {
            title: image.title || `Unit photo ${index + 1}`,
            url: image.url,
            publicId: image.publicId,
          };
        }
        const asset = newAssets.find((item) => item.uri === image.url);
        if (!asset) {
          throw new Error("A selected unit photo is no longer available.");
        }
        files.push(asset);
        return {
          title: image.title || `Unit photo ${index + 1}`,
          uploadIndex: files.length - 1,
        };
      });
      const formData = new FormData();
      formData.append("payload", JSON.stringify({ images: imageReferences }));
      files.forEach((asset) => {
        const extension = asset.uri.match(/\.([a-z0-9]+)(?:\?|$)/i)?.[1];
        const mimeType =
          extension?.toLowerCase() === "png"
            ? "image/png"
            : extension?.toLowerCase() === "webp"
              ? "image/webp"
              : "image/jpeg";
        formData.append("images", {
          uri: asset.uri,
          name: asset.fileName || `unit-photo.${mimeType.split("/")[1]}`,
          type: mimeType,
        } as never);
      });
      await uploadRequest(
        "PATCH",
        `/properties/marketplace/${draft.id}/units/${unitId}/images`,
        formData,
      );
      await refreshUnitQueries();
    } catch (error) {
      Alert.alert(
        "Photo update failed",
        getErrorMessage(error, "Unable to update this unit’s photos."),
      );
    } finally {
      setUnitPhotoUploadId(null);
    }
  };

  const addUnitPhotos = async (unit: PropertyUnit) => {
    if (unit.images.length >= 5) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 5 - unit.images.length,
      quality: 1,
    });
    if (result.canceled) return;
    const addedImages = result.assets.map((asset, index) => ({
      title: asset.fileName || `Unit photo ${index + 1}`,
      url: asset.uri,
      publicId: undefined,
    }));
    await saveUnitImages(
      unit,
      [...unit.images, ...addedImages].slice(0, 5),
      result.assets.map((asset) => ({
        uri: asset.uri,
        fileName: asset.fileName,
      })),
    );
  };

  const removeUnitPhoto = async (unit: PropertyUnit, imageIndex: number) => {
    await saveUnitImages(
      unit,
      unit.images.filter((_, index) => index !== imageIndex),
    );
  };

  const toggleUnitSelection = (unit: PropertyUnit) => {
    if (unit.isArchived === true || unit.archivedAt) return;
    const unitId = unit.id ?? unit.unitNumber;
    setSelectedUnitIds((current) => {
      const next = new Set(current);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });
  };

  return (
    <>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>
            Property details
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Image
            source={getPropertyImageSource(selectedImage?.url)}
            style={styles.hero}
            resizeMode="cover"
          />
          {images.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailList}
            >
              {images.map((image, index) => (
                <Pressable
                  key={image.id ?? `${image.url}-${index}`}
                  style={[
                    styles.thumbnailButton,
                    { borderColor: colors.border },
                    selectedImageIndex === index && {
                      borderColor: colors.primary,
                    },
                  ]}
                  onPress={() => setSelectedImageIndex(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`View property image ${index + 1}`}
                  accessibilityState={{
                    selected: selectedImageIndex === index,
                  }}
                >
                  <Image
                    source={{ uri: image.url }}
                    style={styles.thumbnail}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={styles.badgeText}>
              {listing.purpose.toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.heading, { color: colors.text }]}>
            {draft.name}
          </Text>
          <View style={styles.propertyTypeTags}>
            {[draft.category, draft.propertyType].filter(Boolean).map((tag) => (
              <View
                key={tag}
                style={[
                  styles.propertyTypeTag,
                  { backgroundColor: colors.background },
                ]}
              >
                <Text style={[styles.tagText, { color: colors.textMuted }]}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
          <Text style={[styles.price, { color: colors.primary }]}>
            {getListingPriceLabel(listing)}
          </Text>
          <Text style={[styles.muted, { color: colors.textMuted }]}>
            {draft.description || "No description provided."}
          </Text>
        </View>

        {renderSection(
          "Address",
          "home-outline",
          <>
            {renderDetail("Street address", draft.address || "Not provided")}
            {renderDetail(
              "Estate / neighborhood",
              draft.estate || "Not provided",
            )}
            {renderDetail("City", draft.city || "Not provided")}
            {renderDetail("Country", draft.country || "Not provided")}
          </>,
        )}

        {renderSection(
          "Location",
          "location-outline",
          <>
            {renderDetail(
              "Area",
              [draft.estate, draft.city, draft.country]
                .filter(Boolean)
                .filter(
                  (value, index, values) => values.indexOf(value) === index,
                )
                .join(", ") || "Not provided",
            )}
            {renderDetail("Coordinates", coordinates)}
          </>,
        )}

        {renderSection(
          "Listing details",
          "pricetag-outline",
          <>
            {renderDetail(
              "Purpose",
              listing.purpose === "rent" ? "For rent" : "For sale",
            )}
            {renderDetail("Price", getListingPriceLabel(listing))}
            {renderDetail(
              "Billing period",
              listing.billingPeriod?.replace("-", " ") || "Not specified",
            )}
            {renderDetail(
              "Service fee",
              listing.serviceFee == null
                ? "Not specified"
                : `${listing.currency} ${listing.serviceFee.toLocaleString("en-US")}`,
            )}
            {renderDetail("Negotiable", listing.negotiable ? "Yes" : "No")}
            {renderDetail(
              "Available from",
              listing.availableFrom || "Not specified",
            )}
            {renderDetail("Listing visibility", listing.status)}
            {renderDetail(
              "Units available",
              String(draft.unitsAvailable ?? draft.units.length),
            )}
          </>,
        )}

        {renderSection(
          "Features & amenities",
          "sparkles-outline",
          features.length ? (
            <View style={styles.featureList}>
              {features.map((feature, index) => (
                <View
                  key={`${feature}-${index}`}
                  style={[
                    styles.featureChip,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.featureText, { color: colors.text }]}>
                    {feature}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              No features or amenities have been added.
            </Text>
          ),
        )}

        {renderSection(
          "Specifications",
          "options-outline",
          specifications.length ? (
            specifications.map((specification, index) =>
              renderDetail(
                specification.title?.trim() || `Specification ${index + 1}`,
                specification.value?.trim() || "Not provided",
              ),
            )
          ) : (
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              No specifications have been provided.
            </Text>
          ),
        )}

        {renderSection(
          "Policies",
          "document-text-outline",
          hasPolicies ? (
            <>
              {renderPolicy("Pets", petPolicy, "Allowed", "Not allowed")}
              {renderPolicy(
                "Parking",
                parkingPolicy,
                "Available",
                "Not available",
              )}
              {renderDetail("Lease", leasePolicy?.trim() || "Not specified")}
              {otherPolicies.map((policy, index) => (
                <View
                  key={`${policy.title ?? "policy"}-${index}`}
                  style={styles.policyBlock}
                >
                  {renderDetail(
                    policy.title?.trim() || `Other policy ${index + 1}`,
                    policy.body?.trim() || "Details not provided",
                  )}
                </View>
              ))}
            </>
          ) : (
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              No policies have been provided.
            </Text>
          ),
        )}

        {renderSection(
          "Units",
          "business-outline",
          <>
            <Pressable
              style={[
                styles.unitSummary,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
              onPress={() => setUnitsExpanded((expanded) => !expanded)}
              accessibilityRole="button"
              accessibilityState={{ expanded: unitsExpanded }}
              accessibilityLabel={
                unitsExpanded
                  ? "Collapse unit management"
                  : "Expand unit management"
              }
            >
              <View style={styles.unitSummaryCopy}>
                <Text style={[styles.unitSummaryTitle, { color: colors.text }]}>
                  {draft.units.length} total units
                </Text>
                <Text style={[styles.muted, { color: colors.textMuted }]}>
                  {occupiedUnitCount} occupied · {vacantUnitCount} vacant
                  {unknownOccupancyUnitCount
                    ? ` · ${unknownOccupancyUnitCount} unknown`
                    : ""}
                  {"\n"}
                  {availableUnitCount} available · {unavailableUnitCount} unavailable
                  {archivedUnitCount
                    ? ` · ${archivedUnitCount} archived`
                    : ""}
                </Text>
                {combinedUnitPriceLabels.length > 0 && (
                  <Text style={[styles.unitSummaryPrice, { color: colors.text }]}>
                    Combined value: {combinedUnitPriceLabels.join(" + ")}
                  </Text>
                )}
              </View>
              <View style={styles.unitSummaryTrailing}>
                <Text
                  style={[styles.unitSummaryHint, { color: colors.textMuted }]}
                >
                  {unitsExpanded ? "Tap to hide units" : "Tap to see all units"}
                </Text>
                <Ionicons
                  name={unitsExpanded ? "chevron-up" : "chevron-down"}
                  size={22}
                  color={colors.textMuted}
                />
              </View>
            </Pressable>
            {unitsExpanded && (
              <>
            {canManageUnits && (
              <>
                <TextInput
                  style={[styles.unitFilterInput, { borderColor: colors.border, color: colors.text }]}
                  value={unitNumberFilter}
                  onChangeText={(value) => {
                    setUnitNumberFilter(value);
                    setSelectedUnitIds(new Set());
                    setUnitPage(0);
                  }}
                  placeholder="Unit numbers (e.g. 30-40, G-12)"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                />
                <TextInput
                  style={[styles.unitFilterInput, { borderColor: colors.border, color: colors.text }]}
                  value={unitTypeFilter}
                  onChangeText={(value) => {
                    setUnitTypeFilter(value);
                    setSelectedUnitIds(new Set());
                    setUnitPage(0);
                  }}
                  placeholder="Filter by unit type"
                  placeholderTextColor={colors.textMuted}
                />
                <View style={styles.unitPicker}>
                  <Picker
                    selectedValue={floorFilter}
                    onValueChange={(value) => {
                      setFloorFilter(value);
                      setSelectedUnitIds(new Set());
                      setUnitPage(0);
                    }}
                  >
                    <Picker.Item label="All floors" value="" />
                    {floorOptions.map((floor) => (
                      <Picker.Item key={floor} label={floor} value={floor} />
                    ))}
                  </Picker>
                </View>
                <View style={styles.unitPicker}>
                  <Picker
                    selectedValue={occupancyFilter}
                    onValueChange={(value) => {
                      setOccupancyFilter(value);
                      setSelectedUnitIds(new Set());
                      setUnitPage(0);
                    }}
                  >
                    <Picker.Item label="All occupancy states" value="all" />
                    <Picker.Item label="Unknown" value="unknown" />
                    <Picker.Item label="Vacant" value="vacant" />
                    <Picker.Item label="Occupied" value="occupied" />
                  </Picker>
                </View>
                <View style={styles.unitPicker}>
                  <Picker
                    selectedValue={availabilityFilter}
                    onValueChange={(value) => {
                      setAvailabilityFilter(value);
                      setSelectedUnitIds(new Set());
                      setUnitPage(0);
                    }}
                  >
                    <Picker.Item label="All availability states" value="all" />
                    <Picker.Item label="Available" value="available" />
                    <Picker.Item label="Unavailable" value="unavailable" />
                  </Picker>
                </View>
                <View style={styles.unitSwitchRow}>
                  <Text style={{ color: colors.text, flex: 1 }}>
                    Show archived units
                  </Text>
                  <Switch
                    value={showArchivedUnits}
                    onValueChange={(value) => {
                      setShowArchivedUnits(value);
                      setSelectedUnitIds(new Set());
                      setUnitPage(0);
                    }}
                    accessibilityLabel="Show archived units"
                  />
                </View>
                <View style={[styles.unitActions, { borderColor: colors.border }]}>
                  <Text style={[styles.muted, { color: colors.textMuted }]}>
                    {selectableFilteredUnits.length} matching ·{" "}
                    {selectedUnitIds.size} selected
                  </Text>
                  <View style={styles.unitActionButtons}>
                    <Pressable
                      onPress={() =>
                        setSelectedUnitIds(
                          new Set(
                            selectableFilteredUnits.map(
                              (unit) => unit.id ?? unit.unitNumber,
                            ),
                          ),
                        )
                      }
                      disabled={
                        !selectableFilteredUnits.length ||
                        selectableFilteredUnits.length >
                          MAX_BULK_UNIT_SELECTION
                      }
                    >
                      <Text
                        style={{
                          color:
                            selectableFilteredUnits.length &&
                            selectableFilteredUnits.length <=
                              MAX_BULK_UNIT_SELECTION
                            ? colors.primary
                            : colors.textMuted,
                          fontWeight: "700",
                        }}
                      >
                        {selectableFilteredUnits.length >
                        MAX_BULK_UNIT_SELECTION
                          ? `Filter to ${MAX_BULK_UNIT_SELECTION} or fewer`
                          : "Select all matching"}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => setSelectedUnitIds(new Set())}>
                      <Text style={{ color: colors.textMuted }}>Clear</Text>
                    </Pressable>
                  </View>
                  {selectableFilteredUnits.length > MAX_BULK_UNIT_SELECTION && (
                    <Text style={[styles.muted, { color: colors.textMuted }]}>
                      Bulk updates support up to {MAX_BULK_UNIT_SELECTION} units
                      per request.
                    </Text>
                  )}
                  {selectedUnitIds.size > 0 && (
                    <>
                      <Text style={[styles.detailLabel, { color: colors.text }]}>
                        Bulk update selected units
                      </Text>
                      <View style={styles.unitPicker}>
                        <Picker
                          selectedValue={bulkOccupancyStatus}
                          onValueChange={(value) =>
                            setBulkOccupancyStatus(value)
                          }
                        >
                          <Picker.Item label="Keep occupancy unchanged" value="" />
                          <Picker.Item label="Unknown occupancy" value="unknown" />
                          <Picker.Item label="Vacant" value="vacant" />
                          <Picker.Item label="Occupied" value="occupied" />
                        </Picker>
                      </View>
                      <View style={styles.unitPicker}>
                        <Picker
                          selectedValue={bulkAvailabilityStatus}
                          onValueChange={(value) =>
                            setBulkAvailabilityStatus(value)
                          }
                        >
                          <Picker.Item label="Keep availability unchanged" value="" />
                          <Picker.Item label="Available" value="available" />
                          <Picker.Item label="Unavailable" value="unavailable" />
                        </Picker>
                      </View>
                      <Pressable
                        style={[
                          styles.action,
                          { backgroundColor: colors.primary },
                        ]}
                        onPress={() => void applyBulkUnitStatus()}
                        disabled={isUpdatingUnits}
                      >
                        {isUpdatingUnits ? (
                          <ActivityIndicator size="small" color="white" />
                        ) : (
                          <Text style={styles.actionText}>
                            Apply to {selectedUnitIds.size} units
                          </Text>
                        )}
                      </Pressable>
                    </>
                  )}
                </View>
              </>
            )}
            {filteredUnits.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textMuted }]}>
                {draft.units.length
                  ? "No units match these filters."
                  : "No separate units have been added."}
              </Text>
            ) : (
              visibleUnits.map((unit, index) => {
                const unitId = unit.id ?? unit.unitNumber;
                const isArchived =
                  unit.isArchived === true || Boolean(unit.archivedAt);
                const isSelected = selectedUnitIds.has(unitId);
                const expanded = expandedUnitIds.has(unitId);
                const availability =
                  unit.availabilityStatus ??
                  (unit.isAvailable ? "available" : "unavailable");
                const occupancy = unit.occupancyStatus ?? "unknown";
                const unitPrice =
                  typeof unit.price === "number" && unit.price > 0
                    ? unit.price
                    : unit.rent;
                return (
                  <View
                    key={unitId}
                    style={[
                      styles.unit,
                      { borderTopColor: colors.border },
                      index === 0 && styles.firstUnit,
                    ]}
                  >
                    <View style={styles.unitHeading}>
                      {canManageUnits && (
                        <Pressable
                          onPress={() => toggleUnitSelection(unit)}
                          disabled={isArchived}
                          accessibilityRole="checkbox"
                          accessibilityState={{
                            checked: isSelected,
                            disabled: isArchived,
                          }}
                        >
                          <Ionicons
                            name={
                              isSelected
                                ? "checkbox"
                                : isArchived
                                  ? "square-outline"
                                  : "square-outline"
                            }
                            size={22}
                            color={
                              isArchived ? colors.textMuted : colors.primary
                            }
                          />
                        </Pressable>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.value, { color: colors.text }]}>
                          {unit.unitNumber || `Unit ${index + 1}`}
                          {unit.floor ? ` · Floor ${unit.floor}` : ""}
                          {unit.unitType ? ` · ${unit.unitType}` : ""}
                        </Text>
                        <Text style={[styles.unitSpecification, { color: colors.textMuted }]}>
                          {isArchived ? "Archived" : occupancy} · {availability}
                        </Text>
                      </View>
                      {canManageUnits && (
                        <Pressable
                          onPress={() =>
                            setExpandedUnitIds((current) => {
                              const next = new Set(current);
                              if (next.has(unitId)) next.delete(unitId);
                              else next.add(unitId);
                              return next;
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={
                            expanded ? "Hide unit details" : "Show unit details"
                          }
                        >
                          <Ionicons
                            name={expanded ? "chevron-up" : "chevron-down"}
                            size={20}
                            color={colors.textMuted}
                          />
                        </Pressable>
                      )}
                    </View>
                    {unit.description ? (
                      <Text style={[styles.muted, { color: colors.textMuted }]}>
                        {unit.description}
                      </Text>
                    ) : null}
                    {renderDetail(
                      "Price",
                      Number.isFinite(unitPrice) && unitPrice > 0
                        ? `${unit.currency ?? listing?.currency ?? "UGX"} ${unitPrice.toLocaleString("en-US")}`
                        : "Not specified",
                    )}
                    {unit.specifications?.map(
                      (specification, specificationIndex) => (
                        <Text
                          key={`${unitId}-${specification.title}-${specificationIndex}`}
                          style={[
                            styles.unitSpecification,
                            { color: colors.textMuted },
                          ]}
                        >
                          {specification.title}: {specification.value}
                        </Text>
                      ),
                    )}
                    {expanded && canManageUnits && (
                      <>
                        <View style={styles.unitImages}>
                          {unit.images.map((image, imageIndex) => (
                            <View
                              key={`${image.url}-${imageIndex}`}
                              style={styles.unitImageWrap}
                            >
                              <Image
                                source={{ uri: image.url }}
                                style={styles.unitImage}
                              />
                              <Pressable
                                style={styles.unitImageRemove}
                                onPress={() =>
                                  void removeUnitPhoto(unit, imageIndex)
                                }
                                disabled={unitPhotoUploadId === unitId}
                                accessibilityLabel="Remove unit photo"
                              >
                                <Ionicons
                                  name="close"
                                  size={16}
                                  color="white"
                                />
                              </Pressable>
                            </View>
                          ))}
                          {unit.images.length < 5 && (
                            <Pressable
                              style={[
                                styles.unitImageAdd,
                                { borderColor: colors.border },
                              ]}
                              onPress={() => void addUnitPhotos(unit)}
                              disabled={unitPhotoUploadId === unitId}
                              accessibilityRole="button"
                              accessibilityLabel={`Add photos for unit ${unit.unitNumber}`}
                            >
                              {unitPhotoUploadId === unitId ? (
                                <ActivityIndicator
                                  size="small"
                                  color={colors.primary}
                                />
                              ) : (
                                <Ionicons
                                  name="add"
                                  size={24}
                                  color={colors.textMuted}
                                />
                              )}
                            </Pressable>
                          )}
                        </View>
                        <View style={styles.unitActionButtons}>
                          <Pressable
                            onPress={() => confirmUnitArchive(unit)}
                            disabled={isUpdatingUnits}
                          >
                            <Text
                              style={{
                                color: isArchived
                                  ? colors.primary
                                  : colors.destructive,
                                fontWeight: "700",
                              }}
                            >
                              {isArchived ? "Restore unit" : "Archive unit"}
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    )}
                  </View>
                );
              })
            )}
            {filteredUnits.length > unitPageSize && (
              <View style={styles.unitPagination}>
                <Pressable
                  onPress={() => setUnitPage((page) => Math.max(0, page - 1))}
                  disabled={unitPage === 0}
                >
                  <Text
                    style={{
                      color: unitPage === 0 ? colors.textMuted : colors.primary,
                    }}
                  >
                    Previous
                  </Text>
                </Pressable>
                <Text style={{ color: colors.textMuted }}>
                  Page {unitPage + 1} of {unitPageCount}
                </Text>
                <Pressable
                  onPress={() =>
                    setUnitPage((page) =>
                      Math.min(unitPageCount - 1, page + 1),
                    )
                  }
                  disabled={unitPage >= unitPageCount - 1}
                >
                  <Text
                    style={{
                      color:
                        unitPage >= unitPageCount - 1
                          ? colors.textMuted
                          : colors.primary,
                    }}
                  >
                    Next
                  </Text>
                </Pressable>
              </View>
            )}
              </>
            )}
          </>,
        )}

        {renderSection(
          "Moderation & management",
          "shield-checkmark-outline",
          <>
            <View style={styles.statusRow}>
              <Text style={[styles.muted, { color: colors.textMuted }]}>
                Moderation
              </Text>
              <Text style={[styles.value, { color: colors.text }]}>
                {draft.moderationStatus ?? "pending"}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <Text style={[styles.muted, { color: colors.textMuted }]}>
                Visibility
              </Text>
              <Text style={[styles.value, { color: colors.text }]}>
                {draft.isArchived ? "Archived" : listing.status}
              </Text>
            </View>
            {canModerate && (
              <View style={styles.actions}>
                <Pressable
                  style={[
                    styles.action,
                    {
                      backgroundColor: colors.primary,
                      opacity:
                        isApproving || draft.moderationStatus === "approved"
                          ? 0.75
                          : 1,
                    },
                  ]}
                  onPress={() => void approveProperty()}
                  disabled={
                    isApproving || draft.moderationStatus === "approved"
                  }
                  accessibilityRole="button"
                  accessibilityState={{
                    busy: isApproving,
                    disabled:
                      isApproving || draft.moderationStatus === "approved",
                  }}
                >
                  {isApproving ? (
                    <View style={styles.approvingContent}>
                      <ActivityIndicator size="small" color="white" />
                      <Text style={styles.actionText}>Approving...</Text>
                    </View>
                  ) : (
                    <Text style={styles.actionText}>
                      {draft.moderationStatus === "approved"
                        ? "Approved"
                        : "Approve"}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  style={[
                    styles.action,
                    {
                      backgroundColor: draft.isArchived
                        ? colors.primary
                        : colors.warning,
                      opacity: isArchiving ? 0.75 : 1,
                    },
                  ]}
                  onPress={confirmArchiveChange}
                  disabled={isArchiving}
                  accessibilityRole="button"
                  accessibilityState={{
                    busy: isArchiving,
                    disabled: isArchiving,
                  }}
                >
                  {isArchiving ? (
                    <View style={styles.approvingContent}>
                      <ActivityIndicator size="small" color="white" />
                      <Text style={styles.actionText}>
                        {draft.isArchived ? "Unarchiving..." : "Archiving..."}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.actionText}>
                      {draft.isArchived ? "Unarchive" : "Archive"}
                    </Text>
                  )}
                </Pressable>
              </View>
            )}

            <View style={{ width: "100%", height: 70 }} />
          </>,
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerSpacer: { width: 24 },
  title: { fontSize: 21, fontWeight: "800" },
  card: { borderWidth: 1, borderRadius: 10, padding: 16, marginBottom: 14 },
  hero: { width: "100%", height: 230, borderRadius: 8 },
  thumbnailList: { gap: 9, paddingTop: 12, paddingBottom: 2 },
  thumbnailButton: {
    width: 70,
    height: 70,
    borderRadius: 9,
    borderWidth: 2,
    padding: 2,
    overflow: "hidden",
  },
  thumbnail: { width: "100%", height: "100%", borderRadius: 6 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#3478F6",
    borderRadius: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  badgeText: { color: "white", fontSize: 11, fontWeight: "800" },
  heading: { fontSize: 23, fontWeight: "800", marginTop: 10 },
  propertyTypeTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  propertyTypeTag: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagText: { fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 17, fontWeight: "800" },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailLabel: { flex: 0.8, fontSize: 13, lineHeight: 19 },
  detailValue: {
    flex: 1.2,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    textAlign: "right",
  },
  muted: { fontSize: 14, lineHeight: 21, marginTop: 6 },
  price: { fontSize: 22, fontWeight: "800", marginTop: 14 },
  featureList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  featureChip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  featureText: { fontSize: 13, fontWeight: "600" },
  policyBlock: { marginBottom: 2 },
  policyDetails: { fontSize: 13, lineHeight: 19, paddingBottom: 8 },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
  },
  value: { fontSize: 15, fontWeight: "600" },
  unitHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  unitSummary: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  unitSummaryCopy: {
    flex: 1,
  },
  unitSummaryTrailing: {
    alignItems: "flex-end",
  },
  unitSummaryTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  unitSummaryHint: {
    fontSize: 12,
    marginBottom: 4,
    textAlign: "right",
  },
  unitSummaryPrice: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    marginTop: 6,
  },
  unitFilterInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  unitPicker: {
    borderWidth: 1,
    borderRadius: 8,
    marginTop: 10,
    overflow: "hidden",
  },
  unitSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },
  unitActions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    paddingTop: 12,
  },
  unitActionButtons: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 10,
  },
  unitImages: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  unitImageWrap: { position: "relative" },
  unitImage: { width: 76, height: 76, borderRadius: 8 },
  unitImageRemove: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 23,
    height: 23,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  unitImageAdd: {
    width: 76,
    height: 76,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  unitPagination: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
  },
  availability: { fontSize: 12, fontWeight: "700" },
  unitSpecification: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  actions: { flexDirection: "row", gap: 8, marginTop: 10 },
  approvingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  action: {
    flex: 1,
    alignItems: "center",
    borderRadius: 7,
    paddingVertical: 10,
  },
  actionText: { color: "white", fontWeight: "800" },
  unit: { borderTopWidth: 1, marginTop: 12, paddingTop: 12 },
  firstUnit: { borderTopWidth: 0, marginTop: 0, paddingTop: 0 },
});
