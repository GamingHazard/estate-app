export type LegalPolicyType =
  | "terms"
  | "privacy"
  | "cookies"
  | "safety"
  | "refunds"
  | "other";

export interface LegalPolicySection {
  title: string;
  description: string;
  content: string;
  sortOrder: number;
}

export interface LegalPolicyDocument {
  type: LegalPolicyType;
  title: string;
  versionNumber: number;
  effectiveAt: string | null;
  publishedAt: string | null;
  sections: LegalPolicySection[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isLegalPolicyType = (value: unknown): value is LegalPolicyType =>
  typeof value === "string" &&
  ["terms", "privacy", "cookies", "safety", "refunds", "other"].includes(value);

const isLegalPolicySection = (value: unknown): value is LegalPolicySection =>
  isRecord(value) &&
  typeof value.title === "string" &&
  typeof value.description === "string" &&
  typeof value.content === "string" &&
  typeof value.sortOrder === "number";

const isLegalPolicyDocument = (value: unknown): value is LegalPolicyDocument =>
  isRecord(value) &&
  isLegalPolicyType(value.type) &&
  typeof value.title === "string" &&
  typeof value.versionNumber === "number" &&
  (typeof value.effectiveAt === "string" || value.effectiveAt === null) &&
  (typeof value.publishedAt === "string" || value.publishedAt === null) &&
  Array.isArray(value.sections) &&
  value.sections.every(isLegalPolicySection);

function getPolicyApiBaseUrl() {
  const configuredUrl = process.env.EXPO_PUBLIC_POLICY_API_URL?.trim();
  if (!configuredUrl) {
    throw new Error(
      "Published policies are not configured. Set EXPO_PUBLIC_POLICY_API_URL to the policy API base URL ending in /api.",
    );
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(configuredUrl);
  } catch {
    throw new Error("EXPO_PUBLIC_POLICY_API_URL must be an absolute URL.");
  }

  const isDevelopment = typeof __DEV__ !== "undefined" && __DEV__;
  if (
    !["https:", ...(isDevelopment ? ["http:"] : [])].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password ||
    baseUrl.search ||
    baseUrl.hash
  ) {
    throw new Error(
      "EXPO_PUBLIC_POLICY_API_URL must be an HTTPS URL without credentials, query, or fragment.",
    );
  }

  return baseUrl.toString().replace(/\/+$/, "");
}

export async function getPublishedLegalPolicies(): Promise<LegalPolicyDocument[]> {
  const url = `${getPolicyApiBaseUrl()}/public/apps/property-fit/legal-documents`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Could not connect to the policy service.${detail}`);
  }

  if (response.status === 404) {
    throw new Error(
      "Property Fit's policy record is not configured in the policy service.",
    );
  }
  if (!response.ok) {
    throw new Error(
      `The policy service could not load published policies (HTTP ${response.status}).`,
    );
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || payload.success !== true || !isRecord(payload.data)) {
    throw new Error("The policy service returned an invalid response.");
  }

  const documents = payload.data.documents;
  if (
    !Array.isArray(documents) ||
    !documents.every(isLegalPolicyDocument)
  ) {
    throw new Error("The policy service returned an invalid document list.");
  }

  return documents
    .filter((document) => document.type !== "cookies")
    .map((document) => ({
      ...document,
      sections: [...document.sections].sort(
        (left, right) => left.sortOrder - right.sortOrder,
      ),
    }));
}
