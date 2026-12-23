
import apiClient from "../../services/apiClient";

const BASE = "/api/admin/member-reports";

export type ReportStatus =
  | "pending"
  | "investigating"
  | "resolved"
  | "dismissed";

export interface ReportMember {
  id: string;
  name: string | null;
  username: string | null;
  email: string;
  verified: boolean;
  banned: boolean;
  shadowBanned: boolean;
  role: string;
}

export interface MemberReport {
  id: string;
  reporterId: string;
  reportedId: string;
  reason: string;
  description: string | null;
  status: ReportStatus;
  adminNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;

  reporter: ReportMember | null;
  reported: ReportMember | null;
  reviewer: ReportMember | null;
}

export interface ReportListResponse {
  reports: MemberReport[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ReportCounts {
  pending: number;
  investigating: number;
  resolved: number;
  dismissed: number;
  total: number;
  active: number;
}

export interface ReportUpdate {
  status?: ReportStatus;
  adminNotes?: string | null;
}

export const adminMemberReportsService = {
  async getReports(
    status: ReportStatus | "all" = "all",
    page = 1,
    limit = 20
  ): Promise<ReportListResponse> {
    const res = await apiClient.get(BASE, {
      params: {
        status,
        page,
        limit,
      },
    });

    return res.data;
  },

  async getCounts(): Promise<ReportCounts> {
    const res = await apiClient.get(`${BASE}/count`);

    return res.data;
  },

  async getReport(id: string): Promise<MemberReport> {
    const res = await apiClient.get(
      `${BASE}/${encodeURIComponent(id)}`
    );

    return res.data;
  },

  async updateReport(
    id: string,
    updates: ReportUpdate
  ): Promise<MemberReport> {
    await apiClient.patch(
      `${BASE}/${encodeURIComponent(id)}`,
      updates
    );

    return this.getReport(id);
  },
};
