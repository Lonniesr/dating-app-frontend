
import { useState, useEffect } from "react";
import apiClient from "../../services/apiClient";
import toast from "react-hot-toast";

const REPORT_REASONS = [
  "Fake profile or impersonation",
  "Harassment or abusive behavior",
  "Scam or solicitation",
  "Inappropriate content",
  "Suspected underage member",
  "Other",
];

type ReportUserModalProps = {
  open: boolean;
  targetId: string;
  memberName?: string;
  onClose: () => void;
};

export default function ReportUserModal({
  open,
  targetId,
  memberName,
  onClose,
}: ReportUserModalProps) {
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReason("");
    setDescription("");
    setError("");
  }, [open, targetId]);

  if (!open) return null;

  async function submitReport() {
    if (submitting) return;

    if (!targetId || !reason) {
      setError("Please select a reason for your report.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await apiClient.post("/api/report", {
        targetId,
        reason,
        description: description.trim() || null,
      });

      toast.success(
        "Your report has been submitted to the LynQ Team."
      );

      onClose();
    } catch (err: any) {
      if (
        err.response?.data?.code ===
        "REPORT_ALREADY_SUBMITTED"
      ) {
        setError(
          "You have already submitted this report recently."
        );
        return;
      }

      setError(
        err.response?.data?.error ||
          "Unable to submit your report. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-user-title"
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-6 text-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}

        <div className="flex items-center justify-between mb-4">
          <h2
            id="report-user-title"
            className="text-xl font-bold"
          >
            Report Member
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report"
            className="text-white/60 text-2xl hover:text-white disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-white/70 mb-5">
          Why are you reporting{" "}
          <span className="font-semibold text-white">
            {memberName || "this member"}
          </span>
          ?
        </p>

        {/* REPORT REASONS */}

        <div className="space-y-2">
          {REPORT_REASONS.map((item) => (
            <label
              key={item}
              className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
                reason === item
                  ? "border-pink-500 bg-pink-500/10"
                  : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <input
                type="radio"
                name="reportReason"
                value={item}
                checked={reason === item}
                disabled={submitting}
                onChange={() => {
                  setReason(item);
                  setError("");
                }}
                className="accent-pink-500"
              />

              <span className="text-sm">{item}</span>
            </label>
          ))}
        </div>

        {/* ADDITIONAL DETAILS */}

        <div className="mt-5">
          <label
            htmlFor="report-description"
            className="block text-sm font-medium mb-2"
          >
            Additional details (optional)
          </label>

          <textarea
            id="report-description"
            value={description}
            onChange={(e) =>
              setDescription(e.target.value)
            }
            maxLength={1000}
            disabled={submitting}
            rows={4}
            placeholder="Tell us more about what happened..."
            className="w-full resize-none rounded-xl border border-white/10 bg-black/40 p-3 text-sm text-white outline-none focus:border-pink-500"
          />

          <div className="text-right text-xs text-white/40 mt-1">
            {description.length}/1000
          </div>
        </div>

        {/* PRIVACY NOTICE */}

        <div className="mt-4 rounded-xl bg-white/5 p-3">
          <p className="text-xs text-white/60 leading-relaxed">
            Your report will be reviewed by the LynQ Team.
            The reported member will not be notified of
            your identity through this reporting feature.
            Reporting a member does not automatically
            block them.
          </p>
        </div>

        {/* ERROR */}

        {error && (
          <p
            role="alert"
            className="mt-4 text-sm text-red-400"
          >
            {error}
          </p>
        )}

        {/* ACTION BUTTONS */}

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 rounded-xl bg-white/10 py-3 text-sm font-medium hover:bg-white/20 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={submitReport}
            disabled={!reason || submitting || !targetId}
            className="flex-1 rounded-xl bg-pink-500 py-3 text-sm font-semibold hover:bg-pink-600 disabled:opacity-50"
          >
            {submitting
              ? "Submitting..."
              : "Submit Report"}
          </button>
        </div>
      </div>
    </div>
  );
}
