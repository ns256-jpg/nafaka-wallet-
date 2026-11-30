import { Component, useCallback, useEffect, useRef, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { User } from "./types";
import { authAPI, walletAPI, getToken, setToken, clearToken } from "./services/api";
import { AppShell } from "./components/layout/AppShell";
import { Button } from "./components/shared/ui";
import { dateTime } from "./lib/format";

import { AuthPage } from "./pages/Auth";
import { DashboardPage } from "./pages/Dashboard";
import { WalletPage } from "./pages/Wallet";
import { VaultPage } from "./pages/Vault";
import { TransactionsPage } from "./pages/Transactions";
import { AnalyticsPage } from "./pages/Analytics";
import { GroupsPage } from "./pages/Groups";
import { GroupDetailPage } from "./pages/GroupDetail";
import { LoansPage } from "./pages/Loans";
import { SplitsPage } from "./pages/Splits";
import { ScheduledPage } from "./pages/Scheduled";
import { NotificationsPage } from "./pages/Notifications";
import { SettingsPage } from "./pages/Settings";
import { AdminPage } from "./pages/Admin";

const IDLE_MS = 28 * 60 * 1000; // the server ends a session after 30 idle minutes
const POLL_MS = 15_000;

const readUser = (): User | null => {
  try {
    const raw = localStorage.getItem("nafaka_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    localStorage.removeItem("nafaka_user"); // broken saved data must never crash the app
    return null;
  }
};

// ─── Safety nets ──────────────────────────────────────────────
class RootBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App error:", error, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const clear = () => {
      Object.keys(localStorage).filter((k) => k !== "nafaka_device").forEach((k) => localStorage.removeItem(k));
      location.reload();
    };
    return (
      <div className="grid min-h-screen place-items-center bg-background p-6 text-center">
        <div className="max-w-sm">
          <p className="text-lg font-semibold">NAFAKA hit a problem</p>
          <p className="mt-2 text-sm text-muted-foreground">Reload the page. If it keeps happening, clear the saved data and sign in again.</p>
          <div className="mt-5 flex flex-col gap-2">
            <Button onClick={() => location.reload()}>Reload</Button>
            <Button variant="secondary" onClick={clear}>Clear saved data and start again</Button>
          </div>
        </div>
      </div>
    );
  }
}

class ScreenBoundary extends Component<{ children: ReactNode; resetKey: string; onHome: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Screen error:", error, info.componentStack);
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <p className="text-lg font-semibold">This screen isn't ready yet</p>
        <p className="mt-2 text-sm text-muted-foreground">It is being rebuilt for the new NAFAKA. The rest of the app still works.</p>
        <Button className="mt-5" onClick={this.props.onHome}>Back to Home</Button>
      </div>
    );
  }
}

function Banner({ tone, children }: { tone: "warn" | "bad"; children: ReactNode }) {
  return (
    <div
      className={
        tone === "bad"
          ? "rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger"
          : "rounded-xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-sm text-warn"
      }
    >
      {children}
    </div>
  );
}

const pageVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

