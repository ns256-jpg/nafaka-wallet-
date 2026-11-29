/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { cx } from "../components/shared/ui";
import { ProfileSection } from "./settings/ProfileSection";
import { SecuritySection } from "./settings/SecuritySection";
import { PinSection } from "./settings/PinSection";
import { PasskeysSection } from "./settings/PasskeysSection";
import { LimitsSection } from "./settings/LimitsSection";
import { AccountSection } from "./settings/AccountSection";
import { HelpSection } from "./settings/HelpSection";

const SECTIONS = [
  { key: "profile", label: "Profile" },
  { key: "security", label: "Security" },
  { key: "pin", label: "PIN and passkeys" },
  { key: "limits", label: "Spending limits" },
  { key: "account", label: "Account" },
  { key: "help", label: "Help and support" },
];

interface Props {
  summary?: any;
  refreshBalance?: () => void | Promise<void>;
  [key: string]: unknown;
}

export function SettingsPage({ summary, refreshBalance }: Props) {
  const [section, setSection] = useState("profile");
  const refresh = () => void refreshBalance?.();

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold tracking-tight lg:hidden">Settings</h2>

      <div className="lg:grid lg:grid-cols-[13rem_1fr] lg:gap-8">
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0" aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={cx(
                "shrink-0 rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-colors",
                section === s.key ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              )}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="mt-5 min-w-0 lg:mt-0">
          {section === "profile" && <ProfileSection onSaved={refresh} />}
          {section === "security" && <SecuritySection />}
          {section === "pin" && (
            <div className="space-y-6">
              <PinSection onChanged={refresh} />
              <PasskeysSection />
            </div>
          )}
          {section === "limits" && <LimitsSection hasPin={summary?.pin?.isSet !== false} />}
          {section === "account" && <AccountSection summary={summary} onChanged={refresh} />}
          {section === "help" && <HelpSection />}
        </div>
      </div>
    </div>
  );
}