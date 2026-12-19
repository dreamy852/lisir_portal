# System Architecture & Compatibility Analysis — Li Sir Classroom (李Sir教室)

## 1. Repository Inspection Summary

The initial repository started as a minimal React 19 + Vite + Tailwind CSS v4 SPA template containing `/src/App.tsx`, `/src/main.tsx`, `/src/index.css`, `index.html`, `package.json`, and `vite.config.ts`. No existing production database or Cloudflare configuration was present.

## 2. Production System Architecture (Cloudflare Workers)

- **Frontend Delivery**: React 19 + TypeScript + Vite SPA compiled to `./dist` and served by **Cloudflare Workers Static Assets** (`[assets]` with `not_found_handling: "single-page-application"` and `run_worker_first` for `/api/*`, `/sitemap.xml`, `/robots.txt`).
- **API & Edge Logic**: **Hono** running inside `src/worker/index.ts` on the Cloudflare Workers V8 runtime using pure Web Standard APIs (`fetch`, `Request`, `Response`, `WebCrypto`, `ReadableStream`).
- **Relational Database**: **Cloudflare D1** (`env.DB`) managed exclusively via versioned SQL migrations in `/migrations/`.
- **Object Storage**: **Cloudflare R2** (`env.R2`) separated logically by prefix:
  - `public/...` — approved website logo, course images, payment QR codes (served via `/api/media/*` with path traversal checks).
  - `private/receipts/...` — payment receipts (JPG/PNG/PDF). Zero public URLs; streamed strictly via authenticated `/api/admin/receipts/:id/file` with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
- **Owner Authentication**: **Cloudflare Access** in front of `/admin` and `/api/admin/*` with email allowlist and MFA, independently verified inside the Worker via RS256 JWKS JWT verification (`Cf-Access-Jwt-Assertion`).
- **Bot & Abuse Protection**: **Cloudflare Turnstile** on registration and enquiry forms + per-IP sliding-window rate limiting + Zod input validation + parameterized SQL.
- **Scheduled Reminders**: **Cloudflare Workers Cron Triggers** (`scheduled()` handler) running timezone-aware checks (`Asia/Hong_Kong`) with `reminder_dispatches` deduplication.

## 3. Database Schema (18 Normalised Tables)

Defined in `migrations/0001_initial_schema.sql`:
1. `school_levels` (extensible secondary levels: S4, S5, S6+)
2. `subjects` (extensible subjects: Mathematics, Physics+)
3. `courses` (course metadata, bilingual copy, fee, capacity, waitlist flag, publish/archive state)
4. `course_sessions` (individual scheduled classes in UTC ISO-8601 with explicit `Asia/Hong_Kong` handling)
5. `students` (minimal fields: name, school_name, level_id — no HKID, no DOB, no home address)
6. `guardians` (name, email, phone, relationship)
7. `registrations` (reference_code, course_id, student_id, guardian_id, status workflow, remarks, admin_notes)
8. `privacy_consent_records` (audit trail of PICS acknowledgement, minor consent, optional marketing opt-in)
9. `payments` (manual payment method, expected HKD, status, verification timestamp/actor/remarks)
10. `receipt_files` (metadata + R2 object key + SHA-256 hash; never stored as DB BLOBs)
11. `content_pages` (separate Chinese `sections_json_zh` and English `sections_json_en`)
12. `announcements` (bilingual general, special course, and schedule change notices)
13. `faqs` (bilingual editable Q&A)
14. `enquiries` (Contact Us submissions)
15. `site_settings` (branding/logo, contact placeholders, payment accounts/QR keys, retention, notification toggles)
16. `email_logs` (safe delivery & unconfigured-state logging)
17. `admin_activity_logs` (audit trail of admin mutations and receipt views)
18. `reminder_dispatches` (unique constraint preventing duplicate Cron alerts)

## 4. Compatibility Analysis: Google AI Studio vs. Cloudflare Workers

1. **Runtime Difference (`Node.js` vs `workerd`)**:
   - Google AI Studio runs a Node.js preview server on port `3000` (`0.0.0.0:3000`), whereas Cloudflare Workers runs V8 isolates without `fs`, `path`, `express`, or native C++ addons.
   - **Resolution**: All production backend code resides in `src/worker/` using zero Node.js APIs. Local AI Studio preview (`dev/dev-server.ts`) uses Node 22's built-in `node:sqlite` (`dev/d1-sqlite-shim.ts`) and local folder storage (`dev/r2-local-shim.ts`) to expose identical `D1Database` and `R2Bucket` interfaces to `src/worker/index.ts`.
2. **Cloudflare Access in Local Preview**:
   - Local preview inside AI Studio does not sit behind a Cloudflare Access edge proxy (`Cf-Access-Jwt-Assertion` is absent).
   - **Resolution**: When `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` are set (or `ENVIRONMENT === 'production'`), strict Cloudflare Access JWKS JWT verification is enforced with fail-closed behavior. Only in local `development` without Access configured does the Admin Portal use a server-verified PBKDF2 passcode + HMAC Bearer session token held strictly in memory.
3. **Turnstile & Email in Local Preview**:
   - Unconfigured `TURNSTILE_SECRET_KEY` in `development` uses an explicit local preview verification toggle; production requires a valid Turnstile token.
   - Unconfigured `EMAIL_PROVIDER` / `EMAIL_API_TOKEN` safely logs every email attempt in `email_logs` as `logged_unconfigured` and surfaces an honest admin banner without claiming delivery.

## 5. Phased Implementation Checklist

- [x] **Phase 1 — Foundation**: Bilingual i18n (`zh-HK` default / `en`), academic typography (`Plus Jakarta Sans`, `DM Sans`, `Noto Sans TC`, `JetBrains Mono`), shadcn/ui components, responsive layouts, editable placeholders.
- [x] **Phase 2 — Database & Backend**: 18-table D1 SQL schema & seed migrations, Hono REST API, R2 public/private separation, Cloudflare Access JWT verification, Turnstile, rate limiting, audit logging.
- [x] **Phase 3 — Course & Calendar System**: Extensible subjects/levels, FullCalendar Month/Week/List views (`Asia/Hong_Kong`), subject/level/type filters, course detail pages, special courses.
- [x] **Phase 4 — Registration & Payments**: Zod-validated form, minor/privacy consent, duplicate prevention, capacity/waitlist handling, FPS/AlipayHK/WeChat Pay instructions, private R2 receipt upload, manual admin verification.
- [x] **Phase 5 — CMS & Notifications**: Independent bilingual CMS editor, FAQ CRUD, announcements & consent-aware email broadcast, Cron reminder engine, site & payment settings.
- [x] **Phase 6 — Testing & Deployment**: Vitest test suite, SEO (`robots.txt`, `sitemap.xml`, JSON-LD), `wrangler.jsonc`, and full `README.md`.
