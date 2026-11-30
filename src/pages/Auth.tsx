
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail, Lock, User, Phone, AtSign, Eye, EyeOff, Loader2
} from "lucide-react";
import { Input, Button, Alert } from "../components/ui/index.tsx";
import { errorCode } from "../services/api";

interface LoginResponse {
  token?: string;
  requiresDeviceVerification?: boolean;
  message?: string;
  email?: string;
}

interface RegisterResponse {
  requiresVerification?: boolean;
  email?: string;
  emailSent?: boolean;
  message?: string;
}

interface AuthPageProps {
  onLogin: (
    email: string,
    password: string,
    deviceCode?: string
  ) => Promise<LoginResponse>;
  onRegister: (form: {
    fullName: string;
    email: string;
    phone: string;
    username: string;
    password: string;
  }) => Promise<RegisterResponse>;
  onVerifyEmail: (email: string, code: string) => Promise<void>;
  onResendVerification: (email: string) => Promise<void>;
}
export function AuthPage({
  onLogin,
  onRegister,
  onVerifyEmail,
  onResendVerification,
}: AuthPageProps) {
const [mode, setMode] = useState<
  "login" | "register" | "verify" | "device-verify" | "forgot"
>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    username: "",
    password: "",
  });

  const update = (key: string, value: string) =>
    setForm(p => ({ ...p, [key]: value }));

  const handleSubmit = async () => {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
       if (mode === "login") {
  const result = await onLogin(form.email, form.password);

  if (result.requiresDeviceVerification) {
    setVerificationEmail(form.email);
    setVerificationCode("");
    setMode("device-verify");
    setSuccess(result.message || "Enter the code sent to your email to verify this device.");
  }
} else if (mode === "device-verify") {
  if (!/^\d{6}$/.test(verificationCode)) {
    setError("Enter the complete 6-digit device verification code.");
    return;
  }

  await onLogin(form.email, form.password, verificationCode);

} else if (mode === "register") {
        const result = await onRegister(form);
        const email = result.email || form.email;

        setVerificationEmail(email);
        setVerificationCode("");
        setMode("verify");

        setSuccess(
          result.emailSent === false
            ? "Your account was created, but the verification email could not be sent. You can try resending the code."
            : "Your account was created. Enter the verification code sent to your email."
        );
      } else if (mode === "verify") {
        if (!/^\d{6}$/.test(verificationCode)) {
          setError("Enter the complete 6-digit verification code.");
          return;
        }

        await onVerifyEmail(verificationEmail, verificationCode);

        setMode("login");
        setForm(p => ({
          ...p,
          email: verificationEmail,
          password: "",
        }));
        setVerificationCode("");
        setSuccess("Email verified successfully. You can now sign in.");
      }
} catch (e: unknown) {
  const message = e instanceof Error ? e.message : "";

  if (mode === "login" && errorCode(e) === "EMAIL_NOT_VERIFIED") {
    setVerificationEmail(form.email);
    setVerificationCode("");
    setMode("verify");
    setError("");
    setSuccess("Your email is not verified yet. Enter your verification code below.");
  } else if (
    mode === "login" &&
    message.includes("before requesting another code")
  ) {
    setVerificationEmail(form.email);
    setVerificationCode("");
    setMode("device-verify");
    setError("");
    setSuccess("A verification code was recently requested. Enter the code sent to your email to verify this device.");
  } else {
    setError(message || "Something went wrong");
  }
} finally {
  setLoading(false);
}  };

  const handleResend = async () => {
    setError("");
    setSuccess("");
    setResending(true);

    try {
      await onResendVerification(verificationEmail);
      setVerificationCode("");
      setSuccess("A new verification code has been requested. Check your email.");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not resend verification code.");
    } finally {
      setResending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSubmit();
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      {/* Background glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/3 w-64 h-64 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <motion.div
        className="w-full max-w-sm relative"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 mb-4">
            <span className="text-2xl font-black text-primary">N</span>
          </div>
          <h1 className="text-2xl font-bold text-white">NAFAKA</h1>
          <p className="text-sm text-muted mt-1">Digital Wallet for Kenya</p>
        </div>

        {/* Card */}
        <div className="bg-card rounded-3xl border border-border p-6 shadow-card">
          {/* Tabs */}
{mode !== "verify" && mode !== "device-verify" && (
              <div className="flex bg-surface rounded-xl p-1 mb-6">
              {(["login", "register"] as const).map(m => (
                <button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setError("");
                    setSuccess("");
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                    mode === m
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted hover:text-white"
                  }`}
                >
                  {m === "login" ? "Sign In" : "Create Account"}
                </button>
              ))}
            </div>
          )}

          {/* Alerts */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4"
              >
                <Alert message={error} variant="error" />
              </motion.div>
            )}

            {success && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4"
              >
                <Alert message={success} variant="success" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Verification form */}
{(mode === "verify" || mode === "device-verify") ? (
              <div className="space-y-4">
              <div className="text-center mb-5">
                <Mail size={32} className="text-primary mx-auto mb-3" />
<h2 className="text-lg font-semibold text-white">
  {mode === "device-verify" ? "Verify This Device" : "Verify Your Email"}
</h2>
                <p className="text-sm text-muted mt-2">
                  Enter the 6-digit code sent to
                </p>
                <p className="text-sm text-white font-medium mt-1 break-all">
                  {verificationEmail}
                </p>
              </div>

              <Input
                label="Verification Code"
                placeholder="Enter 6-digit code"
                value={verificationCode}
                onChange={e =>
                  setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                leftIcon={<Lock size={15} />}
              />

              <Button
                fullWidth
                size="lg"
                onClick={handleSubmit}
                loading={loading}
                className="mt-2"
              >
                {mode === "device-verify" ? "Verify Device & Sign In" : "Verify Email"}
              </Button>

{mode === "verify" && (
  <button
    type="button"
    onClick={handleResend}
    disabled={resending || loading}
    className="w-full text-sm text-primary hover:text-primaryHover disabled:opacity-50 transition-colors"
  >
    {resending ? "Sending..." : "Resend verification code"}
  </button>
)}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                  setSuccess("");
                }}
                className="w-full text-xs text-muted hover:text-white"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
            /* Login and registration forms */
            <div className="space-y-4" onKeyDown={handleKeyDown}>
              {mode === "register" && (
                <Input
                  label="Full Name"
                  placeholder="Jane Wanjiku"
                  value={form.fullName}
                  onChange={e => update("fullName", e.target.value)}
                  leftIcon={<User size={15} />}
                />
              )}

              <Input
                label="Email Address"
                type="email"
                placeholder="you@email.com"
                value={form.email}
                onChange={e => update("email", e.target.value)}
                leftIcon={<Mail size={15} />}
              />

              {mode === "register" && (
                <>
                  <Input
                    label="Phone Number"
                    placeholder="0712345678"
                    value={form.phone}
                    onChange={e => update("phone", e.target.value)}
                    leftIcon={<Phone size={15} />}
                  />

                  <Input
                    label="Username"
                    placeholder="jane_wanjiku"
                    value={form.username}
                    onChange={e =>
                      update("username", e.target.value.toLowerCase().replace(/\s/g, ""))
                    }
                    leftIcon={<AtSign size={15} />}
                    hint="Other users will send money to your username"
                  />
                </>
              )}

              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={form.password}
                onChange={e => update("password", e.target.value)}
                leftIcon={<Lock size={15} />}
                rightIcon={
                  <button
                    onClick={() => setShowPassword(!showPassword)}
                    type="button"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                }
              />

              {mode === "login" && (
                <button
                  onClick={() => setMode("forgot")}
                  className="text-xs text-primary hover:text-primaryHover transition-colors"
                >
                  Forgot password?
                </button>
              )}

              <Button
                fullWidth
                size="lg"
                onClick={handleSubmit}
                loading={loading}
                className="mt-2"
              >
                {mode === "login" ? "Sign In" : "Create Account"}
              </Button>
            </div>
          )}

          {mode === "register" && (
            <p className="text-xs text-muted text-center mt-4">
              By creating an account you agree to our Terms of Service
            </p>
          )}
        </div>

        <p className="text-center text-xs text-muted mt-6">
          © 2026 NAFAKA Wallet · Secured with JWT + bcrypt
        </p>
      </motion.div>
    </div>
  );
}
