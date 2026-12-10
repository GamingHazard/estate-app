import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert, AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { parsePropertyListResponse, Property } from "../../data/property";
import {
  ApiRequestError,
  apiRequest,
  getErrorMessage,
} from "../../shared/queryClient";
import { useInternetConnection } from "../../shared/hooks/useInternetConnection";
import { useAuth } from "../auth/AuthContext";

type PendingSavedChange = {
  operationId: string;
  propertyId: string;
  desiredSaved: boolean;
  baseSaved: boolean;
  property: Property;
  attempts: number;
  nextAttemptAt: number;
};

type SavedPropertiesLocalState = {
  properties: Property[];
  pending: PendingSavedChange[];
};

type PersistedSavedProperties = SavedPropertiesLocalState & {
  version: 1;
};

type SavedPropertiesContextValue = {
  savedProperties: Property[];
  savedPropertyIds: string[];
  pendingSavedChangeCount: number;
  isLoading: boolean;
  loadError: string | null;
  reloadSavedProperties: () => void;
  isSaved: (propertyId: string) => boolean;
  isSavePending: (propertyId: string) => boolean;
  isSaveQueued: (propertyId: string) => boolean;
  toggleSaved: (property: Property) => Promise<void>;
};

const SavedPropertiesContext = createContext<
  SavedPropertiesContextValue | undefined
>(undefined);

