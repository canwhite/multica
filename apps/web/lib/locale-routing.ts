import {
  DEFAULT_LOCALE,
  matchLocale,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@multica/core/i18n";

export const MULTICA_LOCALE_HEADER = "x-multica-locale";

export function isSupportedLocale(
  value: string | null,
): value is SupportedLocale {
  return (
    value !== null &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

// Deployment default: Chinese unless the user picked a language (cookie).
// Accept-Language is deliberately ignored so a browser's OS language never
// overrides the deployment's choice.
export function resolveLocaleFromSignals({
  cookieLocale,
}: {
  cookieLocale?: string | null;
  acceptLanguage?: string | null;
}): SupportedLocale {
  if (cookieLocale) return matchLocale([cookieLocale]);
  return DEFAULT_LOCALE;
}
