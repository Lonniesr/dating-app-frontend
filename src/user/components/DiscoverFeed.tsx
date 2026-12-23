import { useState, useEffect } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";

import { useDiscover } from "../../hooks/useDiscover";
import { useSwipe } from "../hooks/useSwipe";
import { getProfilePhoto } from "../../utils/getProfilePhoto";
import AmbassadorBadge from "./AmbassadorBadge";
import ReportUserModal from "./ReportUserModal";
import apiClient from "../../services/apiClient";

const SWIPE_THRESHOLD = 120;
const TOP_PICK_COUNT = 3; // ⭐ NEW

type DiscoverUser = {
  id: string;
  name: string;
  birthdate?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  photos?: string[];
   lastActiveAt?: string;
};

function calculateAge(birthdate?: string) {
  if (!birthdate) return null;

  const birth = new Date(birthdate);
  const today = new Date();

  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();

  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;

  return age;
}

function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 3958.8;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function DiscoverFeed() {

  const {
  data,
  isLoading,
  fetchNextPage,
  hasNextPage,
} = useDiscover();

  const { swipe } = useSwipe();

  const [feed, setFeed] = useState<DiscoverUser[]>([]);
  const [busy, setBusy] = useState(false);

  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<any | null>(null);
  const [showKickPlayer, setShowKickPlayer] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [blockedProfileIds, setBlockedProfileIds] = useState<string[]>([]);

  const [cardLiveStatus, setCardLiveStatus] = useState<{
  userId: string;
  isLive: boolean;
} | null>(null);

  const [location, setLocation] = useState<{ lat: number; lon: number } | null>(null);

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 0, 200], [-15, 0, 15]);

  const likeOpacity = useTransform(x, [0, 150], [0, 1]);
  const nopeOpacity = useTransform(x, [-150, 0], [1, 0]);

 
useEffect(() => {
  if (!data?.length) return;

  setFeed((prev) => {
    const blockedIds = new Set(blockedProfileIds);

    const allowedProfiles = data.filter(
      (p) => !blockedIds.has(p.id)
    );

    const existingProfiles = prev.filter(
      (p) => !blockedIds.has(p.id)
    );

    const existingIds = new Set(
      existingProfiles.map((p) => p.id)
    );

    const newProfiles = allowedProfiles.filter(
      (p) => !existingIds.has(p.id)
    );

    return [...existingProfiles, ...newProfiles];
  });
}, [data, blockedProfileIds]);


  useEffect(() => {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        }),
      () => console.warn("Location permission denied")
    );
  }, []);

  const current = feed[0];
  const next = feed[1];

  /* =========================
   DISCOVER CARD LIVE STATUS
========================= */

const currentUserId = current?.id;

const cardKickLive =
  !!currentUserId &&
  cardLiveStatus?.userId === currentUserId &&
  cardLiveStatus?.isLive === true;

useEffect(() => {
  setCardLiveStatus(null);

  if (!currentUserId) return;

  let cancelled = false;
  let loading = false;

  const refreshCardLiveStatus = async () => {
    if (loading) return;

    loading = true;

    try {
      const res = await apiClient.get(
        `/api/discover/live-status/${currentUserId}`
      );

      if (cancelled) return;

      setCardLiveStatus({
        userId: currentUserId,
        isLive: res.data?.kickIsLive === true,
      });
    } catch {
      if (!cancelled) {
        setCardLiveStatus(null);
      }
    } finally {
      loading = false;
    }
  };

  refreshCardLiveStatus();

  const interval = window.setInterval(
    refreshCardLiveStatus,
    30000
  );

  return () => {
    cancelled = true;
    window.clearInterval(interval);
  };
}, [currentUserId]);

  const photo = getProfilePhoto(current?.photos);
  const nextPhoto = getProfilePhoto(next?.photos);

  const age = calculateAge(current?.birthdate);

  const distance =
    location &&
    current?.latitude != null &&
    current?.longitude != null
      ? calculateDistance(
          location.lat,
          location.lon,
          current.latitude,
          current.longitude
        ).toFixed(1)
      : null;

  const isTopPick = feed.length > 0 && feed.indexOf(current) < TOP_PICK_COUNT;
   const isOnline =
  !!current?.lastActiveAt &&
  Date.now() -
    new Date(current.lastActiveAt).getTime() <
    120000;     
  async function handleSwipe(direction: "left" | "right") {
    if (!current || busy) return;

    setBusy(true);

    swipe(current.id, direction === "right");

    const fly = direction === "right" ? 500 : -500;

    x.set(fly);

    setTimeout(async () => {
  const remaining = feed.length - 1;

console.log(
  "🔥 REMOVING:",
  current.id,
  current.name
);

  setFeed((prev) => prev.slice(1));

  if (remaining < 10 && hasNextPage) {
    console.log("🔥 FETCHING NEXT DISCOVER PAGE");
    await fetchNextPage();
  }

  x.set(0);
  setBusy(false);
}, 160);
  }

