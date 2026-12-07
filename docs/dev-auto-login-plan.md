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
