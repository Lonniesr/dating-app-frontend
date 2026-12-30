import { useEffect, useMemo, useState, useRef } from "react";
import {
  adminInvitesService,
  type Invite,
} from "../services/adminInvitesService";
import { adminUsersService } from "../services/adminUsersService";
import { Copy } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";

type InviteType = "standard" | "premium" | "personal";

interface LynqUser {
  id: string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  banned?: boolean;
}

export default function AdminInvites() {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [inviteType, setInviteType] =
    useState<InviteType>("standard");

  const [expiresAt, setExpiresAt] = useState("");
  const [createdInvite, setCreatedInvite] =
    useState<Invite | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<Invite | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState("");
  const qrRef = useRef<HTMLDivElement>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Personal invite settings
  const [userSearch, setUserSearch] = useState("");
  const [users, setUsers] = useState<LynqUser[]>([]);
  const [selectedUser, setSelectedUser] =
    useState<LynqUser | null>(null);

  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearchError, setUserSearchError] = useState("");

  const [unlimited, setUnlimited] = useState(true);
  const [maxUses, setMaxUses] = useState("100");

  const isPremium = inviteType !== "standard";
  const isPersonal = inviteType === "personal";

  /* =========================
     LOAD INVITES
  ========================= */

  useEffect(() => {
    loadInvites();
  }, []);

  async function loadInvites() {
    try {
      const data = await adminInvitesService.list();
      setInvites(data);
    } catch (err) {
      console.error("Failed to load invites:", err);
      setError("Unable to load invitations.");
    }
  }

  /* =========================
     SEARCH LYNQ USERS
  ========================= */

  useEffect(() => {
    if (!isPersonal || selectedUser) {
      setUsersLoading(false);
      return;
    }

    let cancelled = false;

    setUsers([]);
    setUsersLoading(true);
    setUserSearchError("");

    const timer = window.setTimeout(async () => {
      try {
        const data = await adminUsersService.list({
          page: 1,
          limit: 30,
          search: userSearch.trim() || undefined,
        });

        if (!cancelled) {
          setUsers(
            (data?.users ?? []).filter(
              (user: LynqUser) => !user.banned
            )
          );
        }
      } catch (err) {
        console.error("User search failed:", err);

        if (!cancelled) {
          setUsers([]);
          setUserSearchError("Unable to search users.");
        }
      } finally {
        if (!cancelled) {
          setUsersLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [userSearch, isPersonal, selectedUser]);

  /* =========================
     INVITE TYPE
  ========================= */

  function changeInviteType(type: InviteType) {
    setInviteType(type);
    setSelectedUser(null);
    setUserSearch("");
    setUsers([]);
    setUnlimited(true);
    setMaxUses("100");
    setError("");
  }

  /* =========================
     CREATE INVITE
  ========================= */

  async function createInvite() {
    if (loading) return;

    setError("");

    if (isPersonal && !selectedUser) {
      setError("Select a LynQ member first.");
      return;
    }

    const parsedMaxUses = Number(maxUses);

    if (
      isPremium &&
      !unlimited &&
      (!Number.isSafeInteger(parsedMaxUses) ||
        parsedMaxUses < 1 ||
        parsedMaxUses > 2147483647)
    ) {
      setError("Enter a valid maximum number of signups.");
      return;
    }

    if (
      expiresAt &&
      (
        !Number.isFinite(new Date(expiresAt).getTime()) ||
        new Date(expiresAt).getTime() <= Date.now()
      )
    ) {
      setError("Expiration must be a valid future date.");
      return;
    }

    setLoading(true);

    try {
      const invite = await adminInvitesService.create({
        email: email.trim() || undefined,

        expiresAt: expiresAt
          ? new Date(expiresAt).toISOString()
          : undefined,

        premium: isPremium,

        assignedUserId: isPersonal
          ? selectedUser?.id
          : undefined,

        redirectToInviter: isPersonal,

        maxUses: isPremium
          ? unlimited
            ? null
            : parsedMaxUses
          : 1,
      });

      setInvites((previous) => [invite, ...previous]);
      setCreatedInvite(invite);

      setEmail("");
      setInviteType("standard");
      setExpiresAt("");
      setSelectedUser(null);
      setUserSearch("");
      setUsers([]);
      setUnlimited(true);
      setMaxUses("100");
    } catch (err: any) {
      console.error("Invite creation failed:", err);

      setError(
        err?.response?.data?.error ||
          "Unable to create invitation."
      );
    } finally {
      setLoading(false);
    }
  }

  /* =========================
     INVITE HELPERS
  ========================= */

  function getInviteUrl(invite: Invite) {
    return (
      invite.inviteUrl ||
      `${window.location.origin}/invite/${invite.code}`
    );
  }

  function getInviteType(invite: Invite) {
    if (invite.premium && invite.redirectToInviter) {
      return "Premium Personal";
    }

    if (invite.premium) {
      return "Premium";
    }

    if (invite.redirectToInviter) {
      return "Personal";
    }

    return "Standard";
  }

  function getInviteStatus(invite: Invite) {
    if (invite.revoked) return "Revoked";
    if (
      invite.expiresAt &&
      new Date(invite.expiresAt).getTime() <= Date.now()
    ) {
      return "Expired";
    }

    if (!invite.premium && invite.used) {
      return "Used";
    }

    if (
      invite.maxUses != null &&
      (invite.usedCount ?? 0) >= invite.maxUses
    ) {
      return "Used";
    }

    return "Active";
  }

  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error("Copy failed:", err);
      window.alert("Unable to copy invitation link.");
    }
  }

  function downloadQR() {
    if (!createdInvite || createdInvite.revoked) return;
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");

    a.href = url;
    a.download = `invite-${createdInvite?.code}.png`;
    a.click();
  }

  function openRevoke(invite: Invite) {
    setCreatedInvite(null);
    setRevokeTarget(invite);
    setRevokeReason("");
    setRevokeError("");
  }

  async function confirmRevoke() {
    if (!revokeTarget || revoking) return;
    const id = revokeTarget.id;
    setRevoking(true);
    setRevokeError("");
    try {
      const result = await adminInvitesService.revoke(id, {
        reason: revokeReason.trim() || undefined,
      });
      if (!result.success) throw new Error("Revocation failed");
      setInvites(previous => previous.map(invite =>
        invite.id === id
          ? { ...invite, ...result.invite, revoked: true }
          : invite
      ));
      setCreatedInvite(previous => previous?.id === id ? null : previous);
      setRevokeTarget(null);
      await loadInvites();
    } catch (err: any) {
      setRevokeError(err?.response?.data?.error || "Unable to revoke invitation. Refresh the list and try again.");
    } finally {
      setRevoking(false);
    }
  }

  function getTimeRemaining(expiresAt?: string | null) {
    if (!expiresAt) return null;

    const diff = new Date(expiresAt).getTime() - Date.now();

    if (diff <= 0) return "Expired";

    const hours = Math.floor(diff / (1000 * 60 * 60));

    const minutes = Math.floor(
      (diff % (1000 * 60 * 60)) / (1000 * 60)
    );

    return `${hours}h ${minutes}m`;
  }

  /* =========================
     FILTER INVITES
  ========================= */

  const filteredInvites = useMemo(() => {
    const query = search.toLowerCase().trim();

    return invites
      .filter((invite) => {
        return (
          invite.code?.toLowerCase().includes(query) ||
          invite.email?.toLowerCase().includes(query) ||
          invite.invitedById?.toLowerCase().includes(query) ||
          getInviteType(invite).toLowerCase().includes(query)
        );
      })
      .filter((invite) => {
        if (statusFilter === "all") return true;

        return (
          getInviteStatus(invite).toLowerCase() === statusFilter
        );
      });
  }, [invites, search, statusFilter]);

  return (
    <div className="max-w-6xl mx-auto space-y-16">

      {/* CREATE SECTION */}
      <div className="relative bg-gradient-to-br from-lynq-dark-2 to-lynq-dark p-6 md:p-10 rounded-3xl border border-lynq-gray-2 shadow-card">

        <h1 className="text-2xl font-semibold text-gold mb-8">
          Create Invite
        </h1>

        {/* INVITE TYPE */}
        <div className="space-y-3 mb-8">

          <label className="text-sm text-gray-300">
            Invitation Type
          </label>

          <select
            value={inviteType}
            onChange={(e) =>
              changeInviteType(e.target.value as InviteType)
            }
            className="w-full bg-lynq-gray-2 p-4 rounded-2xl border border-lynq-gray-3 focus:border-gold outline-none"
          >
            <option value="standard">
              Standard Invite — Single Use
            </option>

            <option value="premium">
              Premium Invite — Multiple Uses
            </option>

            <option value="personal">
              Premium Personal Invite — Profile Redirect
            </option>
          </select>

          <p className="text-xs text-gray-400">
            {inviteType === "standard" &&
              "Allows one successful registration."}

            {inviteType === "premium" &&
              "Reusable invitation for multiple registrations."}

            {inviteType === "personal" &&
              "Reusable invitation assigned to a LynQ member that redirects new members to their profile."}
          </p>
        </div>

        {/* ASSIGN PERSONAL INVITE */}
        {isPersonal && (
          <div className="mb-8 p-5 rounded-2xl border border-gold/40 bg-lynq-dark space-y-4">

            <h2 className="text-gold font-semibold">
              Assign to LynQ Member
            </h2>

            {selectedUser ? (
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-lynq-gray-2 border border-gold">

                <div className="min-w-0">
                  <div className="font-semibold text-gold">
                    {selectedUser.name ||
                      selectedUser.username ||
                      selectedUser.email ||
                      selectedUser.id}
                  </div>

                  <div className="text-xs text-gray-400 break-all">
                    {selectedUser.email}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setUserSearch("");
                  }}
                  className="text-sm text-red-400"
                >
                  Change
                </button>
              </div>
            ) : (
              <>
                <input
                  placeholder="Search members by name or email..."
                  value={userSearch}
                  onChange={(e) =>
                    setUserSearch(e.target.value)
                  }
                  className="w-full bg-lynq-gray-2 p-4 rounded-xl border border-lynq-gray-3 focus:border-gold outline-none"
                />

                <div className="max-h-64 overflow-y-auto space-y-2">

                  {usersLoading && (
                    <p className="text-sm text-gray-400 p-3">
                      Searching members...
                    </p>
                  )}

                  {userSearchError && (
                    <p className="text-sm text-red-400 p-3">
                      {userSearchError}
                    </p>
                  )}

                  {!usersLoading &&
                    !userSearchError &&
                    users.length === 0 && (
                      <p className="text-sm text-gray-400 p-3">
                        No members found.
                      </p>
                    )}

                  {users.map((user) => (
                    <button
                      type="button"
                      key={user.id}
                      onClick={() => {
                        setSelectedUser(user);
                        setError("");
                      }}
                      className="w-full text-left p-4 rounded-xl bg-lynq-gray-2 border border-lynq-gray-3 hover:border-gold transition"
                    >
                      <div className="font-semibold">
                        {user.name ||
                          user.username ||
                          user.email ||
                          user.id}
                      </div>

                      <div className="text-xs text-gray-400 break-all">
                        {user.email}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="text-xs text-green-400">
              Profile redirect automatically enabled.
            </p>
          </div>
        )}

        {/* EMAIL AND EXPIRATION */}
        <div className="grid md:grid-cols-2 gap-6">

          <div className="space-y-2">
            <label className="text-sm text-gray-400">
              Email (optional)
            </label>

            <input
              type="email"
              className="w-full bg-lynq-gray-2 p-4 rounded-2xl border border-lynq-gray-3 focus:border-gold outline-none"
              placeholder="Email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-gray-400">
              Expiration (optional)
            </label>

            <input
              type="datetime-local"
              className="w-full bg-lynq-gray-2 p-4 rounded-2xl border border-lynq-gray-3 focus:border-gold outline-none"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
        </div>

        {/* USAGE LIMITS */}
        {isPremium && (
          <div className="mt-6 space-y-4">

            <label className="flex items-center gap-3 text-sm text-gray-300">
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(e) =>
                  setUnlimited(e.target.checked)
                }
                className="accent-gold"
              />

              Unlimited Signups
            </label>

            {!unlimited && (
              <div className="space-y-2">

                <label className="text-sm text-gray-400">
                  Maximum Successful Signups
                </label>

                <input
                  type="number"
                  min="1"
                  max="2147483647"
                  step="1"
                  value={maxUses}
                  onChange={(e) =>
                    setMaxUses(e.target.value)
                  }
                  className="w-full bg-lynq-gray-2 p-4 rounded-2xl border border-lynq-gray-3 focus:border-gold outline-none"
                />
              </div>
            )}
          </div>
        )}

        {/* ERROR */}
        {error && (
          <div className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* GENERATE BUTTON */}
        <div className="flex justify-end mt-8">
          <button
            onClick={createInvite}
            disabled={loading || (isPersonal && !selectedUser)}
            className="px-8 py-3 rounded-2xl bg-gold text-black font-semibold hover:opacity-90 transition disabled:opacity-50"
          >
            {loading
              ? "Generating..."
              : isPersonal
                ? "Generate Premium Personal Invite"
                : "Generate Invite"}
          </button>
        </div>
      </div>

      {/* SEARCH + FILTER */}
      <div className="flex flex-wrap gap-4">

        <input
          placeholder="Search code, email or type..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-lynq-gray-2 px-4 py-2 rounded-xl border border-lynq-gray-3 focus:border-gold outline-none text-sm w-64"
        />

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value)
          }
          className="bg-lynq-gray-2 px-4 py-2 rounded-xl border border-lynq-gray-3 focus:border-gold outline-none text-sm"
        >
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="used">Used</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      {/* INVITE LIST */}
      <div className="space-y-6">

        {filteredInvites.map((invite) => {
          const timeRemaining = getTimeRemaining(
            invite.expiresAt
          );

          const status = getInviteStatus(invite);
          const type = getInviteType(invite);

          return (
            <div
              key={invite.id}
              className="bg-lynq-dark-2 p-6 md:p-8 rounded-3xl border border-lynq-gray-2 shadow-card"
            >
              <div className="flex flex-wrap justify-between items-start gap-4">

                <div className="space-y-3 min-w-0">

                  <span className="inline-block text-xs px-3 py-1 rounded-full bg-gold/10 text-gold">
                    {type}
                  </span>

                  <div className="font-mono text-gold text-sm flex items-center gap-2 break-all">
                    {invite.code}

                    <button
                      type="button"
                      aria-label="Copy invite link"
                      disabled={!!invite.revoked}
                      className="disabled:opacity-30 disabled:cursor-not-allowed"
                      onClick={() =>
                        copyToClipboard(getInviteUrl(invite))
                      }
                    >
                      <Copy
                        size={14}
                        className="text-gray-400 hover:text-gold transition"
                      />
                    </button>
                  </div>

                  <div className="text-xs text-gray-400">
                    Created:{" "}
                    {new Date(
                      invite.createdAt
                    ).toLocaleString()}
                  </div>

                  {invite.email && (
                    <div className="text-xs text-gray-400">
                      Email: {invite.email}
                    </div>
                  )}

                  {invite.redirectToInviter && (
                    <div className="space-y-1">

                      <div className="text-xs text-green-400">
                        Profile redirect enabled
                      </div>

                      <div className="text-xs text-gray-400 break-all">
                        Assigned User: {invite.invitedById}
                      </div>
                    </div>
                  )}

                  {invite.expiresAt && (
                    <div className="text-xs">
                      <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400">
                        {timeRemaining === "Expired"
                          ? "Expired"
                          : `Expires in ${timeRemaining}`}
                      </span>
                    </div>
                  )}

                  {invite.revoked && (
                    <div className="text-xs text-red-400 space-y-1 break-all">
                      <div>Revoked{invite.revokedAt ? `: ${new Date(invite.revokedAt).toLocaleString()}` : ""}</div>
                      {invite.revokedById && <div>Revoked by: {invite.revokedById}</div>}
                      {invite.revokeReason && <div>Reason: {invite.revokeReason}</div>}
                    </div>
                  )}

                  {/* ANALYTICS */}
                  <div className="flex flex-wrap gap-4 text-xs text-gray-400">

                    <span>
                      Scans: {invite.scanCount ?? 0}
                    </span>

                    <span>
                      Signups: {invite.signupCount ?? 0}
                    </span>

                    <span>
                      Uses: {invite.usedCount ?? 0}
                    </span>

                    {invite.premium && (
                      <span>
                        Limit: {invite.maxUses ?? "Unlimited"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      disabled={!!invite.revoked}
                      onClick={() => setCreatedInvite(invite)}
                      className="text-xs text-gold hover:underline disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      View QR Code
                    </button>
                    {!invite.revoked && (
                      <button
                        type="button"
                        onClick={() => openRevoke(invite)}
                        className="text-xs text-red-400 border border-red-500/40 rounded-xl px-3 py-2 hover:bg-red-500/10"
                      >
                        Revoke Invite
                      </button>
                    )}
                  </div>
                </div>

                <span
                  className={`text-xs px-4 py-1 rounded-full ${
                    status === "Active"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-red-500/20 text-red-400"
                  }`}
                >
                  {status}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* REVOKE CONFIRMATION */}
      {revokeTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="revoke-title" className="bg-lynq-dark p-6 rounded-3xl border border-red-500/40 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 id="revoke-title" className="text-xl font-semibold text-red-400">Revoke Invite?</h2>
            <p className="text-sm text-gray-300">This permanently disables this invitation link and QR code. Existing accounts, conversations and referral history will be preserved.</p>
            <div className="text-sm font-mono break-all text-gold">{revokeTarget.code}</div>
            <label htmlFor="revoke-reason" className="text-sm text-gray-300">Reason (optional)</label>
            <textarea id="revoke-reason" value={revokeReason} onChange={e => setRevokeReason(e.target.value)} maxLength={500} rows={4} disabled={revoking} className="w-full bg-lynq-gray-2 p-3 rounded-xl border border-lynq-gray-3 outline-none focus:border-gold" />
            <p className="text-xs text-gray-400">{revokeReason.length}/500</p>
            {revokeError && <p role="alert" className="text-sm text-red-400">{revokeError}</p>}
            <div className="flex gap-3">
              <button type="button" disabled={revoking} onClick={() => setRevokeTarget(null)} className="flex-1 border border-lynq-gray-3 rounded-xl py-3 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={revoking} onClick={confirmRevoke} className="flex-1 bg-red-600 text-white rounded-xl py-3 font-semibold disabled:opacity-50">{revoking ? "Revoking..." : "Confirm Revoke"}</button>
            </div>
          </div>
        </div>
      )}

      {/* QR CODE MODAL */}
      {createdInvite && !createdInvite.revoked && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">

          <div className="bg-lynq-dark p-6 md:p-10 rounded-3xl border border-gold max-w-lg w-full space-y-6 max-h-[90vh] overflow-y-auto">

            <h2 className="text-2xl font-semibold text-gold">
              {getInviteType(createdInvite)} Invite
            </h2>

            {createdInvite.redirectToInviter && (
              <p className="text-sm text-green-400">
                Profile redirect enabled.
              </p>
            )}

            <div className="font-mono text-gold break-all">
              {createdInvite.code}
            </div>

            <div className="text-sm break-all">
              {getInviteUrl(createdInvite)}
            </div>

            <div
              ref={qrRef}
              className="flex justify-center bg-white p-6 rounded-2xl"
            >
              <div className="relative">
                <QRCodeCanvas
                  value={getInviteUrl(createdInvite)}
                  size={220}
                  fgColor="#D4AF37"
                  bgColor="#ffffff"
                  level="H"
                  includeMargin
                />

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <img
                    src="/lynqlogo.png"
                    alt="LynQ"
                    className="w-12 h-12 rounded-full bg-white p-1"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-4">

              <button
                onClick={() =>
                  copyToClipboard(
                    getInviteUrl(createdInvite)
                  )
                }
                className="flex-1 bg-gold text-black py-3 rounded-2xl font-semibold"
              >
                Copy Link
              </button>

              <button
                onClick={downloadQR}
                className="flex-1 border border-lynq-gray-3 py-3 rounded-2xl hover:border-gold transition"
              >
                Download QR
              </button>
            </div>

            <button
              onClick={() => setCreatedInvite(null)}
              className="w-full border border-lynq-gray-3 py-3 rounded-2xl hover:border-gold transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
