import type { PlanInterval } from "@/lib/plans";
import type { PlatformModulesConfig } from "@/lib/platform-modules";

export type PlatformPlanRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceCents: number;
  interval: PlanInterval;
  trialDays: number;
  maxProfessionals: number | null;
  monthlyAiMessagesLimit: number | null;
  features: string[];
  modules: PlatformModulesConfig;
  active: boolean;
  highlighted: boolean;
  isDefault: boolean;
  sortOrder: number;
  accounts: number;
};
