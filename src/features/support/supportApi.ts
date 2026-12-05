import type { ImagePickerAsset } from "expo-image-picker";
import { apiRequest } from "../../shared/queryClient";

export type SupportDeliveryStatus =
  | "pending"
  | "sending"
  | "accepted"
  | "failed";

export interface SupportCaseMessage {
  id: string;
  sender: "user" | "support";
  body: string;
  createdAt: string;
}

export interface SupportCase {
  caseId: string;
  externalCaseId: string | null;
  subject: string;
  priority: string;
  status: "Open" | "In progress" | "Resolved";
  deliveryStatus: SupportDeliveryStatus;
  deliveryError: string | null;
  messages: SupportCaseMessage[];
  attachments: string[];
  createdAt: string;
  updatedAt: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseSupportCase = (value: unknown): SupportCase => {
  if (
    !isRecord(value) ||
    typeof value.caseId !== "string" ||
    typeof value.subject !== "string" ||
    typeof value.status !== "string" ||
    !["Open", "In progress", "Resolved"].includes(value.status) ||
    typeof value.deliveryStatus !== "string" ||
    !["pending", "sending", "accepted", "failed"].includes(
      value.deliveryStatus,
    ) ||
    !Array.isArray(value.messages) ||
    !Array.isArray(value.attachments) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    throw new Error("The server returned an invalid support case.");
  }

  const messages = value.messages.map((message): SupportCaseMessage => {
    if (
      !isRecord(message) ||
      typeof message.id !== "string" ||
      (message.sender !== "user" && message.sender !== "support") ||
      typeof message.body !== "string" ||
      typeof message.createdAt !== "string"
    ) {
      throw new Error("The server returned an invalid support case message.");
    }
    return {
      id: message.id,
      sender: message.sender,
      body: message.body,
      createdAt: message.createdAt,
    };
  });

  if (!value.attachments.every((url) => typeof url === "string")) {
    throw new Error("The server returned invalid support case attachments.");
  }

  return {
    caseId: value.caseId,
    externalCaseId:
      typeof value.externalCaseId === "string" ? value.externalCaseId : null,
    subject: value.subject,
    priority: typeof value.priority === "string" ? value.priority : "medium",
    status: value.status as SupportCase["status"],
    deliveryStatus: value.deliveryStatus as SupportDeliveryStatus,
    deliveryError:
      typeof value.deliveryError === "string" ? value.deliveryError : null,
    messages,
    attachments: value.attachments,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
};

const parseDeliveryResponse = async (response: Response) => {
  const value: unknown = await response.json();
  if (
    !isRecord(value) ||
    typeof value.caseId !== "string" ||
    typeof value.deliveryStatus !== "string" ||
    !["pending", "sending", "accepted", "failed"].includes(
      value.deliveryStatus,
    )
  ) {
    throw new Error("The server returned an invalid support request status.");
  }
  return {
    caseId: value.caseId,
    deliveryStatus: value.deliveryStatus as SupportDeliveryStatus,
    message: typeof value.message === "string" ? value.message : "",
  };
};

export const createSupportCase = async (
  subject: string,
  description: string,
  images: ImagePickerAsset[],
  idempotencyKey: string,
) => {
  const form = new FormData();
  form.append("subject", subject);
  form.append("description", description);
  for (const [index, image] of images.entries()) {
    form.append(
      "attachments",
      {
        uri: image.uri,
        name: image.fileName || `support-attachment-${index + 1}.jpg`,
        type: image.mimeType || "image/jpeg",
      } as any,
    );
  }

  const response = await apiRequest("POST", "/support/cases", form, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return parseDeliveryResponse(response);
};

export const getSupportCases = async () => {
  const response = await apiRequest("GET", "/support/cases");
  const value: unknown = await response.json();
  if (!isRecord(value) || !Array.isArray(value.cases)) {
    throw new Error("The server returned an invalid support case list.");
  }
  return value.cases.map(parseSupportCase);
};

export const getSupportCase = async (caseId: string) => {
  const response = await apiRequest(
    "GET",
    `/support/cases/${encodeURIComponent(caseId)}`,
  );
  const value: unknown = await response.json();
  if (!isRecord(value) || !isRecord(value.supportCase)) {
    throw new Error("The server returned an invalid support case.");
  }
  return parseSupportCase(value.supportCase);
};

export const retrySupportCaseDelivery = async (caseId: string) => {
  const response = await apiRequest(
    "POST",
    `/support/cases/${encodeURIComponent(caseId)}/retry`,
  );
  return parseDeliveryResponse(response);
};
