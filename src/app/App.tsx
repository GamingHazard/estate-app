import React, { useEffect, useState } from "react";
import { AppState, Platform, StatusBar } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import {
  focusManager,
  onlineManager,
  useIsRestoring,
  useQueryClient,
} from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { Persister } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "../shared/theme/ThemeContext";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import { SavedPropertiesProvider } from "../features/properties/SavedPropertiesContext";
import { getErrorMessage, queryClient } from "../shared/queryClient";
import ThemedNavigation from "./navigation/ThemedNavigation";
import SplashScreen from "../shared/components/SplashScreen";
import { preloadImages } from "../shared/utils/imagePreloader";
import { parsePropertyListResponse } from "../data/property";
import {
  marketplaceDealsQueryOptions,
  marketplacePropertiesQueryKey,
  marketplacePropertiesQueryOptions,
} from "../features/properties/marketplaceQueries";
import { NotificationLifecycle } from "../features/notifications/NotificationLifecycle";
import {
  handleNavigationReady,
  navigationRef,
} from "./navigation/navigationRef";
import {
  OFFLINE_QUERY_CACHE_MAX_AGE,
  shouldPersistQuery,
} from "../shared/offlineQueryCache";

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "estate-app-query-cache-v1",
});
const queryPersister: Persister = {
  persistClient: async (persistedClient) => {
    try {
      await asyncStoragePersister.persistClient(persistedClient);
    } catch (error) {
      console.error("Unable to persist the offline query cache:", error);
      throw error;
    }
  },
  restoreClient: async () => {
    try {
      return await asyncStoragePersister.restoreClient();
    } catch (error) {
      console.error("Unable to restore the offline query cache:", error);
      throw error;
    }
  },
  removeClient: async () => {
    try {
      await asyncStoragePersister.removeClient();
    } catch (error) {
      console.error("Unable to clear the offline query cache:", error);
      throw error;
    }
  },
};

const AppStatusBar = ({ isSplash = false }: { isSplash?: boolean }) => {
  const { colors, theme } = useTheme();

  return (
    <StatusBar
      barStyle={theme === "dark" ? "light-content" : "dark-content"}
      backgroundColor={
        isSplash ? (theme === "dark" ? "#1F2937" : "#FFFFFF") : colors.background
      }
      translucent={false}
    />
  );
};

const StartupGate = () => {
  const { isRestoringSession } = useAuth();
  const isRestoringQueries = useIsRestoring();
  const startupQueryClient = useQueryClient();
  const [propertiesStatus, setPropertiesStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [propertiesError, setPropertiesError] = useState("");
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [continueOffline, setContinueOffline] = useState(false);

  useEffect(() => {
    if (isRestoringQueries) return;
    void preloadImages();
    void startupQueryClient
      .fetchQuery(marketplaceDealsQueryOptions())
      .catch((error) => {
        console.error("Unable to prefetch marketplace deals:", error);
      });
  }, [isRestoringQueries, startupQueryClient]);

  useEffect(() => {
    let active = true;
    if (isRestoringQueries) return;

    setPropertiesStatus("loading");
    setPropertiesError("");

    const cachedResponse =
      startupQueryClient.getQueryData<unknown>(marketplacePropertiesQueryKey);
    if (cachedResponse !== undefined) {
      try {
        parsePropertyListResponse(cachedResponse);
        setPropertiesStatus("ready");
        setPropertiesError("");
        void startupQueryClient
          .fetchQuery(marketplacePropertiesQueryOptions())
          .catch((error) => {
            console.error(
              "Unable to refresh cached marketplace properties:",
              error,
            );
          });
        return () => {
          active = false;
        };
      } catch (error) {
        console.error("Persisted marketplace properties are invalid:", error);
        startupQueryClient.removeQueries({
          queryKey: marketplacePropertiesQueryKey,
          exact: true,
        });
      }
    }

    void startupQueryClient
      .fetchQuery(marketplacePropertiesQueryOptions())
      .then((response) => {
        parsePropertyListResponse(response);
        if (active) setPropertiesStatus("ready");
      })
      .catch((error) => {
        console.error("Unable to preload marketplace properties:", error);
        if (active) {
          setPropertiesError(getErrorMessage(error));
          setPropertiesStatus("error");
        }
      });

    return () => {
      active = false;
    };
  }, [isRestoringQueries, retryAttempt, startupQueryClient]);

  if (isRestoringSession || isRestoringQueries) {
    return (
      <>
        <AppStatusBar isSplash />
        <SplashScreen statusMessage="Restoring your account..." />
      </>
    );
  }

  if (propertiesStatus === "loading") {
    return (
      <>
        <AppStatusBar isSplash />
        <SplashScreen statusMessage="Loading properties..." />
      </>
    );
  }

  if (propertiesStatus === "error" && !continueOffline) {
    return (
      <>
        <AppStatusBar isSplash />
        <SplashScreen
          errorMessage={`Could not load properties. ${propertiesError}`}
          onRetry={() => {
            setContinueOffline(false);
            setRetryAttempt((attempt) => attempt + 1);
          }}
          onContinueOffline={() => setContinueOffline(true)}
        />
      </>
    );
  }

  return (
    <>
      <NotificationLifecycle />
      <ThemedNavigation />
      <AppStatusBar />
    </>
  );
};

const App = () => {
  useEffect(() => {
    const appStateSubscription =
      Platform.OS === "web"
        ? undefined
        : AppState.addEventListener("change", (state) => {
            focusManager.setFocused(state === "active");
          });

    const updateOnlineState = (state: {
      isConnected: boolean | null;
      isInternetReachable: boolean | null;
    }) => {
      onlineManager.setOnline(
        state.isConnected !== false && state.isInternetReachable !== false,
      );
    };
    void NetInfo.fetch().then(updateOnlineState).catch((error) => {
      console.error("Unable to determine network status:", error);
    });
    const networkSubscription = NetInfo.addEventListener(updateOnlineState);

    return () => {
      appStateSubscription?.remove();
      networkSubscription();
    };
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryPersister,
        maxAge: OFFLINE_QUERY_CACHE_MAX_AGE,
        buster: "offline-marketplace-v1",
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
      }}
    >
      <ThemeProvider>
        <AuthProvider>
          <SavedPropertiesProvider>
            <SafeAreaProvider>
              <NavigationContainer
                ref={navigationRef}
                onReady={handleNavigationReady}
                onStateChange={handleNavigationReady}
              >
                <StartupGate />
              </NavigationContainer>
            </SafeAreaProvider>
          </SavedPropertiesProvider>
        </AuthProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
};

export default App;
