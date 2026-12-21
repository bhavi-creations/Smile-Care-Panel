# Smile Care Panel: developer handover

**Product:** Smile Care Panel, dental clinic CRM (multi-clinic SaaS)
**Owner:** Bhavi Creations Pvt Ltd
**Status** Local demo with a Node.js server and PostgreSQL persistence.

## Start on Windows

Double-click **Start Smile Care.cmd** and keep the terminal open. Visit [Smile Care Panel](http://127.0.0.1:3000/). Opening the HTML file directly shows a link to the running app. The first start creates two sample clinics. Select **All clinics** to add an empty clinic with the default price list.

If you use XAMPP, [the project folder](http://localhost/Smile-Care-Panel-Code/) and the old `prototype/index.php` and `prototype/index.html` links open the same panel. Apache shows startup instructions until Node is listening on port 3000, then redirects to the panel. Keep `.htaccess` in place with Apache overrides and `mod_rewrite` enabled. It blocks web access to private project files. If you set a custom `PORT`, open the address printed by Node directly.

**Use test data only.** The demo has no authentication or access control. Anyone with local access to the panel can switch clinics and roles and read the selected clinic's records. Do not expose this server to a network or enter real patient, bank, identity or API credentials. OTP, WhatsApp and Razorpay are simulations. Document, lab attachment and purchase bill fields save file names only. Clinic logos are stored in PostgreSQL.

The app was tested with Node.js 24 and PostgreSQL 18 on Windows. It needs Node.js 22 or newer and PostgreSQL server tools. If installed outside the standard location, set `PG_BIN` to the PostgreSQL bin directory. For a source checkout, run `npm.cmd ci` once and then `npm.cmd start`. The launcher installs missing packages automatically.

### Local database

The launcher creates a separate cluster under `.local/postgres`. It leaves the existing Windows PostgreSQL service alone. The database starts on demand and continues running after the web server exits. Each running copy needs its own port. This XAMPP folder uses `55433` in `.local/postgres-port.txt`. Installations without that file default to `55432`. The launcher checks the database directory before using a running instance.

| pgAdmin field | Value |
|---|---|
| Host | `127.0.0.1` |
| Port | Value in `.local/postgres-port.txt` or `55432` if absent |
| Maintenance database | `smile_care` |
| User | `smile_app` |
| Password | Generated on this computer in `.local/smile_app.txt` |

Keep the entire `.local` folder private. It holds your working database, credentials, logs and backups. Do not delete it or include it in a shared copy.

- Run `npm.cmd run db:backup` to save the current database as a timestamped PostgreSQL custom-format backup in `.local`. Copy backups to a private location outside the project. Use pgAdmin Restore or `pg_restore` on an empty database to recover a backup.
- Stop the app with Ctrl+C. To stop its PostgreSQL instance too, run `npm.cmd run db:stop` from this project. The next start reuses the database.
- Run `npm.cmd test` to check the API and database using temporary changes that roll back at the end.
- If a second tab saves first, the panel rejects the stale change. Reload to fetch the latest records before entering it again.

### SQL export

`database/smile_care.sql` is a PostgreSQL 18 plain SQL export with the sample records. The launcher initializes everything automatically. For an independent copy, restore this export to a **new empty database** using PostgreSQL 18 psql, for example `psql -X -v ON_ERROR_STOP=1 -d smile_care_copy -f database/smile_care.sql` with your own connection options. The export includes a local Auth compatibility schema. Keep it separate from Supabase and existing databases. It does not update automatically when you add records.

---

## 1. What is in this package

| File | What it is |
|---|---|
| `prototype/index.html` | The approved HTML, CSS and vanilla JS interface. Forms use the local API. |
| `.htaccess`, `prototype/index.php` | Local XAMPP shortcut to the Node server. |
| `server.js` | Loopback HTTP server for the interface and clinic API. |
| `database/local.js` | Creates, starts, stops and backs up the dedicated local cluster. |
| `database/index.js`, `read.js`, `write.js` | Initialize tables and example records, load clinic data and commit form actions. |
| `database/standalone.sql`, `database/panel.sql` | Local Auth compatibility definitions and additional fields for the UI. |
| `prototype/bhavi-logo.webp` | Bhavi Creations logo, shown in the header. |
| `database/schema.sql` | PostgreSQL / Supabase schema for the production build. It covers every module in the prototype, is multi-tenant by `clinic_id` and includes row-level security. |
| `docs/WhatsApp-Guide-Smile-Care-Panel.pdf` | Client-facing note on WhatsApp linking and per-message cost. |

The following sections describe the intended production build. The local server uses the database owner role. The production authorization policies require authenticated users and a separate implementation before deployment.

---

## 2. Recommended production stack

| Layer | Choice | Why |
|---|---|---|
| Frontend + API | **Next.js (App Router, TypeScript)** | One codebase for the admin panel and the patient portal; API routes can later serve a mobile app. |
| Database + Auth + Files | **Supabase** (Postgres, Auth, Storage) | Row-level security gives each clinic isolated data; Storage holds X-rays, reports and staff documents. |
| Payments | **Razorpay**, with keys set per clinic | Each clinic collects into its own account. Manual modes are also supported: Cash, UPI, Card, Bank transfer, Cheque. |
| WhatsApp | **Meta WhatsApp Cloud API**, with a number per clinic | Official API, so there is no ban risk. Use templates for reminders and offers, and a webhook for incoming messages. |
| Patient OTP login | SMS or WhatsApp OTP (MSG91 / Supabase phone auth) | The patient portal logs in by mobile number. |
| Hosting | Vercel (app) + Supabase (data), Mumbai region | |
| Mobile app (later) | PWA first, then Capacitor | Uses the same API and database, so existing records carry over. |

---

## 3. Design rules (client requirement, do not change)

- **White background everywhere.** No blue-filled headers, cards or buttons with white text.
- **All text, headings, borders and buttons use logo navy `#11296B`.** Muted text is `#2F4A96`, lines `#D6DDEE`, soft tint `#F0F3FA`, accent coral `#FF6B57` (used sparingly: alerts and chart series).
- Buttons are white with a navy 2px border and navy text.
- **3D-style icons:** a rounded tile with a light gradient and soft shadow, holding a navy line icon. The CSS class is `.i3d`, and the icon set is `ICO` in the prototype.
- Font: Figtree (Google Fonts).
- Header: Bhavi logo and "Smile Care Panel by Bhavi Creations" on the left; the **clinic's own logo and name on the right**.
- Light theme only. Dark mode is deliberately disabled.

All colour tokens are at the top of the `<style>` block in `index.html` (`:root{...}`).

---

## 4. Modules (all present in the prototype)

### Clinic admin (staff login)
Roles: **Doctor / owner** has full access. **Front desk** cannot see Staff & payroll, Expenses, Stock & vendors, Marketing or Settings, and cannot see income figures.

1. **Dashboard:** money collected, money spent and profit for the month; patient dues; today's appointments. Charts for income vs spending by month, new patients per month, payment modes, top treatments and patient sources (Instagram, referral and others).
2. **Patients:** list and search. Patients are added three ways: the front-desk form, an Excel/CSV import, or self-registration on the portal. Each patient file has these tabs:
   - Overview
   - Clinical (medical history and allergies)
   - Notes with a tappable tooth chart (FDI numbering)
   - Prescriptions
   - Bills
   - Lab work
   - Documents (X-ray and report uploads)
   - A "See patient's portal" button
3. **Appointments:** day view; statuses Requested, Booked, Checked in, Done, No-show. Patients can request visits from the portal.
4. **Billing:** invoice form at the top with full patient details, treatment lines with tooth, quantity and rate, discount, and part payment. Payment modes are manual or a Razorpay link. Invoices list below.
5. **EHS & insurance:** EHS, CGHS and insurance patients; claims with status, pre-auth and reference; easy filters.
6. **Labs:**
   - Lab master: the clinic's 4–5 labs, with their documents and rate lists.
   - Lab orders: work, tooth, shade, due date, status.
   - Lab payments.
7. **Staff & payroll:** full staff profile, salary structure (basic plus allowances), deductions (loss of pay days, advance, PF/ESI), payslip, mark paid with mode, staff documents and ID proofs.
8. **Expenses:** by category, with receipts.
9. **Stock & vendors:**
   - Vendors: add and list.
   - Purchase orders: items, amount, expected date, courier/tracking, status (Ordered → Shipped → Received / Cancelled), paid flag, and the bill uploaded.
   - Stock items: minimum level and reorder alerts.
10. **Chat & WhatsApp:** one inbox for portal chat and WhatsApp messages.
11. **Marketing:** four tabs.
    - Offer pop-ups: a banner shown when the patient opens the portal, with a live preview.
    - WhatsApp broadcast: choose an audience segment.
    - Instagram reels: reels shown on the patient portal home page.
    - Reviews & referrals: Google review requests, patient sources and top referrers.
12. **Settings:** clinic details and logo, price list, and **per-clinic Razorpay keys (optional)**. Only the Key ID is shown in the UI. **The key secret must be stored encrypted on the server and never sent to the browser.**

### Patient portal (patient login by mobile + OTP)
- **Home:** summary row (next visit, treatment steps done, amount to pay, reports count), the offer pop-up, treatment progress, lab work status and Instagram reels.
- **Visits:** upcoming and past visits; request a visit.
- **Bills:** balance, invoices and a Pay online button (Razorpay).
- **Records:** prescriptions, visit summaries, X-rays and reports, lab work.
- **Chat** with the clinic.
- **Registration** for new patients.

### Owner panel (Bhavi Creations, "All clinics")
- List of client clinics with plan, patient count and client-since date.
- Add a clinic, which creates a tenant with its own login, data and logo.
- Open any clinic's panel.

---

## 5. Mapping prototype → production

- The state object `S` holds the active clinic's data and temporary UI state. The API maps `S.patients` to `patients`, `S.inv` to `invoices` and `invoice_items`, and `S.pos` to `purchase_orders`. Prices are stored in paise.
- `switchTenant()` fetches the selected clinic. GET and POST requests use `/api/clinics` or `/api/clinics/{id}`. Each write checks the clinic revision and runs in a transaction. UI role selection is for previews only.
- The `render()` / `V.*` (admin views) / `PV.*` (portal views) / `M.*` (modals) functions are the screen specs. Rebuild them as React components and keep the same fields, labels and order.
- The demo actions (`toast(... 'demo')`) mark where a real integration is needed: the WhatsApp send, Razorpay link, OTP and file upload.

---

## 6. Integrations to build

1. **WhatsApp Cloud API:** store `waba_id`, `phone_number_id` and `access_token` (encrypted) per clinic.
   - Templates: appointment reminder, payment reminder, invoice, lab ready, offer.
   - A webhook stores incoming messages in `messages`.
   - Send marketing only to patients who have `whatsapp_opt_in = true`.
2. **Razorpay:**
   - Use the per-clinic key.
   - Create a payment link per invoice.
   - A webhook for `payment_link.paid` inserts a row into `payments` with mode `Razorpay`.
3. **Scheduled jobs:** for example Supabase cron or Vercel cron.
   - Appointment reminders the day before.
   - Payment reminders for dues.
   - Lab-due alerts.
   - Low-stock alerts.
4. **File storage:** Supabase Storage buckets per clinic (`clinic_id/...`) for patient documents, staff documents, lab documents, purchase order bills and clinic logos.
5. **Excel import** of patients. The current panel accepts CSV exported from Excel.

---

## 7. Previewing the interface

Open [the running app](http://127.0.0.1:3000/) in Chrome or Edge. No build step is needed.
- **Header switch:** Patient portal / Clinic admin / All clinics.
- **Patient portal:** click "See patient view after login", or log in with any OTP.
- **Clinic admin:** change "Signed in as" to Front desk to see the restricted view.
