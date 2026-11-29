import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon, cx } from "../shared/ui";
import type { IconName } from "../shared/ui";

interface NavItem {
  key: string;
  label: string;
  icon: IconName;
}

const MAIN: NavItem[] = [
  { key: "Dashboard", label: "Home", icon: "home" },
  { key: "Wallet", label: "Wallet", icon: "wallet" },
  { key: "Groups", label: "Groups", icon: "users" },
  { key: "Transactions", label: "Activity", icon: "list" },
];

const MORE: NavItem[] = [
  { key: "Vault", label: "Savings", icon: "vault" },
  { key: "Loans", label: "Loans", icon: "loans" },
  { key: "Splits", label: "Shared expenses", icon: "split" },
  { key: "Scheduled", label: "Scheduled payments", icon: "calendar" },
  { key: "Analytics", label: "Spending insights", icon: "chart" },
  { key: "Notifications", label: "Notifications", icon: "bell" },
  { key: "Settings", label: "Settings", icon: "settings" },
];

interface Props {
  active: string;
  setActive: (key: string) => void;
  unreadCount: number;
  name: string;
  username?: string;
  onLogout: () => void;
  banners?: ReactNode;
  children: ReactNode;
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
      {count > 9 ? "9+" : count}
    </span>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-[13px] font-bold text-primary-foreground">N</span>
      <span className="text-[15px] font-semibold tracking-tight">NAFAKA</span>
    </div>
  );
}

const initials = (name: string): string => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "N") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

function ProfileMenu({ name, username, onGo, onLogout }: { name: string; username?: string; onGo: (key: string) => void; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-secondary";

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Your account"
        aria-expanded={open}
        className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary ring-1 ring-primary/30 hover:bg-primary/25"
      >
        {initials(name)}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-border bg-card p-2 shadow-card">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{name}</p>
            {username && <p className="truncate text-xs text-muted-foreground">@{username}</p>}
          </div>
          <div className="my-1 border-t border-border" />
          <button className={item} onClick={() => { setOpen(false); onGo("Settings"); }}>
            <Icon name="settings" size={18} className="text-muted-foreground" /> Settings
          </button>
          <button className={item} onClick={() => { setOpen(false); onGo("Analytics"); }}>
            <Icon name="chart" size={18} className="text-muted-foreground" /> Spending insights
          </button>
          <div className="my-1 border-t border-border" />
          <button className={cx(item, "text-danger")} onClick={() => { setOpen(false); onLogout(); }}>
            <Icon name="logout" size={18} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Bell({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="relative grid h-10 w-10 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Notifications">
      <Icon name="bell" />
      {count > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />}
    </button>
  );
}

export function AppShell({ active, setActive, unreadCount, name, username, onLogout, banners, children }: Props) {
  const [moreOpen, setMoreOpen] = useState(false);
  const current = active === "GroupDetail" ? "Groups" : active;
  const inMore = MORE.some((m) => m.key === current);
  const title = [...MAIN, ...MORE].find((i) => i.key === current)?.label ?? "NAFAKA";

  const go = (key: string) => {
    setActive(key);
    setMoreOpen(false);
  };

  const railItem = (item: NavItem) => (
    <button
      key={item.key}
      onClick={() => go(item.key)}
      className={cx(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        current === item.key ? "bg-sidebar-accent text-foreground" : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
      )}
    >
      <Icon name={item.icon} size={18} />
      <span className="flex-1 text-left">{item.label}</span>
      {item.key === "Notifications" && <Badge count={unreadCount} />}
    </button>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop: side rail */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex">
        <div className="px-3 pb-6">
          <Logo />
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {MAIN.map(railItem)}
          <div className="my-2 border-t border-sidebar-border" />
          {MORE.map(railItem)}
        </nav>
      </aside>

      <div className="lg:pl-60">
        {/* Desktop: top bar with the page title, notifications and your account */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-border bg-background/90 px-6 backdrop-blur lg:flex">
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <div className="flex items-center gap-1">
            <Bell count={unreadCount} onClick={() => go("Notifications")} />
            <ProfileMenu name={name} username={username} onGo={go} onLogout={onLogout} />
          </div>
        </header>

        {/* Phone: top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <Bell count={unreadCount} onClick={() => go("Notifications")} />
            <ProfileMenu name={name} username={username} onGo={go} onLogout={onLogout} />
          </div>
        </header>

        {banners && <div className="space-y-2 px-4 pt-3 sm:px-6">{banners}</div>}

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10">{children}</main>
      </div>

      {/* Phone: bottom bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {MAIN.map((item) => (
            <button
              key={item.key}
              onClick={() => go(item.key)}
              className={cx("flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", current === item.key ? "text-primary" : "text-muted-foreground")}
            >
              <Icon name={item.icon} size={22} />
              {item.label}
            </button>
          ))}
          <button
            onClick={() => setMoreOpen(true)}
            className={cx("flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium", inMore ? "text-primary" : "text-muted-foreground")}
          >
            <Icon name="more" size={22} />
            More
          </button>
        </div>
      </nav>

      {/* Phone: the "More" sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.button
              aria-label="Close menu"
              className="absolute inset-0 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              className="pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-3"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
              <div className="flex flex-col">
                {MORE.map((item) => (
                  <button key={item.key} onClick={() => go(item.key)} className="flex items-center gap-3 rounded-xl px-2 py-3 text-left text-[15px] hover:bg-secondary">
                    <Icon name={item.icon} size={20} className="text-muted-foreground" />
                    <span className="flex-1">{item.label}</span>
                    {item.key === "Notifications" && <Badge count={unreadCount} />}
                    <Icon name="chevron" size={16} className="text-muted-foreground" />
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}