/* =========================
   PROFILE STATUS
========================= */

const profileKickLive = Boolean(
  profileData?.verified &&
  profileData?.kickIsLive &&
  profileData?.kickChannelSlug
);

const profileIsOnline = Boolean(
  profileData?.lastActiveAt &&
  Date.now() -
    new Date(profileData.lastActiveAt).getTime() <
    120000
);

  async function openProfile(userId: string) {
    try {
      const res = await apiClient.get(`/api/profile/${userId}`);
      setProfileData(res.data);
      setSelectedUser(userId);
    } catch (err) {
      console.error("Failed to load profile", err);
    }
  }

  /* =========================
   AUTOMATIC PROFILE STATUS
========================= */

useEffect(() => {
  if (!selectedUser) return;

  let cancelled = false;
  let loading = false;

  const refreshProfileStatus = async () => {
    if (loading) return;

    loading = true;

    try {
      const res = await apiClient.get(
        `/api/profile/${selectedUser}`
      );

      if (cancelled) return;

      setProfileData((previous: any) => {
        if (!previous || previous.id !== selectedUser) {
          return previous;
        }

        return {
          ...previous,
          verified: res.data.verified,
          lastActiveAt: res.data.lastActiveAt,
          kickIsLive: res.data.kickIsLive,
          kickChannelSlug: res.data.kickChannelSlug,
          kickStreamTitle: res.data.kickStreamTitle,
          kickStreamStartedAt: res.data.kickStreamStartedAt,
        };
      });

      if (!res.data.kickIsLive || !res.data.verified) {
        setShowKickPlayer(false);
      }

    } catch (err: any) {
      if (cancelled) return;

      setShowKickPlayer(false);

      
if ([403, 404].includes(err?.response?.status)) {
  setBlockedProfileIds((previous) =>
    previous.includes(selectedUser)
      ? previous
      : [...previous, selectedUser]
  );

  setFeed((previous) =>
    previous.filter((user) => user.id !== selectedUser)
  );

  closeProfile();
} else if (err?.response?.status === 401) {
  closeProfile();
} else {

        setProfileData((previous: any) =>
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

  const interval = window.setInterval(
    refreshProfileStatus,
    30000
  );

  return () => {
    cancelled = true;
    window.clearInterval(interval);
  };
}, [selectedUser]);

  
function closeProfile() {
  setShowReportModal(false);
  setShowProfileMenu(false);
  setShowKickPlayer(false);
  setSelectedUser(null);
  setProfileData(null);
}

async function handleBlockUser() {
  if (!selectedUser || isBlocking) return;

  const targetId = selectedUser;
  const targetName =
    profileData?.username ||
    profileData?.name ||
    "this member";

  const confirmed = window.confirm(
    `Block ${targetName}?\n\nYou will no longer be able to view each other's profiles, exchange messages, or access each other's livestreams through LynQ.`
  );

  if (!confirmed) return;

  setIsBlocking(true);

  try {
    await apiClient.post("/api/block", {
      targetId,
    });

    setBlockedProfileIds((previous) =>
      previous.includes(targetId)
        ? previous
        : [...previous, targetId]
    );

    setFeed((previous) =>
      previous.filter((user) => user.id !== targetId)
    );

    setCardLiveStatus(null);

    closeProfile();

    x.set(0);

    window.alert(`${targetName} has been blocked.`);

    if (hasNextPage) {
      void fetchNextPage();
    }
  } catch (err) {
    console.error("Failed to block user:", err);

    window.alert(
      "Unable to block this member. Please try again."
    );
  } finally {
    setIsBlocking(false);
  }
}


  if (isLoading) {
    return (
      <div className="h-[520px] flex items-center justify-center">
        <p className="text-white/60">Loading people…</p>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="h-[520px] flex items-center justify-center">
        <p className="text-white/60">No more profiles.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[380px] h-[520px] overflow-visible px-2">
        {next && (
          <img
            src={nextPhoto}
            className="absolute w-full h-full object-cover rounded-2xl opacity-60 scale-95"
          />
        )}
        <div
  className={`absolute top-5 right-5 z-[9999] w-4 h-4 rounded-full border-2 border-white shadow-2xl ${
    isOnline ? "bg-green-500" : "bg-gray-500"
  }`}
/>
        <motion.div
          key={current.id}
          className={`absolute w-full h-full rounded-2xl overflow-hidden shadow-xl ${
            isTopPick ? "top-pick-glow" : ""
          }`}
          style={{ x, rotate }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.9}
          onDragEnd={() => {
            const offset = x.get();

            if (offset > SWIPE_THRESHOLD) handleSwipe("right");
            else if (offset < -SWIPE_THRESHOLD) handleSwipe("left");
            else x.set(0);
          }}
        >

          {/* ⭐ TOP PICK BADGE */}
          {isTopPick && (
            <div className="absolute top-4 left-4 z-10 bg-gradient-to-r from-yellow-400 to-yellow-200 text-black px-3 py-1 rounded-full text-xs font-bold shadow-lg">
              ⭐ Top Pick
            </div>
          )}

          <img src={photo} className="w-full h-full object-cover" />
          
          {/* KICK LIVE BADGE */}
{cardKickLive && (
  <button
    type="button"
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      openProfile(current.id);
    }}
    className="absolute top-14 left-4 z-20 flex items-center gap-2 bg-red-600 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-lg"
    aria-label="View live member profile"
  >
    <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
    LIVE NOW
  </button>
)}

          <motion.div
            style={{ opacity: likeOpacity }}
            className="absolute top-6 left-6 text-green-400 text-3xl font-bold"
          >
            LIKE
          </motion.div>

          <motion.div
            style={{ opacity: nopeOpacity }}
            className="absolute top-6 right-6 text-red-400 text-3xl font-bold"
          >
            NOPE
          </motion.div>

          <div
            className="absolute bottom-0 w-full p-4 bg-gradient-to-t from-black/80 to-transparent text-white cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              openProfile(current.id);
            }}
          >
            <h2 className="text-xl font-bold">
              {current.name}
              {age !== null && `, ${age}`}
            </h2>

            <p className="text-sm opacity-80">
              {current.location || "Unknown location"}
              {distance && ` • ${distance} miles away`}
            </p>

            <p className="text-xs opacity-60 mt-1">
              Tap to view profile
            </p>
          </div>

        </motion.div>

      </div>

      {/* SWIPE BUTTONS */}

      <div className="flex gap-6 mt-6">

        <button
          disabled={busy}
          onClick={() => handleSwipe("left")}
          className="w-14 h-14 rounded-full bg-white/10 text-red-400 text-xl"
        >
          ✕
        </button>

        <button
          disabled={busy}
          onClick={() => handleSwipe("right")}
          className="w-16 h-16 rounded-full bg-white/10 text-blue-400 text-xl"
        >
          ★
        </button>

        <button
          disabled={busy}
          onClick={() => handleSwipe("right")}
          className="w-14 h-14 rounded-full bg-white/10 text-green-400 text-xl"
        >
          ♥
        </button>

      </div>

      {/* PROFILE MODAL */}

      {selectedUser && profileData && (

        <div className="fixed inset-0 bg-black/90 z-50 overflow-y-auto">

          
<div className="absolute top-6 right-6 z-50 flex items-center gap-5">

  <div className="relative">

    <button
      type="button"
      disabled={isBlocking}
      onClick={() =>
        setShowProfileMenu((previous) => !previous)
      }
      className="text-white text-3xl leading-none"
      aria-label="Profile options"
      aria-expanded={showProfileMenu}
    >
      ⋮
    </button>

    {showProfileMenu && (
      <div className="absolute right-0 mt-3 w-48 rounded-xl bg-zinc-900 border border-white/10 shadow-xl overflow-hidden">

        <button
          type="button"
          disabled={isBlocking}
          onClick={handleBlockUser}
          className="w-full text-left px-4 py-3 text-sm font-semibold text-red-400 hover:bg-white/10 disabled:opacity-50"
        >
          {isBlocking ? "Blocking..." : "Block User"}
        </button>

        <button
          type="button"
          disabled={isBlocking}
          onClick={() => {
            setShowProfileMenu(false);
            setShowReportModal(true);
          }}
          className="w-full text-left px-4 py-3 text-sm font-semibold text-red-400 hover:bg-white/10 border-t border-white/10 disabled:opacity-50"
        >
          Report User
        </button>

      </div>
    )}

  </div>

  <button
    type="button"
    disabled={isBlocking}
    onClick={closeProfile}
    className="text-white text-3xl"
    aria-label="Close profile"
  >
    ✕
  </button>

</div>


          <div className="max-w-md mx-auto pt-16 pb-24 text-white">

            <div className="px-4 mb-6">

              <div className="flex items-center flex-wrap gap-2">
  <h2 className="text-2xl font-bold">
    {profileData.username || profileData.name}
    {profileData.age && `, ${profileData.age}`}
  </h2>

  {profileData.verified && (
    <span
      className="text-blue-400 text-lg"
      title="Verified Member"
    >
      ✔
    </span>
  )}
</div>

{/* ONLINE STATUS */}
<div className="flex items-center gap-2 mt-2">
  <span
    className={`w-2.5 h-2.5 rounded-full ${
      profileIsOnline ? "bg-green-500" : "bg-gray-500"
    }`}
  />

  <span
    className={`text-xs ${
      profileIsOnline ? "text-green-400" : "text-white/50"
    }`}
  >
    {profileIsOnline ? "Online Now" : "Offline"}
  </span>
</div>

{/* KICK LIVE STATUS */}
{profileKickLive && (
  <div className="mt-4 flex flex-wrap items-center gap-3">

    <div className="flex items-center gap-2 bg-red-600/20 border border-red-500/50 px-3 py-1 rounded-full">
      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />

      <span className="text-red-400 text-xs font-bold tracking-wide">
        LIVE NOW
      </span>
    </div>

    <button
      type="button"
      onClick={() => setShowKickPlayer((previous) => !previous)}
      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
    >
      {showKickPlayer ? "Close Stream" : "▶ Watch Live"}
    </button>

  </div>
)}
              {profileData.isAmbassador === true && (
                <div className="mt-2">
                  <AmbassadorBadge />
                </div>
              )}

              {(profileData.location || profileData.latitude) && (
                <p className="text-white/60 mt-1">
                  {profileData.location || "Nearby"}
                </p>
              )}

              {profileData.bio && (
                <p className="mt-3 text-white/80">
                  {profileData.bio}
                </p>
              )}

            </div>

              {/* KICK LIVE PLAYER */}
{profileKickLive && showKickPlayer && (
  <div className="mx-4 mb-6 rounded-xl overflow-hidden bg-black border border-red-500/30">

    <div className="flex items-center justify-between p-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />

          <h3 className="text-red-400 font-bold text-sm">
            LIVE ON KICK
          </h3>
        </div>

        <p className="text-white/70 text-xs mt-1">
          {profileData.kickStreamTitle || "Live Broadcast"}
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

    <div className="w-full aspect-video bg-black">
      <iframe
        src={`https://player.kick.com/${encodeURIComponent(
          profileData.kickChannelSlug
        )}?autoplay=true&muted=true`}
        title="Kick Livestream"
        className="w-full h-full border-0"
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    </div>

    <p className="text-center text-xs text-white/50 p-3">
      Live streaming powered by Kick
    </p>

  </div>
)}

            {Array.isArray(profileData.prompts) && profileData.prompts.length > 0 && (

              <div className="px-4 space-y-4 mb-6">

                {profileData.prompts.map((prompt: any, i: number) => (

                  <div
                    key={i}
                    className="bg-white/5 p-4 rounded-xl border border-white/10"
                  >

                    <p className="text-xs text-white/50 mb-1">
                      {prompt.question}
                    </p>

                    <p className="text-white">
                      {prompt.answer}
                    </p>

                  </div>

                ))}

              </div>

            )}

            {Array.isArray(profileData.photos) && (
              <div className="space-y-3 px-4">
                {profileData.photos.map((p: string, i: number) => (
                  <img
                    key={i}
                    src={getProfilePhoto([p])}
                    className="w-full rounded-xl"
                  />
                ))}
              </div>
            )}

          </div>

        </div>

      )}

      {selectedUser && profileData && (
        <ReportUserModal
          key={selectedUser}
          open={showReportModal}
          targetId={selectedUser}
          memberName={profileData.username || profileData.name}
          onClose={() => setShowReportModal(false)}
        />
      )}

    </div>
  );
}
