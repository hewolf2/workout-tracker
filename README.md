# Tempo

A mobile-first personal workout journal with strength and treadmill logging, progress dashboards, conservative coaching and JSON backups.

## Vercel deployment

**No environment variables are required for V1.** Import the repository using the Other preset, no build command and the `public` output directory. The app has no backend, analytics or external runtime dependencies.

For private access, use Vercel Deployment Protection with Vercel Authentication covering the exact URL you use. Restrict access to your account and verify in a signed-out browser. Preview protection alone may leave production public. If your plan cannot protect production, use a protected preview instead. V1 has no app-level login.

## First workout

Open the same protected HTTPS address in your regular phone browser each time. Use History → Import JSON to preview your file and confirm. Matching IDs replace existing entries. Keep private logs outside the repository and deployment folder.

The app autosaves in local storage for that browser and origin. Use one tab at a time. Export a JSON backup before clearing site data, changing URLs or moving devices. Anyone with access to that browser profile can read the log. The app shell supports offline reload after initial setup on localhost or HTTPS.

## Local development

Run `python -m http.server 3010 --directory public --bind 127.0.0.1` and open localhost on port 3010. With Python Playwright and Chromium installed, run `python smoke.py` from the repository root. The test uses synthetic data in an isolated browser.

## Roadmap

V2 will add single-user login and automatic cross-device sync. A more proactive progression option can follow later.

## Workout options

Choose Workout A or B, import a session, or generate a plan. The generator uses time, energy, ankle comfort, focus, equipment and previous confirmed performance. Review the plan before starting. Generated targets remain separate from actual results.

For Apple Watch sessions, open Health on iPhone, tap your profile picture, choose **Export All Health Data**, and save the archive to Files. In Tempo choose **Workouts → Import from Apple Watch**. Select the ZIP or its extracted `export.xml`, choose a workout, review the category, edit the name and add notes. Standard ZIP archives with stored or deflated entries are supported. Use extracted XML for ZIP64 or unsupported compression.

This is a manual Apple Health export import. It includes workouts from other sources in Health as well. The browser reads the file locally and saves only the selected workout summary. Reimporting the same activity type and start time opens the existing record. Check same-day entries for overlap with manually logged sessions. Keep the original export private.
