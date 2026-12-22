# Hostinger Deployment Guide for Codevaible (Full-Stack Node.js + MySQL + Static SPA)

Codevaible now includes both the **React 19 Frontend** and the **Express.js Admin CMS + Hostinger MySQL API** (`server.ts` -> `dist/server.cjs`).

---

## Option A (Recommended): Hostinger Node.js Web App / VPS (`https://codevaible.in` + `/#/admin`)

Use this setup so the Admin Dashboard (`https://codevaible.in/#/admin`), CMS APIs, and Hostinger MySQL database run together on the same domain:

1. **Create MySQL Database in Hostinger hPanel**:
   - Go to **Databases -> Management -> Create a New MySQL Database and User**.
   - Note down: `DB_HOST` (usually `127.0.0.1` or `localhost` on the same Hostinger server, or your Remote MySQL host), `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.
2. **Build Application**:
   ```bash
   npm install
   npm run build
   ```
   This builds the Vite frontend into `dist/` and bundles `server.ts` into `dist/server.cjs`.
3. **Configure Environment Variables**:
   Copy `.env.example` to `.env` (or configure environment variables in Hostinger Node.js / Cloud panel):
   - `PORT=3000` (or Hostinger-assigned `PORT`)
   - `APP_URL=https://codevaible.in`
   - `PUBLIC_SITE_URL=https://codevaible.in`
   - `VITE_APP_URL=https://codevaible.in`
   - `VITE_BACKEND_URL=` *(leave empty when frontend + backend run together on `https://codevaible.in`)*
   - `DB_HOST`, `DB_PORT=3306`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=false`
   - `SESSION_SECRET=<strong-random-32+-char-string>`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - Optional: `ADMIN_EMAIL` & `ADMIN_PASSWORD` (or leave empty to complete one-time Admin Setup securely inside `https://codevaible.in/#/admin`).
4. **Razorpay Dashboard Settings (Important for `https://codevaible.in`)**:
   - **Account & Settings → Website / App Details**: set Website URL to `https://codevaible.in` (remove any preview/staging URL).
   - **Account & Settings → Webhooks**: set Webhook URL to `https://codevaible.in/api/razorpay/webhook` and enable `payment.captured`, `payment.authorized`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`.
5. **Start Command**:
   ```bash
   npm start
   ```
   (`npm start` runs `node dist/server.cjs`, which automatically initializes all MySQL tables idempotently on first boot and serves both `/api/*` and the built React app.)

---

## Option B: Static Shared Hosting (`public_html`) + Separate Node.js API Server

If your domain `https://codevaible.in` is hosted on Hostinger Shared Apache/LiteSpeed static hosting (`public_html`):
1. Static `public_html` cannot execute `node dist/server.cjs` or connect directly to MySQL from browser JS.
2. Host the Node.js server (`npm run build && npm start`) on a Hostinger VPS / Node.js App / Cloud Run subdomain (for example `https://api.codevaible.in`), with `APP_URL=https://codevaible.in` set on the backend so CORS & CSRF origin checks allow `https://codevaible.in`.
3. Build the static frontend with `VITE_BACKEND_URL=https://api.codevaible.in npm run build`, then upload the contents of `dist/` (`index.html`, `assets/`, `.htaccess`, `404.html`) directly into `public_html/`.

---

## Blank Page Troubleshooting (Static `public_html`)
- Upload the **contents inside `dist/`** directly into `public_html/` (not the `dist/` folder itself).
- Ensure `.htaccess` is visible and uploaded (enable **Show Hidden Files** in Hostinger File Manager).
- Clear browser cache (`Ctrl + Shift + R` or `Cmd + Shift + R`) after deployment.
