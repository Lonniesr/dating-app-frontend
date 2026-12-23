
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Radio,
  Play,
  RefreshCw,
  UserRound,
  X,
} from "lucide-react";

import apiClient from "../services/apiClient";

interface LiveMember {
  id: string;
  name: string | null;
  username: string | null;
  age: number | null;
  verified: boolean;
  photoUrl: string | null;
  kickIsLive: boolean;
  kickChannelSlug: string;
  kickStreamTitle: string | null;
  kickStreamStartedAt: string | null;
}

interface LiveNowResponse {
  count: number;
  members: LiveMember[];
}

export default function LiveNowPage() {
  const navigate = useNavigate();

  const [members, setMembers] = useState<LiveMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selectedMemberId, setSelectedMemberId] =
    useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  /* =========================
     LOAD LIVE MEMBERS
  ========================= */

  useEffect(() => {
    let cancelled = false;
    let requestInProgress = false;

    const controller = new AbortController();

    async function loadLiveMembers() {
      if (cancelled || requestInProgress) return;

      requestInProgress = true;
      setRefreshing(true);

      try {
        const response = await apiClient.get<LiveNowResponse>(
          "/api/kick/live-now",
          {
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (cancelled) return;

        if (!Array.isArray(response.data.members)) {
          throw new Error("Invalid live members response");
        }

        const liveMembers = response.data.members.filter(
          (member) =>
            member.kickIsLive &&
            member.verified &&
            Boolean(member.kickChannelSlug)
        );

        setMembers(liveMembers);
        setError("");

        // Close the player if the member is no longer
        // live or no longer visible to this viewer.
        setSelectedMemberId((currentId) => {
          if (!currentId) return null;

          return liveMembers.some(
            (member) => member.id === currentId
          )
            ? currentId
            : null;
        });

      } catch {
        if (cancelled) return;

        // Do not retain potentially outdated visibility
        // information when the request fails.
        setMembers([]);
        setSelectedMemberId(null);

        setError(
          "Unable to load live members. Please try again."
        );

      } finally {
        requestInProgress = false;

        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadLiveMembers();

    const interval = window.setInterval(() => {
      void loadLiveMembers();
    }, 30000);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [refreshKey]);

  const selectedMember = members.find(
    (member) => member.id === selectedMemberId
  );

  function getMemberName(member: LiveMember) {
    return member.name || member.username || "LynQ Member";
  }

  /* =========================
     LOADING STATE
  ========================= */

  if (loading) {
    return (
      <div className="p-6 text-white space-y-6">

        <h1 className="text-2xl font-bold">
          Live Now
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse bg-white/5 border border-white/10 rounded-xl overflow-hidden"
            >
              <div className="aspect-[4/3] bg-white/10" />

              <div className="p-4 space-y-3">
                <div className="h-5 bg-white/10 rounded w-1/2" />
                <div className="h-4 bg-white/10 rounded w-3/4" />
                <div className="h-10 bg-white/10 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 text-white space-y-6">

      {/* PAGE HEADER */}

      <div className="flex items-start justify-between gap-4">

        <div>
          <div className="flex items-center gap-3 flex-wrap">

            <Radio
              size={26}
              className="text-red-500"
            />

            <h1 className="text-2xl font-bold">
              Live Now
            </h1>

            {!error && members.length > 0 && (
              <span className="flex items-center gap-2 bg-red-500/15 border border-red-500/30 text-red-400 text-sm font-semibold px-3 py-1 rounded-full">

                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />

                {members.length} Live
              </span>
            )}
          </div>

          <p className="text-white/60 text-sm mt-2">
            Meet LynQ members who are streaming right now.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => setRefreshKey((key) => key + 1)}
          className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-50 rounded-lg px-3 py-2 text-sm transition"
          aria-label="Refresh live members"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />

          <span className="hidden sm:inline">
            Refresh
          </span>
        </button>
      </div>

      {/* ERROR STATE */}

      {error && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 text-center"
        >
          <p className="text-red-400 mb-4">
            {error}
          </p>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => setRefreshKey((key) => key + 1)}
            className="bg-white/10 hover:bg-white/20 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold"
          >
            Try Again
          </button>
        </div>
      )}

      {/* EMPTY STATE */}

      {!error && members.length === 0 && (
        <div className="bg-white/5 border border-white/10 rounded-xl p-10 text-center">

          <Radio
            size={48}
            className="mx-auto text-white/30 mb-4"
          />

          <h2 className="text-xl font-semibold mb-2">
            Nobody is live right now
          </h2>

          <p className="text-white/60 text-sm mb-6">
            Check back soon to catch LynQ members live.
          </p>

          <button
            type="button"
            onClick={() => navigate("/user/discover")}
            className="px-5 py-2 bg-yellow-500 text-black rounded-lg font-semibold hover:bg-yellow-400 transition"
          >
            Explore Discover
          </button>
        </div>
      )}

      {/* LIVE MEMBER CARDS */}

      {!error && members.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">

          {members.map((member) => (
            <div
              key={member.id}
              className="group bg-white/5 border border-white/10 hover:border-white/20 rounded-xl overflow-hidden transition"
            >

              {/* PROFILE PHOTO */}

              <div className="relative aspect-[4/3] bg-zinc-900 overflow-hidden">

                <img
                  src={member.photoUrl || "/default-avatar.png"}
                  alt={getMemberName(member)}
                  loading="lazy"
                  onError={(event) => {
                    const image = event.currentTarget;

                    if (!image.src.endsWith("/default-avatar.png")) {
                      image.src = "/default-avatar.png";
                    }
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full">

                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />

                  LIVE NOW
                </div>

                <div className="absolute bottom-3 left-3 right-3">

                  <div className="flex items-center gap-2">

                    <h2 className="text-xl font-bold truncate">
                      {getMemberName(member)}
                      {member.age ? `, ${member.age}` : ""}
                    </h2>

                    {member.verified && (
                      <BadgeCheck
                        size={21}
                        className="text-blue-400 shrink-0"
                        aria-label="Verified member"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* STREAM INFORMATION */}

              <div className="p-4 space-y-4">

                <div>
                  <p className="font-semibold truncate">
                    {member.kickStreamTitle || "Live on Kick"}
                  </p>

                  <p className="text-white/40 text-xs mt-1 truncate">
                    Streaming via Kick
                  </p>
                </div>

                <div className="flex gap-2">

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMemberId(member.id)
                    }
                    className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white px-3 py-2.5 rounded-lg text-sm font-semibold transition"
                  >
                    <Play size={16} fill="currentColor" />
                    Watch Live
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/user/profile/${encodeURIComponent(member.id)}`
                      )
                    }
                    className="flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black px-3 py-2.5 rounded-lg text-sm font-semibold transition"
                  >
                    <UserRound size={16} />
                    Profile
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* EMBEDDED KICK PLAYER */}

      {selectedMember && (
        <div
          className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedMemberId(null)}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${getMemberName(selectedMember)} live stream`}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl"
          >

            {/* PLAYER HEADER */}

            <div className="flex items-center justify-between gap-3 p-4">

              <div className="flex items-center gap-3 min-w-0">

                <img
                  src={
                    selectedMember.photoUrl ||
                    "/default-avatar.png"
                  }
                  alt={getMemberName(selectedMember)}
                  className="w-11 h-11 rounded-full object-cover border border-white/20"
                />

                <div className="min-w-0">

                  <div className="flex items-center gap-2">

                    <span className="font-semibold truncate">
                      {getMemberName(selectedMember)}
                    </span>

                    <BadgeCheck
                      size={18}
                      className="text-blue-400 shrink-0"
                    />

                    <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-1 rounded-full">
                      LIVE
                    </span>
                  </div>

                  <p className="text-white/50 text-xs truncate mt-1">
                    {selectedMember.kickStreamTitle ||
                      "Live on Kick"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMemberId(null)}
                aria-label="Close live stream"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition"
              >
                <X size={22} />
              </button>
            </div>

            {/* KICK VIDEO */}

            <div className="aspect-video bg-black">

              <iframe
                key={selectedMember.kickChannelSlug}
                src={`https://player.kick.com/${encodeURIComponent(
                  selectedMember.kickChannelSlug
                )}?autoplay=true&muted=true`}
                title={`${getMemberName(selectedMember)} live on Kick`}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>

            {/* PLAYER FOOTER */}

            <div className="flex items-center justify-between gap-3 p-4">

              <p className="text-white/40 text-xs">
                Live stream powered by Kick
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedMemberId(null);

                  navigate(
                    `/user/profile/${encodeURIComponent(
                      selectedMember.id
                    )}`
                  );
                }}
                className="bg-yellow-500 hover:bg-yellow-400 text-black font-semibold text-sm px-4 py-2 rounded-lg transition"
              >
                View Profile
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
