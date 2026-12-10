import { QueryClient, onlineManager } from "@tanstack/react-query";
import type { PublicListerProfile } from "../../data/mockListerProfiles";
import { Property } from "../../data/property";
import { apiRequest } from "../../shared/queryClient";
import { OFFLINE_QUERY_CACHE_MAX_AGE } from "../../shared/offlineQueryCache";

export const publicListerProfileQueryKey = (userId: string) =>
  ["users", userId, "public"] as const;

export const publicListerReviewSummaryQueryKey = (userId: string) =>
  ["users", userId, "reviews", "summary"] as const;

type PublicProfilesBatchResponse = { users: PublicListerProfile[] };

const isObjectId = (value: string): boolean => /^[a-f\d]{24}$/i.test(value);

export const cachePublicListerProfiles = async (
  properties: Property[],
  queryClient: QueryClient,
): Promise<void> => {
  if (!onlineManager.isOnline()) return;

  const ownerIds = [
    ...new Set(
      properties
        .map((property) => property.ownerId)
        .filter((userId): userId is string =>
          Boolean(userId && isObjectId(userId)),
        ),
    ),
  ].sort();
  const missingIds = ownerIds.filter(
    (userId) => !queryClient.getQueryData(publicListerProfileQueryKey(userId)),
  );

  for (let index = 0; index < missingIds.length; index += 100) {
    const userIds = missingIds.slice(index, index + 100);
    const response = await queryClient.fetchQuery({
      queryKey: ["users", "public", "batch", ...userIds],
      queryFn: async (): Promise<PublicProfilesBatchResponse> => {
        const apiResponse = await apiRequest("POST", "/users/public/batch", {
          userIds,
        });
        const data = (await apiResponse.json()) as PublicProfilesBatchResponse;
        if (!Array.isArray(data.users)) {
          throw new Error("The public profiles API returned an invalid response.");
        }
        return data;
      },
      staleTime: OFFLINE_QUERY_CACHE_MAX_AGE,
      gcTime: 60_000,
    });

    for (const user of response.users) {
      if (!user?.id || !userIds.includes(user.id)) continue;
      const profileQueryKey = publicListerProfileQueryKey(user.id);
      queryClient.setQueryDefaults(profileQueryKey, {
        gcTime: OFFLINE_QUERY_CACHE_MAX_AGE,
      });
      queryClient.setQueryData(profileQueryKey, { user });
    }
  }
};
