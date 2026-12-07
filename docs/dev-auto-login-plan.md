# Dev Auto-Login (skip login in local development)

## Goal

Local `make dev` web app signs in automatically without typing an email and
verification code. The login page and the whole auth pipeline stay intact —
this only removes the human interaction in development.

## Scope

- `packages/core/platform/auth-initializer.tsx` — optional `devAutoLogin`
  prop: when the boot identity probe comes back 401 (or there is no stored
  token in token mode), run `sendCode` + `verifyCode` against the existing
  dev verification code path, then continue as authenticated.
- `packages/core/platform/types.ts`, `core-provider.tsx` — thread the prop.
- `apps/web/components/web-providers.tsx` — enable only when
  `NODE_ENV === "development"` and both `NEXT_PUBLIC_DEV_AUTO_LOGIN_*` vars
  are set. Desktop/mobile never pass it and are unaffected.
- `.env` — `MULTICA_DEV_VERIFICATION_CODE=888888` (server accepts it only
  outside production), `NEXT_PUBLIC_DEV_AUTO_LOGIN_EMAIL`,
  `NEXT_PUBLIC_DEV_AUTO_LOGIN_CODE`.

No server changes: `VerifyCode` already accepts a fixed dev code in
non-production (`server/internal/handler/auth.go:157`), and it requires a
prior `send-code` to create the challenge row
(`server/internal/handler/auth.go:512`), so the client fires both calls.

## Steps

1. `devAutoLogin` prop on `AuthInitializer`; shared promise dedups attempts
   across React StrictMode double-mount; failure falls through to the normal
   unauthenticated path so the login page still renders.
2. Thread through `CoreProviderProps` → `initCore` → `AuthInitializer`.
3. `apps/web` passes it behind the dev gate.
4. `.env` adds the three values.
5. Tests in `auth-initializer.test.tsx`: auto-login on boot 401; dev login
   failure still lands unauthenticated; without the prop behavior is
   unchanged.

## Acceptance

- [done] `pnpm typecheck` (14/14), `pnpm lint` (0 errors), core suite
  (3842 passed) and the 3 new dev auto-login cases — verified independently.
- [done] Browser: a real web client booting `make dev` logged in as
  `dev@localhost` with no form interaction — backend log shows
  `getMe 401 → send-code 200 → verify-code 200 → user logged in`.
- [done] `/login` still renders the normal form; logout still works.

## Risks and mitigations (pre-mortem)

- **Reaches production** → double-gated: server ignores the dev code when
  `APP_ENV` is production, and the web flag is compiled away unless
  `NODE_ENV === "development"`. Both gates are independent.
- **StrictMode double-mount double-signs** → module-level promise, one
  attempt per page load; send-code rate limit (5/min) tolerates reload storms.
- **Wrong dev code / signup blocked** → auto-login fails, normal login page
  shows; nothing is half-authenticated (store `verifyCode` is the only writer).
- **Repeated lockout** → one `send-code` + one `verify-code` per load, and a
  matching code never records a failure attempt.

## Rollback

Revert the commits; or clear `NEXT_PUBLIC_DEV_AUTO_LOGIN_EMAIL` in `.env` —
the prop stays `undefined` and behavior returns to the stock login flow.

## Follow-up: dev lands directly on `/onboarding` (web default)

Goal: `make dev` + open `localhost:3000` goes straight to the working flow —
no marketing landing (its first action is the desktop-vs-web download choice)
and no Welcome step re-asking it. The same
`NODE_ENV === "development"` + `NEXT_PUBLIC_DEV_AUTO_LOGIN_*` opt-in gates
all of this; production builds compile it away.

- `apps/web/lib/dev-mode.ts` — single source for the dev switch
  (`devAutoLogin`, `devAutoLoginEnabled`); `web-providers.tsx` imports it.
- `apps/web/proxy.ts` — root path (including localized landing roots)
  redirects 307 → `/onboarding` when the switch is on, placed after the
  last-workspace rule so returning dev users still land in their workspace.
  Verified: `curl -I /` → `307 location: /onboarding`; `/zh/download` and
  the rest of the landing site unchanged; `proxy.test.ts` green.
- `packages/views/onboarding/onboarding-flow.tsx` — optional `skipWelcome`
  prop opens the first-run flow at `ONBOARDING_STEP_ORDER[0]` ("about_you")
  instead of the product intro. The web onboarding shell passes it when the
  dev switch is on. Two new cases in `onboarding-flow-mode.test.tsx`
  (5/5 in file; 90/90 across `onboarding/`); `pnpm typecheck` 14/14,
  `pnpm lint` 8/8, web suite green.

Rollback: same env clear restores landing + Welcome; the `skipWelcome` prop
is unused by desktop and production callers.

## Post-mortem (2026-12-07)

Audited scope: both dev-convenience commits (`feat: remove login of dev`,
`feat(dev): open local dev directly on onboarding with web as the default`).
**High-severity findings: 0. Medium: 0.** Low, accepted by design:

- Back from the first persisted step reopens Welcome (the fork is reachable
  again on demand) — intentional escape hatch in a dev-only mode.
- `scripts/dev-env.sh`'s container DB-drop fallback recognizes only a 5432
  URL; with the remapped port, `make destroy` relies on the host `psql` path
  (present here) and otherwise warns and keeps the manifest — pre-existing,
  fails safe.
- The dev root redirect drops the landing-locale canonicalization (localized
  roots go to `/onboarding` un-prefixed) — cosmetic, dev-only.

Prevention added: `proxy.test.ts` now pins the dev switch on both sides
(`proxy dev onboarding shortcut`: root → 307 `/onboarding`; `/download`
untouched) via `vi.stubEnv` + `resetModules` + dynamic import, since
`lib/dev-mode.ts` evaluates at module load. Without the proxy branch the
root case fails on `307`/location. Docs not updated in `apps/docs`: the
`NEXT_PUBLIC_DEV_AUTO_LOGIN_*` vars are local-build-only and not runtime
`MULTICA_*` prefixes covered by the environment-variables pages.

