# Li Sir Classroom (李Sir教室) — Website & Management System

A bilingual (Traditional Chinese `zh-HK` and English `en`) website, public course calendar, course registration and manual payment receipt verification system, and private owner administration portal for **Li Sir Classroom (李Sir教室)**, a physical face-to-face secondary school Mathematics and Physics tutorial centre.

Deployed on **Cloudflare Workers** using **Hono**, **Cloudflare Workers Static Assets**, **Cloudflare D1**, **Cloudflare R2**, **Cloudflare Turnstile**, and **Cloudflare Access**.

---

## 1. Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix UI), Lucide React, React Router, React Hook Form, Zod, `i18next` / `react-i18next`
- **Calendar**: FullCalendar (`dayGridMonth`, `timeGridWeek`, `listMonth`), Traditional Chinese & English labels, `Asia/Hong_Kong` timezone
- **Backend**: Cloudflare Workers + Hono REST API + Cron Triggers
- **Database**: Cloudflare D1 (SQLite) with versioned SQL migrations in `/migrations/`
- **Storage**: Cloudflare R2 (`public/...` for logo/course/QR assets, `private/receipts/...` for payment receipts)
- **Security**: Cloudflare Access (JWKS RS256 JWT verification + email allowlist + MFA), Cloudflare Turnstile, Zod validation, parameterized SQL, sliding-window rate limiting, audit logging

---

## 2. Folder Structure

```text
/
├── migrations/                  # D1 SQL migrations (schema & placeholder seed)
├── src/
│   ├── worker/                  # Pure Cloudflare Workers Hono backend
│   │   ├── index.ts             # Worker fetch + scheduled Cron entrypoint
│   │   ├── middleware/          # Cloudflare Access auth, rate limit, security headers
│   │   ├── routes/              # public, registrations, enquiries, seo, admin
│   │   └── services/            # turnstile, email templates, reminders, csv, audit
│   ├── shared/                  # Shared TypeScript types & Zod schemas
│   ├── components/              # shadcn/ui primitives, layouts, FullCalendar helpers
│   ├── pages/
│   │   ├── public/              # Home, About, Philosophy, Courses, Detail, Calendar, Register, Status, FAQ, Contact, Privacy
│   │   └── admin/               # Overview, Courses, Calendar, Registrations/Students, Payments/Receipts, CMS, Announcements/Email, Settings
│   └── lib/                     # i18next locales (zh-HK, en), HKT formatters, API client
├── dev/                         # Local Node 22 D1/R2 shim + Vite dev server on port 3000
├── tests/                       # Automated Vitest suite (public, registration/payment, admin/security)
├── wrangler.jsonc               # Cloudflare Workers production configuration
├── ARCHITECTURE.md              # Architecture & runtime compatibility notes
└── .env.example                 # Environment variable template (no real secrets)
```

---

## 3. Local Development & Testing

### Prerequisites
- Node.js 22+
- npm / bun

### Install & Run Locally
```bash
npm install
cp .env.example .env
npm run dev
```
The local development server runs on `http://localhost:3000`, automatically initializes a local SQLite database at `.local-db/li-sir-classroom.sqlite` using `/migrations/`, and stores local R2 uploads in `.local-r2/`.

### Local Admin Access (Preview Mode)
In local development (when Cloudflare Access is not configured), visit `/admin`:
- If `ADMIN_DEV_PASSCODE` is set in `.env`, sign in with that passcode.
- If `ADMIN_DEV_PASSCODE` is blank, the portal renders a one-time first-run setup form to claim a local passcode.

### Run Automated Tests & Checks
```bash
npm test
npm run lint
npm run build
```

---

## 4. Cloudflare Production Setup & Deployment

### Step 1: Authenticate Wrangler
```bash
npx wrangler login
```

### Step 2: Create D1 Database & Run Migrations
```bash
npx wrangler d1 create li-sir-classroom-db
```
Copy the returned `database_id` into `wrangler.jsonc` (`d1_databases[0].database_id`), then apply migrations:
```bash
npx wrangler d1 migrations apply li-sir-classroom-db --remote
```

### Step 3: Create R2 Storage Bucket
```bash
npx wrangler r2 bucket create li-sir-classroom-storage
```

### Step 4: Configure Secrets (Never commit secrets to Git)
Set production secrets via Wrangler:
```bash
npx wrangler secret put CF_ACCESS_TEAM_DOMAIN      # e.g. your-team.cloudflareaccess.com
npx wrangler secret put CF_ACCESS_AUD              # Application Audience Tag from Cloudflare Access
npx wrangler secret put ADMIN_ALLOWED_EMAILS       # Owner email address, e.g. owner@example.com
npx wrangler secret put TURNSTILE_SECRET_KEY       # From Cloudflare Turnstile dashboard
npx wrangler secret put OWNER_NOTIFICATION_EMAIL   # Owner email for alerts
```
For frontend Turnstile widget rendering, set `VITE_TURNSTILE_SITE_KEY` in your build environment before running `npm run build`.

