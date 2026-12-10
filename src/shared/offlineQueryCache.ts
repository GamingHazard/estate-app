export const OFFLINE_QUERY_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

type PersistableQuery = {
  queryKey: readonly unknown[];
  state: { status: string };
};

export const shouldPersistQuery = (query: PersistableQuery): boolean => {
  if (query.state.status !== "success") return false;

  const key = query.queryKey;
  const isMarketplaceFeed =
    key.length === 2 && key[0] === "properties" && key[1] === "marketplace";
  const isPublicListerProfile =
    key.length === 3 &&
    key[0] === "users" &&
    typeof key[1] === "string" &&
    key[2] === "public";
  const isPublicListerReviewSummary =
    key.length === 4 &&
    key[0] === "users" &&
    typeof key[1] === "string" &&
    key[2] === "reviews" &&
    key[3] === "summary";

  return (
    isMarketplaceFeed || isPublicListerProfile || isPublicListerReviewSummary
  );
};
