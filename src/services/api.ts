const API = "https://nafaka-api.onrender.com/api";

const TOKEN_KEY = "nafaka_token";
const DEVICE_KEY = "nafaka_device";
const SIGNED_OUT_CODES = new Set(["SESSION_ENDED", "SESSION_IDLE", "SESSION_EXPIRED"]);

// ─── Token and device ─────────────────────────────────────────
export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string): void => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY);

const randomId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

// A random id kept on this device. The server uses it to recognise a trusted device.
export const deviceId = (): string => {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = randomId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
};

// One key per payment attempt. The server returns the first result if the same key arrives twice.
export const newKey = (): string => randomId();

// ─── Errors ───────────────────────────────────────────────────
export class ApiError extends Error {
  status: number;
  code?: string;
  data: any;
  constructor(message: string, status: number, code?: string, data?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data ?? {};
  }
}

export const errorText = (err: unknown): string =>
  err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.";

export const errorCode = (err: unknown): string | undefined => (err instanceof ApiError ? err.code : undefined);

// ─── The one request function ─────────────────────────────────
export type ApiOptions = Omit<RequestInit, "body"> & {
  body?: string | Record<string, unknown>;
  key?: string; // Idempotency-Key for payments
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const WAKING_STATUS = new Set([502, 503, 504]);

const signOut = (reason: string) => {
  clearToken();
  window.dispatchEvent(new CustomEvent("nafaka:signed-out", { detail: { reason } }));
};

export const apiFetch = async (path: string, options: ApiOptions = {}): Promise<any> => {
  const { key, body, headers, method = "GET", ...rest } = options;
  const token = getToken();
  const isRead = method.toUpperCase() === "GET";
  const attempts = isRead ? 4 : 1; // a payment is never repeated automatically

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 75_000);
    try {
      const res = await fetch(`${API}${path}`, {
        ...rest,
        method,
        signal: ctrl.signal,
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
        headers: {
          "Content-Type": "application/json",
          "x-device-id": deviceId(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(key ? { "Idempotency-Key": key } : {}),
          ...(headers as Record<string, string> | undefined),
        },
      });
      clearTimeout(timer);

      const text = await res.text();
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      // The free server sleeps when nobody visits. Its first answer is a plain web page, not JSON.
      const waking = WAKING_STATUS.has(res.status) || (!res.ok && text.trim().startsWith("<"));
      if (waking) {
        window.dispatchEvent(new CustomEvent("nafaka:server-waking"));
        if (attempt < attempts) {
          await sleep(attempt * 5000);
          continue;
        }
        throw new ApiError("NAFAKA is starting up. This can take up to a minute. Please try again.", res.status, "SERVER_WAKING");
      }

      if (!res.ok) {
        if (token && data?.code && SIGNED_OUT_CODES.has(data.code)) signOut(data.code);
        throw new ApiError(data?.error || "Request failed", res.status, data?.code, data);
      }
      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ApiError) throw err;
      if (attempt < attempts) {
        await sleep(attempt * 4000);
        continue;
      }
      throw new ApiError("We couldn't reach NAFAKA. Check your connection and try again.", 0, "NETWORK");
    }
  }
  throw new ApiError("We couldn't reach NAFAKA. Check your connection and try again.", 0, "NETWORK");
};

