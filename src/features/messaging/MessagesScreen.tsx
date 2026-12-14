import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  FlatList,
  useWindowDimensions,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../shared/theme/ThemeContext";
import SkeletonLoader from "../../shared/components/SkeletonLoader";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../auth/AuthContext";
import {
  createMessagingSocket,
  getOrCreateSupportConversation,
  hideConversation,
  markConversationRead,
  restoreConversation,
  ServerConversation,
} from "./messagingApi";
import {
  conversationsQueryOptions,
  messagingQueryKeys,
} from "./messagingQueries";

const MessagesScreen = ({ navigation }: any) => {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const { user, openAuth } = useAuth();
  const queryClient = useQueryClient();
  const conversationsKey = useMemo(
    () => messagingQueryKeys.conversations(user?.id ?? null, showArchived),
    [showArchived, user?.id],
  );
  const conversationsQuery = useQuery(
    conversationsQueryOptions(user?.id ?? null, showArchived),
  );
  const messages = conversationsQuery.data?.conversations ?? [];

  const updateConversationCache = (
    update: (conversations: ServerConversation[]) => ServerConversation[],
  ) => {
    queryClient.setQueryData<{ conversations: ServerConversation[] }>(
      conversationsKey,
      (current) =>
        current
          ? { ...current, conversations: update(current.conversations) }
          : current,
    );
  };

  useEffect(() => {
    if (!user) return;

    let active = true;
    let socket: Awaited<ReturnType<typeof createMessagingSocket>>;
    void createMessagingSocket()
      .then((connectedSocket) => {
        if (!active) {
          connectedSocket.disconnect();
          return;
        }
        socket = connectedSocket;
        socket.on("connect", () => {
          if (active) {
            void queryClient.invalidateQueries({ queryKey: conversationsKey });
          }
        });
        socket.on("conversation:updated", () => {
          if (active) {
            void queryClient.invalidateQueries({ queryKey: conversationsKey });
          }
        });
      })
      .catch((error) =>
        console.error("Unable to connect messaging updates:", error),
      );

    return () => {
      active = false;
      socket?.disconnect();
    };
  }, [conversationsKey, queryClient, user?.id]);

  const openSupportConversation = async () => {
    if (!user) {
      openAuth();
      return;
    }
    try {
      const { conversation } = await getOrCreateSupportConversation();
      const participant = conversation.participants.find(
        (candidate) => String(candidate._id) !== String(user.id),
      );
      navigation.navigate("Chat Room", {
        conversationId: conversation.id,
        participantName: "Estate support",
        participantAvatar: "",
        participantGender: participant?.gender,
        initialMessages: [],
      });
      void restoreConversation(conversation.id)
        .then(() =>
          queryClient.invalidateQueries({
            queryKey: messagingQueryKeys.conversations(user.id, false),
          }),
        )
        .catch((error) => {
          console.error("Unable to restore support conversation:", error);
          Alert.alert(
            "Unable to restore conversation",
            "The chat is open, but it may remain archived. Please try again.",
          );
        });
    } catch (error) {
      console.error("Unable to open support conversation:", error);
      Alert.alert("Unable to contact support", "Please try again.");
    }
  };

  const closeActionBar = () => setSelectedChatId(null);

  const markSelectedRead = () => {
    if (!selectedChatId) return;
    void markConversationRead(selectedChatId)
      .then(() =>
        updateConversationCache((current) =>
          current.map((message) =>
            message.id === selectedChatId
              ? { ...message, unreadCount: 0 }
              : message,
          ),
        ),
      )
      .catch((error) => {
        console.error("Unable to mark conversation read:", error);
        Alert.alert("Unable to update messages", "Please try again.");
      });
    closeActionBar();
  };

  const archiveSelected = async () => {
    if (!selectedChatId) return;
    const conversationId = selectedChatId;
    try {
      await hideConversation(conversationId);
      updateConversationCache((current) =>
        current.filter((message) => message.id !== conversationId),
      );
      closeActionBar();
    } catch (error) {
      console.error("Unable to archive conversation:", error);
      Alert.alert("Unable to archive conversation", "Please try again.");
    }
  };

  const markAllAsRead = () => {
    void Promise.all(
      messages.map((message) => markConversationRead(message.id)),
    )
      .then(() =>
        updateConversationCache((current) =>
          current.map((message) => ({ ...message, unreadCount: 0 })),
        ),
      )
      .catch((error) => {
        console.error("Unable to mark conversations read:", error);
        Alert.alert("Unable to update messages", "Please try again.");
      });
  };

  const renderMessage = ({ item }: { item: ServerConversation }) => {
    const participant =
      item.participants.find((candidate) => String(candidate._id) !== String(user?.id)) ||
      item.participants[0];
    const sender = item.type === "admin_direct"
      ? "Estate Team"
      : item.type === "support"
        ? "Estate support"
      : [participant?.firstName, participant?.lastName]
          .filter(Boolean)
          .join(" ") || "Property owner";
    const avatar = item.type === "admin_direct" ? "" : participant?.avatar?.url || "";
    const participantGender = participant?.gender?.toLowerCase();
    const preview = item.lastMessage?.deleted
      ? "This message was deleted."
      : item.lastMessage?.text ||
        item.lastMessage?.attachment?.fileName ||
        "Start a conversation";
    const timestamp = item.lastMessageAt
      ? new Date(item.lastMessageAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return (
    <TouchableOpacity
      style={[
        styles.messageItem,
        { backgroundColor: colors.card, borderColor: colors.border },
        selectedChatId === item.id && styles.selectedMessageItem,
        selectedChatId === item.id && { borderColor: colors.primary },
      ]}
      delayLongPress={500}
      onLongPress={() => {
        if (!user) {
          openAuth();
          return;
        }
        setSelectedChatId((current) =>
          current === item.id ? null : item.id,
        );
      }}
      onPress={() => {
        if (!user) {
          openAuth();
          return;
        }
        if (selectedChatId) {
          setSelectedChatId((current) =>
            current === item.id ? null : item.id,
          );
          return;
        }
        updateConversationCache((current) =>
          current.map((message) =>
            message.id === item.id
              ? { ...message, unreadCount: 0 }
              : message,
          ),
        );
        navigation.navigate("Chat Room", {
          conversationId: item.id,
          participantName: sender,
          participantAvatar: avatar,
          participantGender: participant?.gender,
          initialMessages: [],
          conversationType: item.type,
        });

        if (showArchived) {
          void restoreConversation(item.id)
            .then(() => {
              updateConversationCache((current) =>
                current.filter((message) => message.id !== item.id),
              );
              return queryClient.invalidateQueries({
                queryKey: messagingQueryKeys.conversations(user.id, false),
              });
            })
            .catch((error) => {
              console.error("Unable to restore archived conversation:", error);
              Alert.alert(
                "Unable to restore conversation",
                "The chat is open, but it may remain archived. Please try again.",
              );
            });
        }
      }}
    >
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.avatar} />
      ) : participantGender === "female" ? (
        <Image
          source={require("../../../assets/female 2.webp")}
          style={styles.avatar}
        />
      ) : participantGender === "male" ? (
        <Image source={require("../../../assets/male.png")} style={styles.avatar} />
      ) : (
        <Image
          source={require("../../../assets/no-image 2.avif")}
          style={styles.avatar}
        />
      )}
      <View style={styles.messageContent}>
        <Text style={[styles.sender, { color: colors.text }]}>
          {sender}{item.type === "admin_direct" ? " · Read only" : ""}
        </Text>
        <Text
          style={[styles.messageText, { color: colors.textMuted }]}
          numberOfLines={1}
        >
          {preview}
        </Text>
      </View>
      <View style={styles.messageInfo}>
        <Text
          style={[
            styles.timestamp,
            { color: colors.textMuted },
            item.unreadCount > 0 && [
              styles.unreadTimestamp,
              { color: colors.primary },
            ],
          ]}
        >
          {timestamp}
        </Text>
        {item.unreadCount > 0 ? (
          <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.unreadBadgeText}>
              {item.unreadCount > 99 ? "99+" : item.unreadCount}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border },
          width < 420 && styles.compactHeader,
        ]}
      >
        {selectedChatId ? (
          <>
            <TouchableOpacity style={styles.headerActionButton} onPress={markSelectedRead}>
              <Ionicons name="checkmark-done-outline" size={20} color={colors.primary} />
              <Text style={[styles.headerActionLabel, { color: colors.primary }]}>Read all</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerActionButton} onPress={archiveSelected}>
              <Ionicons name="trash-outline" size={20} color={colors.destructive} />
              <Text style={[styles.headerActionLabel, { color: colors.destructive }]}>Hide</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={closeActionBar}
              accessibilityLabel="Close chat actions"
            >
              <Ionicons name="close-outline" size={20} color={colors.textMuted} />
              <Text
                style={[styles.headerActionLabel, { color: colors.textMuted }]}
              >
                Close
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={styles.headerTitleRow}>
              <Text style={[styles.headerText, { color: colors.text }]}>
                Messages
              </Text>
              {conversationsQuery.isFetching && messages.length > 0 ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : null}
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={() => setShowArchived((value) => !value)}>
                <Text style={[styles.readAllButton, { color: colors.primary }]}>
                  {showArchived ? "Inbox" : "Archived"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={openSupportConversation}>
                <Text style={[styles.readAllButton, { color: colors.primary }]}>
                  Contact support
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={markAllAsRead}>
                <Text style={[styles.readAllButton, { color: colors.primary }]}>
                  Read All
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {messages.length > 0 && conversationsQuery.isError ? (
        <TouchableOpacity
          style={styles.refreshErrorButton}
          onPress={() => void conversationsQuery.refetch()}
        >
          <Text style={[styles.refreshErrorText, { color: colors.destructive }]}>
            Couldn't refresh messages - Tap to retry
          </Text>
        </TouchableOpacity>
      ) : null}

      {messages.length > 0 ? (
        <FlatList
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.messageList,
            { paddingBottom: insets.bottom + 90 },
          ]}
        />
      ) : user &&
        (conversationsQuery.isPending ||
          (conversationsQuery.isFetching && messages.length === 0)) ? (
        <View
          style={[
            styles.messageList,
            { paddingBottom: insets.bottom + 90 },
          ]}
          accessibilityLabel="Loading messages"
        >
          {[0, 1, 2].map((item) => (
            <View
              key={item}
              style={[
                styles.skeletonItem,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <SkeletonLoader style={styles.skeletonAvatar} />
              <View style={styles.skeletonContent}>
                <SkeletonLoader
                  style={[styles.skeletonLine, styles.skeletonName]}
                />
                <SkeletonLoader style={styles.skeletonLine} />
              </View>
            </View>
          ))}
        </View>
      ) : user && conversationsQuery.isError ? (
        <View style={styles.emptyContainer}>
          <Ionicons
            name="cloud-offline-outline"
            size={56}
            color={colors.textMuted}
          />
          <Text style={[styles.emptyText, { color: colors.text }]}>
            Unable to load messages
          </Text>
          <TouchableOpacity
            onPress={() => void conversationsQuery.refetch()}
            style={styles.retryButton}
            accessibilityRole="button"
          >
            <Text style={[styles.retryText, { color: colors.primary }]}>
              Try again
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <Ionicons name="chatbox-outline" size={80} color={colors.text} />
          <Text style={[styles.emptyText, { color: colors.text }]}>
            No Messages
          </Text>
          <Text style={[styles.emptySubText, { color: colors.text }]}>
            {showArchived ? "Your archive is empty." : "Your message inbox is empty."}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
  },
  compactHeader: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 12,
  },
  headerText: {
    fontSize: 24,
    fontWeight: "bold",
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  refreshErrorButton: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  refreshErrorText: {
    fontSize: 12,
    fontWeight: "600",
  },
  readAllButton: {
    color: "#007BFF",
    fontWeight: "bold",
  },
  messageList: {
    padding: 16,
  },
  skeletonItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  skeletonAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  skeletonContent: {
    flex: 1,
    gap: 10,
  },
  skeletonLine: {
    height: 10,
    width: "72%",
    borderRadius: 5,
  },
  skeletonName: {
    width: "42%",
    height: 12,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: {
    fontSize: 15,
    fontWeight: "700",
  },
  messageItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  selectedMessageItem: {
    borderWidth: 2,
    padding: 15,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFFFFF",
    marginRight: 12,
  },
  messageContent: {
    flex: 1,
    minWidth: 0,
  },
  sender: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: "gray",
  },
  messageInfo: {
    alignItems: "flex-end",
    alignSelf: "stretch",
    justifyContent: "space-between",
    marginLeft: 8,
  },
  timestamp: {
    fontSize: 12,
    color: "gray",
  },
  unreadTimestamp: {
    fontWeight: "700",
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadgeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  headerActionButton: {
    minWidth: 54,
    alignItems: "center",
    gap: 3,
  },
  headerActionLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 20,
  },
  emptySubText: {
    fontSize: 16,
    color: "gray",
    marginTop: 10,
  },
});

export default MessagesScreen;
