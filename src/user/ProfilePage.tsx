import { useMutation, useQuery } from "@tanstack/react-query";
import { userInvitesService, type UserInvite } from "./services/userInvitesService";
import { useState, useEffect } from "react";
import { useUserAuth } from "./context/UserAuthContext";
import { supabase } from "../lib/supabaseClient";
import apiClient from "../services/apiClient";
import { useParams, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import lynqlogo from "../assets/lynqlogo.png";
import { messagesService } from "./services/messageService";
import { useMatches } from "../hooks/useMatches";

import AmbassadorBadge from "./components/AmbassadorBadge";
import GenderIcon from "./components/GenderIcon";
import SwipeStatsSection from "./components/SwipeStatsSection";
import MatchCountSection from "./components/MatchCountSection";
import PhotoManagerSection from "./components/PhotoManagerSection";

function resolvePhotoUrl(photo: string) {
  if (!photo) return "";
  if (photo.startsWith("http")) return photo;

  const { data } = supabase.storage.from("photos").getPublicUrl(photo);
  return data.publicUrl;
}

function calculateAge(birthdate?: string) {
  if (!birthdate) return null;

  const birth = new Date(birthdate);
  const today = new Date();

  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();

  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;

  return age;
}

export default function ProfilePage() {
  const { id } = useParams();
  const { authUser, isLoading } = useUserAuth();
  const navigate = useNavigate();

  const [otherUser, setOtherUser] = useState<any>(null);
  const [showKickPlayer, setShowKickPlayer] = useState(false);
  const [newInvite, setNewInvite] = useState<UserInvite | null>(null);
  const [inviteType, setInviteType] = useState<
  "general" | "profile"
>("general");
  const [prompts, setPrompts] = useState<any[]>([]);
  const [canViewMap, setCanViewMap] = useState<Record<string, boolean>>({});

  const viewingOtherUser = !!id;

  const profileUser = viewingOtherUser
    ? (otherUser?.id === id ? otherUser : null)
    : authUser;

  /* =========================
   LOAD PROFILE & KICK STATUS
========================= */
useEffect(() => {
  setShowKickPlayer(false);
  setOtherUser(null);

  if (!id) return;

  let cancelled = false;
  let loading = false;

  const loadProfile = async (initial = false) => {
    if (loading) return;

    loading = true;

    try {
      const res = await apiClient.get(`/api/profile/${id}`);

      if (cancelled) return;

      if (initial) {
        setOtherUser(res.data);
      } else {
        setOtherUser((previous: any) => {
          if (!previous || previous.id !== id) {
            return res.data;
          }

          return {
            ...previous,
            kickIsLive: res.data.kickIsLive,
            kickChannelSlug: res.data.kickChannelSlug,
            kickStreamTitle: res.data.kickStreamTitle,
            kickStreamStartedAt: res.data.kickStreamStartedAt,
          };
        });
      }

      if (!res.data.kickIsLive) {
        setShowKickPlayer(false);
      }
    } catch (err: any) {
      if (cancelled) return;

      setShowKickPlayer(false);

      if ([401, 403, 404].includes(err?.response?.status)) {
        setOtherUser(null);
      } else {
        setOtherUser((previous: any) =>
          previous
            ? {
                ...previous,
                kickIsLive: false,
                kickChannelSlug: null,
                kickStreamTitle: null,
                kickStreamStartedAt: null,
              }
            : null
        );
      }
    } finally {
      loading = false;
    }
  };

  loadProfile(true);

  const interval = window.setInterval(() => {
    loadProfile();
  }, 30000);

  return () => {
    cancelled = true;
    window.clearInterval(interval);
  };
}, [id]);

  useEffect(() => {
    if (!viewingOtherUser && authUser?.prompts) {
      const p = authUser.prompts;

      if (Array.isArray(p)) {
        setPrompts(p);
      } else {
        const mapped = Object.entries(p).map(([question, answer]) => ({
          question,
          answer,
        }));
        setPrompts(mapped);
      }
    }
  }, [authUser, viewingOtherUser]);

  // KICK LIVE STATUS
const kickLive = Boolean(
  viewingOtherUser &&
  profileUser?.verified &&
  profileUser?.kickIsLive &&
  profileUser?.kickChannelSlug
);

  const photos = profileUser?.photos ?? [];
  const age = calculateAge(profileUser?.birthdate);
  const isAmbassador = viewingOtherUser
    ? profileUser?.isAmbassador === true
    : authUser?.role === "ambassador";

  useEffect(() => {
    const checkAccess = async () => {
      if (!viewingOtherUser) return;

      const results: Record<string, boolean> = {};

      for (const p of photos) {
        try {
          const id = typeof p === "string" ? p : p.id;

          const res = await apiClient.get(
            `/api/user/photo/can-view/${id}`
          );

          results[id] = res.data.canView;
        } catch {
          results[typeof p === "string" ? p : p.id] = false;
        }
      }

      setCanViewMap(results);
    };

    checkAccess();
  }, [photos, viewingOtherUser]);

  // Owner-only premium invitation retrieval.
  const premiumInvitesQuery = useQuery({
    queryKey: ["member-invites", authUser?.id],
    queryFn: () => userInvitesService.list(),
    enabled: !viewingOtherUser && Boolean(authUser?.id),
    refetchInterval: !viewingOtherUser && authUser?.id ? 30000 : false,
  });

  const premiumInvites = (premiumInvitesQuery.data ?? []).filter(
    (invite) =>
      invite.premium === true &&
      invite.redirectToInviter === true &&
      !invite.revoked
  );

  /* =========================
     CLOSE REVOKED INVITE MODAL
  ========================= */

  useEffect(() => {
    if (!newInvite || !newInvite.premium) return;

    if (
      !premiumInvitesQuery.isSuccess ||
      premiumInvitesQuery.isFetching
    ) {
      return;
    }

    const stillAvailable = premiumInvitesQuery.data?.some(
      (invite) =>
        invite.id === newInvite.id &&
        !invite.revoked
    );

    if (!stillAvailable) {
      setNewInvite(null);
    }
  }, [
    newInvite,
    premiumInvitesQuery.data,
    premiumInvitesQuery.isSuccess,
    premiumInvitesQuery.isFetching,
  ]);

  useEffect(() => {
    setNewInvite(null);
  }, [id, authUser?.id]);

  const createInviteMutation = useMutation({
  mutationFn: async () => {
console.log("🔥 STARTING INVITE");
console.log(
  "Sending redirectToInviter:",
  inviteType === "profile"
);
    const res = await userInvitesService.create({
      redirectToInviter:
        inviteType === "profile",
    });

    console.log("✅ INVITE RESPONSE:", res);

    return res;
  },

  onSuccess: (invite) => {
    console.log("✅ SUCCESS:", invite);
    setNewInvite(invite);
  },

  onError: (err) => {
    console.error("❌ INVITE ERROR:", err);
  },
});

  if (isLoading) {
    return <div className="p-6 text-white">Loading…</div>;
  }

  if (!profileUser) {
    return <div className="p-6 text-white">No profile data</div>;
  }

  return (
    <div className="p-6 text-white pb-28">

      {/* HEADER */}
      <div className="bg-white/5 p-5 rounded-xl border border-white/10 mb-6 flex flex-col md:flex-row md:justify-between items-center gap-4">

        <div className="flex flex-col md:flex-row items-center gap-5 w-full">

          <div className="flex flex-col items-center">
            <div className="w-24 h-24 rounded-full overflow-hidden border border-white/20 bg-white/10">

              {photos.length ? (() => {
                const raw = photos[0];

                const photoId = typeof raw === "string" ? raw : raw.id;
                const url =
                  typeof raw === "string"
                    ? resolvePhotoUrl(raw)
                    : resolvePhotoUrl(raw.url);

                const isPrivate =
                  typeof raw === "string" ? false : raw.isPrivate;

                const canView = !isPrivate || canViewMap[photoId];

                return (
                  <div className="w-full h-full relative">
                    <img
                      src={url}
                      className={`w-full h-full object-cover ${
                        isPrivate && !canView ? "blur-lg" : ""
                      }`}
                    />

                    {isPrivate && !canView && viewingOtherUser && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40">
                        <p className="text-white text-xs mb-2">🔒 Private</p>

                        <button
                          onClick={async () => {
                            const message = prompt("Say something to request access:");
                            if (!message) return;

                            await apiClient.post("/api/user/photo/request", {
                              photoId,
                              message,
                            });

                            alert("Request sent 👀");
                          }}
                          className="bg-white text-black px-3 py-1 rounded text-xs"
                        >
                          Request Access
                        </button>
                      </div>
                    )}
                  </div>
                );
              })() : (
                <div className="w-full h-full bg-white/10" />
              )}

            </div>

            {!viewingOtherUser && (
              <button
              onClick={() => navigate("/user/verify-selfie")}
              className="mt-2 text-xs bg-blue-600 hover:bg-blue-700 px-3 py-1 rounded"
              >
                Verify
              </button>
            )}
          </div>

          <div className="flex flex-col justify-center items-center md:items-start text-center md:text-left">
            <div className="flex items-center gap-2">
              <p className="font-bold text-xl">
                {profileUser.username || profileUser.name}
                {age && `, ${age}`}
              </p>

              {profileUser.verified && (
                <span className="text-blue-400 text-sm">✔</span>
              )}

              {profileUser.gender && (
                <GenderIcon gender={profileUser.gender} />
              )}
            </div>

              {/* KICK LIVE BADGE */}
{kickLive && (
  <div className="mt-3 flex flex-col items-center md:items-start gap-2">

    <div className="flex items-center gap-2 bg-red-600/20 border border-red-500/50 px-3 py-1 rounded-full">
      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />

      <span className="text-red-400 text-xs font-bold tracking-wide">
        LIVE NOW
      </span>
    </div>

    <button
      type="button"
      onClick={() => setShowKickPlayer(!showKickPlayer)}
      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
    >
      {showKickPlayer ? "Close Stream" : "▶ Watch Live"}
    </button>

  </div>
)}

            {isAmbassador && (
              <div className="mt-1">
                <AmbassadorBadge />
              </div>
            )}

            <p className="text-white/60 text-sm">
              {profileUser.email}
            </p>


</div>
        </div>

        {!viewingOtherUser && (
  <div className="flex flex-col gap-2">

    <select
      value={inviteType}
      onChange={(e) =>
        setInviteType(
          e.target.value as
            "general" | "profile"
        )
      }
      className="bg-black border border-white/20 rounded px-3 py-2 text-sm"
    >
      <option value="general">
        General Invite
      </option>

      <option value="profile">
        Personal Invite
      </option>
    </select>

    <button
      type="button"
      onClick={() => {
  console.log("Invite Type:", inviteType);
  createInviteMutation.mutate();
}}
      className="bg-yellow-500 hover:bg-yellow-600 px-4 py-2 rounded-lg font-semibold"
    >
      Invite
    </button>

  </div>
)}

      </div>

      {/* KICK LIVE PLAYER */}
{kickLive && showKickPlayer && (
  <div className="bg-white/5 rounded-xl border border-red-500/30 mb-6 overflow-hidden">

    <div className="flex items-center justify-between p-4">
      <div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
          <h2 className="font-bold text-red-400">
            LIVE ON KICK
          </h2>
        </div>

        <p className="text-sm text-white/70 mt-1">
          {profileUser.kickStreamTitle || "Live Broadcast"}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowKickPlayer(false)}
        className="text-white/60 hover:text-white text-2xl"
        aria-label="Close livestream"
      >
        ×
      </button>
    </div>

    <div className="aspect-video w-full bg-black">
      <iframe
        src={`https://player.kick.com/${encodeURIComponent(
          profileUser.kickChannelSlug
        )}?autoplay=true&muted=true`}
        title="Kick Livestream"
        className="w-full h-full border-0"
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    </div>

    <div className="p-3 text-xs text-white/50 text-center">
      Live streaming powered by Kick
    </div>

  </div>
)}

      {/* BIO */}
      {profileUser.bio && (
        <div className="bg-white/5 p-5 rounded-xl border border-white/10 mb-6">
          <h2 className="font-semibold mb-2">Bio</h2>
          <p>{profileUser.bio}</p>
        </div>
      )}

      {/* PROMPTS */}
      {prompts.length > 0 && (
        <div className="bg-white/5 p-5 rounded-xl border border-white/10 mb-6">
          <h2 className="font-semibold mb-4">Personality</h2>

          <div className="space-y-3">
            {prompts.map((p, i) => (
              <div key={i}>
                <p className="text-white/60 text-sm">{p.question}</p>
                <p className="font-medium">{p.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PREMIUM PERSONAL INVITES — OWNER ONLY */}
      {!viewingOtherUser && premiumInvitesQuery.isError && (
        <div className="mb-6 rounded-xl border border-red-500/30 p-4 text-sm">
          Unable to load your invitations.
          <button type="button" className="ml-2 underline" onClick={() => void premiumInvitesQuery.refetch()}>
            Retry
          </button>
        </div>
      )}
      {!viewingOtherUser && premiumInvites.length > 0 && (
        <section className="mb-6 space-y-4">
          <h2 className="text-lg font-bold text-yellow-400">Premium Personal Invites</h2>
          <p className="text-sm text-white/60">Share your reusable invitation to bring new members directly to your profile.</p>
          {premiumInvites.map((invite) => {
            const expired = Boolean(invite.expiresAt && new Date(invite.expiresAt).getTime() <= Date.now());
            const remaining = typeof invite.maxUses === "number"
              ? Math.max(0, invite.maxUses - (invite.usedCount ?? 0))
              : null;
            const exhausted = remaining === 0;
            const active = !expired && !exhausted && Boolean(invite.inviteLink);
            return (
              <div key={invite.id} className="rounded-xl border border-yellow-500/40 bg-white/5 p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-yellow-400">Premium Personal Invite</h3>
                  <span className={active ? "text-green-400 text-xs" : "text-red-400 text-xs"}>
                    {expired ? "Expired" : exhausted ? "Limit reached" : active ? "Active" : "Unavailable"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                  <div><p className="text-white/60">Link visits</p><p className="text-xl font-bold">{invite.scanCount ?? 0}</p></div>
                  <div><p className="text-white/60">Signups</p><p className="text-xl font-bold">{invite.signupCount ?? 0}</p></div>
                  <div><p className="text-white/60">Remaining uses</p><p className="font-semibold">{invite.maxUses === null ? "Unlimited" : remaining ?? "Unknown"}</p></div>
                  <div><p className="text-white/60">Expires</p><p className="font-semibold">{invite.expiresAt ? new Date(invite.expiresAt).toLocaleDateString() : "Never"}</p></div>
                </div>
                <p className="mb-4 break-all rounded-lg bg-black/40 p-3 text-sm text-blue-400">{invite.inviteLink}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={!active} className="flex-1 rounded-lg bg-yellow-500 px-3 py-2 font-semibold text-black disabled:opacity-40" onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(invite.inviteLink);
                      alert("Invite copied!");
                    } catch {
                      alert("Unable to copy. You can select the link manually.");
                    }
                  }}>Copy Invite Link</button>
                  <button type="button" disabled={!active} className="flex-1 rounded-lg border border-white/20 px-3 py-2 font-semibold disabled:opacity-40" onClick={() => setNewInvite(invite)}>View QR Code</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* OWNER SECTIONS */}
      {!viewingOtherUser && (
        <>
          <SwipeStatsSection />
          <MatchCountSection />
          <PhotoManagerSection />
        </>
      )}

      {/* INVITE MODAL */}
      {!viewingOtherUser && newInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

          <div className="bg-[#111] border border-white/10 rounded-2xl p-6 w-full max-w-sm text-center relative">

            {/* CLOSE */}
            <button
              onClick={() => setNewInvite(null)}
              className="absolute top-3 right-3 text-white/60 hover:text-white text-xl"
            >
              ×
            </button>

            <h2 className="text-2xl font-bold mb-2">
              Invite Friends 🔥
            </h2>

            <p className="text-white/60 text-sm mb-5">
              Share your LynQ invite link
            </p>

            {/* QR */}
            <div className="bg-white p-4 rounded-xl inline-block mb-5">
              <QRCodeSVG
                value={newInvite.inviteLink}
                size={220}
                imageSettings={{
                  src: lynqlogo,
                  height: 50,
                  width: 50,
                  excavate: true,
                }}
              />
            </div>

            {/* LINK */}
            <div className="bg-black/40 border border-white/10 rounded-xl p-3 mb-4 break-all text-sm text-blue-400">
              {newInvite.inviteLink}
            </div>

            {/* COPY */}
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(newInvite.inviteLink);
                alert("Invite copied 🔥");
              }}
              className="w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold py-3 rounded-xl mb-3"
            >
              Copy Invite Link
            </button>

            {/* SHARE */}
            <button
              type="button"
              onClick={async () => {
                if (navigator.share) {
                  await navigator.share({
                    title: "Join me on LynQ 🔥",
                    text: "Here’s your invite to LynQ",
                    url: newInvite.inviteLink,
                  });
                } else {
                  navigator.clipboard.writeText(newInvite.inviteLink);
                  alert("Invite copied 🔥");
                }
              }}
              className="w-full bg-white/10 hover:bg-white/20 text-white font-semibold py-3 rounded-xl"
            >
              Share Invite
            </button>

          </div>

        </div>
      )}

    </div>
  );
}
