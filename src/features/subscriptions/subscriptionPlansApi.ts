import { apiRequest } from "../../shared/queryClient";

export type SubscriptionPlan = {
  id: string;
  name: string;
  interval: "Monthly" | "Yearly" | "One-time";
  price: number;
  currency: "USD" | "EUR" | "GBP" | "KES";
  status: "Active";
  limits: string[];
};

export type UserSubscription = {
  id: string;
  status: "Active" | "PendingPayment" | "Expired" | "Cancelled";
  paymentStatus: "not_integrated" | "pending" | "paid" | "failed";
  planId: string;
  plan: {
    planId: string;
    name: string;
    interval: "Monthly" | "Yearly" | "One-time";
    tierRank: number;
    price: number;
    currency: string;
    limits: string[];
  };
  requestedAt: string | null;
  startedAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  endedAt: string | null;
  pendingPlanChange: {
    planId: string;
    plan: UserSubscription["plan"];
    changeType: "Upgrade" | "Downgrade";
    status: "PendingPayment" | "Scheduled";
    requestedAt: string;
    effectiveAt: string | null;
  } | null;
  changeHistory: Array<{
    fromPlan: UserSubscription["plan"];
    toPlan: UserSubscription["plan"];
    changeType: "Upgrade" | "Downgrade";
    changedAt: string;
  }>;
  createdAt: string | null;
};

export type SubscriptionHistory = {
  subscriptions: UserSubscription[];
  nextCursor: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSubscriptionPlan = (value: unknown): value is SubscriptionPlan =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  (value.interval === "Monthly" ||
    value.interval === "Yearly" ||
    value.interval === "One-time") &&
  typeof value.price === "number" &&
  Number.isFinite(value.price) &&
  value.price >= 0 &&
  (value.currency === "USD" ||
    value.currency === "EUR" ||
    value.currency === "GBP" ||
    value.currency === "KES") &&
  value.status === "Active" &&
  Array.isArray(value.limits) &&
  value.limits.every((limit) => typeof limit === "string");

const isMongoObjectId = (value: string) => /^[\da-f]{24}$/i.test(value);

const sortPlansOldestFirst = (plans: SubscriptionPlan[]) => {
  if (!plans.every((plan) => isMongoObjectId(plan.id))) return plans;

  // Mongo ObjectIds encode creation time in their first four bytes.
  return [...plans].sort((left, right) => {
    const leftCreatedAt = Number.parseInt(left.id.slice(0, 8), 16);
    const rightCreatedAt = Number.parseInt(right.id.slice(0, 8), 16);
    return (
      leftCreatedAt - rightCreatedAt ||
      left.id.localeCompare(right.id)
    );
  });
};

export async function getSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const response = await apiRequest("GET", "/users/me/subscription-plans");
  const payload: unknown = await response.json();

  if (
    !isRecord(payload) ||
    payload.success !== true ||
    !Array.isArray(payload.plans) ||
    !payload.plans.every(isSubscriptionPlan)
  ) {
    throw new Error("The server returned an invalid subscription plans response.");
  }

  return sortPlansOldestFirst(payload.plans);
}

const isDateOrNull = (value: unknown): value is string | null =>
  value === null ||
  (typeof value === "string" &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString() === value);

const isSubscriptionSnapshot = (
  value: unknown,
): value is UserSubscription["plan"] =>
  isRecord(value) &&
  typeof value.planId === "string" &&
  isMongoObjectId(value.planId) &&
  typeof value.name === "string" &&
  (value.interval === "Monthly" ||
    value.interval === "Yearly" ||
    value.interval === "One-time") &&
  typeof value.tierRank === "number" &&
  Number.isInteger(value.tierRank) &&
  value.tierRank >= 0 &&
  value.tierRank <= 1000 &&
  typeof value.price === "number" &&
  Number.isFinite(value.price) &&
  value.price >= 0 &&
  (value.currency === "USD" ||
    value.currency === "EUR" ||
    value.currency === "GBP" ||
    value.currency === "KES") &&
  Array.isArray(value.limits) &&
  value.limits.length <= 20 &&
  value.limits.every(
    (limit) => typeof limit === "string" && limit.length > 0 && limit.length <= 120,
  );

