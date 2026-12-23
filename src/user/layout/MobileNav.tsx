
import { NavLink, useLocation } from "react-router-dom";
import {
  MessageCircle,
  Users,
  Flame,
  User,
  Settings,
  Radio,
} from "lucide-react";
import { userNav } from "../nav/UserNavConfig";

interface MobileNavProps {
  liveCount?: number;
}

export default function MobileNav({
  liveCount = 0,
}: MobileNavProps) {
  const location = useLocation();

  const base =
    "flex flex-col items-center justify-center flex-1 min-w-0 py-2 text-xs transition font-medium";

  const inactive = "text-white/60";
  const active = "text-yellow-400";

  const isActive = (path: string) =>
    location.pathname.startsWith(path);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 md:hidden">

      <div className="bg-black border-t border-white/10 flex items-center h-16 relative">

        {/* Matches */}
        <NavLink
          to={userNav.matches.path}
          className={`${base} ${
            isActive(userNav.matches.path) ? active : inactive
          }`}
        >
          <Users size={22} />
          {userNav.matches.label}
        </NavLink>

        {/* Messages */}
        <NavLink
          to={userNav.messages.path}
          className={`${base} ${
            isActive(userNav.messages.path) ? active : inactive
          }`}
        >
          <MessageCircle size={22} />
          {userNav.messages.label}
        </NavLink>

        {/* CENTER NAVIGATION */}
        <div className="relative w-20 shrink-0 h-full flex flex-col items-center">

          {/* CENTER SWIPE BUTTON */}
          <div className="absolute left-1/2 transform -translate-x-1/2 -top-6">

            <NavLink
              to={userNav.discover.path}
              aria-label="Discover"
              className="bg-yellow-500 text-black w-16 h-16 rounded-full flex items-center justify-center shadow-xl border border-yellow-300 hover:scale-110 transition"
            >
              <Flame size={32} />
            </NavLink>

          </div>

          {/* LIVE NOW */}
          <NavLink
            to="/user/live-now"
            className={`absolute bottom-0.5 flex items-center justify-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap transition ${
              isActive("/user/live-now")
                ? "bg-red-500/20 text-red-400"
                : "text-red-500 hover:bg-red-500/10"
            }`}
          >
            <Radio
              size={12}
              className={
                liveCount > 0
                  ? "animate-pulse"
                  : ""
              }
            />

            <span>Live Now</span>

            {liveCount > 0 && (
              <span
                className="absolute -top-2 -right-1 bg-red-600 text-white text-[9px] font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center"
                aria-label={`${liveCount} live members`}
              >
                {liveCount > 99 ? "99+" : liveCount}
              </span>
            )}
          </NavLink>

        </div>

        {/* Profile */}
        <NavLink
          to={userNav.profile.path}
          className={`${base} ${
            isActive(userNav.profile.path) ? active : inactive
          }`}
        >
          <User size={22} />
          {userNav.profile.label}
        </NavLink>

        {/* Settings */}
        <NavLink
          to="/user/settings"
          className={`${base} ${
            isActive("/user/settings") ? active : inactive
          }`}
        >
          <Settings size={22} />
          Settings
        </NavLink>

      </div>
    </div>
  );
}
