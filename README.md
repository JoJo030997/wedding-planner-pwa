# Wedding Planner PWA

**Live Demo:** https://jojo030997.github.io/wedding-planner-pwa/ *(runs in localStorage demo mode with sample data)*

![Wedding Planner PWA Screenshot](docs/screenshot.png)

A bilingual (English / Spanish) responsive Progressive Web App (PWA) for organizing wedding planning tasks, vendors, guest lists, budgets, and notes with real-time Firebase sync.

## Features

- Bilingual interface toggle (English / Spanish)
- Mobile-first responsive layout installable as a home-screen PWA
- Live Demo mode using `localStorage` when Firebase credentials are not configured
- Real-time cloud sync backed by Firebase Realtime Database when `.env` is configured
- Environment-based configuration (no hardcoded credentials)

## Tech Stack

- React + Vite + vite-plugin-pwa
- Firebase Realtime Database (optional)
- Responsive CSS

## Local Setup

```bash
npm install
cp .env.example .env
# Optional: fill in your Firebase credentials inside .env (otherwise runs in Demo Mode)
npm run dev
```

## Build

```bash
npm run build
```
