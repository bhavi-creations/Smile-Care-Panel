-- Smile Care Panel — production database schema (PostgreSQL / Supabase)
-- Multi-tenant: every business table has clinic_id; RLS limits users to their clinic.
-- Money is stored in paise (bigint) to avoid rounding errors.

create extension if not exists "pgcrypto";

-- ============ Tenancy & users ============
create table clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text, address text, phone text, hours text,
  doctor_contact text,
  logo_path text,                          -- storage path
  plan text not null default 'Basic',      -- Basic / Pro
  instagram_handle text,
  google_review_url text,
  -- Razorpay (optional, per clinic). Secret stays encrypted, server-side only.
  razorpay_enabled boolean not null default false,
  razorpay_key_id text,
  razorpay_key_secret_enc text,
  -- WhatsApp Cloud API (per clinic). Token encrypted, server-side only.
  wa_enabled boolean not null default false,
  wa_waba_id text, wa_phone_number_id text, wa_access_token_enc text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Staff logins (Supabase auth.users) linked to a clinic with a role
create table clinic_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  clinic_id uuid not null references clinics(id) on delete cascade,
  role text not null check (role in ('owner','doctor','desk')),
  staff_id uuid,                            -- optional link to staff row
  created_at timestamptz not null default now()
);

-- Bhavi Creations super-admins (owner panel "All clinics")
create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ============ Patients ============
create table patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  code text not null,                       -- e.g. P1001, unique per clinic
  name text not null,
  phone text not null,
  email text, age int, gender text, area text,
  source text,                              -- Instagram / Facebook / Google / Referral / Walk-in / ...
  referred_by text,
  main_treatment text,
  payer text not null default 'Self pay',   -- Self pay / EHS / CGHS / Insurance
  scheme_id text, employer text, department text,
  allergies text[], conditions text[], medications text, complaint text, med_notes text,
  whatsapp_opt_in boolean not null default true,
  portal_user_id uuid references auth.users(id),   -- set when patient logs in by OTP
  registered_via text default 'desk',       -- desk / import / portal
  joined_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (clinic_id, code)
);
create index on patients (clinic_id, phone);

create table treatment_steps (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  position int not null,
  label text not null,
  status smallint not null default 0        -- 0 todo, 1 done, 2 next
);

create table clinical_notes (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  visit_date date not null default current_date,
  tooth text,                               -- FDI number(s)
  procedure text not null,
  notes text,
  doctor text,
  created_at timestamptz not null default now()
);

create table prescriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  rx_date date not null default current_date,
  doctor text,
  items jsonb not null default '[]',        -- [{medicine, dose, days}]
  advice text
);

create table documents (                    -- patient X-rays / reports
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  name text not null, doc_type text, file_path text not null,
  visible_to_patient boolean not null default true,
  uploaded_at timestamptz not null default now()
);

-- ============ Appointments ============
create table appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  appt_date date not null, appt_time time not null,
  reason text, doctor text,
  status text not null default 'Booked'
    check (status in ('Requested','Booked','Checked in','Done','No-show','Cancelled')),
  requested_by_patient boolean not null default false,
  reminder_sent_at timestamptz
);
create index on appointments (clinic_id, appt_date);

-- ============ Billing ============
create table price_list (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  treatment text not null, rate_paise bigint not null
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  number text not null,                     -- INV-2058
  patient_id uuid not null references patients(id),
  invoice_date date not null default current_date,
  doctor text,
  discount_paise bigint not null default 0,
  note text,
  razorpay_link_id text, razorpay_link_url text,
  created_at timestamptz not null default now(),
  unique (clinic_id, number)
);

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  treatment text not null, tooth text,
  qty int not null default 1, rate_paise bigint not null
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  invoice_id uuid not null references invoices(id) on delete cascade,
  amount_paise bigint not null,
  mode text not null check (mode in ('Cash','UPI','Card','Bank transfer','Cheque','Razorpay (online)')),
  reference text,
  paid_on date not null default current_date,
  razorpay_payment_id text unique
);

-- ============ EHS / insurance ============
create table claims (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id),
  scheme text not null,                     -- EHS / CGHS / Insurance name
  treatment text, amount_paise bigint,
  status text not null default 'Submitted', -- Submitted / Approved / Paid / Rejected
  preauth_ref text,
  submitted_on date default current_date
);

-- ============ Labs ============
create table labs (                         -- lab master
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null, contact text, phone text, address text,
  works text, turnaround_days int, notes text
);

create table lab_documents (
  id uuid primary key default gen_random_uuid(),
  lab_id uuid not null references labs(id) on delete cascade,
  name text not null, doc_type text, file_path text not null,
  uploaded_at timestamptz not null default now()
);

create table lab_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  lab_id uuid not null references labs(id),
  patient_id uuid not null references patients(id),
  work text not null, tooth text, shade text,
  sent_on date not null default current_date,
  due_on date,
  status text not null default 'Sent' check (status in ('Sent','In progress','Received','Fitted','Remake')),
  cost_paise bigint default 0
);

create table lab_payments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  lab_id uuid not null references labs(id),
  amount_paise bigint not null, mode text, paid_on date not null default current_date, note text
);

-- ============ Staff & payroll ============
create table staff (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null, role text, phone text, email text,
  joined_on date, dob date, address text,
  aadhaar_last4 text, pan text,             -- store only what is needed
  bank_account_masked text, ifsc text,
  basic_paise bigint not null default 0,
  allowances_paise bigint not null default 0,
  pf_paise bigint not null default 0,
  esi_paise bigint not null default 0,
  is_active boolean not null default true
);

