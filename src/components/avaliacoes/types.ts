import type { ReviewSettings, ReviewsDashboardAnalytics } from "@/lib/reviews";

export type SerializedReviewItem = {
  id: string;
  createdAt: string;
  dateLabel: string;
  comandaId: string;
  comandaNumber: number;
  clientId: string;
  clientName: string;
  clientImageUrl: string | null;
  clientPhone: string;
  professionalId: string;
  professionalName: string;
  professionalShortName: string;
  rating: number;
  comment: string;
  serviceSummary: string;
  googleOffered: boolean;
  googleClickedAt: string | null;
  followUpStatus: "NONE" | "PENDING" | "RESOLVED";
  followUpNotes: string;
};

export type SerializedReviewInviteItem = {
  id: string;
  comandaId: string;
  comandaNumber: number;
  clientId: string;
  clientName: string;
  clientPhone: string;
  status: string;
  token: string;
  publicLink: string;
  sentAt: string | null;
  sentLabel: string;
  submittedAt: string | null;
  googleOffered: boolean;
  googleClickedAt: string | null;
  lastError: string | null;
  professionalNames: string[];
};

export type UninvitedClosedComandaItem = {
  id: string;
  number: number;
  clientName: string;
  closedLabel: string;
  professionalNames: string[];
};

export type ReviewsPageData = {
  salonName: string;
  salonLogoUrl: string | null;
  todayLabel: string;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  canEdit: boolean;
  canCreate: boolean;
  canViewAll: boolean;
  hidePhones: boolean;
  whatsappConnected: boolean;
  settings: ReviewSettings;
  analytics: ReviewsDashboardAnalytics;
  reviews: SerializedReviewItem[];
  invites: SerializedReviewInviteItem[];
  recentUninvitedComandas: UninvitedClosedComandaItem[];
};
