import type {
  BillingPeriod,
  OccupancyStatus,
  PropertyUnit,
  UnitAvailabilityStatus,
} from "./property";

export const MAX_GENERATED_UNITS = 500;

export type UnitGenerationOptions = {
  floors: string;
  unitsPerFloor: string;
  prefix: string;
  unitType: string;
  price: string;
  currency: string;
  billingPeriod: BillingPeriod;
  occupancyStatus: OccupancyStatus | "";
  availabilityStatus: UnitAvailabilityStatus | "";
};

export function parseFloorLabels(value: string): string[] {
  const floors: string[] = [];

  for (const rawPart of value.split(",")) {
    const part = rawPart.trim();
    if (!part) throw new Error("Enter floor labels, for example G, 1-3.");

    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (end < start || end - start >= MAX_GENERATED_UNITS) {
        throw new Error("Enter a valid floor range.");
      }
      for (let floor = start; floor <= end; floor += 1) {
        floors.push(String(floor));
      }
    } else {
      if (part.includes("-") || part.includes(",")) {
        throw new Error(`“${part}” is not a valid floor label.`);
      }
      floors.push(part);
    }

    if (floors.length > MAX_GENERATED_UNITS) {
      throw new Error(`A maximum of ${MAX_GENERATED_UNITS} units can be generated at once.`);
    }
  }

  const normalizedFloors = new Set(floors.map((floor) => floor.toLowerCase()));
  if (normalizedFloors.size !== floors.length) {
    throw new Error("Each floor must be listed only once.");
  }
  return floors;
}

export function generateUnitDrafts(
  options: UnitGenerationOptions,
  existingUnits: PropertyUnit[],
): PropertyUnit[] {
  const floors = parseFloorLabels(options.floors);
  const unitsPerFloor = Number(options.unitsPerFloor);
  if (
    !Number.isInteger(unitsPerFloor) ||
    unitsPerFloor < 1 ||
    floors.length * unitsPerFloor > MAX_GENERATED_UNITS
  ) {
    throw new Error(`Generate between 1 and ${MAX_GENERATED_UNITS} units.`);
  }
  if (!options.unitType.trim()) {
    throw new Error("Enter a unit type.");
  }
  const occupancyStatus = options.occupancyStatus;
  const availabilityStatus = options.availabilityStatus;
  if (!occupancyStatus || !availabilityStatus) {
    throw new Error("Choose initial occupancy and availability statuses.");
  }

  const existingNumbers = new Set(
    existingUnits.map((unit) => unit.unitNumber.trim().toLowerCase()),
  );
  const prefix = options.prefix.trim();
  const generated: PropertyUnit[] = [];
  const timestamp = Date.now();

  floors.forEach((floor) => {
    for (let number = 1; number <= unitsPerFloor; number += 1) {
      const suffix = `${floor}-${String(number).padStart(2, "0")}`;
      const unitNumber = prefix ? `${prefix}-${suffix}` : suffix;
      if (existingNumbers.has(unitNumber.toLowerCase())) {
        throw new Error(`Unit number "${unitNumber}" already exists.`);
      }
      existingNumbers.add(unitNumber.toLowerCase());
      generated.push({
        id: `draft-unit-${timestamp}-${generated.length}`,
        floor,
        unitNumber,
        rent: Number(options.price) || 0,
        unitType: options.unitType.trim(),
        description: "",
        price: Number(options.price) || 0,
        currency: options.currency,
        billingPeriod: options.billingPeriod,
        occupancyStatus,
        availabilityStatus,
        isAvailable: availabilityStatus === "available",
        isArchived: false,
        specifications: [],
        images: [],
      });
    }
  });

  return generated;
}
