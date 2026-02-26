import { useEffect, useState } from "react";
import type { UsageData, UserSettings, MessageResponse } from "../shared/types";
import { DAILY_LIMIT } from "../shared/types";
import { Settings, Zap, TrendingUp, ArrowLeft, CheckCircle } from "lucide-react";

type View = "home" | "settings";

const TONES = [
  { value: "mixed",      emoji: "🎨", label: "Mixed",      desc: "All 3 tones" },
  { value: "insightful", emoji: "💡", label: "Insightful", desc: "Deep insight" },
  { value: "question",   emoji: "🎯", label: "Question",   desc: "Asks a question" },
  { value: "supportive", emoji: "👏", label: "Supportive", desc: "Encouraging" },
] as const;

export default function Popup() {
  const [view, setView]       = useState<View>("home");
  const [usage, setUsage]     = useState<UsageData | null>(null);
  const [settings, setSettings] = useState<UserSettings>({ apiKey: "", defaultTone: "mixed", theme: "dark" });
  const [loading, setLoading] = useState(true);
  const [saved, setSaved]     = useState(false);

  useEffect(() => {
    Promise.all([
      new Promise<UsageData>((res) =>
        chrome.runtime.sendMessage({ type: "GET_USAGE" }, (r: MessageResponse) =>
          res((r?.data as UsageData) ?? { count: 0, date: "", weeklyCount: 0, weekStart: "" })
        )
      ),
      new Promise<UserSettings>((res) =>
        chrome.runtime.sendMessage({ type: "GET_SETTINGS" }, (r: MessageResponse) =>
          res((r?.data as UserSettings) ?? { apiKey: "", defaultTone: "mixed", theme: "dark" })
        )
      ),
    ]).then(([u, s]) => { setUsage(u); setSettings(s); setLoading(false); });
  }, []);

  const saveSettings = () => {
    chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", payload: settings }, () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  const usedCount  = usage?.count ?? 0;
  const weeklyCount = usage?.weeklyCount ?? 0;
  const remaining  = Math.max(0, DAILY_LIMIT - usedCount);
  const pct        = Math.min((usedCount / DAILY_LIMIT) * 100, 100);

  const spin = <style>{`@keyframes cg-spin{to{transform:rotate(360deg)}}`}</style>;

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 140, background: "#0A0F1E" }}>
        {spin}
        <div style={{ width: 26, height: 26, borderRadius: "50%", border: "2.5px solid rgba(139,92,246,0.2)", borderTopColor: "#8B5CF6", animation: "cg-spin 0.8s linear infinite" }} />
      </div>
    );
  }

  // ── Header ───────────────────────────────────────────────────────────────────
  const header = (
    <div style={{ background: "linear-gradient(135deg,#140826,#0b1630)", borderBottom: "1px solid rgba(139,92,246,0.15)", padding: "13px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        {view === "settings" && (
          <button onClick={() => setView("home")} style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.45)", display: "flex", padding: 0, marginRight: 2 }}>
            <ArrowLeft size={15} />
          </button>
        )}
        <div style={{ width: 32, height: 32, borderRadius: 9, background: "linear-gradient(135deg,#8B5CF6,#6366F1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, boxShadow: "0 3px 12px rgba(139,92,246,0.4)" }}>✨</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", letterSpacing: "-0.3px" }}>CommentGenius</div>
          <div style={{ fontSize: 10, color: "rgba(255,255,255,0.38)" }}>{view === "settings" ? "Settings" : "AI LinkedIn Assistant"}</div>
        </div>
      </div>
      {view === "home" && (
        <button onClick={() => setView("settings")} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 7, width: 30, height: 30, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.45)" }}>
          <Settings size={13} />
        </button>
      )}
    </div>
  );

  // ── Settings view ─────────────────────────────────────────────────────────────
  if (view === "settings") {
    return (
      <div style={{ background: "#0A0F1E" }}>
        {header}
        <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: 10 }}>

          {/* Tone */}
          <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 13, padding: "14px" }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>Default Tone</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {TONES.map((t) => {
                const active = settings.defaultTone === t.value;
                return (
                  <button key={t.value} onClick={() => setSettings({ ...settings, defaultTone: t.value })}
                    style={{ background: active ? "rgba(139,92,246,0.18)" : "rgba(255,255,255,0.03)", border: `1px solid ${active ? "rgba(139,92,246,0.5)" : "rgba(255,255,255,0.07)"}`, borderRadius: 10, padding: "10px 12px", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                      <span style={{ fontSize: 13 }}>{t.emoji}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: active ? "#C4B5FD" : "rgba(255,255,255,0.7)" }}>{t.label}</span>
                      {active && <CheckCircle size={10} color="#A78BFA" style={{ marginLeft: "auto" }} />}
                    </div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.28)" }}>{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme */}
          <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 13, padding: "14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.75)", marginBottom: 2 }}>Theme</div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>Modal appearance</div>
            </div>
            <div style={{ display: "flex", background: "rgba(255,255,255,0.05)", borderRadius: 8, padding: 3, gap: 2 }}>
              {(["dark", "light"] as const).map((t) => (
                <button key={t} onClick={() => setSettings({ ...settings, theme: t })}
                  style={{ padding: "5px 12px", borderRadius: 6, border: "none", background: settings.theme === t ? "linear-gradient(135deg,#8B5CF6,#6366F1)" : "transparent", color: settings.theme === t ? "#fff" : "rgba(255,255,255,0.38)", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                  {t === "dark" ? "🌙 Dark" : "☀️ Light"}
                </button>
              ))}
            </div>
          </div>

          {/* Save */}
          <button onClick={saveSettings} style={{ width: "100%", padding: "11px", background: saved ? "linear-gradient(135deg,#059669,#10B981)" : "linear-gradient(135deg,#8B5CF6,#6366F1)", border: "none", borderRadius: 11, cursor: "pointer", color: "#fff", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "inherit", boxShadow: "0 4px 16px rgba(139,92,246,0.3)" }}>
            {saved ? <><CheckCircle size={14} /> Saved!</> : "Save Settings"}
          </button>
        </div>
      </div>
    );
  }

  // ── Home view ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: "#0A0F1E" }}>
      {header}
      <div style={{ padding: "13px 14px", display: "flex", flexDirection: "column", gap: 9 }}>

        {/* Usage card */}
        <div style={{ background: "linear-gradient(135deg,rgba(139,92,246,0.13),rgba(99,102,241,0.05))", border: "1px solid rgba(139,92,246,0.2)", borderRadius: 13, padding: "13px 15px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "rgba(255,255,255,0.45)" }}>
              <Zap size={11} color="#A78BFA" /> Today's usage
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: "-1px" }}>
              {usedCount}<span style={{ fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.28)" }}>/{DAILY_LIMIT}</span>
            </div>
          </div>
          <div style={{ height: 4, borderRadius: 8, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 7 }}>
            <div style={{ height: "100%", width: `${pct}%`, background: pct >= 80 ? "linear-gradient(90deg,#F59E0B,#EF4444)" : "linear-gradient(90deg,#8B5CF6,#6366F1)", borderRadius: 8, transition: "width 0.5s ease" }} />
          </div>
          <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>
            {remaining > 0 ? `${remaining} comment${remaining !== 1 ? "s" : ""} remaining today` : "Daily limit reached — resets at midnight"}
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
          <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 11, padding: "11px 13px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 5 }}>
              <TrendingUp size={10} color="#22D3EE" />
              <span style={{ fontSize: 9, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.5px" }}>This Week</span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#fff", letterSpacing: "-1px" }}>{weeklyCount}</div>
            <div style={{ fontSize: 9, color: "rgba(255,255,255,0.22)", marginTop: 1 }}>comments</div>
          </div>
          <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 11, padding: "11px 13px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 5 }}>
              <span style={{ fontSize: 10 }}>🎨</span>
              <span style={{ fontSize: 9, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.5px" }}>Tone</span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#fff", textTransform: "capitalize" }}>{settings.defaultTone}</div>
            <div style={{ fontSize: 9, color: "rgba(255,255,255,0.22)", marginTop: 1 }}>default style</div>
          </div>
        </div>

        {/* Steps */}
        <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 11, padding: "11px 13px" }}>
          <div style={{ fontSize: 9, fontWeight: 600, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 9 }}>How to use</div>
          {[["1","Open a LinkedIn post"],["2","Click the comment box"],["3","Tap ✨ CommentGenius"]].map(([n, t]) => (
            <div key={n} style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
              <div style={{ width: 16, height: 16, borderRadius: 4, background: "linear-gradient(135deg,#8B5CF6,#6366F1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: "#fff", flexShrink: 0 }}>{n}</div>
              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.55)" }}>{t}</span>
            </div>
          ))}
        </div>

        {/* Pro CTA */}
        <button disabled style={{ width: "100%", padding: "10px", background: "linear-gradient(135deg,#7C3AED,#4F46E5)", border: "none", borderRadius: 11, cursor: "not-allowed", color: "#fff", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, opacity: 0.55, fontFamily: "inherit" }}>
          ⚡ Upgrade to Pro — Unlimited Comments
        </button>
      </div>
    </div>
  );
}
