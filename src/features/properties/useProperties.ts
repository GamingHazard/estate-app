import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { parsePropertyListResponse } from "../../data/property";
import { useAuth } from "../auth/AuthContext";
import { getQueryFn } from "../../shared/queryClient";
import { useInternetConnection } from "../../shared/hooks/useInternetConnection";
import { marketplacePropertiesQueryOptions } from "./marketplaceQueries";
import { cachePublicListerProfiles } from "./publicListerProfiles";

export const managedPropertiesQueryKey = (userId?: string | null) =>
  ["properties", "marketplace", "manage", userId ?? null] as const;

export function useProperties() {
  const queryClient = useQueryClient();
  const isConnected = useInternetConnection();
  const query = useQuery({
    ...marketplacePropertiesQueryOptions(),
    select: (response: unknown) =>
      parsePropertyListResponse(response).properties,
  });

  useEffect(() => {
    if (!query.isSuccess) return;

    void cachePublicListerProfiles(query.data, queryClient).catch((error) => {
      console.error("Unable to cache public lister profiles:", error);
    });
  }, [isConnected, query.data, query.isSuccess, queryClient]);

  return query;
}

export function useManagedProperties() {
  const { user } = useAuth();

  return useQuery({
    queryKey: managedPropertiesQueryKey(user?.id),
    queryFn: getQueryFn({
      on401: "throw",
      authenticated: true,
      path: "/properties/marketplace/manage",
    }),
    enabled: Boolean(user?.id),
    staleTime: 0,
    refetchOnMount: "always",
    select: (response: unknown) =>
      parsePropertyListResponse(response).properties,
  });
}
