# MY FINANCE APP

Personal finance manager for USD and KHR, in Khmer and English. Works offline and installs as an app (PWA).

**Open the app:** https://poseang51.github.io/my-finance-app/

## Features

- Accounts, income, expenses and transfers (USD and KHR, with an exchange rate for transfers)
- Categories, monthly budgets and savings goals
- Dashboard and reports with charts, CSV export and print
- Password-encrypted backup and restore (PBKDF2 + AES-GCM)
- PIN lock and auto lock
- Works offline and can be installed on a computer or phone

## Privacy

All your data is stored only in your browser (IndexedDB) on your own device. Nothing is sent to a server, and there is no cloud sync. The PIN lock protects the screen, but it does not encrypt the browser database. Use an encrypted backup file to keep a safe copy of your data.

## Develop

```bash
npm install
npm run dev       # development server
npm run build     # production build in dist/
npm run preview   # test the production build (offline and install work here)
```

Built with React, TypeScript, Vite, Tailwind CSS, Dexie.js, Recharts and vite-plugin-pwa. Every push to `main` is published to GitHub Pages by `.github/workflows/deploy.yml`.
