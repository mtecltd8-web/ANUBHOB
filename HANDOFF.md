# Handoff for the next AI agent
Read this and the code first. Full product: ANUBHOB, accessibility app for Blind and Deaf users (UI in Bengali, plain CSS, single Next.js app on Vercel + MongoDB Atlas).

## Written (Parts 1 and 2) — NOT yet installed, built or tested
- Auth, profile dashboard, photo OCR, TTS
- PDF reader (OCR for scanned pages), page navigation, pause/resume, saved page (reading_history)
- Bengali/English voice commands; explain/summary API with 20/hour per-user limit
- Deaf: text/speech to 5-sign matching (no videos yet)

## First task
npm install && npm run build, fix errors, commit package-lock.json, test on a phone (bn voice, PDF worker).

## Part 3 (written, NOT built or tested)
- MediaPipe hand landmarks + nearest-sample match, admin-recorded samples (ADMIN_USER_IDS), practice scores
- GLB avatar player (needs public/avatar.glb), video links, 6-week progress

## Still open
- Lesson content and quizzes; movement, two-hand and facial recognition (current: one still hand pose)
- Real avatar model and verified animations; voice-driven login; documents collection

## Part 4
Auth rate limiting, security headers, Vitest + Playwright, GitHub Actions, architecture diagram, demo accounts, dark/light and screen reader check.

Rule: do not invent BdSL gestures. Use verified videos or data from a sign language expert.

## Part 4 done (written, NOT built or tested)
Two-way conversation on one device, 3D hand-pose fallback avatar, auth rate limit, security headers, CI build.
Still open: full-body avatar animations, two-device chat rooms, Vitest/Playwright, demo accounts, lesson content and quizzes.

## Part 5
Procedural two-arm 3D avatar, 35 word signs + A-Z (lib/signs.ts), admin "add sign" (stored in MongoDB).
Poses are unreviewed ASL approximations. M/N/S and H/R/U look alike. Facial expression not animated.
Open: BdSL data, expert review, lesson content/quizzes, two-device chat, tests, camera movement recognition.
