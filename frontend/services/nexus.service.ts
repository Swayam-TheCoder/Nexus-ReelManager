import { apiRequest } from "@/lib/api";
import type {
  Category,
  DashboardData,
  HistoryData,
  PaginationMeta,
  PersonalTag,
  Reel,
  ReelEmbedStatus,
  ReelPriority,
  ReelStatus,
  UserProfile,
} from "@/types/nexus";

export const authService = {
  me: () => apiRequest<{ user: UserProfile }>("/api/auth/me"),
  register: (data: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) =>
    apiRequest<{ user: UserProfile }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  login: (data: { email: string; password: string }) =>
    apiRequest<{ user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  logout: () =>
    apiRequest<{ message: string }>("/api/auth/logout", {
      method: "POST",
    }),
  verifyEmail: (code: string) =>
    apiRequest<{ emailVerifiedAt: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  resendVerification: () =>
    apiRequest<{ message: string }>("/api/auth/resend-verification", {
      method: "POST",
    }),
  forgotPassword: (email: string) =>
    apiRequest<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  verifyResetCode: (email: string, code: string) =>
    apiRequest<{ resetToken: string; expiresAt: string }>("/api/auth/verify-reset-code", {
      method: "POST",
      body: JSON.stringify({ email, code }),
    }),
  resetPassword: (data: {
    resetToken: string;
    newPassword: string;
    confirmNewPassword: string;
  }) =>
    apiRequest<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateProfile: (name: string) =>
    apiRequest<{ user: UserProfile }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  changePassword: (data: {
    currentPassword?: string;
    newPassword: string;
    confirmNewPassword: string;
  }) =>
    apiRequest<{ message: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  revokeOtherSessions: () =>
    apiRequest<{ revokedCount: number }>("/api/auth/sessions/revoke-others", {
      method: "POST",
    }),
};

export const reelsService = {
  dashboard: () => apiRequest<DashboardData>("/api/reels/dashboard"),
  list: (params: {
    status?: ReelStatus | "ALL";
    search?: string;
    categoryId?: string;
    tagId?: string;
    watched?: "true" | "false";
    priority?: ReelPriority;
    sort?: "recent" | "watched" | "priority";
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") query.set(k, String(v));
    });
    return apiRequest<{ reels: Reel[]; pagination: PaginationMeta }>(
      `/api/reels?${query.toString()}`
    );
  },
  get: (id: string) => apiRequest<{ reel: Reel }>(`/api/reels/${id}`),
  getEmbedStatus: (id: string) =>
    apiRequest<{ embedStatus: ReelEmbedStatus }>(`/api/reels/${id}/embed-status`),
  create: (data: {
    instagramUrl: string;
    sourceCaption?: string | null;
    sourceDescription?: string | null;
    sourceTranscript?: string | null;
    personalNotes?: string | null;
    categoryId?: string | null;
    priority?: ReelPriority;
    personalTagIds?: string[];
    skipAI?: boolean;
  }) =>
    apiRequest<{ reel: Reel }>("/api/reels", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (
    id: string,
    data: Partial<{
      title: string | null;
      description: string | null;
      aiSummary: string | null;
      keyTakeaways: string[];
      categoryId: string | null;
      priority: ReelPriority;
      personalNotes: string | null;
      sourceCaption: string | null;
      sourceDescription: string | null;
      sourceTranscript: string | null;
    }>
  ) =>
    apiRequest<{ reel: Reel }>(`/api/reels/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/reels/${id}`, {
      method: "DELETE",
    }),
  toggleWatched: (id: string, watched: boolean) =>
    apiRequest<{ reel: Reel }>(`/api/reels/${id}/watched`, {
      method: "PATCH",
      body: JSON.stringify({ watched }),
    }),
  assignTags: (id: string, tagIds: string[]) =>
    apiRequest<{ personalTags: PersonalTag[] }>(`/api/reels/${id}/personal-tags`, {
      method: "POST",
      body: JSON.stringify({ tagIds }),
    }),
  removeTag: (id: string, tagId: string) =>
    apiRequest<{ removed: boolean }>(`/api/reels/${id}/personal-tags/${tagId}`, {
      method: "DELETE",
    }),
};

export const aiService = {
  analyze: (data: {
    reelId: string;
    sourceCaption?: string | null;
    sourceDescription?: string | null;
    sourceTranscript?: string | null;
    personalNotes?: string | null;
  }) =>
    apiRequest<{ reel: Reel }>("/api/ai/analyze", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  retry: (reelId: string) =>
    apiRequest<{ reel: Reel }>(`/api/ai/retry/${reelId}`, {
      method: "POST",
    }),
};

export const reviewService = {
  list: () => apiRequest<{ reels: Reel[] }>("/api/review"),
  approve: (
    id: string,
    data: {
      title: string;
      description?: string | null;
      aiSummary?: string | null;
      keyTakeaways: string[];
      categoryId?: string | null;
      priority: ReelPriority;
      personalNotes?: string | null;
      personalTagIds?: string[];
    }
  ) =>
    apiRequest<{ reel: Reel }>(`/api/reels/${id}/approve`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  reject: (id: string) =>
    apiRequest<{ reel: Reel }>(`/api/reels/${id}/reject`, {
      method: "POST",
    }),
};

export const categoriesService = {
  list: () => apiRequest<{ categories: Category[] }>("/api/categories"),
  create: (data: {
    name: string;
    description?: string | null;
    icon?: string;
    parentId?: string | null;
  }) =>
    apiRequest<{ category: Category }>("/api/categories", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (
    id: string,
    data: Partial<{
      name: string;
      description: string | null;
      icon: string;
      parentId: string | null;
    }>
  ) =>
    apiRequest<{ category: Category }>(`/api/categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/categories/${id}`, {
      method: "DELETE",
    }),
};

export const personalTagsService = {
  list: () => apiRequest<{ personalTags: PersonalTag[] }>("/api/personal-tags"),
  create: (data: { name: string; color?: string | null }) =>
    apiRequest<{ personalTag: PersonalTag }>("/api/personal-tags", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: { name?: string; color?: string | null }) =>
    apiRequest<{ personalTag: PersonalTag }>(`/api/personal-tags/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/personal-tags/${id}`, {
      method: "DELETE",
    }),
};

export const historyService = {
  get: () => apiRequest<HistoryData>("/api/history"),
};
