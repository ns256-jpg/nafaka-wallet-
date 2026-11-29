import { clsx } from "clsx";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home, Wallet, PiggyBank, ArrowLeftRight, BarChart3,
  Gift, Settings, Bell, Users, CalendarClock, Split,
  ShieldCheck, X, ChevronLeft, ChevronRight, HandCoins,
} from "lucide-react";

interface SidebarProps {
  active: string;
  setActive: (page: string) => void;
  unreadCount: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
}

const navItems = [
  { name: "Dashboard", icon: Home },
  { name: "Wallet", icon: Wallet },
  { name: "Vault", icon: PiggyBank },
  { name: "Transactions", icon: ArrowLeftRight },
  { name: "Groups", icon: Users },
  { name: "Loans", icon: HandCoins },
  { name: "Splits", label: "Shared expenses", icon: Split },
  { name: "Scheduled", icon: CalendarClock },
  { name: "Analytics", icon: BarChart3 },
  { name: "Rewards", icon: Gift },
  { name: "Notifications", icon: Bell, badge: true },
  { name: "Settings", icon: Settings },
];

export function Sidebar({
  active, setActive, unreadCount, open, setOpen, collapsed, setCollapsed,
}: SidebarProps) {
  const handleNav = (name: string) => {
    setActive(name);
    setOpen(false);
  };

  // Group detail belongs under Groups in the menu
  const highlight = active === "GroupDetail" ? "Groups" : active;

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        className={clsx(
          "fixed top-0 left-0 z-40 h-full bg-surface border-r border-border flex flex-col",
          "transition-all duration-300 ease-in-out",
          "lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          collapsed ? "lg:w-16" : "lg:w-56",
          "w-56"
        )}
      >
        {/* Header */}
        <div className={clsx(
          "flex items-center h-16 px-4 border-b border-border",
          collapsed ? "lg:justify-center" : "justify-between"
        )}>
          {!collapsed && (
            <span className="font-bold text-lg text-foreground tracking-wide">NAFAKA</span>
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOpen(false)}
              className="lg:hidden text-muted-foreground hover:text-foreground p-1"
            >
              <X size={18} />
            </button>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-card transition-colors"
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {navItems.map(({ name, label, icon: Icon, badge }: any) => {
            const isActive = highlight === name;
            return (
              <button
                key={name}
                onClick={() => handleNav(name)}
                className={clsx(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
                  isActive
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-card"
                )}
                title={collapsed ? name : undefined}
              >
                <div className="relative flex-shrink-0">
                  <Icon size={18} />
                  {badge && unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-danger text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </div>
                {!collapsed && <span>{label || name}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className={clsx(
          "p-3 border-t border-border",
          collapsed ? "flex justify-center" : ""
        )}>
          <div className={clsx(
            "flex items-center gap-2 text-xs text-muted-foreground",
            collapsed && "justify-center"
          )}>
            <ShieldCheck size={14} className="text-success flex-shrink-0" />
            {!collapsed && <span>Secured by NAFAKA</span>}
          </div>
        </div>
      </motion.aside>
    </>
  );
}