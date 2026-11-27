# Etsabeeh - Smart Tasbeeh / Dhikr & Swalath Tracker

A mobile-first premium Islamic dhikr app built with React, TypeScript, and Vite.

This project is designed as a modern web app that is also installable on Android (PWA install to home screen), giving one codebase for both web and mobile app-style usage.

## Key Features

- Digital tasbeeh counter with:
  - Arabic, transliteration, and meaning
  - daily targets and completion status
  - reset, minus, plus, and save actions
  - circular progress experience
- Tap experience:
  - instant increments
  - pulse animation
  - optional vibration/haptic feedback
  - optional tap sound
- Smart recommendation engine:
  - Friday detection
  - Ramadan and last ten nights detection
  - likely Laylatul Qadr odd-night highlighting
  - morning and evening recommendations
- Library and custom zikr support:
  - category filtering
  - search
  - add custom zikr/dua/swalath with notes and target
- Progress analytics:
  - today/weekly/monthly totals
  - streak tracking
  - most recited zikr
  - seven day visual chart
  - achievement badges
- Favorites and recent access
- Theme system:
  - light, dark, emerald, and gold themes
- Offline-first persistence using local storage
- Daily reminder notifications (browser notification API)
- PWA installability for Android and desktop

## Stack

- React + TypeScript + Vite
- Framer Motion for animations
- vite-plugin-pwa for installable app support

## Run Locally

1. Install dependencies:

   npm install

2. Start development server:

   npm run dev

3. Build production:

   npm run build

4. Lint:

   npm run lint

## Android Access

This app is already configured as a PWA.

On Android:

1. Open the deployed app URL in Chrome.
2. Use "Install app" or "Add to Home screen".
3. Launch it like a native full-screen app.

For Play Store publishing, you can wrap this PWA with a Trusted Web Activity or Capacitor in a later step.

## Notes

- Data currently persists locally in browser storage.
- Account and cloud sync UI is prepared for future Firebase auth/firestore connection.
