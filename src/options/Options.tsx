import { useEffect, useState } from "react";
import type { UserSettings, MessageResponse } from "../shared/types";
import { CheckCircle } from "lucide-react";

const card: React.CSSProperties = {
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 16,
  padding: "20px 22px",
};

const label: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: "#fff",
  marginBottom: 4,
  display: "block",
};

const hint: React.CSSProperties = {
  fontSize: 11,
  color: "rgba(255,255,255,0.35)",
  marginBottom: 14,
};

const TONES = [
  { value: "mixed",      emoji: "🎨", label: "Mixed",      desc: "All 3 tones each time" },
  { value: "insightful", emoji: "💡", label: "Insightful", desc: "Deep perspectives" },
  { value: "question",   emoji: "🎯", label: "Question",   desc: "Sparks conversation" },
  { value: "supportive", emoji: "👏", label: "Supportive", desc: "Warm & encouraging" },
] as const;

export default function Options() {
  const [settings, setSettings] = useState<UserSettings>({
    apiKey: "", defaultTone: "mixed", theme: "dark",
  });
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: "GET_SETTINGS" }, (r: MessageResponse) => {
      if (r?.success && r.data) setSettings(r.data as UserSettings);
      setLoading(false);
    });
  }, []);

  const handleSave = () => {
    chrome.runtime.sendMessage({ type: "SAVE_SETTINGS", payload: settings }, () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    });
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#0A0F1E" }}>
        <div style={{
          width: 32, height: 32, borderRadius: "50%",
          border: "2.5px solid rgba(139,92,246,0.2)",
          borderTopColor: "#8B5CF6",
          animation: "spin 0.8s linear infinite"
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ background: "#0A0F1E", minHeight: "100vh", padding: "32px 24px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: "linear-gradient(135deg, #8B5CF6, #6366F1)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 22, boxShadow: "0 6px 20px rgba(139,92,246,0.4)"
          }}>✨</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>CommentGenius</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.35)" }}>Settings & Preferences</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

          {/* Default Tone */}
          <div style={card}>
            <span style={label}>Default Comment Tone</span>
            <p style={hint}>Preferred style for AI-generated comments</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {TONES.map((t) => {
                const active = settings.defaultTone === t.value;
                return (
                  <button
                    key={t.value}
                    onClick={() => setSettings({ ...settings, defaultTone: t.value })}
                    style={{
                      background: active ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.03)",
                      border: `1px solid ${active ? "rgba(139,92,246,0.45)" : "rgba(255,255,255,0.07)"}`,
                      borderRadius: 12, padding: "12px 14px", cursor: "pointer",
                      textAlign: "left", transition: "all 0.15s",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <span style={{ fontSize: 15 }}>{t.emoji}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: active ? "#C4B5FD" : "rgba(255,255,255,0.75)" }}>
                        {t.label}
                      </span>
                      {active && <CheckCircle size={11} color="#A78BFA" style={{ marginLeft: "auto" }} />}
                    </div>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme */}
          <div style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <span style={label}>Theme</span>
              <p style={{ ...hint, marginBottom: 0 }}>Appearance of the modal</p>
            </div>
            <div style={{
              display: "flex", background: "rgba(255,255,255,0.05)",
              borderRadius: 10, padding: 3, gap: 3
            }}>
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setSettings({ ...settings, theme: t })}
                  style={{
                    padding: "6px 14px", borderRadius: 8, border: "none",
                    background: settings.theme === t ? "linear-gradient(135deg, #8B5CF6, #6366F1)" : "transparent",
                    color: settings.theme === t ? "#fff" : "rgba(255,255,255,0.4)",
                    fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.15s",
                    fontFamily: "inherit",
                  }}
                >
                  {t === "dark" ? "🌙 Dark" : "☀️ Light"}
                </button>
              ))}
            </div>
          </div>

          {/* Save */}
          <button
            onClick={handleSave}
            style={{
              width: "100%", padding: "13px",
              background: saved
                ? "linear-gradient(135deg, #059669, #10B981)"
                : "linear-gradient(135deg, #8B5CF6, #6366F1)",
              border: "none", borderRadius: 12, cursor: "pointer",
              color: "#fff", fontSize: 14, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
              transition: "all 0.2s", fontFamily: "inherit",
              boxShadow: saved ? "0 4px 20px rgba(16,185,129,0.35)" : "0 4px 20px rgba(139,92,246,0.35)",
            }}
          >
            {saved ? <><CheckCircle size={15} /> Saved!</> : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
