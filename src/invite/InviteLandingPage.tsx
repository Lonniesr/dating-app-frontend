
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

interface InviteData {
  valid?: boolean;
  premium?: boolean;
  revoked?: boolean;
  redirectToInviter?: boolean;
  invitedById?: string | null;
  invitedBy?: {
    username?: string;
    email?: string;
  };
  expiresAt?: string | null;
}

interface InviteError {
  message?: string;
  reason?: string;
}

export default function InviteLandingPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<InviteData | null>(null);
  const [error, setError] = useState<InviteError | null>(null);

  /* =========================
     VALIDATE INVITATION
  ========================= */

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setInvite(null);
    setError(null);

    const fetchInvite = async () => {
      try {
        localStorage.removeItem("lynqInviteData");

        if (!code) {
          setError({
            reason: "not_found",
            message: "This invite does not exist.",
          });
          return;
        }

        const res = await fetch(
          `${import.meta.env.VITE_API_URL}/api/invite/${encodeURIComponent(code)}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );

        const data = await res.json();

        if (controller.signal.aborted) return;

        if (!res.ok || data.valid === false || data.revoked === true) {
          setError({
            reason: data.revoked === true
              ? "revoked"
              : data.reason,
            message: data.message,
          });

          return;
        }

        localStorage.setItem(
          "lynqInviteData",
          JSON.stringify({
            redirectToInviter:
              data.redirectToInviter ?? false,
            invitedById:
              data.invitedById ?? null,
          })
        );

        setInvite(data);

      } catch {
        if (!controller.signal.aborted) {
          setError({
            message: "Unable to validate invitation. Please try again.",
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchInvite();

    return () => {
      controller.abort();
    };
  }, [code]);

  /* =========================
     ERROR MESSAGES
  ========================= */

  function getErrorMessage(error: InviteError) {
    switch (error.reason) {
      case "revoked":
        return "This invitation is no longer active.";

      case "expired":
        return "This invite has expired.";

      case "used":
        return "This invite has already been used.";

      case "not_found":
        return "This invite does not exist.";

      case "invite_unavailable":
        return "This invitation is no longer available.";

      case "max_uses":
      case "limit_reached":
        return "This invitation has reached its signup limit.";

      default:
        return error.message || "Something went wrong.";
    }
  }

  /* =========================
     ACCEPT INVITATION
  ========================= */

  const goToSignup = () => {
    if (
      loading ||
      error ||
      !invite ||
      !code ||
      invite.revoked ||
      invite.valid === false
    ) {
      return;
    }

    navigate(`/signup?invite=${encodeURIComponent(code)}`);
  };

  /* =========================
     LOADING STATE
  ========================= */

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white">
        <div className="animate-pulse text-white/60 tracking-wide">
          Validating invite...
        </div>
      </div>
    );
  }

  /* =========================
     ERROR STATE
  ========================= */

  if (error || !invite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white px-6">
        <div className="bg-[#111] p-10 rounded-3xl border border-red-500/20 max-w-md w-full text-center space-y-6">

          <h1 className="text-3xl font-bold text-red-400">
            {error?.reason === "revoked"
              ? "Invitation Unavailable"
              : "Invite Issue"}
          </h1>

          <p className="text-red-300">
            {getErrorMessage(error ?? {})}
          </p>

          {error?.reason === "revoked" && (
            <p className="text-sm text-white/50 leading-relaxed">
              Please request a new invitation from a LynQ member
              to join our community.
            </p>
          )}

          <button
            onClick={() => navigate("/")}
            className="w-full py-3 bg-white/10 hover:bg-white/20 transition rounded-xl"
          >
            Return Home
          </button>

        </div>
      </div>
    );
  }

  /* =========================
     SUCCESS STATE
  ========================= */

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-black via-[#0d0d0f] to-black text-white px-6">
      <div className="bg-[#111] p-10 rounded-3xl shadow-2xl border border-white/10 max-w-md w-full text-center space-y-6">

        {/* Brand */}
        <h1 className="text-3xl font-bold">
          Welcome to <span className="text-yellow-400">LynQ</span>
        </h1>

        <div className="text-xs uppercase tracking-widest text-white/50">
          Private &bull; Invite Only
        </div>

        {/* Premium Badge */}
        {invite.premium && (
          <div className="inline-block bg-yellow-500/20 text-yellow-400 px-4 py-1 rounded-full text-xs font-semibold">
            Premium Access ✨
          </div>
        )}

        {/* Description */}
        <p className="text-white/70 text-sm leading-relaxed">
          You've been invited to join a totally free, organically growing
          community built around real connections — not algorithms.
          Every invite expands the network.
        </p>

        {/* Inviter */}
        {invite.invitedBy && (
          <p className="text-white/60 text-sm">
            Invited by{" "}
            <span className="text-white font-semibold">
              {invite.invitedBy.username || invite.invitedBy.email}
            </span>
          </p>
        )}

        {/* Expiration */}
        {invite.expiresAt && (
          <p className="text-white/40 text-xs">
            Expires {new Date(invite.expiresAt).toLocaleDateString()}
          </p>
        )}

        {/* CTA */}
        <button
          onClick={goToSignup}
          className="w-full py-3 bg-yellow-500 hover:bg-yellow-400 transition rounded-xl font-semibold text-black text-lg shadow-lg"
        >
          Accept Invite
        </button>

        <button
          onClick={() => navigate("/")}
          className="w-full py-2 bg-white/5 hover:bg-white/10 transition rounded-xl text-sm"
        >
          Return Home
        </button>

      </div>
    </div>
  );
}