create table staff_documents (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff(id) on delete cascade,
  name text not null, doc_type text, file_path text not null,
  uploaded_at timestamptz not null default now()
);

create table payroll (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  staff_id uuid not null references staff(id) on delete cascade,
  month date not null,                      -- first day of month
  lop_days numeric(4,1) not null default 0,
  advance_paise bigint not null default 0,
  other_deduction_paise bigint not null default 0,
  bonus_paise bigint not null default 0,
  net_paise bigint,
  paid boolean not null default false, paid_on date, mode text,
  unique (staff_id, month)
);

-- ============ Expenses ============
create table expenses (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  spent_on date not null default current_date,
  category text not null, description text,
  amount_paise bigint not null, mode text, receipt_path text
);

-- ============ Stock & vendors ============
create table vendors (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null, contact text, phone text, supplies text, gstin text, address text
);

create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  number text not null,                     -- PO-103
  vendor_id uuid not null references vendors(id),
  items text not null,
  amount_paise bigint not null,
  ordered_on date not null default current_date,
  expected_on date, received_on date,
  tracking text,
  status text not null default 'Ordered' check (status in ('Ordered','Shipped','Received','Cancelled')),
  paid boolean not null default false,
  bill_path text,
  unique (clinic_id, number)
);

create table stock_items (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  item text not null, qty int not null default 0, unit text, min_qty int not null default 5
);

-- ============ Chat, marketing ============
create table messages (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  from_side text not null check (from_side in ('patient','clinic')),
  channel text not null check (channel in ('portal','whatsapp')),
  body text not null,
  wa_message_id text,
  read_by_clinic boolean not null default false,
  sent_at timestamptz not null default now()
);
create index on messages (clinic_id, patient_id, sent_at);

create table banners (                      -- offer pop-ups on patient portal
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  title text not null, subtitle text,
  show_from date not null, show_until date not null,
  tone text not null default 'blue',        -- side accent colour
  is_on boolean not null default true
);

create table instagram_reels (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  title text, url text not null, position int not null default 0
);

create table broadcasts (                   -- WhatsApp bulk sends (audit + cost)
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  audience text not null, template_name text, body text,
  recipients int not null default 0,
  category text not null default 'marketing', -- marketing / utility
  sent_at timestamptz not null default now()
);

create table activity_log (
  id bigserial primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  user_id uuid, action text not null,
  at timestamptz not null default now()
);

-- ============ Row-level security ============
create or replace function my_clinic() returns uuid language sql stable as
$$ select clinic_id from clinic_users where user_id = auth.uid() $$;

create or replace function my_role() returns text language sql stable as
$$ select role from clinic_users where user_id = auth.uid() $$;

create or replace function is_platform_admin() returns boolean language sql stable as
$$ select exists(select 1 from platform_admins where user_id = auth.uid()) $$;

-- Apply the same tenant policy to every clinic-scoped table
do $$
declare t text;
begin
  foreach t in array array[
    'patients','treatment_steps','clinical_notes','prescriptions','documents','appointments',
    'price_list','invoices','payments','claims','labs','lab_orders','lab_payments',
    'staff','payroll','expenses','vendors','purchase_orders','stock_items',
    'messages','banners','instagram_reels','broadcasts','activity_log']
  loop
    execute format('alter table %I enable row level security', t);
    execute format($p$create policy tenant_rw on %I for all
      using (clinic_id = my_clinic() or is_platform_admin())
      with check (clinic_id = my_clinic() or is_platform_admin())$p$, t);
  end loop;
end $$;

-- Front desk must not read money-sensitive tables (doctor/owner only)
do $$
declare t text;
begin
  foreach t in array array['staff','payroll','expenses','vendors','purchase_orders','stock_items','broadcasts']
  loop
    execute format('drop policy tenant_rw on %I', t);
    execute format($p$create policy doctor_only on %I for all
      using ((clinic_id = my_clinic() and my_role() in ('owner','doctor')) or is_platform_admin())
      with check ((clinic_id = my_clinic() and my_role() in ('owner','doctor')) or is_platform_admin())$p$, t);
  end loop;
end $$;

alter table clinics enable row level security;
create policy clinic_self on clinics for select using (id = my_clinic() or is_platform_admin());
create policy clinic_admin on clinics for all using (is_platform_admin()) with check (is_platform_admin());
create policy clinic_owner_update on clinics for update
  using (id = my_clinic() and my_role() in ('owner','doctor'));

-- Patient portal: a logged-in patient sees only their own rows.
-- Implement portal reads through server API routes (service role) that filter by
-- patients.portal_user_id = auth.uid(), rather than exposing tables directly.

-- Tables without clinic_id (child rows) inherit access through their parent:
alter table invoice_items enable row level security;
create policy items_via_invoice on invoice_items for all using (
  exists(select 1 from invoices i where i.id = invoice_id and (i.clinic_id = my_clinic() or is_platform_admin())));
alter table lab_documents enable row level security;
create policy labdocs_via_lab on lab_documents for all using (
  exists(select 1 from labs l where l.id = lab_id and (l.clinic_id = my_clinic() or is_platform_admin())));
alter table staff_documents enable row level security;
create policy staffdocs_doctor on staff_documents for all using (
  exists(select 1 from staff s where s.id = staff_id and ((s.clinic_id = my_clinic() and my_role() in ('owner','doctor')) or is_platform_admin())));
alter table clinic_users enable row level security;
create policy cu_self on clinic_users for select using (user_id = auth.uid() or is_platform_admin());
