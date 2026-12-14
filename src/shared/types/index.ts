import { StackNavigationProp } from "@react-navigation/stack";
import type { Deal } from "../../data/deal";
import { Property } from "../../data/property";

export type RootStackParamList = {
  MainTabs: undefined;
  PropertyDetails: { property: Property; deal?: Deal };
  Account: undefined;
  "General settings": undefined;
  "User Guide": undefined;
  Subscription: undefined;
  "Terms-and-Conditions": undefined;
  History: undefined;
  Feedback: undefined;
  "Customer Care": undefined;
  "Support Cases": undefined;
  "Support Case Details": { caseId: string };
  Notifications: undefined;
  NotificationDetails: { notificationId: string };
  "Lister Profile": { userId: string };
  "Payment Method": undefined;
  "Add Card": undefined;
  "Sell Property": undefined;
  ReviewsManagement: undefined;
  AdminPropertyDetails: { propertyId: string };
  "Chat Room": {
    conversationId?: string;
    participantName: string;
    participantAvatar: string;
    participantGender?: string;
    initialMessages: any[];
    conversationType?: "property" | "support" | "admin_direct";
  };
};

export type NavigationProp = StackNavigationProp<RootStackParamList>;
