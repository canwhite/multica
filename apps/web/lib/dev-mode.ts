// Single source for the local-dev convenience switch that auto-login
// introduced: a development build with both NEXT_PUBLIC_DEV_AUTO_LOGIN_*
// vars set in .env. The same switch now also drives the dev-only onboarding
// defaults (skip the landing page and the desktop/web welcome fork), so the
// web app boots straight into the working flow. Desktop and production builds
// never see this — NODE_ENV is "production" there and the flag compiles away.
const devAutoLogin =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_DEV_AUTO_LOGIN_EMAIL &&
  process.env.NEXT_PUBLIC_DEV_AUTO_LOGIN_CODE
    ? {
        email: process.env.NEXT_PUBLIC_DEV_AUTO_LOGIN_EMAIL,
        code: process.env.NEXT_PUBLIC_DEV_AUTO_LOGIN_CODE,
      }
    : undefined;

export { devAutoLogin };

export const devAutoLoginEnabled = devAutoLogin !== undefined;
