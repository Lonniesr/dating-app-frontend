
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { adminMemberReportsService } from "../services/adminMemberReportsService";

import type {
  MemberReport,
  ReportMember,
  ReportStatus,
  ReportCounts,
} from "../services/adminMemberReportsService";

const STATUSES: ReportStatus[] = [
  "pending",
  "investigating",
  "resolved",
  "dismissed",
];

const STATUS_COLORS: Record<ReportStatus, string> = {
  pending: "#f59e0b",
  investigating: "#60a5fa",
  resolved: "#22c55e",
  dismissed: "#a1a1aa",
};

function memberName(member: ReportMember | null) {
  return (
    member?.name ||
    member?.username ||
    member?.email ||
    "Unavailable member"
  );
}

function formatDate(value: string | null) {
  if (!value) return "Not yet reviewed";

  return new Date(value).toLocaleString();
}

function statusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function AdminMemberReportsPage() {
  const [reports, setReports] = useState<MemberReport[]>([]);
  const [counts, setCounts] = useState<ReportCounts | null>(null);

  const [filter, setFilter] = useState<ReportStatus | "all">("all");

  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedReport, setSelectedReport] =
    useState<MemberReport | null>(null);

  const [editStatus, setEditStatus] =
    useState<ReportStatus>("pending");

  const [adminNotes, setAdminNotes] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  /* =========================
     LOAD REPORTS
  ========================= */

  useEffect(() => {
    let cancelled = false;

    async function loadReports() {
      setLoading(true);
      setError("");

      try {
        const [result, reportCounts] = await Promise.all([
          adminMemberReportsService.getReports(
            filter,
            page,
            20
          ),
          adminMemberReportsService.getCounts(),
        ]);

        if (cancelled) return;

        setReports(result.reports);
        setPages(Math.max(1, result.pages));
        setTotal(result.total);
        setCounts(reportCounts);

        if (page > Math.max(1, result.pages)) {
          setPage(Math.max(1, result.pages));
        }
      } catch (err) {
        console.error("Failed to load member reports:", err);

        if (!cancelled) {
          setError("Unable to load member reports. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadReports();

    return () => {
      cancelled = true;
    };
  }, [filter, page, refreshKey]);

  /* =========================
     FILTER REPORTS
  ========================= */

  function changeFilter(value: ReportStatus | "all") {
    setFilter(value);
    setPage(1);
    setSuccess("");
  }

  /* =========================
     OPEN REPORT
  ========================= */

  function openReport(report: MemberReport) {
    setSelectedReport(report);
    setEditStatus(report.status);
    setAdminNotes(report.adminNotes || "");
    setSuccess("");
    setError("");
  }

  /* =========================
     CLOSE REPORT
  ========================= */

  function closeReport() {
    if (saving) return;

    setSelectedReport(null);
    setAdminNotes("");
    setError("");
  }

  /* =========================
     SAVE REPORT
  ========================= */

  async function saveReport() {
    if (!selectedReport || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updatedReport =
        await adminMemberReportsService.updateReport(
          selectedReport.id,
          {
            status: editStatus,
            adminNotes: adminNotes.trim() || null,
          }
        );

      setSelectedReport(updatedReport);
      setEditStatus(updatedReport.status);
      setAdminNotes(updatedReport.adminNotes || "");

      setSuccess("Report updated successfully.");
      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      console.error("Failed to update report:", err);

      setError(
        "Unable to confirm the report update. Refresh before retrying."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fade-in">
      {/* PAGE HEADER */}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        <div>
          <h1 className="admin-gold-shimmer">
            Member Reports
          </h1>

          <p style={{ opacity: 0.65, marginTop: "0.5rem" }}>
            Community safety and moderation
          </p>
        </div>

        <button
          className="btn-gold"
          disabled={loading || saving}
          onClick={() =>
            setRefreshKey((previous) => previous + 1)
          }
        >
          Refresh Reports
        </button>
      </div>

      {/* STATUS COUNTERS */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        {STATUSES.map((status) => (
          <button
            key={status}
            className="glass-panel"
            disabled={saving}
            onClick={() => changeFilter(status)}
            style={{
              padding: "1.5rem",
              textAlign: "left",
              cursor: "pointer",
              color: STATUS_COLORS[status],
              border:
                filter === status
                  ? `1px solid ${STATUS_COLORS[status]}`
                  : undefined,
            }}
          >
            <div style={{ fontSize: "0.9rem" }}>
              {statusLabel(status)}
            </div>

            <div
              style={{
                fontSize: "2rem",
                fontWeight: 700,
                marginTop: "0.5rem",
              }}
            >
              {counts?.[status] ?? "—"}
            </div>
          </button>
        ))}
      </div>

      {/* REPORTS TABLE */}

      <div
        className="glass-panel"
        style={{ padding: "1.5rem" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.5rem",
          }}
        >
          <h2 className="h2">
            Submitted Reports ({total})
          </h2>

          <select
            className="select"
            value={filter}
            disabled={saving}
            onChange={(e) =>
              changeFilter(
                e.target.value as ReportStatus | "all"
              )
            }
          >
            <option value="all">All statuses</option>

            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        {error && !selectedReport && (
          <p style={{ color: "#f87171", marginBottom: "1rem" }}>
            {error}
          </p>
        )}

        {loading ? (
          <p>Loading reports...</p>
        ) : reports.length === 0 ? (
          <div
            style={{
              padding: "3rem 1rem",
              textAlign: "center",
              opacity: 0.65,
            }}
          >
            {error
              ? "Reports could not be loaded."
              : "No member reports found."}
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              className="table"
              style={{ width: "100%", minWidth: "750px" }}
            >
              <thead>
                <tr>
                  <th>Reported Member</th>
                  <th>Reported By</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td>{memberName(report.reported)}</td>

                    <td>{memberName(report.reporter)}</td>

                    <td>{report.reason}</td>

                    <td>
                      <span
                        style={{
                          color: STATUS_COLORS[report.status],
                          fontWeight: 600,
                        }}
                      >
                        {statusLabel(report.status)}
                      </span>
                    </td>

                    <td>
                      {formatDate(report.createdAt)}
                    </td>

                    <td>
                      <button
                        className="btn-gold"
                        onClick={() => openReport(report)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}

        {pages > 1 && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "1rem",
              marginTop: "1.5rem",
            }}
          >
            <button
              className="btn-gold"
              disabled={page <= 1 || loading}
              onClick={() => setPage((previous) => previous - 1)}
            >
              Previous
            </button>

            <span>
              Page {page} of {pages}
            </span>

            <button
              className="btn-gold"
              disabled={page >= pages || loading}
              onClick={() => setPage((previous) => previous + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* REPORT REVIEW MODAL */}

      {selectedReport && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "rgba(0, 0, 0, 0.8)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "1rem",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Review member report"
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "720px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "2rem",
              background: "#18181b",
              color: "#f4f4f5",
              borderRadius: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "1rem",
                marginBottom: "1.5rem",
              }}
            >
              <h2 className="admin-gold-shimmer">
                Review Member Report
              </h2>

              <button
                disabled={saving}
                onClick={closeReport}
                aria-label="Close report"
                style={{
                  fontSize: "1.5rem",
                  background: "transparent",
                  border: "none",
                  color: "inherit",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            {/* REPORTED MEMBER */}

            <div style={{ marginBottom: "1.5rem" }}>
              <p style={{ opacity: 0.65 }}>
                Reported Member
              </p>

              <h3 style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                {memberName(selectedReport.reported)}
              </h3>

              <p>{selectedReport.reported?.email}</p>

              {selectedReport.reported && (
                <Link
                  to={`/admin/users/${selectedReport.reportedId}`}
                  style={{ color: "#d4af37" }}
                >
                  View Member Profile
                </Link>
              )}

              {selectedReport.reported?.banned && (
                <p style={{ color: "#f87171" }}>
                  Account is currently banned.
                </p>
              )}

              {selectedReport.reported?.shadowBanned && (
                <p style={{ color: "#f59e0b" }}>
                  Account is currently shadow banned.
                </p>
              )}
            </div>

            {/* REPORTING MEMBER */}

            <div style={{ marginBottom: "1.5rem" }}>
              <p style={{ opacity: 0.65 }}>
                Report Submitted By
              </p>

              <h3 style={{ fontWeight: 700 }}>
                {memberName(selectedReport.reporter)}
              </h3>

              <p>{selectedReport.reporter?.email}</p>

              {selectedReport.reporter && (
                <Link
                  to={`/admin/users/${selectedReport.reporterId}`}
                  style={{ color: "#d4af37" }}
                >
                  View Reporter Profile
                </Link>
              )}
            </div>

            {/* COMPLAINT DETAILS */}

            <div
              style={{
                padding: "1rem",
                borderRadius: "10px",
                background: "rgba(255,255,255,0.05)",
                marginBottom: "1.5rem",
                overflowWrap: "anywhere",
              }}
            >
              <p style={{ opacity: 0.65 }}>
                Reason
              </p>

              <strong>{selectedReport.reason}</strong>

              <p
                style={{
                  opacity: 0.65,
                  marginTop: "1rem",
                }}
              >
                Description
              </p>

              <p style={{ whiteSpace: "pre-wrap" }}>
                {selectedReport.description ||
                  "No additional description provided."}
              </p>

              <p
                style={{
                  opacity: 0.65,
                  marginTop: "1rem",
                  fontSize: "0.85rem",
                }}
              >
                Submitted: {formatDate(selectedReport.createdAt)}
              </p>
            </div>

            {/* REPORT STATUS */}

            <label
              htmlFor="report-status"
              style={{
                display: "block",
                marginBottom: "0.5rem",
                fontWeight: 600,
              }}
            >
              Report Status
            </label>

            <select
              id="report-status"
              className="select"
              value={editStatus}
              disabled={saving}
              onChange={(e) =>
                setEditStatus(e.target.value as ReportStatus)
              }
              style={{
                width: "100%",
                marginBottom: "1.5rem",
              }}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>

            {/* PRIVATE ADMIN NOTES */}

            <label
              htmlFor="admin-report-notes"
              style={{
                display: "block",
                fontWeight: 600,
                marginBottom: "0.5rem",
              }}
            >
              Private Administrative Notes
            </label>

            <textarea
              id="admin-report-notes"
              className="input"
              value={adminNotes}
              disabled={saving}
              maxLength={5000}
              rows={6}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Record investigation findings and any action taken..."
              style={{
                width: "100%",
                minHeight: "130px",
                resize: "vertical",
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "1rem",
                fontSize: "0.8rem",
                opacity: 0.65,
                marginTop: "0.5rem",
              }}
            >
              <span>Visible to administrators only.</span>
              <span>{adminNotes.length}/5000</span>
            </div>

            {/* REVIEW HISTORY */}

            <div
              style={{
                marginTop: "1.5rem",
                paddingTop: "1rem",
                borderTop: "1px solid rgba(255,255,255,0.1)",
                fontSize: "0.85rem",
                opacity: 0.75,
              }}
            >
              <p>
                Last reviewed by:{" "}
                {selectedReport.reviewedBy
                  ? memberName(selectedReport.reviewer)
                  : "Not yet reviewed"}
              </p>

              <p>
                Last review:{" "}
                {formatDate(selectedReport.reviewedAt)}
              </p>
            </div>

            {error && (
              <p
                role="alert"
                style={{
                  color: "#f87171",
                  marginTop: "1rem",
                }}
              >
                {error}
              </p>
            )}

            {success && (
              <p
                role="status"
                style={{
                  color: "#22c55e",
                  marginTop: "1rem",
                }}
              >
                {success}
              </p>
            )}

            {/* ACTION BUTTONS */}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "1rem",
                marginTop: "1.5rem",
              }}
            >
              <button
                className="btn-gold"
                disabled={saving}
                onClick={closeReport}
              >
                Close
              </button>

              <button
                className="btn-gold"
                disabled={saving}
                onClick={saveReport}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
