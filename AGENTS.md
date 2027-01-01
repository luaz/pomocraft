# PomoCraft

A pomodoro timer that runs entirely in the browser: React, TypeScript, Vite, Dexie, plain CSS. No server, no accounts.

## Commands

- `npm run dev` starts the app with hot reload. It adds sessions of 30 and 10 seconds and quick reminders for
  testing (`TESTING` in `src/settings.ts`), as does `npx vite build --mode preview`. A normal build leaves them out.
- `npm run check` runs everything: types, unit tests, build and browser tests. Run it before committing.
- Browser tests need Chromium: `npx playwright install chromium`, or set `CHROMIUM_PATH` to an installed one.

## Where things are

- `src/db.ts`: the stored data. **Read its warning before changing it.**
- `src/timer.ts`: the timer as pure functions. `src/session.ts` runs it; `src/record.ts` saves finished sessions.
- `src/tasks.ts`, `src/stats.ts`, `src/backup.ts`: logic without UI, covered by `test/`.
- `src/settings.ts`: preferences in localStorage. `src/alerts.ts`: sounds and notifications.
  Focus and break each have their own music and ambience there, which fade into each other. A person chooses them
  (`MUSIC` and `AMBIENCE` in `src/settings.ts`).
- `src/quotes.ts`: the original quotes, which one is next, and the "quote — author" lines for adding and exporting. A person's own list is in localStorage (`src/settings.ts`)
  and in their backup. The font in `src/assets/fonts` has only the Chinese characters of the originals.
- `src/App.tsx` puts the screen together from `src/components/`. All styles are in `src/styles.css`.
- `src/components/Celebration.tsx`: the lotus after a focus, moved by CSS. `src/lotus.ts` makes each a little
  different, and `lotus-*.mp3` follow the same timing. It shows once per focus (`celebrated` in
  `src/settings.ts`), and waits until the tab is in front. Its petals blow on until the next focus.
- `src/pond/engine.js`: the koi pond, from `luaz/ambientxp-stillwaterkoi`. Its header lists what was changed.
  `src/pond/frogs.ts`: the frogs on its lily pads, which are our own. `src/pond/fairies.ts`: when the fairies come
  and what they do; `src/pond/fairy.ts` paints one, with leaves cut from `pond.jpg`. They are not part of the engine but on a canvas above the clock
  (`src/components/Fairies.tsx`), because the pond stands still during a pause. They sound only when the timer changes
  or their button is pressed (`playFairy` in `src/alerts.ts`), with files that follow the timing in `fairies.ts`. `src/pond/plants.ts`: the painted plants of
  `pond.jpg`, moved by the wind. `src/pond/water.ts`: draws them and the moving, sunlit water with WebGL. Plants and
  rocks are traced in pixels of that picture. `src/pond/sounds.ts`: what a click on the pond sounds like.
- `index.html`: also what search engines and shared links show. `about.html` (with `src/about.css`) is the page at
  `/about` that explains the app in words. Keep it true when a feature changes.
- `public/404.html`: makes Cloudflare answer 404 for unknown addresses. Without it, every address shows the app.
  `public/sitemap.xml` lists the pages. `public/share.jpg` is the picture of a shared link, 1200 by 630.
- `public/logo.svg`: the logo, a lily pad whose notch is a slice of the clock. `favicon.ico`, `apple-touch-icon.png`,
  `icon-192.png`, `icon-512.png` and `share.jpg` are pictures of it, so make them again if it changes.
- `src/components/Teacup.tsx`: the cup of tea that means a break, from the end of a focus to the end of the break.
  `public/break.svg` is the tab's icon for that time, and `break-192.png`, a picture of it, the notification's.
- `e2e/app.spec.ts`: what a person can do, tested in a real browser with a fake clock.

## Rules

- Cloudflare deploys `main` only when a push changes `DEPLOY.md`. Update its time to release, and never delete it.
- People's history exists only in their browser, in the IndexedDB database `pomocraft-main` at the site's address.
  Never rename it, reuse a field for something else, or edit an existing `db.version()`. The test "opens data saved by
  version 1" must keep passing.
- The timer stores when a session ends. Never count seconds down.
- A session is identified by its end time, so saving it twice has no effect. Keep it that way: two tabs may both try.
- Pictures in `public/img/motiv` and `public/img/done` are numbered from 1. After adding one, raise the count in
  `src/components/PictureScene.tsx`.