### Step 5: Configure Cloudflare Access (Owner Dashboard Protection)
1. Open **Cloudflare Zero Trust -> Access -> Applications -> Add an application -> Self-hosted**.
2. Protect paths:
   - `https://yourdomain.com/admin*`
   - `https://yourdomain.com/api/admin/*`
3. Create an **Allow** policy matching ONLY the owner's email address (`Include -> Emails`).
4. Require **MFA** under Authentication / Session rules.
5. Copy the **Application Audience (AUD) Tag** and your **Team Domain** into `CF_ACCESS_AUD` and `CF_ACCESS_TEAM_DOMAIN` secrets. The Hono Worker independently verifies the `Cf-Access-Jwt-Assertion` RS256 JWT on every `/api/admin/*` request.

### Step 6: Configure Cloudflare Turnstile
1. In **Cloudflare Dashboard -> Turnstile**, add your domain and obtain the Site Key and Secret Key.
2. Set `VITE_TURNSTILE_SITE_KEY` for the Vite build and `TURNSTILE_SECRET_KEY` as a Worker secret.

### Step 7: Configure Outbound Email Service (Optional)
- Note: Cloudflare Email Routing forwards inbound emails only; it does not send outbound transactional emails by itself.
- Until configured, all registration, receipt, confirmation, and reminder emails are safely recorded in the D1 `email_logs` table with status `logged_unconfigured`, and an administrative notice is displayed in the dashboard.
- To enable live email delivery later:
  ```bash
  npx wrangler secret put EMAIL_PROVIDER       # "resend" or "cloudflare_email"
  npx wrangler secret put EMAIL_FROM_ADDRESS   # Verified sender address, e.g. no-reply@yourdomain.com
  npx wrangler secret put EMAIL_API_TOKEN      # Provider API key
  ```

### Step 8: Build & Deploy to Cloudflare Workers
```bash
npm run build
npx wrangler deploy
```

### Step 9: GitHub Synchronization
Connect your GitHub repository in **Cloudflare Dashboard -> Workers & Pages -> Create / Settings -> Git Integration** with:
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Pre-deploy migration command (optional): `npx wrangler d1 migrations apply li-sir-classroom-db --remote`

---

## 5. Pre-Launch Owner Checklist (Replacing Placeholders)

Before opening the site to students and parents:
1. Sign in to `/admin -> Site & Payment Settings`:
   - Upload the official **Li Sir Classroom** logo.
   - Replace placeholder physical address, email, telephone, and opening hours.
   - Configure FPS, AlipayHK, and WeChat Pay account details and upload QR codes.
2. Open `/admin -> Website CMS`:
   - Review and update `About Us`, `Teaching Philosophy`, `Home`, and `Contact` in both Traditional Chinese and English.
   - **Legal Review**: Have the `Privacy Policy & Personal Information Collection Statement` reviewed for Hong Kong PDPO (Cap. 486) compliance before launch.
3. Open `/admin -> Courses` and `/admin -> Calendar & Sessions`:
   - Set actual HKD course fees, venues, capacities, and class dates/times.

---

## 6. Database Backup & Recovery

- **Export D1 Snapshot**:
  ```bash
  npx wrangler d1 export li-sir-classroom-db --remote --output=./backup-$(date +%F).sql
  ```
- **Restore D1 Snapshot**:
  ```bash
  npx wrangler d1 execute li-sir-classroom-db --remote --file=./backup-YYYY-MM-DD.sql
  ```
- **R2 Backups**: Enable R2 object versioning or replicate `private/receipts/` to an offline encrypted archive on a scheduled cadence.

---

## 7. Troubleshooting

- **401 Unauthorized on `/admin`**: Verify `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, and `ADMIN_ALLOWED_EMAILS` match your Cloudflare Zero Trust policy and owner email.
- **Email Logs Show `logged_unconfigured`**: Set `EMAIL_PROVIDER`, `EMAIL_FROM_ADDRESS`, and `EMAIL_API_TOKEN` via `wrangler secret put`.
- **Turnstile Verification Fails**: Ensure `VITE_TURNSTILE_SITE_KEY` (frontend build) and `TURNSTILE_SECRET_KEY` (Worker secret) belong to the same Turnstile widget and domain.
