-- Smile Care demo for MySQL 8.0.16+ / MariaDB 10.4+.
-- Run in a dedicated database. The first API request handles setup and sample data.
-- Money columns are integer paise. UUIDs are assigned by the panel.
create table if not exists smile_care_install (
  version int primary key, installed_at datetime not null default current_timestamp
) engine=InnoDB default charset=utf8mb4;

create table if not exists clinics (
  seq bigint auto_increment primary key, id char(36) not null unique,
  name text not null, city text, address text, phone text, hours text,
  doctor_contact text, logo_path mediumtext, plan varchar(80) not null default 'Basic',
  instagram_handle text, razorpay_enabled boolean not null default false, razorpay_key_id text,
  is_active boolean not null default true, revision int not null default 0,
  client_since date not null default (current_date)
) engine=InnoDB default charset=utf8mb4;

create table if not exists patients (
  seq bigint auto_increment primary key, id char(36) not null unique, clinic_id char(36) not null,
  code varchar(32) not null, name text not null, phone text not null, email text,
  age int check (age between 0 and 150), gender text, area text, source text, referred_by text,
  main_treatment text, payer text not null, scheme_id text, employer text, department text,
  allergies json not null, conditions json not null, medications text, complaint text, med_notes text,
  registered_via varchar(20), joined_on date not null default (current_date),
  unique (clinic_id, code), foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists treatment_steps (
  clinic_id char(36) not null, patient_id char(36) not null, position int not null,
  label text not null, status smallint not null default 0, primary key (patient_id, position),
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists clinical_notes (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, patient_id char(36) not null,
  visit_date date not null, tooth text, `procedure` text not null, notes text, doctor text, next_visit date,
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists prescriptions (
  id char(36) primary key, clinic_id char(36) not null, patient_id char(36) not null,
  rx_date date not null default (current_date), doctor text, items json not null, advice text,
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists documents (
  id char(36) primary key, clinic_id char(36) not null, patient_id char(36) not null,
  name text not null, doc_type text, file_path text not null, uploaded_at datetime not null default current_timestamp,
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists appointments (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, patient_id char(36) not null,
  appt_date date not null, appt_time time not null, reason text, doctor text,
  status enum('Requested','Booked','Checked in','Done','No-show','Cancelled') not null default 'Booked',
  requested_by_patient boolean not null default false,
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists price_list (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, treatment text not null, rate_paise bigint not null,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists invoices (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, number varchar(32) not null, patient_id char(36) not null,
  invoice_date date not null, doctor text, discount_paise bigint not null default 0, note text,
  unique (clinic_id, number), foreign key (clinic_id) references clinics(id),
  foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists invoice_items (
  id char(36) primary key, invoice_id char(36) not null, position int not null,
  treatment text not null, tooth text, qty int not null check (qty > 0),
  rate_paise bigint not null check (rate_paise >= 0),
  foreign key (invoice_id) references invoices(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists payments (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, invoice_id char(36) not null,
  amount_paise bigint not null check (amount_paise > 0), paid_on date not null default (current_date),
  mode enum('Cash','UPI','Card','Bank transfer','Cheque','Razorpay (online)') not null,
  foreign key (clinic_id) references clinics(id), foreign key (invoice_id) references invoices(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists claims (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, patient_id char(36) not null,
  number varchar(32) not null, invoice_number varchar(32), scheme text not null,
  amount_paise bigint not null, approved_paise bigint not null default 0,
  status text not null, preauth_ref text, submitted_on date not null default (current_date),
  unique (clinic_id, number), foreign key (clinic_id, invoice_number) references invoices(clinic_id, number),
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists labs (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, name text not null, contact text, phone text, address text, works text, notes text,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists lab_documents (
  id char(36) primary key, lab_id char(36) not null, name text not null, doc_type text, file_path text not null,
  uploaded_at datetime not null default current_timestamp, foreign key (lab_id) references labs(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists lab_orders (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, lab_id char(36) not null, patient_id char(36) not null,
  work text not null, tooth text, shade text, sent_on date not null default (current_date), due_on date,
  status enum('Sent','In progress','Trial ready','Received','Fitted','Remake') not null,
  cost_paise bigint default 0, attachment_name text, foreign key (clinic_id) references clinics(id),
  foreign key (lab_id) references labs(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists lab_payments (
  id char(36) primary key, clinic_id char(36) not null, lab_id char(36) not null,
  amount_paise bigint not null, mode text, paid_on date not null default (current_date),
  foreign key (clinic_id) references clinics(id), foreign key (lab_id) references labs(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists staff (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, name text not null, role text, phone text, joined_on date,
  address text, bank_account_masked text,
  basic_paise bigint not null default 0, allowances_paise bigint not null default 0,
  pf_paise bigint not null default 0, esi_paise bigint not null default 0,
  pt_paise bigint not null default 0, tds_paise bigint not null default 0,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists staff_documents (
  id char(36) primary key, staff_id char(36) not null, name text not null, doc_type text,
  file_path text not null, uploaded_at datetime not null default current_timestamp,
  foreign key (staff_id) references staff(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists payroll (
  clinic_id char(36) not null, staff_id char(36) not null, month date not null,
  lop_days decimal(4,1) not null default 0, advance_paise bigint not null default 0,
  net_paise bigint, paid boolean not null default false, paid_on date, mode text,
  primary key (staff_id, month), foreign key (clinic_id) references clinics(id),
  foreign key (staff_id) references staff(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists expenses (
  id char(36) primary key, clinic_id char(36) not null, spent_on date not null,
  category text not null, description text, amount_paise bigint not null, mode text,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists vendors (
  seq bigint auto_increment primary key, id char(36) not null unique, clinic_id char(36) not null,
  name text not null, contact text, phone text, supplies text, gstin text, address text,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists purchase_orders (
  id char(36) primary key, clinic_id char(36) not null, number varchar(32) not null,
  vendor_id char(36) not null, items text not null, amount_paise bigint not null,
  ordered_on date not null default (current_date), expected_on date, received_on date, tracking text,
  status enum('Ordered','Shipped','Received','Cancelled') not null default 'Ordered',
  paid boolean not null default false, bill_path text,
  unique (clinic_id, number), foreign key (clinic_id) references clinics(id),
  foreign key (vendor_id) references vendors(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists stock_items (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, item text not null, qty int not null check (qty >= 0), unit text,
  min_qty int not null check (min_qty >= 0), foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists messages (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, patient_id char(36) not null, from_side enum('patient','clinic') not null,
  channel enum('portal','whatsapp') not null, body text not null,
  read_by_clinic boolean not null default false, sent_at datetime not null default current_timestamp,
  foreign key (clinic_id) references clinics(id), foreign key (patient_id) references patients(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists banners (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, title text not null, subtitle text, show_from date not null, show_until date not null,
  tone text not null, is_on boolean not null default true, check (show_until >= show_from),
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists instagram_reels (
  seq bigint auto_increment primary key, id char(36) not null unique,
  clinic_id char(36) not null, title text, url text not null, foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists broadcasts (
  id char(36) primary key, clinic_id char(36) not null, audience text not null, template_name text,
  body text, recipients int not null default 0, sent_at datetime not null default current_timestamp,
  foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists activity_log (
  id bigint auto_increment primary key, clinic_id char(36) not null, actor text, action text not null,
  at datetime not null default current_timestamp, foreign key (clinic_id) references clinics(id)
) engine=InnoDB default charset=utf8mb4;
