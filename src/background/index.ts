import type {
  MessageRequest,
  MessageResponse,
  UsageData,
  UserSettings,
  CommentSuggestion,
  GenerateRequest,
} from "../shared/types";
import { DAILY_LIMIT } from "../shared/types";
import { GEMINI_API_KEY as HARDCODED_API_KEY } from "../config";

// ── Storage helpers ──────────────────────────────────────────────────────────

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function weekStartStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay());
  return d.toISOString().split("T")[0];
}

async function getUsage(): Promise<UsageData> {
  const result = await chrome.storage.local.get("usage");
  const usage: UsageData = result.usage as UsageData ?? {
    count: 0,
    date: todayStr(),
    weeklyCount: 0,
    weekStart: weekStartStr(),
  };

  // Reset daily count if new day
  if (usage.date !== todayStr()) {
    usage.count = 0;
    usage.date = todayStr();
  }

  // Reset weekly count if new week
  if (usage.weekStart !== weekStartStr()) {
    usage.weeklyCount = 0;
    usage.weekStart = weekStartStr();
  }

  return usage;
}

async function incrementUsage(): Promise<UsageData> {
  const usage = await getUsage();
  usage.count += 1;
  usage.weeklyCount += 1;
  await chrome.storage.local.set({ usage });
  return usage;
}

async function getSettings(): Promise<UserSettings> {
  const result = await chrome.storage.sync.get("settings");
  return (
    result.settings as UserSettings ?? {
      apiKey: "",
      defaultTone: "mixed",
      theme: "dark",
    }
  );
}

async function saveSettings(settings: UserSettings): Promise<void> {
  await chrome.storage.sync.set({ settings });
}

// ── Gemini API ───────────────────────────────────────────────────────────────

async function generateComments(
  postContent: string,
  apiKey: string
): Promise<CommentSuggestion[]> {
  const prompt = `You are a LinkedIn comment assistant. Given a LinkedIn post, generate exactly 3 thoughtful, professional comments.

LinkedIn Post:
"""
${postContent.slice(0, 1500)}
"""

Generate 3 comments with these exact tones:
1. INSIGHTFUL: Add value with a unique perspective or insight (2-3 sentences)
2. QUESTION: Ask a genuine, thought-provoking question that sparks conversation (1-2 sentences)
3. SUPPORTIVE: Encouraging and warm, acknowledging the post's value (1-2 sentences)

Respond ONLY with a valid JSON array in this exact format (no markdown, no code block):
[
  {"tone": "insightful", "text": "..."},
  {"tone": "question", "text": "..."},
  {"tone": "supportive", "text": "..."}
]`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8, maxOutputTokens: 800 },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(err.error?.message ?? `Gemini API error ${res.status}`);
  }

  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  let rawText = (data.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]").trim();
  // Strip markdown code fences if Gemini wraps the response
  rawText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  const parsed = JSON.parse(rawText) as Array<{
    tone: "insightful" | "question" | "supportive";
    text: string;
  }>;

  const toneMap: Record<string, { label: string; emoji: string }> = {
    insightful: { label: "Insightful", emoji: "💡" },
    question:   { label: "Question",   emoji: "🎯" },
    supportive: { label: "Supportive", emoji: "👏" },
  };

  return parsed.map((item) => ({
    tone: item.tone,
    label: toneMap[item.tone]?.label ?? item.tone,
    emoji: toneMap[item.tone]?.emoji ?? "💬",
    text: item.text,
  }));
}

// ── Message handler ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener(
  (
    request: MessageRequest,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (r: MessageResponse) => void
  ) => {
    (async () => {
      try {
        switch (request.type) {
          case "GENERATE_COMMENTS": {
            const usage = await getUsage();
            if (usage.count >= DAILY_LIMIT) {
              sendResponse({
                success: false,
                error: `Daily limit reached (${DAILY_LIMIT}/day). Try again tomorrow!`,
              });
              return;
            }

            const settings = await getSettings();
            // Prefer .env key (inlined at build time), fall back to settings page key
            const apiKey = HARDCODED_API_KEY || settings.apiKey;

            if (!apiKey) {
              sendResponse({
                success: false,
                error: "No API key set. Open extension settings to add your Gemini API key.",
              });
              return;
            }

            const { postContent } = request.payload as GenerateRequest;
            const suggestions = await generateComments(postContent, apiKey);
            await incrementUsage();

            sendResponse({ success: true, data: { suggestions } });
            break;
          }

          case "GET_USAGE": {
            const usage = await getUsage();
            sendResponse({ success: true, data: usage });
            break;
          }

          case "GET_SETTINGS": {
            const settings = await getSettings();
            sendResponse({ success: true, data: settings });
            break;
          }

          case "SAVE_SETTINGS": {
            await saveSettings(request.payload as UserSettings);
            sendResponse({ success: true });
            break;
          }

          case "INCREMENT_USAGE": {
            const usage = await incrementUsage();
            sendResponse({ success: true, data: usage });
            break;
          }

          default:
            sendResponse({ success: false, error: "Unknown message type" });
        }
      } catch (err) {
        sendResponse({
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    })();

    return true; // keep channel open for async
  }
);
