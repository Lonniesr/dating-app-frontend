
import { Outlet, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import MobileNav from "../layout/MobileNav";
import { useUserAuth } from "../context/UserAuthContext";
import apiClient from "../../services/apiClient";

export default function UserLayout() {
  const { badges } = useUserAuth();
  const [liveCount, setLiveCount] = useState(0);

  /* =========================
     LIVE NOW COUNTER
  ========================= */

  useEffect(() => {
    let cancelled = false;
    let requestInProgress = false;

    const controller = new AbortController();

    const loadLiveCount = async () => {
      if (cancelled || requestInProgress) return;

      requestInProgress = true;

      try {
        const response = await apiClient.get(
          "/api/kick/live-now",
          {
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (cancelled) return;

        const count = response.data?.count;

        setLiveCount(
          Number.isSafeInteger(count) && count >= 0
            ? count
            : 0
        );
      } catch {
        if (!cancelled) {
          setLiveCount(0);
        }
      } finally {
        requestInProgress = false;
      }
    };

    void loadLiveCount();

    const interval = window.setInterval(() => {
      void loadLiveCount();
    }, 30000);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
    };
  }, []);

  const base =
    "flex items-center justify-between px-4 py-2 rounded-lg transition font-medium";

  const inactive =
    "text-white/70 hover:text-yellow-400 hover:bg-white/5";

  const active =
    "text-yellow-400 bg-yellow-500/10 border border-yellow-500/20";

  function Badge({
    count,
  }: {
    count: number;
  }) {
    if (!count) return null;

    return (
      <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
        {count > 99 ? "99+" : count}
      </span>
    );
  }

  return (
    <div className="min-h-screen w-full bg-black text-white flex">
      {/* Sidebar */}
      <aside className="w-64 bg-white/5 border-r border-white/10 p-6 hidden md:block">
        <h1 className="text-xl font-bold mb-8 text-yellow-500">
          LynQ
        </h1>

        <nav className="space-y-2">
          <NavLink
            to="matches"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <div className="flex items-center justify-between w-full">
              <span>Matches</span>
              <Badge count={badges.newMatches} />
            </div>
          </NavLink>

          {/* Live Now */}
          <NavLink
            to="live-now"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <Radio
                  size={19}
                  className={
                    liveCount > 0
                      ? "text-red-500 animate-pulse"
                      : "text-red-500"
                  }
                />
                <span>Live Now</span>
              </div>

              <Badge count={liveCount} />
            </div>
          </NavLink>

          <NavLink
            to="messages"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <div className="flex items-center justify-between w-full">
              <span>Messages</span>
              <Badge count={badges.unreadMessages} />
            </div>
          </NavLink>

          <NavLink
            to="requests"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <div className="flex items-center justify-between w-full">
              <span>Requests</span>
              <Badge count={badges.photoRequests} />
            </div>
          </NavLink>

          <NavLink
            to="profile"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <span>My Profile</span>
          </NavLink>

          <NavLink
            to="settings"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            <span>Settings</span>
          </NavLink>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-8 pb-24">
        <main className="space-y-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
       <MobileNav liveCount={liveCount} />     
    </div>
  );
}
