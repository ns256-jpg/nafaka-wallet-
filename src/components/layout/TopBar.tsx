import { Bell, Menu, LogOut, User } from "lucide-react";
import { clsx } from "clsx";
import { useState } from "react";
import type { User as UserType } from "../../types";
interface TopBarProps {
  user: UserType;
  unreadCount: number;
  onMenuClick: () => void;
  onNavigate: (page: string) => void;
  onLogout: () => void;
  collapsed: boolean;
}

export function TopBar({
  user, unreadCount, onMenuClick, onNavigate, onLogout, collapsed,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header
      className={clsx(
        "fixed top-0 right-0 z-20 h-16 bg-surface/80 backdrop-blur-md border-b border-border",
        "flex items-center justify-between px-4 transition-all duration-300",
        "left-0 lg:left-16",
        !collapsed && "lg:left-56"
      )}
    >
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden text-muted hover:text-white p-2 rounded-xl hover:bg-card transition-colors"
        >
          <Menu size={20} />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span className="text-sm text-muted hidden sm:block">Live</span>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <button
          onClick={() => onNavigate("Notifications")}
          className="relative p-2 rounded-xl text-muted hover:text-white hover:bg-card transition-colors"
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 bg-danger text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 p-2 rounded-xl hover:bg-card transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
              <span className="text-primary font-bold text-sm">
                {user.fullName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium text-white leading-none">
                {user.fullName.split(" ")[0]}
              </p>
              <p className="text-xs text-muted">@{user.username}</p>
            </div>
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setDropdownOpen(false)}
              />
              <div className="absolute right-0 top-full mt-2 w-48 bg-card border border-border rounded-2xl shadow-card z-20 overflow-hidden">
                <div className="p-3 border-b border-border">
                  <p className="text-sm font-medium text-white">{user.fullName}</p>
                  <p className="text-xs text-muted">@{user.username}</p>
                </div>
                <button
                  onClick={() => { onNavigate("Settings"); setDropdownOpen(false); }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-muted hover:text-white hover:bg-surface transition-colors"
                >
                  <User size={15} />
                  Settings
                </button>
                <button
                  onClick={onLogout}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-danger hover:bg-surface transition-colors"
                >
                  <LogOut size={15} />
                  Logout
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}