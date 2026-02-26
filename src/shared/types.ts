export interface CommentSuggestion {
  tone: "insightful" | "question" | "supportive";
  label: string;
  emoji: string;
  text: string;
}

export interface UsageData {
  count: number;
  date: string; // YYYY-MM-DD
  weeklyCount: number;
  weekStart: string; // YYYY-MM-DD
}

export interface UserSettings {
  apiKey: string;
  defaultTone: "insightful" | "question" | "supportive" | "mixed";
  theme: "dark" | "light";
}

export interface GenerateRequest {
  postContent: string;
  tones: string[];
}

export interface GenerateResponse {
  suggestions: CommentSuggestion[];
  error?: string;
}

export interface MessageRequest {
  type: "GENERATE_COMMENTS" | "GET_USAGE" | "GET_SETTINGS" | "SAVE_SETTINGS" | "INCREMENT_USAGE";
  payload?: GenerateRequest | UserSettings | Record<string, unknown>;
}

export interface MessageResponse {
  success: boolean;
  data?: GenerateResponse | UsageData | UserSettings;
  error?: string;
}

export const DAILY_LIMIT = 10;
