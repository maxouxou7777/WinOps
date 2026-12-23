export type Language = "en" | "fr";

export const DEFAULT_LANGUAGE: Language = "en";
export const LANGUAGE_STORAGE_KEY = "winops.language";

export function normalizeLanguage(value: unknown): Language {
  return value === "fr" ? "fr" : "en";
}

export function loadStoredLanguage(): Language {
  try {
    return normalizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function storeLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Stockage local indisponible : la langue reste active pour la session.
  }
}

/** Choisit la variante française si elle existe, sinon la chaîne anglaise (canonique). */
export function loc(
  english: string | null | undefined,
  french: string | null | undefined,
  language: Language,
): string {
  if (language === "fr" && french) return french;
  return english ?? "";
}

export function dateLocale(language: Language): string {
  return language === "fr" ? "fr-FR" : "en-US";
}