// Downloads a file the server builds (admin CSV exports). The sign-in token can't ride on a plain link.
export const downloadFile = async (path: string, filename: string): Promise<void> => {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${getToken() ?? ""}`, "x-device-id": deviceId() } });
  if (!res.ok) throw new ApiError("The download failed. Please try again.", res.status);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// ─── Confirming a payment ─────────────────────────────────────
// Every payment sends either the PIN or a passkey answer (from the browser).
export type PaymentAuth = { pin?: string; passkey?: unknown };
const withAuth = (auth?: PaymentAuth | string): PaymentAuth => (typeof auth === "string" ? { pin: auth } : auth ?? {});

const qs = (p: Record<string, string | number | boolean | undefined | null> = {}): string => {
  const s = Object.entries(p)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return s ? `?${s}` : "";
};

// ─── Auth ─────────────────────────────────────────────────────
export const authAPI = {
  register: (form: { fullName: string; email: string; phone: string; username: string; password: string }) =>
    apiFetch("/auth/register", { method: "POST", body: form }),
  verifyEmail: (email: string, code: string) => apiFetch("/auth/verify-email", { method: "POST", body: { email, code } }),
  resendVerification: (email: string) => apiFetch("/auth/resend-verification", { method: "POST", body: { email } }),
  login: (email: string, password: string, deviceCode?: string) =>
    apiFetch("/auth/login", { method: "POST", body: { email, password, ...(deviceCode ? { deviceCode } : {}) } }),
  me: () => apiFetch("/auth/me"),
  logout: () => apiFetch("/auth/logout", { method: "POST" }),
  sessions: () => apiFetch("/auth/sessions"),
  revokeOthers: () => apiFetch("/auth/sessions/revoke-others", { method: "POST" }),
  revokeSession: (id: string) => apiFetch(`/auth/sessions/${id}`, { method: "DELETE" }),
  // Forgot password: email code, then a KES 1 M-Pesa prompt, then the new password.
  forgotPassword: (email: string) => apiFetch("/auth/forgot-password", { method: "POST", body: { email } }),
  forgotVerify: (email: string, code: string) => apiFetch("/auth/forgot-password/verify", { method: "POST", body: { email, code } }),
  forgotPhone: (email: string, resetToken: string) => apiFetch("/auth/forgot-password/phone", { method: "POST", body: { email, resetToken } }),
  forgotPhoneStatus: (email: string, resetToken: string, verificationId: string) =>
    apiFetch("/auth/forgot-password/phone-status", { method: "POST", body: { email, resetToken, verificationId } }),
  resetPassword: (email: string, resetToken: string, newPassword: string, verificationId: string) =>
    apiFetch("/auth/reset-password", { method: "POST", body: { email, resetToken, newPassword, verificationId } }),
};

// ─── PIN and passkeys ─────────────────────────────────────────
export const pinAPI = {
  status: () => apiFetch("/pin/status"),
  set: (password: string, pin: string) => apiFetch("/pin/set", { method: "POST", body: { password, pin } }),
  change: (currentPin: string, newPin: string) => apiFetch("/pin/change", { method: "POST", body: { currentPin, newPin } }),
  resetRequest: () => apiFetch("/pin/reset/request", { method: "POST" }),
  resetPhoneStart: () => apiFetch("/pin/reset/phone/start", { method: "POST" }),
  resetPhoneStatus: (verificationId: string) => apiFetch("/pin/reset/phone/status", { method: "POST", body: { verificationId } }),
  resetConfirm: (code: string, password: string, newPin: string, verificationId: string) =>
    apiFetch("/pin/reset/confirm", { method: "POST", body: { code, password, newPin, verificationId } }),
};

export const passkeyAPI = {
  list: () => apiFetch("/passkeys"),
  registerOptions: (pin: string) => apiFetch("/passkeys/register/options", { method: "POST", body: { pin } }),
  registerVerify: (response: unknown, label?: string) => apiFetch("/passkeys/register/verify", { method: "POST", body: { response, label } }),
  remove: (id: string, pin: string) => apiFetch(`/passkeys/${id}/remove`, { method: "POST", body: { pin } }),
  // Ask for a challenge bound to this exact payment. kind is SEND, WITHDRAW, SPLIT_PAY, SCHEDULE, LOAN_APPROVE, LOAN_REPAY, REQUEST_PAY or GROUP_CLOSE.
  authorizeOptions: (action: { kind: string; amount: number; to?: string }) =>
    apiFetch("/passkeys/authorize/options", { method: "POST", body: { action } }),
};

// ─── Wallet and M-Pesa ────────────────────────────────────────
export const walletAPI = {
  getBalance: () => apiFetch("/wallet"), // the full summary: balance, pending, limits, PIN state, hold and freeze
  deposit: (amount: number, key?: string) => apiFetch("/mpesa/deposit", { method: "POST", body: { amount }, key }),
  status: (id: string) => apiFetch(`/mpesa/status/${id}`),
  withdraw: (amount: number, auth?: PaymentAuth | string, key?: string) =>
    apiFetch("/mpesa/withdraw", { method: "POST", body: { amount, ...withAuth(auth) }, key }),
  verifyPhone: () => apiFetch("/mpesa/verify-phone", { method: "POST" }),
  verifyPhoneStatus: (id: string) => apiFetch(`/mpesa/verify-phone/${id}`),
  send: (username: string, amount: number, note?: string, auth?: PaymentAuth | string, opts: { categoryId?: string; key?: string } = {}) =>
    apiFetch("/transactions/send", { method: "POST", body: { username, amount, note, categoryId: opts.categoryId, ...withAuth(auth) }, key: opts.key }),
  request: (username: string, amount: number, note?: string) =>
    apiFetch("/transactions/request", { method: "POST", body: { username, amount, note } }),
  requests: (box?: "incoming" | "outgoing") => apiFetch(`/transactions/requests${qs({ box })}`),
  payRequest: (id: string, auth?: PaymentAuth | string, opts: { categoryId?: string; key?: string } = {}) =>
    apiFetch(`/transactions/requests/${id}/pay`, { method: "POST", body: { categoryId: opts.categoryId, ...withAuth(auth) }, key: opts.key }),
  declineRequest: (id: string) => apiFetch(`/transactions/requests/${id}/decline`, { method: "POST" }),
  cancelRequest: (id: string) => apiFetch(`/transactions/requests/${id}/cancel`, { method: "POST" }),
};

// ─── Old calls kept until the screens that use them are rewritten ───
export const otpAPI = {
  generate: (purpose: string) => apiFetch("/otp/generate", { method: "POST", body: { purpose } }),
  verify: (otp: string, purpose: string) => apiFetch("/otp/verify", { method: "POST", body: { otp, purpose } }),
};
export const rewardsAPI = {
  getAll: () => apiFetch("/rewards"),
  redeem: (userRewardId: string) => apiFetch(`/rewards/${userRewardId}/redeem`, { method: "POST" }),
};

// ─── Transactions ─────────────────────────────────────────────
export const transactionsAPI = {
  getAll: (page = 1, limit = 20, filters: { type?: string; status?: string; categoryId?: string } = {}) =>
    apiFetch(`/transactions${qs({ page, limit, ...filters })}`),
  getOne: (id: string) => apiFetch(`/transactions/${id}`),
  setCategory: (id: string, categoryId: string | null) => apiFetch(`/transactions/${id}/category`, { method: "PATCH", body: { categoryId } }),
};

// ─── Vault ────────────────────────────────────────────────────
export const vaultAPI = {
  get: () => apiFetch("/vault"),
  deposit: (amount: number, key?: string) => apiFetch("/vault/deposit", { method: "POST", body: { amount }, key }),
  withdraw: (amount: number, key?: string) => apiFetch("/vault/withdraw", { method: "POST", body: { amount }, key }),
  setGoal: (goal: number | null, goalName?: string) => apiFetch("/vault/goal", { method: "PATCH", body: { goal, goalName } }),
};

// ─── Notifications ────────────────────────────────────────────
export const notificationsAPI = {
  getAll: (params: { page?: number; limit?: number; unread?: boolean; type?: string; since?: string } = {}) =>
    apiFetch(`/notifications${qs(params)}`),
  unreadCount: () => apiFetch("/notifications/unread-count"),
  get: (id: string) => apiFetch(`/notifications/${id}`),
  markRead: (id: string) => apiFetch(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => apiFetch("/notifications/mark-all-read", { method: "PATCH" }),
  remove: (id: string) => apiFetch(`/notifications/${id}`, { method: "DELETE" }),
  clearRead: () => apiFetch("/notifications/read", { method: "DELETE" }),
};

// ─── Analytics ────────────────────────────────────────────────
export const analyticsAPI = {
  getOverview: () => apiFetch("/analytics/overview"),
  categories: (period: "month" | "last_month" | "30d" | "all" = "month") => apiFetch(`/analytics/categories${qs({ period })}`),
  groups: () => apiFetch("/analytics/groups"),
};

// ─── Settings, limits and categories ──────────────────────────
export const settingsAPI = {
  getProfile: () => apiFetch("/settings/profile"),
  updateProfile: (data: { fullName?: string; phone?: string; username?: string }) => apiFetch("/settings/profile", { method: "PATCH", body: data }),
  security: () => apiFetch("/settings/security"),
  updatePassword: (currentPassword: string, newPassword: string) =>
    apiFetch("/settings/security", { method: "PATCH", body: { currentPassword, newPassword } }),
  getLimits: () => apiFetch("/settings/limits"),
  updateLimits: (dailyLimit: number | null, monthlyLimit: number | null, pin?: string) =>
    apiFetch("/settings/limits", { method: "PATCH", body: { dailyLimit, monthlyLimit, pin } }),
};

export const categoriesAPI = {
  getAll: () => apiFetch("/categories"),
  create: (name: string) => apiFetch("/categories", { method: "POST", body: { name } }),
  delete: (id: string) => apiFetch(`/categories/${id}`, { method: "DELETE" }),
  tag: (transactionId: string, categoryId: string | null) => apiFetch("/categories/tag", { method: "PATCH", body: { transactionId, categoryId } }),
};

// ─── Scheduled payments and shared expenses ───────────────────
export const scheduledAPI = {
  getAll: () => apiFetch("/scheduled"),
  create: (
    data: { recipientUsername: string; amount: number; frequency: string; startDate: string; categoryId?: string },
    auth?: PaymentAuth | string,
    key?: string
  ) => apiFetch("/scheduled", { method: "POST", body: { ...data, ...withAuth(auth) }, key }),
  toggle: (id: string) => apiFetch(`/scheduled/${id}/toggle`, { method: "PATCH" }),
  delete: (id: string) => apiFetch(`/scheduled/${id}`, { method: "DELETE" }),
};

export const splitsAPI = {
  getAll: () => apiFetch("/splits"),
  getOne: (id: string) => apiFetch(`/splits/${id}`),
  create: (data: { description: string; totalAmount: number; participantUsernames: string[] }, key?: string) =>
    apiFetch("/splits", { method: "POST", body: data, key }),
  pay: (id: string, auth?: PaymentAuth | string, key?: string) => apiFetch(`/splits/${id}/pay`, { method: "POST", body: withAuth(auth), key }),
  cancel: (id: string) => apiFetch(`/splits/${id}`, { method: "DELETE" }),
};

// ─── Groups and loans ─────────────────────────────────────────
export const groupsAPI = {
  getAll: () => apiFetch("/groups"),
  getOne: (id: string) => apiFetch(`/groups/${id}`),
  create: (
    data: {
      name: string;
      description?: string;
      contributionAmount: number;
      frequency: string;
      interestRate?: number;
      loanFundPercent?: number;
      memberUsernames: string[];
      coApproverUsername?: string;
      startDate?: string;
    },
    key?: string
  ) => apiFetch("/groups", { method: "POST", body: data, key }),
  invite: (id: string, usernames: string[]) => apiFetch(`/groups/${id}/invite`, { method: "POST", body: { usernames } }),
  respond: (id: string, accept: boolean) => apiFetch(`/groups/${id}/respond`, { method: "POST", body: { accept } }),
  start: (id: string) => apiFetch(`/groups/${id}/start`, { method: "POST" }),
  leave: (id: string) => apiFetch(`/groups/${id}/leave`, { method: "POST" }),
  removeMember: (groupId: string, memberId: string) => apiFetch(`/groups/${groupId}/members/${memberId}`, { method: "DELETE" }),
  controls: (id: string, data: { name?: string; description?: string; interestRate?: number; coApproverUsername?: string | null }) =>
    apiFetch(`/groups/${id}/controls`, { method: "PATCH", body: data }),
  postNotice: (id: string, message: string) => apiFetch(`/groups/${id}/notices`, { method: "POST", body: { message } }),
  close: (id: string, auth?: PaymentAuth | string, key?: string) => apiFetch(`/groups/${id}/close`, { method: "POST", body: withAuth(auth), key }),
  delete: (id: string) => apiFetch(`/groups/${id}`, { method: "DELETE" }),
  contribute: (id: string, amount: number, auth?: PaymentAuth | string, key?: string) =>
    apiFetch(`/groups/${id}/contributions`, { method: "POST", body: { amount, ...withAuth(auth) }, key }),
  requestPayout: (id: string, amount: number, key?: string) => apiFetch(`/groups/${id}/payouts`, { method: "POST", body: { amount }, key }),
  approvePayout: (id: string, payoutId: string, auth?: PaymentAuth | string, key?: string) =>
    apiFetch(`/groups/${id}/payouts/${payoutId}/approve`, { method: "POST", body: withAuth(auth), key }),
  getAnalytics: (id: string) => apiFetch(`/groups/${id}/analytics`),
};

export const loansAPI = {
  mine: () => apiFetch("/loans/mine"),
  getByGroup: (groupId: string) => apiFetch(`/loans/group/${groupId}`),
  request: (groupId: string, amount: number, reason?: string, repaymentMonths?: number, key?: string) =>
    apiFetch(`/loans/group/${groupId}`, { method: "POST", body: { amount, reason, repaymentMonths }, key }),
  approve: (loanId: string, auth?: PaymentAuth | string, key?: string) =>
    apiFetch(`/loans/${loanId}/approve`, { method: "POST", body: withAuth(auth), key }),
  reject: (loanId: string, reason?: string) => apiFetch(`/loans/${loanId}/reject`, { method: "POST", body: { reason } }),
  cancel: (loanId: string) => apiFetch(`/loans/${loanId}/cancel`, { method: "POST" }),
  repay: (loanId: string, instalments: number, auth?: PaymentAuth | string, key?: string) =>
    apiFetch(`/loans/${loanId}/repay`, { method: "POST", body: { instalments, ...withAuth(auth) }, key }),
  getOne: (loanId: string) => apiFetch(`/loans/${loanId}`),
};

// ─── Account safety and support ───────────────────────────────
export const accountAPI = {
  freeze: (reason?: string) => apiFetch("/account/freeze", { method: "POST", body: { reason } }),
  freezeRequest: (email: string, password: string) => apiFetch("/account/freeze/request", { method: "POST", body: { email, password } }),
  freezeConfirm: (email: string, code: string) => apiFetch("/account/freeze/confirm", { method: "POST", body: { email, code } }),
  unfreezeStart: (password: string) => apiFetch("/account/unfreeze/start", { method: "POST", body: { password } }),
  unfreezeStatus: (verificationId: string) => apiFetch("/account/unfreeze/status", { method: "POST", body: { verificationId } }),
  unfreezeConfirm: (password: string, verificationId: string) =>
    apiFetch("/account/unfreeze/confirm", { method: "POST", body: { password, verificationId } }),
  close: (password: string, pin: string) => apiFetch("/account/close", { method: "POST", body: { confirm: "CLOSE", password, pin } }),
  exportData: () => apiFetch("/account/export"),
};

export const supportAPI = {
  create: (type: "PHONE_CHANGE" | "ACCOUNT_RECOVERY" | "DISPUTE" | "OTHER", message: string, newPhone?: string) =>
    apiFetch("/support", { method: "POST", body: { type, message, newPhone } }),
  mine: () => apiFetch("/support"),
  publicRequest: (email: string, type: "ACCOUNT_RECOVERY" | "OTHER", message: string) =>
    apiFetch("/support/public", { method: "POST", body: { email, type, message } }),
};

// ─── Admin ────────────────────────────────────────────────────
export const adminAPI = {
  getStats: () => apiFetch("/admin/stats"),
  getUsers: (p: { q?: string; status?: string; page?: number } = {}) => apiFetch(`/admin/users${qs(p)}`),
  getUser: (id: string) => apiFetch(`/admin/users/${id}`),
  freezeUser: (id: string, reason: string) => apiFetch(`/admin/users/${id}/freeze`, { method: "POST", body: { reason } }),
  unfreezeUser: (id: string, note: string) => apiFetch(`/admin/users/${id}/unfreeze`, { method: "POST", body: { note } }),
  getTransactions: (p: Record<string, string | number | undefined> = {}) => apiFetch(`/admin/transactions${qs(p)}`),
  getFlagged: (status: "open" | "reviewed" | "all" = "open", page = 1) => apiFetch(`/admin/flagged${qs({ status, page })}`),
  reviewFlag: (id: string, note: string) => apiFetch(`/admin/flagged/${id}/review`, { method: "POST", body: { note } }),
  getSettings: () => apiFetch("/admin/settings"),
  setThreshold: (amount: number) => apiFetch("/admin/settings/flag-threshold", { method: "PATCH", body: { amount } }),
  support: (p: { status?: string; type?: string; page?: number } = {}) => apiFetch(`/admin/support${qs(p)}`),
  supportOne: (id: string) => apiFetch(`/admin/support/${id}`),
  updateSupport: (id: string, status: string, note?: string) => apiFetch(`/admin/support/${id}`, { method: "PATCH", body: { status, note } }),
  applyPhoneChange: (id: string, note?: string) => apiFetch(`/admin/support/${id}/apply-phone-change`, { method: "POST", body: { note } }),
  groups: (p: { q?: string; status?: string; page?: number } = {}) => apiFetch(`/admin/groups${qs(p)}`),
  group: (id: string) => apiFetch(`/admin/groups/${id}`),
  loans: (p: { status?: string; groupId?: string; missed?: boolean; page?: number } = {}) => apiFetch(`/admin/loans${qs(p)}`),
  loan: (id: string) => apiFetch(`/admin/loans/${id}`),
  audit: (p: { action?: string; actor?: string; target?: string; from?: string; to?: string; page?: number } = {}) => apiFetch(`/admin/audit${qs(p)}`),
  stuckPayments: () => apiFetch("/admin/payments/stuck"),
  resolvePayment: (id: string, body: { outcome: "PAID" | "REFUND"; confirmed: true; note: string; mpesaRef?: string }) =>
    apiFetch(`/admin/payments/${id}/resolve`, { method: "POST", body }),
  exportTransactions: (p: Record<string, string | number | undefined> = {}) => downloadFile(`/admin/export/transactions.csv${qs(p)}`, "nafaka-transactions.csv"),
  exportRevenue: (p: { from?: string; to?: string } = {}) => downloadFile(`/admin/export/revenue.csv${qs(p)}`, "nafaka-revenue.csv"),
};
