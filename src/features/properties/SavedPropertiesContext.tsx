import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import { parsePropertyListResponse, Property } from "../../data/property";
import { apiRequest, getErrorMessage } from "../../shared/queryClient";
import { useAuth } from "../auth/AuthContext";

type SavedPropertiesContextValue = {
  savedProperties: Property[];
  savedPropertyIds: string[];
  isLoading: boolean;
  loadError: string | null;
  reloadSavedProperties: () => void;
  isSaved: (propertyId: string) => boolean;
  isSavePending: (propertyId: string) => boolean;
  toggleSaved: (property: Property) => Promise<void>;
};

const SavedPropertiesContext = createContext<
  SavedPropertiesContextValue | undefined
>(undefined);

export const SavedPropertiesProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user } = useAuth();
  const [savedProperties, setSavedProperties] = useState<Property[]>([]);
  const [savedPropertyIds, setSavedPropertyIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadRequest, setReloadRequest] = useState(0);
  const [pendingPropertyKeys, setPendingPropertyKeys] = useState<string[]>([]);
  const pendingPropertyKeysRef = useRef(new Set<string>());
  const activeUserIdRef = useRef<string | null>(null);
  const savedMutationVersionRef = useRef(0);

  const updateSavedState = (items: unknown[] = []) => {
    const normalized = parsePropertyListResponse({ properties: items }).properties;
    setSavedProperties(normalized);
    setSavedPropertyIds(normalized.map((property) => property.id));
    setLoadError(null);
  };

  useEffect(() => {
    let isActive = true;
    const loadSavedProperties = async () => {
      if (!user) {
        savedMutationVersionRef.current += 1;
        activeUserIdRef.current = null;
        setSavedProperties([]);
        setSavedPropertyIds([]);
        setLoadError(null);
        setIsLoading(false);
        pendingPropertyKeysRef.current.clear();
        setPendingPropertyKeys([]);
        return;
      }

      if (activeUserIdRef.current !== user.id) {
        savedMutationVersionRef.current += 1;
        activeUserIdRef.current = user.id;
        setSavedProperties([]);
        setSavedPropertyIds([]);
        pendingPropertyKeysRef.current.clear();
        setPendingPropertyKeys([]);
      }
      const requestMutationVersion = savedMutationVersionRef.current;
      setLoadError(null);
      setIsLoading(true);
      try {
        const response = await apiRequest("GET", "/users/me/saved");
        const data = await response.json();
        if (isActive) {
          if (requestMutationVersion === savedMutationVersionRef.current) {
            updateSavedState(data.properties ?? []);
          } else {
            setReloadRequest((current) => current + 1);
          }
        }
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
  }, [user?.id, reloadRequest]);

  const isSaved = (propertyId: string) =>
    Boolean(user && activeUserIdRef.current === user.id) &&
    savedPropertyIds.includes(propertyId);
  const isSavePending = (propertyId: string) =>
    user
      ? pendingPropertyKeys.includes(`${user.id}:${propertyId}`)
      : false;
  const reloadSavedProperties = useCallback(
    () => setReloadRequest((current) => current + 1),
    [],
  );

  const updatePropertyState = (property: Property, saved: boolean) => {
    setSavedPropertyIds((current) => {
      const alreadySaved = current.includes(property.id);
      if (alreadySaved === saved) return current;
      return saved
        ? [...current, property.id]
        : current.filter((id) => id !== property.id);
    });
    setSavedProperties((current) => {
      const alreadySaved = current.some((item) => item.id === property.id);
      if (saved) {
        return alreadySaved ? current : [property, ...current];
      }
      return current.filter((item) => item.id !== property.id);
    });
  };

  const toggleSaved = async (property: Property) => {
    if (!user) {
      Alert.alert("Login required", "Please sign in to save properties.");
      return;
    }

    const propertyKey = `${user.id}:${property.id}`;
    if (pendingPropertyKeysRef.current.has(propertyKey)) return;

    const shouldSave = !isSaved(property.id);
    savedMutationVersionRef.current += 1;
    pendingPropertyKeysRef.current.add(propertyKey);
    setPendingPropertyKeys([...pendingPropertyKeysRef.current]);
    updatePropertyState(property, shouldSave);

    try {
      const response = await apiRequest(
        shouldSave ? "PUT" : "DELETE",
        `/users/me/saved/${property.id}`,
      );
      const data = await response.json();
      if (activeUserIdRef.current !== user.id) return;
      const saved =
        typeof data.saved === "boolean"
          ? data.saved
          : Array.isArray(data.savedPropertyIds)
            ? data.savedPropertyIds.includes(property.id)
            : shouldSave;
      updatePropertyState(property, saved);
    } catch (error) {
      console.error("Unable to toggle saved property:", error);
      if (activeUserIdRef.current === user.id) {
        updatePropertyState(property, !shouldSave);
        Alert.alert(
          "Unable to update saved property",
          getErrorMessage(error, "Please try again."),
        );
      }
    } finally {
      pendingPropertyKeysRef.current.delete(propertyKey);
      setPendingPropertyKeys([...pendingPropertyKeysRef.current]);
    }
  };

  const visibleSavedProperties =
    user && activeUserIdRef.current === user.id ? savedProperties : [];
  const visibleSavedPropertyIds =
    user && activeUserIdRef.current === user.id ? savedPropertyIds : [];

  return (
    <SavedPropertiesContext.Provider
      value={{
        savedProperties: visibleSavedProperties,
        savedPropertyIds: visibleSavedPropertyIds,
        isLoading,
        loadError,
        reloadSavedProperties,
        isSaved,
        isSavePending,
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
