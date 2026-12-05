export interface SubscriptionPlan {
  id: "starter" | "growth" | "pro";
  name: string;
  description: string;
  limits: string[];
}

export const subscriptionPlans: SubscriptionPlan[] = [
  {
    id: "starter",
    name: "Starter",
    description: "For owners growing their portfolio.",
    limits: ["Up to 5 property profiles", "1 deal", "Support"],
  },
  {
    id: "growth",
    name: "Growth",
    description: "More capacity for active property businesses.",
    limits: [
      "Up to 10 property profiles",
      "Up to 2 deals",
      "Property Visit Alerts",
      "Unit Management",
      "Standard Support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    description: "For established property businesses.",
    limits: [
      "Unlimited property profiles",
      "Unlimited Deals",
      "Property Visit Alerts",
      "Bulk Unit Management",
      "Analytics",
      "Data Export",
      "24/7 support",
    ],
  },
];
