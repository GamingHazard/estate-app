export type ApiPropertyImage = {
  _id?: string;
  title?: string;
  public_id?: string;
  publicId?: string;
  url: string;
};

export type ApiPropertySpecification = {
  _id?: string;
  title: string;
  value: string;
  default?: unknown[];
};

export type ApiPropertyUnit = {
  _id?: string;
  floor?: string;
  unitNumber: string;
  rent: number;
  unitType: string;
  description?: string;
  price?: number;
  currency?: string;
  billingPeriod?: BillingPeriod;
  occupancyStatus?: OccupancyStatus;
  availabilityStatus?: UnitAvailabilityStatus;
  isArchived?: boolean;
  archivedAt?: string | null;
  isAvailable?: boolean;
  specifications?: ApiPropertySpecification[];
  images?: ApiPropertyImage[];
};

export type ListingPurpose = "rent" | "sale";
export type ListingStatus = "draft" | "published" | "paused" | "closed";
export type BillingPeriod = "weekly" | "monthly" | "yearly" | "one-time";
export type OccupancyStatus = "unknown" | "vacant" | "occupied";
export type UnitAvailabilityStatus = "available" | "unavailable";
export type PropertyUnitCounts = { total: number; available: number };

export type ApiPropertyListing = {
  _id?: string;
  property?: string;
  propertyId?: string;
  purpose: ListingPurpose;
  status: ListingStatus;
  price: number;
  currency: string;
  billingPeriod?: BillingPeriod;
  serviceFee?: number;
  negotiable?: boolean;
  availableFrom?: string;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ApiPropertyPolicies = {
  pets?: { allowed?: boolean; details?: string };
  parking?: { allowed?: boolean; details?: string };
  lease?: string;
  other?: Array<{ title?: string; body?: string }>;
  petPolicy?: { allowed?: boolean; details?: string };
  parkingPolicy?: { allowed?: boolean; details?: string };
  leasePolicy?: string;
  otherPolicies?: Array<{ title?: string; body?: string }>;
};

export type ApiProperty = {
  _id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  category: string;
  estate: string;
  price_per_unit: string | number;
  propertyType: string;
  description: string;
  images?: ApiPropertyImage[];
  primaryImagePublicId?: string;
  features?: string[];
  specifications?: ApiPropertySpecification[];
  location: { lat: number; lng: number };
  policies?: ApiPropertyPolicies;
  serviceFee?: number;
  units_available?: number;
  unitCounts?: Partial<Record<ListingPurpose, PropertyUnitCounts>>;
  customizeUnits?: boolean;
  units?: ApiPropertyUnit[];
  listings?: ApiPropertyListing[];
  owner?: string;
  ownerId?: string;
  isArchived?: boolean;
  archivedAt?: string | null;
  moderationStatus?: ModerationStatus;
  moderationReason?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type PropertyImage = {
  id?: string;
  title?: string;
  publicId?: string;
  url: string;
};

export type PropertySpecification = {
  id?: string;
  title: string;
  value: string;
  default?: unknown[];
};

export type PropertyUnit = {
  id?: string;
  propertyId?: string;
  floor?: string;
  unitNumber: string;
  rent: number;
  unitType: string;
  description?: string;
  price?: number;
  currency?: string;
  billingPeriod?: BillingPeriod;
  occupancyStatus: OccupancyStatus;
  availabilityStatus: UnitAvailabilityStatus;
  isArchived: boolean;
  archivedAt?: string | null;
  isAvailable: boolean;
  specifications: PropertySpecification[];
  images: PropertyImage[];
};

export type PropertyListing = {
  id: string;
  propertyId: string;
  purpose: ListingPurpose;
  status: ListingStatus;
  price: number;
  currency: string;
  billingPeriod?: BillingPeriod;
  serviceFee?: number;
  negotiable?: boolean;
  availableFrom?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type PropertyPolicies = ApiPropertyPolicies;

export type Property = {
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  category: string;
  estate: string;
  pricePerUnit: number;
  propertyType: string;
  description: string;
  images: PropertyImage[];
  primaryImagePublicId?: string;
  features: string[];
  specifications: PropertySpecification[];
  location: { lat: number; lng: number };
  policies?: PropertyPolicies;
  serviceFee?: number;
  unitsAvailable: number;
  unitCounts?: Partial<Record<ListingPurpose, PropertyUnitCounts>>;
  customizeUnits: boolean;
  units: PropertyUnit[];
  listings: PropertyListing[];
  ownerId?: string;
  isArchived?: boolean;
  archivedAt?: string | null;
  moderationStatus?: ModerationStatus;
  moderationReason?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ModerationStatus = "pending" | "approved" | "rejected";

export type MarketplacePropertyDraft = Omit<
  Property,
  "id" | "pricePerUnit" | "unitsAvailable" | "createdAt" | "updatedAt"
> & {
  ownerId?: string;
  moderationStatus?: ModerationStatus;
};

export type MarketplacePropertyRecord = Property & {
  moderationStatus: ModerationStatus;
  moderationReason?: string;
};

export type PropertyListResponse = {
  properties: Property[];
};

const mapImage = (image: ApiPropertyImage): PropertyImage => ({
  id: image._id,
  title: image.title,
  publicId: image.publicId ?? image.public_id,
  url: image.url,
});

const mapSpecification = (
  specification: ApiPropertySpecification,
): PropertySpecification => ({
  id: specification._id,
  title: specification.title,
  value: specification.value,
  default: specification.default,
});

const mapUnit = (unit: ApiPropertyUnit): PropertyUnit => ({
  id: unit._id,
  propertyId: undefined,
  floor: unit.floor ?? "",
  unitNumber: unit.unitNumber,
  rent: Number(unit.rent),
  unitType: unit.unitType,
  description: unit.description,
  price: unit.price,
  currency: unit.currency,
  billingPeriod: unit.billingPeriod,
  occupancyStatus: unit.occupancyStatus ?? "unknown",
  availabilityStatus:
    unit.availabilityStatus ??
    (unit.isAvailable === false ? "unavailable" : "available"),
  isArchived: unit.isArchived === true || Boolean(unit.archivedAt),
  archivedAt: unit.archivedAt ?? null,
  isAvailable:
    unit.isAvailable ??
    ((unit.availabilityStatus ?? "available") === "available"),
  specifications: (unit.specifications ?? []).map(mapSpecification),
  images: (unit.images ?? []).map(mapImage),
});

const mapProperty = (property: ApiProperty): Property => {
  const listings = (property.listings ?? []).map((listing) => ({
    id: listing._id ?? `${property._id}-${listing.purpose}`,
    propertyId: listing.propertyId ?? listing.property ?? property._id,
    purpose: listing.purpose,
    status: listing.status,
    price: Number(listing.price),
    currency: listing.currency,
    billingPeriod: listing.billingPeriod,
    serviceFee: listing.serviceFee,
    negotiable: listing.negotiable,
    availableFrom: listing.availableFrom,
    publishedAt: listing.publishedAt,
    createdAt:
      listing.createdAt ?? property.createdAt ?? new Date(0).toISOString(),
    updatedAt:
      listing.updatedAt ?? property.updatedAt ?? new Date(0).toISOString(),
  }));

  const unitCounts = property.unitCounts;
  const primaryPurpose =
    listings.find((listing) => listing.status === "published")?.purpose ??
    listings[0]?.purpose;

  return {
  id: property._id,
  name: property.name,
  address: property.address,
  city: property.city,
  country: property.country,
  category: property.category,
  estate: property.estate,
  pricePerUnit: Number(
    property.price_per_unit ?? listings.find((item) => item.status === "published")?.price ?? 0,
  ),
  propertyType: property.propertyType,
  description: property.description,
  images: (property.images ?? []).map(mapImage),
  primaryImagePublicId: property.primaryImagePublicId,
  features: property.features ?? [],
  specifications: (property.specifications ?? []).map(mapSpecification),
  location: property.location,
  policies: property.policies,
  serviceFee: property.serviceFee,
  unitsAvailable:
    (primaryPurpose && unitCounts?.[primaryPurpose]?.available) ??
    property.units_available ??
    0,
  unitCounts,
  customizeUnits: property.customizeUnits ?? false,
  units: (property.units ?? []).map(mapUnit),
  listings,
  ownerId: property.ownerId,
  isArchived: property.isArchived === true,
  archivedAt: property.archivedAt ?? null,
  moderationStatus: property.moderationStatus,
  moderationReason: property.moderationReason,
  createdAt: property.createdAt,
  updatedAt: property.updatedAt,
  };
};

export function getUnitAvailabilityCounts(
  units: PropertyUnit[],
  purpose: ListingPurpose,
): PropertyUnitCounts {
  const activeUnits = units.filter(
    (unit) => unit.isArchived !== true && !unit.archivedAt,
  );
  return {
    total: activeUnits.length,
    available: activeUnits.filter(
      (unit) =>
        (unit.availabilityStatus ??
          (unit.isAvailable === false ? "unavailable" : "available")) ===
          "available" &&
        (purpose === "sale" ||
          (unit.occupancyStatus ?? "unknown") !== "occupied"),
    ).length,
  };
}

export function getPublicUnits(
  units: PropertyUnit[],
  purpose: ListingPurpose,
): PropertyUnit[] {
  return units.filter(
    (unit) =>
      unit.isArchived !== true &&
      !unit.archivedAt &&
      (unit.availabilityStatus ??
        (unit.isAvailable === false ? "unavailable" : "available")) ===
        "available" &&
      (purpose === "sale" ||
        (unit.occupancyStatus ?? "unknown") !== "occupied"),
  );
}

export function matchesUnitNumberFilter(
  unitNumber: string,
  filter: string,
): boolean {
  const query = filter.trim();
  if (!query) return true;

  const numericUnitNumber = unitNumber.match(/(\d+)$/)?.[1];
  return query.split(",").some((rawToken) => {
    const token = rawToken.trim();
    if (!token) return false;
    const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      const numericValue = Number(numericUnitNumber);
      return (
        Number.isFinite(numericValue) &&
        end >= start &&
        numericValue >= start &&
        numericValue <= end
      );
    }

    return (
      unitNumber.toLowerCase() === token.toLowerCase() ||
      numericUnitNumber === token
    );
  });
}

export function parsePropertyListResponse(
  value: unknown,
): PropertyListResponse {
  if (
    typeof value !== "object" ||
    value === null ||
    !("properties" in value) ||
    !Array.isArray(value.properties)
  ) {
    throw new Error("The property API returned an invalid response.");
  }

  return {
    properties: (value.properties as ApiProperty[]).map(mapProperty),
  };
}

export function getPropertyDisplayLocation(property: Property): string {
  return [property.address, property.estate, property.city, property.country]
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(", ");
}

export function getPrimaryPropertyImage(
  property: Pick<Property, "images" | "primaryImagePublicId">,
): PropertyImage | undefined {
  const primaryImage = property.primaryImagePublicId
    ? property.images.find(
        (image) => image.publicId === property.primaryImagePublicId,
      )
    : undefined;

  return primaryImage ?? property.images[0];
}

export function getSpecificationValue(
  specifications: PropertySpecification[],
  ...names: string[]
): string | undefined {
  const normalizedNames = names.map((name) => name.toLowerCase());
  return specifications.find((specification) =>
    normalizedNames.includes(specification.title.trim().toLowerCase()),
  )?.value;
}

export function formatPropertyPrice(amount: number): string {
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function getPublishedListing(
  property: Property,
): PropertyListing | undefined {
  return (
    property.listings.find((listing) => listing.status === "published") ??
    property.listings[0]
  );
}

export function formatListingPrice(listing?: PropertyListing): string {
  if (!listing) return "Price on request";

  return listing.price.toLocaleString("en-US", {
    style: "currency",
    currency: listing.currency || "USD",
    maximumFractionDigits: 0,
  });
}

export function getListingPriceLabel(listing?: PropertyListing): string {
  if (!listing) return "Price on request";

  const price = formatListingPrice(listing);
  if (listing.purpose === "sale" || !listing.billingPeriod) return price;

  return `${price} / ${listing.billingPeriod.replace("one-time", "sale")}`;
}

export function getPropertyCardFacts(property: Property): string[] {
  const specifications = [
    ...property.specifications,
    ...(property.units[0]?.specifications ?? []),
  ];
  const titlesByType: Record<string, string[]> = {
    residential: ["Bedrooms", "Bathrooms", "Square Feet", "Area"],
    commercial: [
      "Total Square Feet",
      "Square Feet",
      "Floors",
      "Number of Floors",
      "Loading Docks",
    ],
    land: ["Total Acreage", "Acreage", "Zoning Classification", "Frontage"],
    special: ["Total Area", "Parking Capacity", "Storage Units", "Classrooms"],
  };
  const priority = titlesByType[property.category] ?? [];
  const facts: string[] = [];

  for (const title of priority) {
    const specification = specifications.find(
      (item) => item.title.trim().toLowerCase() === title.toLowerCase(),
    );
    if (specification?.value && !facts.includes(specification.value)) {
      facts.push(specification.value);
    }
    if (facts.length === 3) return facts;
  }

  for (const specification of specifications) {
    if (specification.value && !facts.includes(specification.value)) {
      facts.push(specification.value);
    }
    if (facts.length === 3) break;
  }

  return facts;
}