// ─── The app ──────────────────────────────────────────────────
function Inner() {
  const [token, setTokenState] = useState<string | null>(getToken());
  const [user, setUser] = useState<User | null>(readUser);
  const [notice, setNotice] = useState<string | null>(null);
  const [active, setActive] = useState("Dashboard");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  // The wallet summary: balance, pending money, limits, PIN state, hold and freeze.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [summary, setSummary] = useState<any>(null);
  const [waking, setWaking] = useState(false);
  const lastActive = useRef(Date.now());

  const signedIn = !!token && !!user;
  const isAdmin = user?.role === "ADMIN";

  const signOutNow = useCallback((message?: string) => {
    clearToken();
    localStorage.removeItem("nafaka_user");
    setTokenState(null);
    setUser(null);
    setSummary(null);
    setActive("Dashboard");
    setNotice(message ?? null);
  }, []);

  const logout = useCallback(() => {
    void authAPI.logout().catch(() => undefined);
    signOutNow();
  }, [signOutNow]);

  // The server says the session ended, or the free server is waking up.
  useEffect(() => {
    const onOut = (e: Event) => {
      const reason = (e as CustomEvent).detail?.reason;
      signOutNow(reason === "SESSION_IDLE" ? "You were signed out because you were inactive." : "Your session ended. Please sign in again.");
    };
    const onWake = () => setWaking(true);
    window.addEventListener("nafaka:signed-out", onOut);
    window.addEventListener("nafaka:server-waking", onWake);
    return () => {
      window.removeEventListener("nafaka:signed-out", onOut);
      window.removeEventListener("nafaka:server-waking", onWake);
    };
  }, [signOutNow]);

  // Sign out after 28 minutes without any activity on this device.
  useEffect(() => {
    if (!signedIn) return;
    const mark = () => {
      lastActive.current = Date.now();
    };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActive.current > IDLE_MS) {
        void authAPI.logout().catch(() => undefined);
        signOutNow("You were signed out because you were inactive.");
      }
    }, 30_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, mark));
      clearInterval(timer);
    };
  }, [signedIn, signOutNow]);

  const refreshSummary = useCallback(async () => {
    if (!getToken() || isAdmin) return;
    try {
      const d = await walletAPI.getBalance();
      setSummary(d);
      setWaking(false);
    } catch {
      // "signed out" and "starting up" are announced by the api layer
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!signedIn || isAdmin) return;
    void refreshSummary();
    const t = setInterval(() => {
      if (!document.hidden) void refreshSummary();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [signedIn, isAdmin, refreshSummary]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleSignedIn = (data: { token: string; user: User } & Record<string, any>) => {
    setToken(data.token);
    localStorage.setItem("nafaka_user", JSON.stringify(data.user));
    lastActive.current = Date.now();
    setTokenState(data.token);
    setUser(data.user);
    setNotice(null);
    setActive("Dashboard");
  };

  // The current sign-in screen calls these two. The new one (next step) calls handleSignedIn.
const handleLogin = async (
  email: string,
  password: string,
  deviceCode?: string
) => {
  const data = await authAPI.login(email, password, deviceCode);

  if (data.token) {
    handleSignedIn(data);
  }

  return data;
};
  const handleRegister = async (form: {
  fullName: string;
  email: string;
  phone: string;
  username: string;
  password: string;
}) => {
  return await authAPI.register(form);
};
const handleVerifyEmail = async (email: string, code: string) => {
  await authAPI.verifyEmail(email, code);
};

const handleResendVerification = async (email: string) => {
  await authAPI.resendVerification(email);
};

  if (!signedIn) {
    return (
      <>
        {notice && <div className="bg-warn/10 px-4 py-2.5 text-center text-sm text-warn">{notice}</div>}
<AuthPage
  onLogin={handleLogin}
  onRegister={handleRegister}
  onVerifyEmail={handleVerifyEmail}
  onResendVerification={handleResendVerification}
/>      </>
    );
  }

  if (isAdmin) return <AdminPage onLogout={logout} />;

  const openGroup = (id: string) => {
    setSelectedGroupId(id);
    setActive("GroupDetail");
  };

  const pageProps = {
    user: user as User,
    summary,
    balance: summary ? Number(summary.balance) : null,
    balanceLoading: !summary,
    refreshBalance: refreshSummary,
    refreshUnread: refreshSummary,
    navigate: setActive,
    openGroup,
    groupId: selectedGroupId,
  };

  const renderPage = () => {
    switch (active) {
      case "Dashboard": return <DashboardPage {...pageProps} />;
      case "Wallet": return <WalletPage {...pageProps} />;
      case "Vault": return <VaultPage {...pageProps} />;
      case "Transactions": return <TransactionsPage {...pageProps} />;
      case "Analytics": return <AnalyticsPage {...pageProps} />;
      case "Groups": return <GroupsPage {...pageProps} />;
      case "GroupDetail": return <GroupDetailPage {...pageProps} />;
      case "Loans": return <LoansPage {...pageProps} />;
      case "Splits": return <SplitsPage {...pageProps} />;
      case "Scheduled": return <ScheduledPage {...pageProps} />;
      case "Notifications": return <NotificationsPage {...pageProps} />;
      case "Settings": return <SettingsPage {...pageProps} />;
      default: return <DashboardPage {...pageProps} />;
    }
  };

  const banners = (
    <>
      {waking && <Banner tone="warn">NAFAKA is starting up. This can take up to a minute.</Banner>}
      {summary?.account?.frozen && <Banner tone="bad">Your account is frozen. You can look around, but money can't move.</Banner>}
      {summary?.securityHold?.active && (
        <Banner tone="warn">Sends and withdrawals are paused until {dateTime(summary.securityHold.until)} after a recent security change.</Banner>
      )}
    </>
  );

  const display = (user as unknown as { fullName?: string; username?: string }) || {};

  return (
    <AppShell
      active={active}
      setActive={setActive}
      unreadCount={Number(summary?.unreadNotifications ?? 0)}
      name={summary?.fullName || display.fullName || "Your account"}
      username={summary?.username || display.username}
      onLogout={logout}
      banners={banners}
    >
      <ScreenBoundary resetKey={active} onHome={() => setActive("Dashboard")}>
        <AnimatePresence mode="wait">
          <motion.div key={active} variants={pageVariants} initial="initial" animate="animate" exit="exit" transition={{ duration: 0.15 }}>
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </ScreenBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <RootBoundary>
      <Inner />
    </RootBoundary>
  );
}