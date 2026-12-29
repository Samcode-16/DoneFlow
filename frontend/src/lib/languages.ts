// All 11 BCP-47 Indian languages supported for speech output.
export type SpeechLanguageCode =
  | "en-IN"
  | "hi-IN"
  | "mr-IN"
  | "bn-IN"
  | "pa-IN"
  | "gu-IN"
  | "od-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "ml-IN";

export type LanguagePreference = "auto" | SpeechLanguageCode;

export type SpeechLanguage = {
  code: SpeechLanguageCode;
  label: string;
  nativeLabel: string;
  short: string;
};

export const SPEECH_LANGUAGES: SpeechLanguage[] = [
  { code: "en-IN", label: "English (India)", nativeLabel: "English", short: "EN" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी", short: "HI" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी", short: "MR" },
  { code: "bn-IN", label: "Bengali", nativeLabel: "বাংলা", short: "BN" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்", short: "TA" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు", short: "TE" },
  { code: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ", short: "KN" },
  { code: "ml-IN", label: "Malayalam", nativeLabel: "മലയാളം", short: "ML" },
  { code: "gu-IN", label: "Gujarati", nativeLabel: "ગુજરાતી", short: "GU" },
  { code: "pa-IN", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ", short: "PA" },
  { code: "od-IN", label: "Odia", nativeLabel: "ଓଡ଼ିଆ", short: "OD" },
];

const MARATHI_WORDS = new Set([
  "आहे", "आहेत", "नाही", "तुम्ही", "तुला", "माझे", "माझी", "माझा", "मला",
  "करा", "करू", "उद्या", "बैठक", "कृपया", "केले", "आणि", "साठी", "झाले",
  "वेळ", "सकाळी", "दुपारी", "संध्याकाळी", "सांगा", "पाठवा", "हवे", "कामे",
  "मसुदा", "सेव्ह", "आजचे", "आजची", "ठेवा",
]);

function isMarathi(text: string): boolean {
  if (text.includes("\u0933")) return true; // Marathi-specific letter ळ
  const tokens = text.split(/[\s,।.!?;:"'()\-–—/]+/);
  return tokens.some((tok) => MARATHI_WORDS.has(tok));
}

export function detectLanguage(text: string): SpeechLanguageCode {
  if (/[\u0980-\u09FF]/.test(text)) return "bn-IN";
  if (/[\u0A00-\u0A7F]/.test(text)) return "pa-IN";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu-IN";
  if (/[\u0B00-\u0B7F]/.test(text)) return "od-IN";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";
  if (/[\u0900-\u097F]/.test(text)) return isMarathi(text) ? "mr-IN" : "hi-IN";
  return "en-IN";
}

export function resolveSpeechLanguage(
  text: string,
  preference: LanguagePreference
): SpeechLanguageCode {
  return preference === "auto" ? detectLanguage(text) : preference;
}

/**
 * Picks the most frequently used language across task titles (falling back to
 * meeting titles if there are no tasks, and English when empty).
 * Counts open tasks first; if there are no open tasks, falls back to all tasks.
 * Ties prefer the earliest item in the provided order.
 */
export function detectDominantLanguage(
  items: { text: string; active?: boolean }[]
): SpeechLanguageCode {
  const activeItems = items.filter((item) => item.active !== false && item.text.trim().length > 0);
  const pool =
    activeItems.length > 0
      ? activeItems
      : items.filter((item) => item.text.trim().length > 0);

  if (pool.length === 0) return "en-IN";

  const counts = new Map<SpeechLanguageCode, number>();
  const firstSeen = new Map<SpeechLanguageCode, number>();

  pool.forEach((item, idx) => {
    const lang = detectLanguage(item.text);
    counts.set(lang, (counts.get(lang) ?? 0) + 1);
    if (!firstSeen.has(lang)) firstSeen.set(lang, idx);
  });

  let bestLang: SpeechLanguageCode = "en-IN";
  let bestCount = -1;
  let bestOrder = Number.MAX_SAFE_INTEGER;

  for (const [lang, count] of counts.entries()) {
    const order = firstSeen.get(lang) ?? Number.MAX_SAFE_INTEGER;
    if (count > bestCount || (count === bestCount && order < bestOrder)) {
      bestLang = lang;
      bestCount = count;
      bestOrder = order;
    }
  }

  return bestLang;
}

export function isValidLanguagePreference(value: string | null): value is LanguagePreference {
  if (value === "auto") return true;
  return SPEECH_LANGUAGES.some((l) => l.code === value);
}

export function getLanguageMeta(code: LanguagePreference): { short: string; label: string } {
  if (code === "auto") return { short: "AUTO", label: "Auto-detect" };
  const match = SPEECH_LANGUAGES.find((l) => l.code === code);
  return match ? { short: match.short, label: match.nativeLabel } : { short: "AUTO", label: "Auto-detect" };
}
