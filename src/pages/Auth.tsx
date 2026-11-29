import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, User, Phone, AtSign, Eye, EyeOff, Loader2 } from "lucide-react";
import { Input, Button, Alert } from "../components/ui/index.tsx";

interface AuthPageProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (form: {
    fullName: string;
    email: string;
    phone: string;
    username: string;
    password: string;
  }) => Promise<void>;
}

export function AuthPage({ onLogin, onRegister }: AuthPageProps) {
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    fullName: "", email: "", phone: "", username: "", password: "",
  });

  const update = (key: string, value: string) => setForm(p => ({ ...p, [key]: value }));

  const handleSubmit = async () => {
    setError(""); setSuccess(""); setLoading(true);
    try {
      if (mode === "login") {
        await onLogin(form.email, form.password);
      } else if (mode === "register") {
        await onRegister(form);
        setSuccess("Account created! You can now log in.");
        setMode("login");
        setForm({ fullName: "", email: "", phone: "", username: "", password: "" });
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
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
          <div className="flex bg-surface rounded-xl p-1 mb-6">
            {(["login", "register"] as const).map(m => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(""); setSuccess(""); }}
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

          {/* Form */}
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
                  onChange={e => update("username", e.target.value.toLowerCase().replace(/\s/g, ""))}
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
                <button onClick={() => setShowPassword(!showPassword)} type="button">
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