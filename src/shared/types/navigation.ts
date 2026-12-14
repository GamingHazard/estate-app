import { ParamListBase } from "@react-navigation/native";
import { AdminProperty } from "../../data/adminPropertyStore";
import type { Deal } from "../../data/deal";
import { Property } from "../../data/property";

export type PropertySource = "local" | "marketplace" | "server-marketplace";
type PropertySnapshot = Property | AdminProperty;

export interface RootStackParamList extends ParamListBase {
  // Main Tabs
  Home: undefined;
  Deals: { dealId?: string } | undefined;
  Saved: undefined;
  Messages: undefined;
  Settings: undefined;
  MainTabs: undefined;

  // Admin Stack Screens
  Admin: undefined;
  Dashboard: undefined;
  PropertiesManagement: undefined;
  DealsManagement: undefined;
  ReviewsManagement: undefined;
  PropertyCreation:
    | {
        mode?: "edit";
        propertyId?: string;
        propertySource?: PropertySource;
        propertySnapshot?: PropertySnapshot;
      }
    | undefined;
  AdminNotifications: undefined;
  AdminNotificationDetails: { notificationId: string };
  Notifications: undefined;
  NotificationDetails: { notificationId: string };
  AdminMessages: undefined;
  AdminSettings: undefined;
  Analytics: undefined;
  AdminManual: undefined;
  Subscription: undefined;
  AdminPropertyDetails: {
    propertyId: string;
    propertySource?: PropertySource;
    propertySnapshot?: PropertySnapshot;
  };

  // Stack Screens
  Account: undefined;
  GeneralSettings: undefined;
  UserManual: undefined;
  TermsAndConditions: undefined;
  History: undefined;
  CustomerCare: undefined;
  "Support Cases": undefined;
  "Support Case Details": { caseId: string };
  PropertyDetails: { property: Property; deal?: Deal };
  "Lister Profile": { userId: string };
  NoInternet: undefined;
  PaymentMethod: undefined;
  AddCard: undefined;
  "Chat Room":
    | {
        conversationId?: string;
        participantName: string;
        participantAvatar: string;
        participantGender?: string;
        initialMessages: any[];
        conversationType?: "property" | "support" | "admin_direct";
      }
    | undefined;
}
