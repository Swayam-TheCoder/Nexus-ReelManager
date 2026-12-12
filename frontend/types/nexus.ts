export type ReelStatus =
  | "PROCESSING"
  | "PENDING_REVIEW"
  | "NEEDS_INPUT"
  | "APPROVED"
  | "REJECTED"
  | "FAILED";

export type ReelPriority = "LOW" | "MEDIUM" | "HIGH";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
  avatarUrl: string | null;
  hasPassword: boolean;
  createdAt?: string;
  providers?: string[];
  activeSessionsCount?: number;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  icon: string;
  parentId: string | null;
  parent?: { id: string; name: string } | null;
  _count?: {
    reels: number;
    children: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PersonalTag {
  id: string;
  userId?: string;
  name: string;
  color: string | null;
  _count?: {
    reels: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface Reel {
  id: string;
  userId: string;
  categoryId: string | null;
  suggestedCategoryName: string | null;
  instagramUrl: string;
  shortcode: string;
  title: string | null;
  description: string | null;
  aiSummary: string | null;
  keyTakeaways: string[];
  status: ReelStatus;
  priority: ReelPriority;
  watched: boolean;
  watchedAt: string | null;
  sourceCaption: string | null;
  sourceDescription: string | null;
  sourceTranscript: string | null;
  personalNotes: string | null;
  thumbnailUrl: string | null;
  authorName: string | null;
  aiModelUsed: string | null;
  aiError: string | null;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  category: {
    id: string;
    name: string;
    icon: string;
    parentId?: string | null;
  } | null;
  personalTags: PersonalTag[];
  ingestionMeta?: {
    sourceMethod: "official_oembed" | "official_embed" | "public_opengraph" | "unavailable";
    captionAutoRetrieved: boolean;
    limitationNote: string | null;
  };
}

export interface DashboardData {
  stats: {
    totalSavedReels: number;
    totalCategories: number;
    watchedReels: number;
    pendingReviewReels: number;
    needsInputReels: number;
  };
  recentlyAddedReels: Reel[];
  recentlyWatchedReels: Reel[];
  categoryDistribution: Array<{
    id: string;
    name: string;
    icon: string;
    count: number;
  }>;
}

export interface HistoryData {
  progress: {
    totalApproved: number;
    watchedCount: number;
    unwatchedCount: number;
    completionRate: number;
  };
  reels: Reel[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type EmbedPlayabilityStatus = "playable" | "copyright_blocked" | "unavailable";

export interface ReelEmbedStatus {
  playableInline: boolean;
  status: EmbedPlayabilityStatus;
  embedUrl: string;
  reason: string | null;
}