const isUserSubscription = (value: unknown): value is UserSubscription =>
  isRecord(value) &&
  typeof value.id === "string" &&
  isMongoObjectId(value.id) &&
  (value.status === "Active" ||
    value.status === "PendingPayment" ||
    value.status === "Expired" ||
    value.status === "Cancelled") &&
  (value.paymentStatus === "not_integrated" ||
    value.paymentStatus === "pending" ||
    value.paymentStatus === "paid" ||
    value.paymentStatus === "failed") &&
  typeof value.planId === "string" &&
  isMongoObjectId(value.planId) &&
  isSubscriptionSnapshot(value.plan) &&
  typeof value.requestedAt === "string" &&
  isDateOrNull(value.requestedAt) &&
  typeof value.startedAt === "string" &&
  isDateOrNull(value.startedAt) &&
  typeof value.currentPeriodStart === "string" &&
  isDateOrNull(value.currentPeriodStart) &&
  isDateOrNull(value.currentPeriodEnd) &&
  isDateOrNull(value.endedAt) &&
  typeof value.createdAt === "string" &&
  isDateOrNull(value.createdAt) &&
  Array.isArray(value.changeHistory) &&
  value.changeHistory.every(
    (change) =>
      isRecord(change) &&
      isSubscriptionSnapshot(change.fromPlan) &&
      isSubscriptionSnapshot(change.toPlan) &&
      (change.changeType === "Upgrade" || change.changeType === "Downgrade") &&
      typeof change.changedAt === "string" &&
      isDateOrNull(change.changedAt),
  ) &&
  (value.pendingPlanChange === null ||
    (isRecord(value.pendingPlanChange) &&
      typeof value.pendingPlanChange.planId === "string" &&
      isMongoObjectId(value.pendingPlanChange.planId) &&
      isSubscriptionSnapshot(value.pendingPlanChange.plan) &&
      (value.pendingPlanChange.changeType === "Upgrade" ||
        value.pendingPlanChange.changeType === "Downgrade") &&
      (value.pendingPlanChange.status === "PendingPayment" ||
        value.pendingPlanChange.status === "Scheduled") &&
      typeof value.pendingPlanChange.requestedAt === "string" &&
      isDateOrNull(value.pendingPlanChange.requestedAt) &&
      isDateOrNull(value.pendingPlanChange.effectiveAt)));

const parseSubscription = (value: unknown): UserSubscription => {
  if (!isUserSubscription(value)) {
    throw new Error("The server returned an invalid subscription response.");
  }
  return value;
};

const parseSubscriptionEnvelope = async (
  response: Response,
): Promise<UserSubscription | null> => {
  const payload: unknown = await response.json();
  if (
    !isRecord(payload) ||
    payload.success !== true ||
    !Object.prototype.hasOwnProperty.call(payload, "subscription")
  ) {
    throw new Error("The server returned an invalid subscription response.");
  }
  return payload.subscription === null ? null : parseSubscription(payload.subscription);
};

const newIdempotencyKey = () =>
  `estate-sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;

export async function getCurrentSubscription(): Promise<UserSubscription | null> {
  const response = await apiRequest("GET", "/users/me/subscriptions/current");
  return parseSubscriptionEnvelope(response);
}

export async function createSubscription(
  planId: string,
): Promise<UserSubscription> {
  const response = await apiRequest(
    "POST",
    "/users/me/subscriptions",
    { planId },
    { headers: { "Idempotency-Key": newIdempotencyKey() } },
  );
  const subscription = await parseSubscriptionEnvelope(response);
  if (!subscription) {
    throw new Error("The server did not create a subscription record.");
  }
  return subscription;
}

export async function requestSubscriptionPlanChange(
  subscriptionId: string,
  planId: string,
): Promise<UserSubscription> {
  const response = await apiRequest(
    "POST",
    `/users/me/subscriptions/${encodeURIComponent(subscriptionId)}/plan-change`,
    { planId },
    { headers: { "Idempotency-Key": newIdempotencyKey() } },
  );
  const subscription = await parseSubscriptionEnvelope(response);
  if (!subscription) {
    throw new Error("The server did not return the updated subscription record.");
  }
  return subscription;
}

export async function getSubscriptionHistory(): Promise<SubscriptionHistory> {
  const response = await apiRequest("GET", "/users/me/subscriptions/history?limit=10");
  const payload: unknown = await response.json();
  if (
    !isRecord(payload) ||
    payload.success !== true ||
    !Array.isArray(payload.subscriptions) ||
    !payload.subscriptions.every(isUserSubscription) ||
    (payload.nextCursor !== null &&
      (typeof payload.nextCursor !== "string" ||
        !isMongoObjectId(payload.nextCursor)))
  ) {
    throw new Error("The server returned an invalid subscription history response.");
  }
  return {
    subscriptions: payload.subscriptions,
    nextCursor: payload.nextCursor,
  };
}
