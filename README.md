# Wedding Planner PWA

A bilingual (English / Spanish) responsive Progressive Web App (PWA) for organizing wedding planning tasks, guest lists, budgets, and timelines with real-time Firebase sync.

## Features

- Bilingual interface toggle (English / Spanish)
- Mobile-first responsive layout installable as a home-screen PWA
- Real-time data sync backed by Firebase Realtime Database
- Environment-based configuration (no hardcoded credentials)

## Tech Stack

- React + Vite
- Firebase Realtime Database
- Responsive CSS & PWA manifest icons

## Local Setup

```bash
npm install
cp .env.example .env
# Fill in your Firebase credentials inside .env
npm run dev
```

## Build

```bash
npm run build
```
