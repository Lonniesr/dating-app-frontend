
import apiClient from "../../services/apiClient";

export interface UserInviteUser {
  id: string;
  name: string | null;
  email?: string;
}

export interface UserInvite {
  id: string;
  code: string;
  used: boolean;
  usedAt: string | null;
  createdAt?: string;
  expiresAt?: string | null;

  invitedById?: string | null;
  usedById?: string | null;
  usedBy?: UserInviteUser | null;

  inviteLink: string;

  // Premium and Personal Invite fields
  premium?: boolean;
  redirectToInviter?: boolean;

  // Revocation status
  revoked?: boolean;

  // Usage limits
  maxUses?: number | null;
  usedCount?: number;

  // Invitation analytics
  scanCount?: number;
  signupCount?: number;
}

export interface UserInviteStats {
  sent: number;
  joined: number;
  scans?: number;
}

export interface CreateUserInvitePayload {
  redirectToInviter?: boolean;
  expiresInDays?: number;
}

const BASE = "/api/invite";

/* =========================
   NORMALIZE INVITE RESPONSE
========================= */

function normalizeInvite(data: any): UserInvite {
  return {
    id: String(data.id),
    code: data.code,
    inviteLink: data.inviteLink,

    used: data.used ?? false,
    usedAt: data.usedAt ?? null,

    createdAt: data.createdAt,
    expiresAt: data.expiresAt ?? null,

    invitedById: data.invitedById ?? null,
    usedById: data.usedById ?? null,
    usedBy: data.usedBy ?? null,

    premium: data.premium ?? false,
    redirectToInviter: data.redirectToInviter ?? false,

    revoked: data.revoked === true,

    maxUses:
      data.maxUses === undefined
        ? data.premium
          ? undefined
          : 1
        : data.maxUses,

    usedCount:
      data.usedCount ?? (data.used ? 1 : 0),

    scanCount: data.scanCount ?? 0,

    signupCount:
      data.signupCount ?? (data.used ? 1 : 0),
  };
}

/* =========================
   USER INVITATION SERVICE
========================= */

export const userInvitesService = {

  /* =========================
     GET MEMBER INVITATIONS
  ========================= */

  async list(): Promise<UserInvite[]> {
    const res = await apiClient.get(BASE);

    if (!Array.isArray(res.data.invites)) {
      throw new Error(
        "Invalid invitation list response."
      );
    }

    return res.data.invites
      .map(normalizeInvite)
      .filter((invite: UserInvite) => !invite.revoked);
  },

  /* =========================
     CREATE SINGLE-USE INVITE
  ========================= */

  async create(
    data?: CreateUserInvitePayload
  ): Promise<UserInvite> {
    const res = await apiClient.post(BASE, data);

    return normalizeInvite(res.data);
  },

  /* =========================
     GET INVITATION STATISTICS
  ========================= */

  async stats(): Promise<UserInviteStats> {
    const res = await apiClient.get(`${BASE}/stats`);

    return {
      sent: res.data.sent ?? 0,
      joined: res.data.joined ?? 0,
      scans: res.data.scans ?? 0,
    };
  },

  /* =========================
     LEGACY MARK USED METHOD
  ========================= */

  async markUsed(
    inviteId: string,
    userId: string
  ): Promise<UserInvite> {
    const res = await apiClient.post(
      `${BASE}/mark-used`,
      {
        inviteId,
        userId,
      }
    );

    return normalizeInvite(res.data);
  },
};
