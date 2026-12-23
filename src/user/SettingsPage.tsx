import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useUserAuth } from "../user/context/UserAuthContext";
import apiClient from "../services/apiClient";
import DeleteAccountSection from "../user/settings/DeleteAccountSection";

export default function SettingsPage() {
  const navigate = useNavigate();
  const { authUser } = useUserAuth();

  const [messageNotifications, setMessageNotifications] = useState(false);
  const [matchNotifications, setMatchNotifications] = useState(false);
  const [marketingNotifications, setMarketingNotifications] = useState(false);
  const [ghostMode, setGhostMode] = useState(false);
  const [savingGhostMode, setSavingGhostMode] = useState(false);
  const [ghostModeMessage, setGhostModeMessage] = useState("");
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  // BLOCKED MEMBERS
  const [blockedMembers, setBlockedMembers] = useState<
    {
      id: string;
      blockedId: string;
      createdAt: string;
      blocked: {
        id: string;
        username: string | null;
         name: string | null;
      };
    }[]
  >([]);

  const [blockedLoading, setBlockedLoading] = useState(true);
  const [blockedMessage, setBlockedMessage] = useState("");
  const [blockedError, setBlockedError] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);


    // KICK LIVE
  const [kickConnecting, setKickConnecting] = useState(false);
  const [kickDisconnecting, setKickDisconnecting] = useState(false);
  const [kickMessage, setKickMessage] = useState("");
  const [kickLoading, setKickLoading] = useState(true);

  const [kickStatus, setKickStatus] = useState<{
    connected: boolean;
    eligible: boolean;
    channelSlug: string | null;
    isLive: boolean;
  } | null>(null);

  const loadKickStatus = async () => {
    try {
      setKickLoading(true);

      const response = await apiClient.get("/api/kick/status");

      setKickStatus(response.data);
    } catch {
      setKickStatus(null);
      console.error("Failed to load Kick status");
    } finally {
      setKickLoading(false);
    }
  };

  useEffect(() => {
  if (!authUser) return;

  void loadKickStatus();

  const interval = window.setInterval(async () => {
    try {
      const response = await apiClient.get("/api/kick/status");
      setKickStatus(response.data);
    } catch {
      console.error("Failed to refresh Kick status");
    }
  }, 30000);

  return () => window.clearInterval(interval);
}, [authUser]);

  useEffect(() => {
    if (!authUser) return;

    const prefs = authUser.preferences || {};

    setMessageNotifications(prefs.messageNotifications ?? true);
    setMatchNotifications(prefs.matchNotifications ?? true);
    setMarketingNotifications(prefs.marketingNotifications ?? false);

    const loadGhostMode = async () => {
      try {
        const response = await apiClient.get("/api/profile");
        setGhostMode(Boolean(response.data?.ghostMode));
      } catch (err) {
        console.error("Failed to load Ghost Mode", err);
        setGhostMode(Boolean((authUser as any).ghostMode));
      } finally {
        setLoading(false);
      }
    };

    loadGhostMode();
  }, [authUser]);


  // LOAD BLOCKED MEMBERS
  const loadBlockedMembers = async () => {
    setBlockedLoading(true);
    setBlockedError(false);
    setBlockedMessage("");

    try {
      const response = await apiClient.get("/api/block");

      setBlockedMembers(response.data);
    } catch (err) {
      console.error("Failed to load blocked members", err);
      setBlockedError(true);
      setBlockedMessage("Could not load blocked members.");
    } finally {
      setBlockedLoading(false);
    }
  };

  useEffect(() => {
    if (!authUser) return;

    void loadBlockedMembers();
  }, [authUser]);

  // UNBLOCK MEMBER
  const unblockMember = async (
    targetId: string,
    username: string | null
  ) => {
    if (unblockingId) return;

    const memberName = username || "this member";

    const confirmed = window.confirm(
      `Are you sure you want to unblock ${memberName}?`
    );

    if (!confirmed) return;

    setUnblockingId(targetId);
    setBlockedMessage("");
    setBlockedError(false);

    try {
      await apiClient.delete(
        `/api/block/${encodeURIComponent(targetId)}`
      );

      setBlockedMembers((previous) =>
        previous.filter(
          (member) => member.blockedId !== targetId
        )
      );

      setBlockedMessage(
        `${memberName} has been unblocked.`
      );
    } catch (err) {
      console.error("Failed to unblock member", err);
      setBlockedError(true);
      setBlockedMessage(
        "Could not unblock this member. Please try again."
      );
    } finally {
      setUnblockingId(null);
    }
  };



  const handleLogout = async () => {
    try {
      await apiClient.post("/api/auth/logout");
      window.location.href = "/login";
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  const changePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage("Please complete all password fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage("New passwords do not match.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordMessage("Password must be at least 6 characters.");
      return;
    }

    try {
      await apiClient.post("/api/settings/password", {
        currentPassword,
        newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated successfully.");
    } catch (err: any) {
      console.error(err);
      setPasswordMessage(
        err?.response?.data?.error || "Password update failed."
      );
    }
  };

  const saveNotifications = async () => {
    try {
      setSavingNotifications(true);

      await apiClient.put("/api/settings/notifications", {
        messageNotifications,
        matchNotifications,
        marketingNotifications,
      });
    } catch (err) {
      console.error("Failed to update notifications", err);
    } finally {
      setSavingNotifications(false);
    }
  };

  const updateGhostMode = async (enabled: boolean) => {
    try {
      setSavingGhostMode(true);
      setGhostModeMessage("");

      await apiClient.put("/api/profile", {
        ghostMode: enabled,
      });

      setGhostMode(enabled);

      setGhostModeMessage(
        enabled
          ? "Ghost Mode is on. Your profile is hidden from other Discover users."
          : "Ghost Mode is off. Your profile can appear in Discover."
      );
    } catch (err: any) {
      console.error("Failed to update Ghost Mode", err);

      setGhostModeMessage(
        err?.response?.data?.error || "Could not update Ghost Mode."
      );
    } finally {
      setSavingGhostMode(false);
    }
  };

  useEffect(() => {
    if (!authUser) return;
    const url = new URL(window.location.href);
    const state = url.searchParams.get("kickState");
    if (!state) return;
    const browserSecret = sessionStorage.getItem("lynq_kick_browser");
    sessionStorage.removeItem("lynq_kick_browser");
    url.searchParams.delete("kickState");
    window.history.replaceState(window.history.state, "", url.toString());
    if (!browserSecret) {
      setKickMessage("Kick connection expired. Please try again.");
      return;
    }
    setKickConnecting(true);
    apiClient.post("/api/kick/finish", { state, browserSecret })
.then(async () => {
  setKickMessage("Kick account connected successfully.");
  await loadKickStatus();
})
    .catch(() => setKickMessage("Could not complete Kick connection. Please try again."))
      .finally(() => setKickConnecting(false));
  }, [authUser]);

  // CONNECT KICK
  const connectKick = async () => {
    try {
      setKickConnecting(true);
      setKickMessage("");

      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const browserSecret = btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      sessionStorage.setItem("lynq_kick_browser", browserSecret);
      const response = await apiClient.post("/api/kick/connect", {
        browserSecret,
        returnUrl: window.location.href,
      });
      const url = new URL(response.data.authorizationUrl);

      if (url.origin !== "https://dating-backend-clean.onrender.com" || url.pathname !== "/api/kick/start") {
        throw new Error("Invalid Kick authorization URL.");
      }

      window.location.assign(url.toString());
    } catch {
      setKickMessage("Could not connect Kick. Please try again.");
      setKickConnecting(false);
    }
  };

// DISCONNECT KICK
const disconnectKick = async () => {
  if (kickDisconnecting) return;

  const confirmed = window.confirm(
    "Are you sure you want to disconnect your Kick account from LynQ?"
  );

  if (!confirmed) return;

  try {
    setKickDisconnecting(true);
    setKickMessage("");

    const response = await apiClient.post(
      "/api/kick/disconnect"
    );

    setKickMessage(
      response.data?.message ||
      "Kick account disconnected successfully."
    );

    await loadKickStatus();

  } catch (err: any) {
    setKickMessage(
      err?.response?.data?.error ||
      "Could not disconnect Kick. Please try again."
    );

    await loadKickStatus();

  } finally {
    setKickDisconnecting(false);
  }
};

  if (loading) {
    return <div className="p-6 text-white">Loading settings…</div>;
  }

  return (
    <div className="p-6 text-white max-w-xl mx-auto pb-28">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      <div className="space-y-6">
        {/* ACCOUNT ACTIONS */}
        <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
          <h2 className="font-semibold">Account</h2>

          <button
            onClick={() => navigate("/user/edit-profile")}
            className="w-full py-3 bg-white/10 hover:bg-white/20 rounded-lg"
          >
            Edit Profile
          </button>

          {!authUser?.verified && (
            <button
              onClick={() => navigate("/user/verify-selfie")}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Get Verified
            </button>
          )}

                    {/* KICK LIVE */}
          <div className="border border-white/10 rounded-xl p-4 space-y-3">
            <h2 className="font-semibold">Kick Live</h2>

            <p className="text-sm text-white/70">
              Connect your Kick account to LynQ.
            </p>

            {kickLoading || kickConnecting || kickDisconnecting ? (
  <p className="text-sm text-white/60">
    {kickDisconnecting
      ? "Disconnecting from Kick..."
      : kickConnecting
        ? "Connecting to Kick..."
        : "Checking Kick connection..."}
  </p>
            ) : !kickStatus ? (
              <button
                onClick={loadKickStatus}
                className="w-full py-3 bg-white/10 hover:bg-white/20 rounded-lg"
              >
                Retry Connection Status
              </button>
            ) : kickStatus.connected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-green-500" />

                  <span className="text-green-400 font-semibold">
                    Kick Connected
                  </span>
                </div>

                <p className="text-sm text-white/80">
                  Channel: @{kickStatus.channelSlug}
                </p>

                {kickStatus.eligible ? (
                  kickStatus.isLive ? (
                    <div className="flex items-center gap-2 text-red-500 font-semibold">
                      <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                      LIVE NOW
                    </div>
                  ) : (
                    <p className="text-sm text-white/50">
                      Currently offline
                    </p>
                  )
                ) : (
                  <p className="text-sm text-yellow-400">
                    Live streaming access is restricted.
                  </p>
                )}

                                <button
                  onClick={loadKickStatus}
                  className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg"
                >
                  Refresh Status
                </button>

                <button
                  onClick={disconnectKick}
                  disabled={kickDisconnecting}
                  className="w-full py-2 bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50"
                >
                  {kickDisconnecting
                    ? "Disconnecting..."
                    : "Disconnect Kick"}
                </button>
              </div>
            ) : kickStatus.eligible ? (
              <button
                onClick={connectKick}
                disabled={kickConnecting}
                className="w-full py-3 bg-green-600 hover:bg-green-700 rounded-lg disabled:opacity-50"
              >
                Connect Kick
              </button>
            ) : (
              <p className="text-sm text-white/60">
                Kick Live is available to eligible verified members.
              </p>
            )}
          </div>

          {kickMessage && (
            <p className="text-sm text-white/70" role="status">
              {kickMessage}
            </p>
          )}
        </div>

        {/* GHOST MODE */}
        <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
          <div className="flex justify-between items-start gap-4">
            <div>
              <h2 className="font-semibold">Ghost Mode</h2>

              <p className="text-sm text-white/70 mt-1">
                Hide your profile from other people in Discover. People you swipe
                on or message can still see your profile.
              </p>
            </div>

            <label className="flex items-center gap-2 shrink-0">
              <span className="text-sm">{ghostMode ? "On" : "Off"}</span>

              <input
                type="checkbox"
                checked={ghostMode}
                disabled={!authUser?.verified || savingGhostMode}
                onChange={(e) => updateGhostMode(e.target.checked)}
                aria-label="Toggle Ghost Mode"
              />
            </label>
          </div>

          {!authUser?.verified && (
            <p className="text-sm text-white/70">
              Ghost Mode is available to verified members. Get verified to turn
              it on.
            </p>
          )}

          {ghostModeMessage && (
            <p className="text-sm text-white/80" role="status">
              {ghostModeMessage}
            </p>
          )}
        </div>


        {/* BLOCKED MEMBERS */}
        <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
          <h2 className="font-semibold">
            Blocked Members
          </h2>

          <p className="text-sm text-white/70">
            Manage the members you have blocked on LynQ.
          </p>

          {blockedLoading ? (
            <p className="text-sm text-white/60">
              Loading blocked members...
            </p>
          ) : blockedError && blockedMembers.length === 0 ? (
            <button
              type="button"
              onClick={loadBlockedMembers}
              className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg"
            >
              Retry
            </button>
          ) : blockedMembers.length === 0 ? (
            <p className="text-sm text-white/50">
              You have no blocked members.
            </p>
          ) : (
            <div className="space-y-3">
              {blockedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 bg-black/20 border border-white/10 rounded-lg p-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                     {member.blocked?.username?.trim() ||
                      member.blocked?.name?.trim() ||
                      "LynQ Member"} 
                    </p>

                    <p className="text-xs text-white/50 mt-1">
                      Blocked{" "}
                      {new Date(
                        member.createdAt
                      ).toLocaleDateString()}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={unblockingId !== null}
                    onClick={() =>
                      unblockMember(
                        member.blockedId,
                        member.blocked?.username || null
                      )
                    }
                    className="shrink-0 px-4 py-2 text-sm bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg disabled:opacity-50"
                  >
                    {unblockingId === member.blockedId
                      ? "Unblocking..."
                      : "Unblock"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {blockedMessage && (
            <p
              className={`text-sm ${
                blockedError
                  ? "text-red-400"
                  : "text-green-400"
              }`}
              role="status"
            >
              {blockedMessage}
            </p>
          )}
        </div>



        {/* NOTIFICATIONS */}
        <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
          <h2 className="font-semibold">Notifications</h2>

          <label className="flex justify-between items-center">
            Messages
            <input
              type="checkbox"
              checked={messageNotifications}
              onChange={(e) => setMessageNotifications(e.target.checked)}
            />
          </label>

          <label className="flex justify-between items-center">
            Matches
            <input
              type="checkbox"
              checked={matchNotifications}
              onChange={(e) => setMatchNotifications(e.target.checked)}
            />
          </label>

          <label className="flex justify-between items-center">
            Marketing
            <input
              type="checkbox"
              checked={marketingNotifications}
              onChange={(e) => setMarketingNotifications(e.target.checked)}
            />
          </label>

          <button
            onClick={saveNotifications}
            className="w-full py-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg"
          >
            {savingNotifications ? "Saving..." : "Save Preferences"}
          </button>
        </div>

        {/* PASSWORD */}
        <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-3">
          <h2 className="font-semibold">Change Password</h2>

          <input
            type="password"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full p-3 rounded bg-black/40"
          />

          <input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full p-3 rounded bg-black/40"
          />

          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full p-3 rounded bg-black/40"
          />

          <button
            onClick={changePassword}
            className="w-full py-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Update Password
          </button>

          {passwordMessage && (
            <p className="text-sm text-white/70">{passwordMessage}</p>
          )}
        </div>

        {/* LOGOUT */}
        <button
          onClick={handleLogout}
          className="w-full px-4 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold"
        >
          Logout
        </button>

        {/* DELETE ACCOUNT */}
        <DeleteAccountSection />
      </div>
    </div>
  );
}