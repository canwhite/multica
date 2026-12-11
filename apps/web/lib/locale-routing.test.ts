import { describe, expect, it } from "vitest";
import {
  isSupportedLocale,
  resolveLocaleFromSignals,
} from "./locale-routing";

describe("locale routing", () => {
  it("accepts only app-supported locale identifiers", () => {
    expect(isSupportedLocale("en")).toBe(true);
    expect(isSupportedLocale("zh-Hans")).toBe(true);
    expect(isSupportedLocale("ko")).toBe(true);
    expect(isSupportedLocale("ja")).toBe(true);
    expect(isSupportedLocale("zh")).toBe(false);
    expect(isSupportedLocale(null)).toBe(false);
  });

  it("normalizes legacy landing zh cookies to the app locale", () => {
    expect(resolveLocaleFromSignals({ cookieLocale: "zh" })).toBe("zh-Hans");
  });

  it("returns the cookie locale verbatim when supported", () => {
    expect(resolveLocaleFromSignals({ cookieLocale: "en" })).toBe("en");
  });

  it("forces the deployment default (zh-Hans) when no cookie is set", () => {
    expect(resolveLocaleFromSignals({})).toBe("zh-Hans");
  });
});