const emptySavedState: SavedPropertiesLocalState = {
  properties: [],
  pending: [],
};
const savedStateStorageKey = (userId: string) =>
  `offline-saved-properties-v1:${encodeURIComponent(userId)}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPropertySnapshot = (value: unknown): value is Property =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  typeof value.address === "string" &&
  typeof value.city === "string" &&
  typeof value.country === "string" &&
  typeof value.category === "string" &&
  typeof value.estate === "string" &&
  typeof value.pricePerUnit === "number" &&
  typeof value.propertyType === "string" &&
  typeof value.description === "string" &&
  typeof value.customizeUnits === "boolean" &&
  Array.isArray(value.images) &&
  Array.isArray(value.features) &&
  Array.isArray(value.specifications) &&
  isRecord(value.location) &&
  typeof value.unitsAvailable === "number" &&
  Array.isArray(value.units) &&
  Array.isArray(value.listings) &&
  (value.ownerId === undefined || typeof value.ownerId === "string");

const isPendingSavedChange = (value: unknown): value is PendingSavedChange =>
  isRecord(value) &&
  typeof value.operationId === "string" &&
  typeof value.propertyId === "string" &&
  typeof value.desiredSaved === "boolean" &&
  typeof value.baseSaved === "boolean" &&
  isPropertySnapshot(value.property) &&
  value.property.id === value.propertyId &&
  typeof value.attempts === "number" &&
  typeof value.nextAttemptAt === "number";

const parsePersistedSavedState = (
  value: string,
): SavedPropertiesLocalState => {
  const parsed: unknown = JSON.parse(value);
  if (
    !isRecord(parsed) ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.properties) ||
    !Array.isArray(parsed.pending) ||
    !parsed.properties.every(isPropertySnapshot) ||
    !parsed.pending.every(isPendingSavedChange)
  ) {
    throw new Error("Saved properties stored on this device are invalid.");
  }

  return {
    properties: parsed.properties,
    pending: parsed.pending,
  };
};

const applySavedChange = (
  properties: Property[],
  property: Property,
  saved: boolean,
): Property[] => {
  if (!saved) return properties.filter((item) => item.id !== property.id);
  return [property, ...properties.filter((item) => item.id !== property.id)];
};

const mergeServerProperties = (
  serverProperties: Property[],
  pending: PendingSavedChange[],
): Property[] => {
  const propertiesById = new Map(
    serverProperties.map((property) => [property.id, property]),
  );
  for (const change of pending) {
    if (change.desiredSaved) {
      propertiesById.set(change.propertyId, change.property);
    } else {
      propertiesById.delete(change.propertyId);
    }
  }
  return [...propertiesById.values()];
};

const isRetryableSaveError = (error: unknown): boolean => {
  if (!(error instanceof ApiRequestError)) return true;
  return (
    error.status === 401 ||
    error.status === 408 ||
    error.status === 429 ||
    error.status >= 500
  );
};

const getRetryDelay = (attempts: number): number =>
  Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 15 * 60_000);

export const SavedPropertiesProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user } = useAuth();
  const isConnected = useInternetConnection();
  const [localState, setLocalState] =
    useState<SavedPropertiesLocalState>(emptySavedState);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadRequest, setReloadRequest] = useState(0);
  const [inFlightPropertyKeys, setInFlightPropertyKeys] = useState<string[]>(
    [],
  );
  const localStateRef = useRef(localState);
  const localStateMutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activeUserIdRef = useRef<string | null>(null);
  const savedMutationVersionRef = useRef(0);
  const inFlightPropertyKeysRef = useRef(new Set<string>());
  const flushInProgressRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isConnectedRef = useRef(isConnected);
  isConnectedRef.current = isConnected;

  const commitLocalState = useCallback((next: SavedPropertiesLocalState) => {
    localStateRef.current = next;
    setLocalState(next);
  }, []);

  const runLocalStateMutation = useCallback(
    (mutation: () => Promise<void>): Promise<void> => {
      const operation = localStateMutationQueueRef.current.then(
        mutation,
        mutation,
      );
      localStateMutationQueueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation;
    },
    [],
  );

  const persistLocalState = useCallback(
    (userId: string, state: SavedPropertiesLocalState) =>
      AsyncStorage.setItem(
        savedStateStorageKey(userId),
        JSON.stringify({ version: 1, ...state } satisfies PersistedSavedProperties),
      ),
    [],
  );

  const setPropertyInFlight = useCallback(
    (userId: string, propertyId: string, inFlight: boolean) => {
      const propertyKey = `${userId}:${propertyId}`;
      if (inFlight) {
        inFlightPropertyKeysRef.current.add(propertyKey);
      } else {
        inFlightPropertyKeysRef.current.delete(propertyKey);
      }
      setInFlightPropertyKeys([...inFlightPropertyKeysRef.current]);
    },
    [],
  );

  const flushPendingChanges = useCallback(
    async (userId: string): Promise<void> => {
      if (
        flushInProgressRef.current ||
        !isConnectedRef.current ||
        activeUserIdRef.current !== userId
      ) {
        return;
      }

      flushInProgressRef.current = true;
      try {
        while (
          isConnectedRef.current &&
          activeUserIdRef.current === userId
        ) {
          const current = localStateRef.current;
          const change = [...current.pending].sort(
            (left, right) => left.nextAttemptAt - right.nextAttemptAt,
          )[0];
          if (!change) break;

          const waitMs = change.nextAttemptAt - Date.now();
          if (waitMs > 0) {
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = null;
              void flushPendingChanges(userId);
            }, waitMs);
            break;
          }

          setPropertyInFlight(userId, change.propertyId, true);
          try {
            const response = await apiRequest(
              change.desiredSaved ? "PUT" : "DELETE",
              `/users/me/saved/${encodeURIComponent(change.propertyId)}`,
            );
            const data = (await response.json()) as {
              saved?: unknown;
            };
            if (activeUserIdRef.current !== userId) break;

            await runLocalStateMutation(async () => {
              if (activeUserIdRef.current !== userId) return;
              const latest = localStateRef.current;
              const stillQueued = latest.pending.some(
                (item) => item.operationId === change.operationId,
              );
              if (!stillQueued) return;

              const saved =
                typeof data.saved === "boolean"
                  ? data.saved
                  : change.desiredSaved;
              const nextState: SavedPropertiesLocalState = {
                properties: applySavedChange(
                  latest.properties,
                  change.property,
                  saved,
                ),
                pending: latest.pending.filter(
                  (item) => item.operationId !== change.operationId,
                ),
              };
              await persistLocalState(userId, nextState);
              if (activeUserIdRef.current !== userId) return;
              savedMutationVersionRef.current += 1;
              commitLocalState(nextState);
              setLoadError(null);
            });
          } catch (error) {
            console.error("Unable to sync saved property:", error);
            if (activeUserIdRef.current !== userId) break;

            if (isRetryableSaveError(error)) {
              const attempts = change.attempts + 1;
              const retryAt = Date.now() + getRetryDelay(attempts);
              await runLocalStateMutation(async () => {
                if (activeUserIdRef.current !== userId) return;
                const latest = localStateRef.current;
                const stillQueued = latest.pending.some(
                  (item) => item.operationId === change.operationId,
                );
                if (!stillQueued) return;
                const nextState: SavedPropertiesLocalState = {
                  ...latest,
                  pending: latest.pending.map((item) =>
                    item.operationId === change.operationId
                      ? { ...item, attempts, nextAttemptAt: retryAt }
                      : item,
                  ),
                };
                commitLocalState(nextState);
                try {
                  await persistLocalState(userId, nextState);
                } catch (storageError) {
                  console.error(
                    "Unable to persist saved-property retry state:",
                    storageError,
                  );
                }
              });
              if (activeUserIdRef.current === userId) {
                if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                retryTimerRef.current = setTimeout(() => {
                  retryTimerRef.current = null;
                  void flushPendingChanges(userId);
                }, getRetryDelay(attempts));
              }
              break;
            }

            await runLocalStateMutation(async () => {
              if (activeUserIdRef.current !== userId) return;
              const latest = localStateRef.current;
              const stillQueued = latest.pending.some(
                (item) => item.operationId === change.operationId,
              );
              if (!stillQueued) return;
              const nextState: SavedPropertiesLocalState = {
                properties: applySavedChange(
                  latest.properties,
                  change.property,
                  change.baseSaved,
                ),
                pending: latest.pending.filter(
                  (item) => item.operationId !== change.operationId,
                ),
              };
              try {
                await persistLocalState(userId, nextState);
                if (activeUserIdRef.current !== userId) return;
                savedMutationVersionRef.current += 1;
                commitLocalState(nextState);
              } catch (storageError) {
                if (activeUserIdRef.current !== userId) return;
                console.error(
                  "Unable to persist rejected saved-property change:",
                  storageError,
                );
                const attempts = change.attempts + 1;
                const retryAt = Date.now() + getRetryDelay(attempts);
                const retainedState: SavedPropertiesLocalState = {
                  ...latest,
                  pending: latest.pending.map((item) =>
                    item.operationId === change.operationId
                      ? { ...item, attempts, nextAttemptAt: retryAt }
                      : item,
                  ),
                };
                commitLocalState(retainedState);
                if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                if (activeUserIdRef.current === userId) {
                  retryTimerRef.current = setTimeout(() => {
                    retryTimerRef.current = null;
                    void flushPendingChanges(userId);
                  }, getRetryDelay(attempts));
                }
              }
            });
            if (activeUserIdRef.current === userId) {
              Alert.alert(
                "Unable to update saved property",
                getErrorMessage(error, "Please try again."),
              );
            }
          } finally {
            setPropertyInFlight(userId, change.propertyId, false);
          }
        }
      } finally {
        flushInProgressRef.current = false;
        const activeUserId = activeUserIdRef.current;
        if (
          isConnectedRef.current &&
          activeUserId &&
          localStateRef.current.pending.length > 0 &&
          !retryTimerRef.current
        ) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            void flushPendingChanges(activeUserId);
          }, 0);
        }
      }
    },
    [
      commitLocalState,
      persistLocalState,
      runLocalStateMutation,
      setPropertyInFlight,
    ],
  );

  useEffect(() => {
    let isActive = true;
    const userId = user?.id;

    const loadSavedProperties = async () => {
      if (!userId) {
        savedMutationVersionRef.current += 1;
        activeUserIdRef.current = null;
        commitLocalState(emptySavedState);
        setLoadError(null);
        setIsLoading(false);
        inFlightPropertyKeysRef.current.clear();
        setInFlightPropertyKeys([]);
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        return;
      }

      if (activeUserIdRef.current !== userId) {
        savedMutationVersionRef.current += 1;
        activeUserIdRef.current = userId;
        commitLocalState(emptySavedState);
        setLoadError(null);
        inFlightPropertyKeysRef.current.clear();
        setInFlightPropertyKeys([]);
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
      }

      setIsLoading(true);
      const restoreMutationVersion = savedMutationVersionRef.current;
      let restoredState = emptySavedState;
      try {
        const storedState = await AsyncStorage.getItem(
          savedStateStorageKey(userId),
        );
        if (storedState) restoredState = parsePersistedSavedState(storedState);
      } catch (error) {
        console.error("Unable to restore saved properties:", error);
        if (isActive) {
          setLoadError(
            "Saved properties stored on this device could not be restored.",
          );
        }
      }
      if (!isActive || activeUserIdRef.current !== userId) return;

      await runLocalStateMutation(async () => {
        if (!isActive || activeUserIdRef.current !== userId) return;
        if (restoreMutationVersion === savedMutationVersionRef.current) {
          commitLocalState(restoredState);
        } else {
          restoredState = localStateRef.current;
        }
      });
      if (!isActive || activeUserIdRef.current !== userId) return;
      if (!isConnected) {
        setLoadError(
          restoredState.properties.length > 0
            ? "Offline. Showing saved properties stored on this device."
            : "Connect to load saved properties.",
        );
        setIsLoading(false);
        return;
      }

      const requestMutationVersion = savedMutationVersionRef.current;
      try {
        const response = await apiRequest("GET", "/users/me/saved");
        const data = (await response.json()) as { properties?: unknown[] };
        const serverProperties = parsePropertyListResponse({
          properties: Array.isArray(data.properties) ? data.properties : [],
        }).properties;
        if (!isActive || activeUserIdRef.current !== userId) return;
        if (requestMutationVersion !== savedMutationVersionRef.current) {
          setReloadRequest((current) => current + 1);
          return;
        }

        let shouldFlush = false;
        await runLocalStateMutation(async () => {
          if (!isActive || activeUserIdRef.current !== userId) return;
          if (requestMutationVersion !== savedMutationVersionRef.current) {
            setReloadRequest((current) => current + 1);
            return;
          }
          const pending = localStateRef.current.pending;
          const nextState: SavedPropertiesLocalState = {
            properties: mergeServerProperties(serverProperties, pending),
            pending,
          };
          commitLocalState(nextState);
          try {
            await persistLocalState(userId, nextState);
            setLoadError(null);
          } catch (error) {
            console.error("Unable to persist saved properties:", error);
            setLoadError("Saved properties could not be cached on this device.");
          }
          shouldFlush = true;
        });
        if (shouldFlush) void flushPendingChanges(userId);
      } catch (error) {
        console.error("Unable to load saved properties:", error);
        if (isActive) {
          setLoadError(
            getErrorMessage(
              error,
              "Unable to load saved properties. Please try again.",
            ),
          );
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadSavedProperties();
    return () => {
      isActive = false;
    };
  }, [
    commitLocalState,
    flushPendingChanges,
    isConnected,
    persistLocalState,
    reloadRequest,
    runLocalStateMutation,
    user?.id,
  ]);

  useEffect(() => {
    if (isConnected && user?.id) {
      void flushPendingChanges(user.id);
    }
  }, [flushPendingChanges, isConnected, user?.id]);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && isConnectedRef.current && user?.id) {
        void flushPendingChanges(user.id);
      }
    });
    return () => subscription.remove();
  }, [flushPendingChanges, user?.id]);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );

  const savedProperties =
    user && activeUserIdRef.current === user.id ? localState.properties : [];
  const savedPropertyIds = savedProperties.map((property) => property.id);
  const pendingSavedChanges =
    user && activeUserIdRef.current === user.id ? localState.pending : [];
  const isSaved = (propertyId: string) =>
    savedProperties.some((property) => property.id === propertyId);
  const isSavePending = (propertyId: string) =>
    user
      ? inFlightPropertyKeys.includes(`${user.id}:${propertyId}`)
      : false;
  const isSaveQueued = (propertyId: string) =>
    pendingSavedChanges.some((change) => change.propertyId === propertyId);
  const reloadSavedProperties = useCallback(
    () => setReloadRequest((current) => current + 1),
    [],
  );

  const toggleSaved = (property: Property): Promise<void> => {
    const userId = user?.id;
    return runLocalStateMutation(async () => {
      if (!userId) {
        Alert.alert("Login required", "Please sign in to save properties.");
        return;
      }
      if (activeUserIdRef.current !== userId) return;

      const propertyKey = `${userId}:${property.id}`;
      if (inFlightPropertyKeysRef.current.has(propertyKey)) return;

      const current = localStateRef.current;
      const wasSaved = current.properties.some(
        (item) => item.id === property.id,
      );
      const desiredSaved = !wasSaved;
      const previousChange = current.pending.find(
        (item) => item.propertyId === property.id,
      );
      const baseSaved = previousChange?.baseSaved ?? wasSaved;
      const pending = current.pending.filter(
        (item) => item.propertyId !== property.id,
      );

      if (desiredSaved !== baseSaved) {
        pending.push({
          operationId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          propertyId: property.id,
          desiredSaved,
          baseSaved,
          property,
          attempts: 0,
          nextAttemptAt: Date.now(),
        });
      }

      const nextState: SavedPropertiesLocalState = {
        properties: applySavedChange(
          current.properties,
          property,
          desiredSaved,
        ),
        pending,
      };
      try {
        await persistLocalState(userId, nextState);
      } catch (error) {
        console.error("Unable to save offline property state:", error);
        Alert.alert(
          "Unable to save property",
          "This device could not store the change. Please try again.",
        );
        return;
      }
      if (activeUserIdRef.current !== userId) return;

      savedMutationVersionRef.current += 1;
      commitLocalState(nextState);
      void flushPendingChanges(userId);
    });
  };

  return (
    <SavedPropertiesContext.Provider
      value={{
        savedProperties,
        savedPropertyIds,
        pendingSavedChangeCount: pendingSavedChanges.length,
        isLoading,
        loadError,
        reloadSavedProperties,
        isSaved,
        isSavePending,
        isSaveQueued,
        toggleSaved,
      }}
    >
      {children}
    </SavedPropertiesContext.Provider>
  );
};

export const useSavedProperties = () => {
  const context = useContext(SavedPropertiesContext);
  if (!context) {
    throw new Error(
      "useSavedProperties must be used within a SavedPropertiesProvider",
    );
  }
  return context;
};
