
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useUserAuth } from "../user/context/UserAuthContext";

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useUserAuth();

  const params = new URLSearchParams(location.search);
  const inviteCode = params.get("invite");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [inviteUnavailable, setInviteUnavailable] = useState(false);

  /* =========================
     INVITATION CHECK
  ========================= */

  useEffect(() => {
    setInviteUnavailable(false);
    setError(null);

    if (!inviteCode) {
      setError("Missing invite code.");
      setInviteUnavailable(true);
    }
  }, [inviteCode]);

  /* =========================
     SIGNUP
  ========================= */

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading || inviteUnavailable) return;

    setError(null);

    if (!inviteCode) {
      setError("Invalid invite.");
      setInviteUnavailable(true);
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/signup`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            email,
            password,
            invite: inviteCode,
          }),
        }
      );

      const data = await res.json();

      /* =========================
         INVITATION ERRORS
      ========================= */

      if (!res.ok || data.success === false) {
        switch (data.reason) {
          case "revoked":
            setError(
              "This invitation is no longer active. Please request a new invitation."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          case "expired":
            setError(
              "This invitation has expired. Please request a new invitation."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          case "used":
            setError(
              "This invitation has already been used. Please request a new invitation."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          case "not_found":
            setError(
              "This invitation does not exist."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          case "max_uses":
          case "limit_reached":
            setError(
              "This invitation has reached its signup limit. Please request a new invitation."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          case "invite_unavailable":
            setError(
              "This invitation is no longer available. Please request a new invitation."
            );
            setInviteUnavailable(true);
            localStorage.removeItem("lynqInviteData");
            break;

          default:
            setError(
              data.message ||
              data.reason ||
              "Signup failed."
            );
        }

        return;
      }

      /* =========================
         AUTHENTICATE NEW MEMBER
      ========================= */

      const user = await refreshUser();

      if (!user) {
        setError("Authentication failed after signup.");
        return;
      }

      navigate("/invite/onboarding", {
        replace: true,
      });

    } catch {
      setError("Server error. Please try again.");

    } finally {
      setLoading(false);
    }
  };

  /* =========================
     SIGNUP INTERFACE
  ========================= */

  return (
    <div className="flex items-center justify-center min-h-screen bg-black text-white px-6 py-8">
      <div className="bg-[#111] p-8 rounded-2xl shadow-xl border border-white/10 max-w-md w-full">

        <h1 className="text-3xl font-bold mb-6 text-center">
          {inviteUnavailable
            ? "Invitation Unavailable"
            : "Create Your Account"}
        </h1>

        {inviteCode && !inviteUnavailable && (
          <p className="text-center text-white/60 mb-4">
            Signing up with invite:{" "}
            <span className="text-yellow-400 font-semibold">
              {inviteCode}
            </span>
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="bg-red-500/20 text-red-400 p-3 rounded-lg mb-4 text-center"
          >
            {error}
          </div>
        )}

        {/* UNAVAILABLE INVITATION */}

        {inviteUnavailable ? (
          <div className="space-y-4">

            <p className="text-center text-white/50 text-sm leading-relaxed">
              LynQ is an exclusive, invite-only dating community.
              Please request a valid invitation from a LynQ member
              to create your free account.
            </p>

            <button
              type="button"
              onClick={() => navigate("/", { replace: true })}
              className="w-full py-3 bg-white/10 hover:bg-white/20 transition rounded-xl"
            >
              Return Home
            </button>

          </div>
        ) : (

          /* REGISTRATION FORM */

          <form onSubmit={handleSignup} className="space-y-4">

            <input
              type="email"
              placeholder="Email"
              className="w-full p-3 rounded-lg bg-white/10 text-white outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
              required
            />

            <input
              type="password"
              placeholder="Password"
              className="w-full p-3 rounded-lg bg-white/10 text-white outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
              required
            />

            <input
              type="password"
              placeholder="Confirm Password"
              className="w-full p-3 rounded-lg bg-white/10 text-white outline-none"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              disabled={loading}
              required
            />

            <button
              type="submit"
              disabled={loading || !inviteCode}
              className="w-full py-3 bg-yellow-500 text-black rounded-lg font-semibold text-lg disabled:opacity-50"
            >
              {loading ? "Creating account..." : "Sign Up"}
            </button>

          </form>
        )}
      </div>
    </div>
  );
}
