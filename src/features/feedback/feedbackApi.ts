import { apiRequest } from "../../shared/queryClient";

export type FeedbackDeliveryStatus =
  | "pending"
  | "sending"
  | "accepted"
  | "failed";

export interface FeedbackSubmissionResult {
  feedbackId: string;
  deliveryStatus: FeedbackDeliveryStatus;
  message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const submitFeedback = async (
  feedback: string,
  idempotencyKey: string,
): Promise<FeedbackSubmissionResult> => {
  const response = await apiRequest(
    "POST",
    "/feedback",
    { feedback },
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  const value: unknown = await response.json();

  if (
    !isRecord(value) ||
    typeof value.feedbackId !== "string" ||
    typeof value.deliveryStatus !== "string" ||
    !["pending", "sending", "accepted", "failed"].includes(
      value.deliveryStatus,
    )
  ) {
    throw new Error("The server returned an invalid feedback status.");
  }

  return {
    feedbackId: value.feedbackId,
    deliveryStatus: value.deliveryStatus as FeedbackDeliveryStatus,
    message: typeof value.message === "string" ? value.message : "",
  };
};
