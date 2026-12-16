# Tempo

A mobile-first personal workout journal with strength and treadmill logging, progress dashboards, conservative coaching and JSON backups.

## Vercel deployment

**No environment variables are required for V1.** Import the repository using the Other preset, no build command and the `public` output directory. The app has no backend, analytics or external runtime dependencies.

For private access, use Vercel Deployment Protection with Vercel Authentication covering the exact URL you use. Restrict access to your account and verify in a signed-out browser. Preview protection alone may leave production public. If your plan cannot protect production, use a protected preview instead. V1 has no app-level login.

## First workout

Open the same protected HTTPS address in your regular phone browser each time. Use History → Import JSON to preview your file and confirm. Matching IDs replace existing entries. Keep private logs outside the repository and deployment folder.

The app autosaves in local storage for that browser and origin. Use one tab at a time. Export a JSON backup before clearing site data, changing URLs or moving devices. Anyone with access to that browser profile can read the log. The app shell supports offline reload after initial setup on localhost or HTTPS.

## Local development

Run `python -m http.server 3000 --directory public --bind 127.0.0.1` and open localhost on port 3000. With Python Playwright and Chromium installed, run `python smoke.py` from the repository root. The test uses synthetic data in an isolated browser.

## Roadmap

V2 will add single-user login and automatic cross-device sync. A more proactive progression option can follow later.
