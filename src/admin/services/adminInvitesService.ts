
import api from "../../services/apiClient";

export interface Invite {
  id: number;
  code: string;
  email?: string | null;
  premium: boolean;
  createdAt: string;
  expiresAt?: string | null;
  used: boolean;
  inviteUrl: string;

  // Personal invite fields
  invitedById?: string | null;
  redirectToInviter?: boolean;

  // Usage limits and analytics
  maxUses?: number | null;
  usedCount?: number;
  scanCount?: number;
  signupCount?: number;
}

export interface CreateInvitePayload {
  email?: string;
  expiresAt?: string;
  premium?: boolean;
  assignedUserId?: string;
  redirectToInviter?: boolean;
  maxUses?: number | null;
}

export const adminInvitesService = {
  async list() {
    const res = await api.get("/api/admin/invites");
    return res.data.invites as Invite[];
  },

  async create(payload: CreateInvitePayload) {
    const res = await api.post("/api/admin/invites", payload);
    return res.data as Invite;
  },
};
