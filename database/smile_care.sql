--
-- PostgreSQL database dump
--

\restrict P9V7BhqpmRrzHXG34l7hGGnKNhcPg257BwkRnoaaNMUcUShbfXI5qUj0uiuIfO6

-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA auth;


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ select null::uuid $$;


--
-- Name: is_platform_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_platform_admin() RETURNS boolean
    LANGUAGE sql STABLE
    AS $$ select exists(select 1 from platform_admins where user_id = auth.uid()) $$;


--
-- Name: my_clinic(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_clinic() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$ select clinic_id from clinic_users where user_id = auth.uid() $$;


--
-- Name: my_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_role() RETURNS text
    LANGUAGE sql STABLE
    AS $$ select role from clinic_users where user_id = auth.uid() $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: users; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.users (
    id uuid NOT NULL
);


--
-- Name: activity_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_log (
    id bigint NOT NULL,
    clinic_id uuid NOT NULL,
    user_id uuid,
    action text NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    actor text
);


--
-- Name: activity_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.activity_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: activity_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.activity_log_id_seq OWNED BY public.activity_log.id;


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    appt_date date NOT NULL,
    appt_time time without time zone NOT NULL,
    reason text,
    doctor text,
    status text DEFAULT 'Booked'::text NOT NULL,
    requested_by_patient boolean DEFAULT false NOT NULL,
    reminder_sent_at timestamp with time zone,
    seq bigint NOT NULL,
    CONSTRAINT appointments_status_check CHECK ((status = ANY (ARRAY['Requested'::text, 'Booked'::text, 'Checked in'::text, 'Done'::text, 'No-show'::text, 'Cancelled'::text])))
);


--
-- Name: appointments_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.appointments ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.appointments_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: banners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    title text NOT NULL,
    subtitle text,
    show_from date NOT NULL,
    show_until date NOT NULL,
    tone text DEFAULT 'blue'::text NOT NULL,
    is_on boolean DEFAULT true NOT NULL,
    seq bigint NOT NULL,
    CONSTRAINT valid_range CHECK ((show_until >= show_from))
);


--
-- Name: banners_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.banners ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.banners_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: broadcasts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.broadcasts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    audience text NOT NULL,
    template_name text,
    body text,
    recipients integer DEFAULT 0 NOT NULL,
    category text DEFAULT 'marketing'::text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: claims; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.claims (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    scheme text NOT NULL,
    treatment text,
    amount_paise bigint,
    status text DEFAULT 'Submitted'::text NOT NULL,
    preauth_ref text,
    submitted_on date DEFAULT CURRENT_DATE,
    number text NOT NULL,
    invoice_number text,
    approved_paise bigint DEFAULT 0 NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: claims_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.claims ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.claims_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: clinic_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_users (
    user_id uuid NOT NULL,
    clinic_id uuid NOT NULL,
    role text NOT NULL,
    staff_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinic_users_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'doctor'::text, 'desk'::text])))
);


--
-- Name: clinical_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinical_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    visit_date date DEFAULT CURRENT_DATE NOT NULL,
    tooth text,
    procedure text NOT NULL,
    notes text,
    doctor text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    next_visit date
);


--
-- Name: clinics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    city text,
    address text,
    phone text,
    hours text,
    doctor_contact text,
    logo_path text,
    plan text DEFAULT 'Basic'::text NOT NULL,
    instagram_handle text,
    google_review_url text,
    razorpay_enabled boolean DEFAULT false NOT NULL,
    razorpay_key_id text,
    razorpay_key_secret_enc text,
    wa_enabled boolean DEFAULT false NOT NULL,
    wa_waba_id text,
    wa_phone_number_id text,
    wa_access_token_enc text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revision integer DEFAULT 0 NOT NULL,
    client_since date DEFAULT CURRENT_DATE NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: clinics_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.clinics ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.clinics_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    name text NOT NULL,
    doc_type text,
    file_path text NOT NULL,
    visible_to_patient boolean DEFAULT true NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: expenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    spent_on date DEFAULT CURRENT_DATE NOT NULL,
    category text NOT NULL,
    description text,
    amount_paise bigint NOT NULL,
    mode text,
    receipt_path text
);


--
-- Name: instagram_reels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instagram_reels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    title text,
    url text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: instagram_reels_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.instagram_reels ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.instagram_reels_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    treatment text NOT NULL,
    tooth text,
    qty integer DEFAULT 1 NOT NULL,
    rate_paise bigint NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    CONSTRAINT positive_qty CHECK (((qty > 0) AND (rate_paise >= 0)))
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    number text NOT NULL,
    patient_id uuid NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    doctor text,
    discount_paise bigint DEFAULT 0 NOT NULL,
    note text,
    razorpay_link_id text,
    razorpay_link_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: invoices_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.invoices ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.invoices_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: lab_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    lab_id uuid NOT NULL,
    name text NOT NULL,
    doc_type text,
    file_path text NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lab_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    lab_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    work text NOT NULL,
    tooth text,
    shade text,
    sent_on date DEFAULT CURRENT_DATE NOT NULL,
    due_on date,
    status text DEFAULT 'Sent'::text NOT NULL,
    cost_paise bigint DEFAULT 0,
    attachment_name text,
    seq bigint NOT NULL,
    CONSTRAINT lab_orders_status_check CHECK ((status = ANY (ARRAY['Sent'::text, 'In progress'::text, 'Trial ready'::text, 'Received'::text, 'Fitted'::text, 'Remake'::text])))
);


--
-- Name: lab_orders_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.lab_orders ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.lab_orders_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: lab_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    lab_id uuid NOT NULL,
    amount_paise bigint NOT NULL,
    mode text,
    paid_on date DEFAULT CURRENT_DATE NOT NULL,
    note text
);


--
-- Name: labs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.labs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    name text NOT NULL,
    contact text,
    phone text,
    address text,
    works text,
    turnaround_days integer,
    notes text,
    seq bigint NOT NULL
);


--
-- Name: labs_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.labs ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.labs_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    from_side text NOT NULL,
    channel text NOT NULL,
    body text NOT NULL,
    wa_message_id text,
    read_by_clinic boolean DEFAULT false NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    seq bigint NOT NULL,
    CONSTRAINT messages_channel_check CHECK ((channel = ANY (ARRAY['portal'::text, 'whatsapp'::text]))),
    CONSTRAINT messages_from_side_check CHECK ((from_side = ANY (ARRAY['patient'::text, 'clinic'::text])))
);


--
-- Name: messages_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.messages ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.messages_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    age integer,
    gender text,
    area text,
    source text,
    referred_by text,
    main_treatment text,
    payer text DEFAULT 'Self pay'::text NOT NULL,
    scheme_id text,
    employer text,
    department text,
    allergies text[],
    conditions text[],
    medications text,
    complaint text,
    med_notes text,
    whatsapp_opt_in boolean DEFAULT true NOT NULL,
    portal_user_id uuid,
    registered_via text DEFAULT 'desk'::text,
    joined_on date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    seq bigint NOT NULL,
    CONSTRAINT valid_age CHECK (((age >= 0) AND (age <= 150)))
);


--
-- Name: patients_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.patients ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.patients_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    amount_paise bigint NOT NULL,
    mode text NOT NULL,
    reference text,
    paid_on date DEFAULT CURRENT_DATE NOT NULL,
    razorpay_payment_id text,
    seq bigint NOT NULL,
    CONSTRAINT payments_mode_check CHECK ((mode = ANY (ARRAY['Cash'::text, 'UPI'::text, 'Card'::text, 'Bank transfer'::text, 'Cheque'::text, 'Razorpay (online)'::text]))),
    CONSTRAINT positive_payment CHECK ((amount_paise > 0))
);


--
-- Name: payments_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.payments ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.payments_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: payroll; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    month date NOT NULL,
    lop_days numeric(4,1) DEFAULT 0 NOT NULL,
    advance_paise bigint DEFAULT 0 NOT NULL,
    other_deduction_paise bigint DEFAULT 0 NOT NULL,
    bonus_paise bigint DEFAULT 0 NOT NULL,
    net_paise bigint,
    paid boolean DEFAULT false NOT NULL,
    paid_on date,
    mode text
);


--
-- Name: platform_admins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.platform_admins (
    user_id uuid NOT NULL
);


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    rx_date date DEFAULT CURRENT_DATE NOT NULL,
    doctor text,
    items jsonb DEFAULT '[]'::jsonb NOT NULL,
    advice text
);


--
-- Name: price_list; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.price_list (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    treatment text NOT NULL,
    rate_paise bigint NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: price_list_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.price_list ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.price_list_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    number text NOT NULL,
    vendor_id uuid NOT NULL,
    items text NOT NULL,
    amount_paise bigint NOT NULL,
    ordered_on date DEFAULT CURRENT_DATE NOT NULL,
    expected_on date,
    received_on date,
    tracking text,
    status text DEFAULT 'Ordered'::text NOT NULL,
    paid boolean DEFAULT false NOT NULL,
    bill_path text,
    CONSTRAINT purchase_orders_status_check CHECK ((status = ANY (ARRAY['Ordered'::text, 'Shipped'::text, 'Received'::text, 'Cancelled'::text])))
);


--
-- Name: staff; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    name text NOT NULL,
    role text,
    phone text,
    email text,
    joined_on date,
    dob date,
    address text,
    aadhaar_last4 text,
    pan text,
    bank_account_masked text,
    ifsc text,
    basic_paise bigint DEFAULT 0 NOT NULL,
    allowances_paise bigint DEFAULT 0 NOT NULL,
    pf_paise bigint DEFAULT 0 NOT NULL,
    esi_paise bigint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    pt_paise bigint DEFAULT 0 NOT NULL,
    tds_paise bigint DEFAULT 0 NOT NULL,
    seq bigint NOT NULL
);


--
-- Name: staff_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    staff_id uuid NOT NULL,
    name text NOT NULL,
    doc_type text,
    file_path text NOT NULL,
    uploaded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: staff_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.staff ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.staff_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: stock_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stock_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    item text NOT NULL,
    qty integer DEFAULT 0 NOT NULL,
    unit text,
    min_qty integer DEFAULT 5 NOT NULL,
    seq bigint NOT NULL,
    CONSTRAINT stock_qty CHECK (((qty >= 0) AND (min_qty >= 0)))
);


--
-- Name: stock_items_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.stock_items ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.stock_items_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: treatment_steps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_steps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    "position" integer NOT NULL,
    label text NOT NULL,
    status smallint DEFAULT 0 NOT NULL
);


--
-- Name: vendors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vendors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    name text NOT NULL,
    contact text,
    phone text,
    supplies text,
    gstin text,
    address text,
    seq bigint NOT NULL
);


--
-- Name: vendors_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.vendors ALTER COLUMN seq ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.vendors_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: activity_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_log ALTER COLUMN id SET DEFAULT nextval('public.activity_log_id_seq'::regclass);


--
-- Data for Name: users; Type: TABLE DATA; Schema: auth; Owner: -
--

COPY auth.users (id) FROM stdin;
\.


--
-- Data for Name: activity_log; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.activity_log (id, clinic_id, user_id, action, at, actor) FROM stdin;
1	2b9819a4-6205-4a77-8c63-1e717f6254b9	\N	Checked in Ravi Kumar	2026-12-21 09:05:00+05:30	Front desk
2	2b9819a4-6205-4a77-8c63-1e717f6254b9	\N	Saved visit notes for Priya Sharma	2026-12-21 10:20:00+05:30	Doctor
\.


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.appointments (id, clinic_id, patient_id, appt_date, appt_time, reason, doctor, status, requested_by_patient, reminder_sent_at, seq) FROM stdin;
f499cedf-cdf6-4c57-b90c-f4d7bb42d677	2b9819a4-6205-4a77-8c63-1e717f6254b9	4bed7c6a-b230-4567-baf0-3cd1edc0636e	2026-12-21	10:00:00	Scaling & cleaning	Dr. Meera Rao	Done	f	\N	1
fa7e7615-7f4b-435a-b5cf-d3294bffb6c3	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-12-21	11:30:00	Root canal – sitting 2	Dr. Meera Rao	Checked in	f	\N	2
c36e7257-e893-4ee9-bbfd-bef7e6fc5f1a	2b9819a4-6205-4a77-8c63-1e717f6254b9	3c55df58-e126-4941-a59e-85a7a25eed41	2026-12-21	12:30:00	Smile design consult	Dr. Rahul Varma	Booked	f	\N	3
a72f0e5f-9c34-4872-be0d-c425fea04e0f	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	2026-12-21	16:00:00	Implant crown review	Dr. Rahul Varma	Booked	f	\N	4
ccd7bff5-12ee-4917-ac6e-4c47ab7293d0	2b9819a4-6205-4a77-8c63-1e717f6254b9	98931778-902e-4fdc-bb7c-1ff5a4643e79	2026-12-21	17:30:00	Kids filling	Dr. Meera Rao	Booked	f	\N	5
e153d6c0-f096-4eb1-ab1c-59e7034d3578	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	2026-12-22	18:00:00	Aligner check	Dr. Meera Rao	Booked	f	\N	6
ee47d760-12eb-4e94-ae2f-fb249d470349	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	2026-12-22	11:00:00	Denture trial fitting	Dr. Meera Rao	Booked	f	\N	7
b3ba79aa-5b2d-42c9-bd30-6b0f02496e1b	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-12-27	11:00:00	Crown fitting	Dr. Meera Rao	Booked	f	\N	8
b66d6214-ffe1-427c-b1f9-93596013ca12	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-11-11	10:30:00	Consultation & X-ray	Dr. Meera Rao	Done	f	\N	9
917e8ab9-adb5-4c3f-80e7-972e20942354	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-12-11	12:00:00	Root canal – sitting 1	Dr. Meera Rao	Done	f	\N	10
\.


--
-- Data for Name: banners; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.banners (id, clinic_id, title, subtitle, show_from, show_until, tone, is_on, seq) FROM stdin;
04545f86-55ea-4ff5-a590-e06376c538ea	2b9819a4-6205-4a77-8c63-1e717f6254b9	Christmas & New Year smile offer	20% off teeth whitening and free check-up for the family	2026-12-16	2027-01-06	coral	t	1
bfe0879c-e550-44f9-9bed-d8ff3f33767f	2b9819a4-6205-4a77-8c63-1e717f6254b9	World Oral Health Day	Free dental check-up for kids under 12	2027-03-19	2027-03-23	blue	t	2
2340685d-4670-4fa1-b0ad-e083e3ff58b2	2b9819a4-6205-4a77-8c63-1e717f6254b9	Diwali smile week	Flat ₹1,000 off on aligners	2026-10-22	2026-11-01	gold	f	3
\.


--
-- Data for Name: broadcasts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.broadcasts (id, clinic_id, audience, template_name, body, recipients, category, sent_at) FROM stdin;
\.


--
-- Data for Name: claims; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.claims (id, clinic_id, patient_id, scheme, treatment, amount_paise, status, preauth_ref, submitted_on, number, invoice_number, approved_paise, seq) FROM stdin;
c886cca4-632f-4cda-8473-7eb703294e7a	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	EHS	\N	1200000	Query raised	Need OPG copy	2026-12-06	CL-301	INV-2047	0	1
f55928e0-30f2-47d0-a7ba-2c7149aa9f4c	2b9819a4-6205-4a77-8c63-1e717f6254b9	c41bad97-1b87-4f39-9eda-3c177462d33c	EHS	\N	250000	Approved		2026-12-14	CL-302	INV-2053	250000	2
39bf573b-e87e-4047-ae54-a1d16b3513f2	2b9819a4-6205-4a77-8c63-1e717f6254b9	11563680-4555-4881-98f5-27fae6b617ef	CGHS	\N	4000000	Paid	UTR 5559	2026-09-02	CL-298	INV-1990	3600000	3
7939e46a-2300-4104-afb1-426c5c61bfc0	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	Insurance	\N	2000000	Rejected	Implant not covered	2026-11-01	CL-303	INV-2030	0	4
\.


--
-- Data for Name: clinic_users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clinic_users (user_id, clinic_id, role, staff_id, created_at) FROM stdin;
\.


--
-- Data for Name: clinical_notes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clinical_notes (id, clinic_id, patient_id, visit_date, tooth, procedure, notes, doctor, created_at, next_visit) FROM stdin;
9c29845c-64e1-412c-92d5-7e03ed9d7aad	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-11-11	36	Consultation & X-ray	Deep caries on 36 reaching pulp. RCT and crown advised.	Dr. Meera Rao	2026-12-21 10:38:34.971336+05:30	\N
4e8dec78-493f-4e8d-83d3-66bea64b736a	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-12-11	36	Root canal – sitting 1	Access opening, working length taken, dressing placed.	Dr. Meera Rao	2026-12-21 10:38:34.971336+05:30	2026-12-21
35b941f7-f23e-4b22-8b2b-d86503a07754	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	2026-10-22	46	Implant	Implant 4.2 × 10 mm placed. Healing cap on.	Dr. Rahul Varma	2026-12-21 10:38:34.971336+05:30	\N
1743e58d-5239-49a9-8989-062a80331b4a	2b9819a4-6205-4a77-8c63-1e717f6254b9	9beb7156-c4ed-4f03-9115-1d1039af7e6e	2026-12-09		Teeth whitening	In-office whitening, 2 shades lighter.	Dr. Meera Rao	2026-12-21 10:38:34.971336+05:30	2026-12-19
60ddb17a-c3dd-4753-8321-2177a9558909	2b9819a4-6205-4a77-8c63-1e717f6254b9	11563680-4555-4881-98f5-27fae6b617ef	2026-08-23	36, 46	Implant	Two implants placed. Review in 6 months.	Dr. Rahul Varma	2026-12-21 10:38:34.971336+05:30	2026-12-24
\.


--
-- Data for Name: clinics; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.clinics (id, name, city, address, phone, hours, doctor_contact, logo_path, plan, instagram_handle, google_review_url, razorpay_enabled, razorpay_key_id, razorpay_key_secret_enc, wa_enabled, wa_waba_id, wa_phone_number_id, wa_access_token_enc, is_active, created_at, revision, client_since, seq) FROM stdin;
85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Second Client Clinic	Another city	Another city			Doctor name		Basic	\N	\N	f	\N	\N	f	\N	\N	\N	t	2026-12-21 10:38:34.971336+05:30	0	2026-11-21	2
2b9819a4-6205-4a77-8c63-1e717f6254b9	Your Dental Clinic	Your city	Your clinic address	+91 40 5555 0101	Mon–Sat, 10 am – 8 pm	Doctor name		Pro	yourclinic	\N	f	\N	\N	f	\N	\N	\N	t	2026-12-21 10:38:34.971336+05:30	0	2026-06-04	1
\.


--
-- Data for Name: documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.documents (id, clinic_id, patient_id, name, doc_type, file_path, visible_to_patient, uploaded_at) FROM stdin;
16002384-645b-4f2a-a440-6b7e93f9827a	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	OPG_Ravi.jpg	X-ray		t	2026-11-11 00:00:00+05:30
3f7bb328-4077-469c-b41c-f313204ff55e	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	RCT_chart.pdf	Treatment notes		t	2026-12-11 00:00:00+05:30
680c5229-3692-49d3-aea4-5899bc4a651e	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	Implant_IOPA.jpg	X-ray		t	2026-10-22 00:00:00+05:30
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.expenses (id, clinic_id, spent_on, category, description, amount_paise, mode, receipt_path) FROM stdin;
0772cc3b-2507-41cd-b348-addb8ef673f1	2b9819a4-6205-4a77-8c63-1e717f6254b9	2026-12-02	Rent	Clinic rent	4500000	Bank transfer	\N
8be46102-4143-471b-868c-e27b6fe9278e	2b9819a4-6205-4a77-8c63-1e717f6254b9	2026-12-11	Electricity	Power bill	620000	UPI	\N
84544157-a251-4acf-8456-f9698c56da85	2b9819a4-6205-4a77-8c63-1e717f6254b9	2026-12-14	Dental materials	Composite, bonding agent, files	1850000	UPI	\N
d19ccc9f-e86c-4875-ac3a-46a89eb193a4	2b9819a4-6205-4a77-8c63-1e717f6254b9	2026-12-16	Marketing	Instagram ads	500000	Card	\N
ba754a47-7051-4b97-a450-f46f0046aabd	2b9819a4-6205-4a77-8c63-1e717f6254b9	2026-12-18	Maintenance	Dental chair service	250000	Cash	\N
\.


--
-- Data for Name: instagram_reels; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.instagram_reels (id, clinic_id, title, url, "position", seq) FROM stdin;
a8a153bb-46bb-4d58-8f13-d08f98777e81	2b9819a4-6205-4a77-8c63-1e717f6254b9	What happens in a root canal?	https://www.instagram.com/	0	1
da3822c2-abd7-461d-9d42-2d11dc031773	2b9819a4-6205-4a77-8c63-1e717f6254b9	Aligners vs braces	https://www.instagram.com/	0	2
e4c15c8f-2646-4af7-b6c5-949780ec8d39	2b9819a4-6205-4a77-8c63-1e717f6254b9	Kids’ first dental visit	https://www.instagram.com/	0	3
a6d26aeb-04b4-4417-ad49-94f6f88ad9fe	2b9819a4-6205-4a77-8c63-1e717f6254b9	Teeth whitening before & after	https://www.instagram.com/	0	4
\.


--
-- Data for Name: invoice_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.invoice_items (id, invoice_id, treatment, tooth, qty, rate_paise, "position") FROM stdin;
2131e99f-1c88-4209-a574-d3cc719fcc06	d4aeb546-929c-45a1-87b5-28873d4ca804	Root canal treatment	36	1	600000	0
16c2e184-711d-49b9-9cbc-c8e47207af4c	5a16b001-b7af-464d-abea-1554f368e837	Zirconia crown	36	1	900000	0
4daebcbf-49bc-4a54-a455-f39dd69e2eaf	a493caa9-e29d-45aa-8026-d98bb73deb2d	Clear aligners		1	8500000	0
24bcacf0-d337-4a9d-9a18-4a872e9762b9	003dbeea-d5a4-47a4-adf7-909381b3fa50	Implant	46	1	3500000	0
a19fdbc3-11f9-4c0b-ba8e-e7834193e3d2	30d3251a-2742-43ee-83ae-8cad508fe0dc	Complete denture		1	2200000	0
742bc01d-5543-4065-866e-fac7e81ca090	45166a79-50ea-403d-9e34-082ae547edb0	Teeth whitening		1	800000	0
0a00a095-3cd3-4ad7-8e2e-5224bafc9cb5	f1bfaad3-c6bb-4e53-8444-7a49efc8101b	Scaling & cleaning		1	150000	0
15709db3-0cd9-4137-8bc6-9d656609ed55	e3fee1b4-4b7d-4492-919d-41ad7a4d3b81	Extraction	48	1	250000	0
e2cd7c2e-cd90-4d94-8f40-755428bef21f	e3fee1b4-4b7d-4492-919d-41ad7a4d3b81	X-ray (IOPA)	48	1	30000	1
fedf0706-46ba-4821-9e2c-d52895aea38a	bf351bd3-55da-4d3f-93a4-d0fe5a22829a	Implant	36	1	3500000	0
de75d6db-3f0e-4866-af5a-7acdc0df7fe4	bf351bd3-55da-4d3f-93a4-d0fe5a22829a	Implant	46	1	3500000	1
4425eb9d-4346-4027-95ba-88aa65612647	f834c982-abee-4c23-ba5c-3f55ac691eec	Consultation		1	50000	0
b3dc8ff9-74bd-4a80-99de-a8124096bc87	5468eb32-70a7-40a8-8cb2-72189a4bfce8	Zirconia crown	46	1	1500000	0
7e520e21-cf1a-4712-88ed-8cfcde049e3c	0ae8c5a9-4aba-4d9d-b649-dd8a1f332603	Composite filling	11, 21	2	450000	0
fb2db6f3-664a-4b0d-9897-bba14f41a804	0ae8c5a9-4aba-4d9d-b649-dd8a1f332603	Teeth whitening		1	800000	1
29ac9eaa-9e62-43c2-b992-6b742d4ae351	0ae8c5a9-4aba-4d9d-b649-dd8a1f332603	Zirconia crown	12, 22	2	1400000	2
14db122c-e735-4566-b5fd-3ea04e035f08	a853bdf3-06f9-4d2f-aa83-0278a05a7cdd	Teeth whitening		1	800000	0
\.


--
-- Data for Name: invoices; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.invoices (id, clinic_id, number, patient_id, invoice_date, doctor, discount_paise, note, razorpay_link_id, razorpay_link_url, created_at, seq) FROM stdin;
d4aeb546-929c-45a1-87b5-28873d4ca804	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2041	a808665b-ed5c-429f-90c0-a38999b14101	2026-11-11	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	1
5a16b001-b7af-464d-abea-1554f368e837	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2052	a808665b-ed5c-429f-90c0-a38999b14101	2026-12-11	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	2
a493caa9-e29d-45aa-8026-d98bb73deb2d	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2010	5fd80d90-9dc3-4236-be96-7cab2bf201a0	2026-09-22	Dr. Meera Rao	0	Paying in 3 parts	\N	\N	2026-12-21 10:38:34.971336+05:30	3
003dbeea-d5a4-47a4-adf7-909381b3fa50	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2030	53915c67-9830-4323-bc03-60488f47663a	2026-10-22	Dr. Rahul Varma	0		\N	\N	2026-12-21 10:38:34.971336+05:30	4
30d3251a-2742-43ee-83ae-8cad508fe0dc	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2047	c1c8c1cb-0450-4594-b1c5-026be6336761	2026-12-01	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	5
45166a79-50ea-403d-9e34-082ae547edb0	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2050	9beb7156-c4ed-4f03-9115-1d1039af7e6e	2026-12-09	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	6
f1bfaad3-c6bb-4e53-8444-7a49efc8101b	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2058	4bed7c6a-b230-4567-baf0-3cd1edc0636e	2026-12-21	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	7
e3fee1b4-4b7d-4492-919d-41ad7a4d3b81	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2053	c41bad97-1b87-4f39-9eda-3c177462d33c	2026-12-13	Dr. Meera Rao	30000		\N	\N	2026-12-21 10:38:34.971336+05:30	8
bf351bd3-55da-4d3f-93a4-d0fe5a22829a	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-1990	11563680-4555-4881-98f5-27fae6b617ef	2026-08-23	Dr. Rahul Varma	0		\N	\N	2026-12-21 10:38:34.971336+05:30	9
f834c982-abee-4c23-ba5c-3f55ac691eec	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2057	3c55df58-e126-4941-a59e-85a7a25eed41	2026-12-19	Dr. Rahul Varma	0		\N	\N	2026-12-21 10:38:34.971336+05:30	10
5468eb32-70a7-40a8-8cb2-72189a4bfce8	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2054	53915c67-9830-4323-bc03-60488f47663a	2026-12-17	Dr. Rahul Varma	0	Implant crown	\N	\N	2026-12-21 10:38:34.971336+05:30	11
0ae8c5a9-4aba-4d9d-b649-dd8a1f332603	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2055	3c55df58-e126-4941-a59e-85a7a25eed41	2026-12-20	Dr. Rahul Varma	0	Smile design	\N	\N	2026-12-21 10:38:34.971336+05:30	12
a853bdf3-06f9-4d2f-aa83-0278a05a7cdd	2b9819a4-6205-4a77-8c63-1e717f6254b9	INV-2049	4bed7c6a-b230-4567-baf0-3cd1edc0636e	2026-12-12	Dr. Meera Rao	0		\N	\N	2026-12-21 10:38:34.971336+05:30	13
\.


--
-- Data for Name: lab_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_documents (id, lab_id, name, doc_type, file_path, uploaded_at) FROM stdin;
69c4c483-487c-4289-bfbc-7ea260e1fad7	46b451d3-153e-4f1e-ac05-da6b9a5d9f5a	Rate card – Sai Dental Lab.pdf			2026-09-12 00:00:00+05:30
daa3b5ef-4c91-42f4-90d8-bd98380d91b0	856de6d6-f731-4603-ac51-90b3b9b6bb08	Agreement – ClearAlign.pdf			2026-06-04 00:00:00+05:30
\.


--
-- Data for Name: lab_orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_orders (id, clinic_id, lab_id, patient_id, work, tooth, shade, sent_on, due_on, status, cost_paise, attachment_name, seq) FROM stdin;
37c843e8-6c6d-41a5-bcdb-654f2532425b	2b9819a4-6205-4a77-8c63-1e717f6254b9	46b451d3-153e-4f1e-ac05-da6b9a5d9f5a	a808665b-ed5c-429f-90c0-a38999b14101	Zirconia crown	36	A2	2026-12-18	2026-12-25	In progress	220000		1
c111fc3b-9122-4335-91a6-9023c9af033c	2b9819a4-6205-4a77-8c63-1e717f6254b9	0eaf7b79-3425-48ed-a9af-91cffdc5c720	c1c8c1cb-0450-4594-b1c5-026be6336761	Complete denture			2026-12-15	2026-12-22	Trial ready	650000		2
de239ac8-83d6-49dd-9333-3eca505913a7	2b9819a4-6205-4a77-8c63-1e717f6254b9	856de6d6-f731-4603-ac51-90b3b9b6bb08	5fd80d90-9dc3-4236-be96-7cab2bf201a0	Aligner set 4–6			2026-12-11	2026-12-20	In progress	1200000	Scan_Sneha.stl	3
0362d6ea-7bb8-49bd-a5b4-59c6c54e9d65	2b9819a4-6205-4a77-8c63-1e717f6254b9	46b451d3-153e-4f1e-ac05-da6b9a5d9f5a	53915c67-9830-4323-bc03-60488f47663a	Implant crown	46	A3	2026-12-07	2026-12-17	Received	350000		4
\.


--
-- Data for Name: lab_payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_payments (id, clinic_id, lab_id, amount_paise, mode, paid_on, note) FROM stdin;
db7c6170-a38d-4381-9814-878ebc90d34c	2b9819a4-6205-4a77-8c63-1e717f6254b9	46b451d3-153e-4f1e-ac05-da6b9a5d9f5a	350000	UPI	2026-12-17	\N
5a520cd0-16d1-409f-b15e-5182d4c6a107	2b9819a4-6205-4a77-8c63-1e717f6254b9	856de6d6-f731-4603-ac51-90b3b9b6bb08	1200000	Bank transfer	2026-11-21	\N
\.


--
-- Data for Name: labs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.labs (id, clinic_id, name, contact, phone, address, works, turnaround_days, notes, seq) FROM stdin;
46b451d3-153e-4f1e-ac05-da6b9a5d9f5a	2b9819a4-6205-4a77-8c63-1e717f6254b9	Sai Dental Lab	Srinivas	+91 98480 55520	Ameerpet, Hyderabad	Crowns, bridges, implant crowns	\N	Pickup daily at 6 pm	1
0eaf7b79-3425-48ed-a9af-91cffdc5c720	2b9819a4-6205-4a77-8c63-1e717f6254b9	Precision Lab	Sanjay	+91 98480 55521	Secunderabad	Complete and partial dentures	\N		2
856de6d6-f731-4603-ac51-90b3b9b6bb08	2b9819a4-6205-4a77-8c63-1e717f6254b9	ClearAlign	Nisha	+91 98480 55522	Bengaluru (courier)	Clear aligners, retainers	\N	Send scans by email	3
607aad0e-4b17-4ff2-86f0-65a3881ee180	2b9819a4-6205-4a77-8c63-1e717f6254b9	Smile Ceramics	Ravi T.	+91 98480 55523	Kukatpally, Hyderabad	Veneers, zirconia, e.max	\N		4
\.


--
-- Data for Name: messages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.messages (id, clinic_id, patient_id, from_side, channel, body, wa_message_id, read_by_clinic, sent_at, seq) FROM stdin;
c041b66d-e6ad-44d7-8d12-3e5ce57e7efe	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	patient	portal	Hello, is my crown ready?	\N	t	2026-12-21 09:12:00+05:30	1
cb413ca5-58f2-4027-a96b-3af58f246fb7	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	clinic	portal	Hi Ravi, the lab is making it now. Fitting is planned for next week.	\N	t	2026-12-21 09:20:00+05:30	2
632c366c-b53e-4a5a-93ce-530743259001	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	clinic	whatsapp	Reminder: aligner check tomorrow at 6 pm.	\N	t	2026-12-21 08:00:00+05:30	3
f0baae83-1b62-43c0-a9c1-6134124e8568	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	patient	whatsapp	Thanks, I will come.	\N	t	2026-12-21 08:15:00+05:30	4
bd4184c3-d571-4b14-8513-61d18732a577	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	patient	whatsapp	Can I come at 12 instead of 11 tomorrow?	\N	f	2026-12-21 10:05:00+05:30	5
\.


--
-- Data for Name: patients; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.patients (id, clinic_id, code, name, phone, email, age, gender, area, source, referred_by, main_treatment, payer, scheme_id, employer, department, allergies, conditions, medications, complaint, med_notes, whatsapp_opt_in, portal_user_id, registered_via, joined_on, created_at, seq) FROM stdin;
a808665b-ed5c-429f-90c0-a38999b14101	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1001	Ravi Kumar	+91 98480 55501		42	M	Kukatpally	Referral	Dr. Suresh (GP)	Root canal + crown	Self pay				{Penicillin}	{Diabetes}	Metformin 500 mg	Pain in lower left back tooth while chewing	Irreversible pulpitis, tooth 36	t	\N	desk	2026-11-11	2026-12-21 10:38:34.971336+05:30	1
5fd80d90-9dc3-4236-be96-7cab2bf201a0	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1002	Sneha Reddy	+91 99490 55502		29	F	Madhapur	Instagram		Clear aligners	Self pay				{}	{}		Crowded front teeth	Mild crowding, upper and lower	t	\N	desk	2026-09-22	2026-12-21 10:38:34.971336+05:30	2
53915c67-9830-4323-bc03-60488f47663a	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1003	Mohammed Irfan	+91 90000 55503		35	M	Tolichowki	Google		Implant	Insurance	POL-55103		Star Health	{}	{"High BP"}	Amlodipine 5 mg	Missing lower right back tooth	Missing 46	t	\N	desk	2026-10-22	2026-12-21 10:38:34.971336+05:30	3
c1c8c1cb-0450-4594-b1c5-026be6336761	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1004	Lakshmi Devi	+91 94400 55504		58	F	Ameerpet	Referral	Ravi Kumar (patient)	Complete denture	EHS	EHS-TS-55104	Retd. teacher	School Education	{}	{Diabetes,Thyroid}	Metformin, Thyronorm	Difficulty chewing	Completely edentulous	t	\N	desk	2026-12-01	2026-12-21 10:38:34.971336+05:30	4
9beb7156-c4ed-4f03-9115-1d1039af7e6e	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1005	Arjun Varma	+91 97010 55505		24	M	Gachibowli	Facebook		Teeth whitening	Self pay				{}	{}				t	\N	desk	2026-12-09	2026-12-21 10:38:34.971336+05:30	5
4bed7c6a-b230-4567-baf0-3cd1edc0636e	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1006	Priya Sharma	+91 98660 55506		31	F	Kondapur	Walk-in		Scaling & cleaning	Self pay				{}	{}				t	\N	desk	2026-12-16	2026-12-21 10:38:34.971336+05:30	6
c41bad97-1b87-4f39-9eda-3c177462d33c	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1007	Kiran Goud	+91 95050 55507		47	M	Miyapur	WhatsApp		Extraction	EHS	EHS-TS-55107	EMP 55107	Revenue Dept.	{}	{"On blood thinners"}	Aspirin 75 mg	Loose lower tooth	Grade III mobility, 48	t	\N	desk	2026-12-13	2026-12-21 10:38:34.971336+05:30	7
98931778-902e-4fdc-bb7c-1ff5a4643e79	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1008	Ananya Iyer	+91 93910 55508		9	F	Madhapur	Referral	Sneha Reddy (patient)	Kids filling	Self pay				{}	{}				t	\N	desk	2026-12-18	2026-12-21 10:38:34.971336+05:30	8
11563680-4555-4881-98f5-27fae6b617ef	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1009	Venkat Naidu	+91 98490 55509		63	M	Banjara Hills	Google		Implants (2)	CGHS	CGHS-HYD-55109	Pensioner	Central Govt.	{"Sulfa drugs"}	{"Heart condition"}			Missing 36, 46	t	\N	desk	2026-08-23	2026-12-21 10:38:34.971336+05:30	9
3c55df58-e126-4941-a59e-85a7a25eed41	2b9819a4-6205-4a77-8c63-1e717f6254b9	P1010	Fatima Begum	+91 91000 55510		38	F	Mehdipatnam	Instagram		Smile design	Corporate		EMP 5510	Infosys tie-up	{}	{}				t	\N	desk	2026-12-19	2026-12-21 10:38:34.971336+05:30	10
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payments (id, clinic_id, invoice_id, amount_paise, mode, reference, paid_on, razorpay_payment_id, seq) FROM stdin;
3337bb88-380c-4eba-8b0c-47246c4612db	2b9819a4-6205-4a77-8c63-1e717f6254b9	0ae8c5a9-4aba-4d9d-b649-dd8a1f332603	3500000	Razorpay (online)	\N	2026-12-20	\N	1
70c1e6e4-c86d-4b45-936f-590cc3367181	2b9819a4-6205-4a77-8c63-1e717f6254b9	30d3251a-2742-43ee-83ae-8cad508fe0dc	600000	Cash	\N	2026-12-20	\N	2
d8bc7ac6-cea9-4c00-b26a-6d27de0d632f	2b9819a4-6205-4a77-8c63-1e717f6254b9	a493caa9-e29d-45aa-8026-d98bb73deb2d	2000000	Card	\N	2026-12-15	\N	3
7355f986-09ab-423f-945e-2b578131371d	2b9819a4-6205-4a77-8c63-1e717f6254b9	5468eb32-70a7-40a8-8cb2-72189a4bfce8	1500000	Bank transfer	\N	2026-12-17	\N	4
fae0657a-4161-49e6-8b3b-7af6740ac810	2b9819a4-6205-4a77-8c63-1e717f6254b9	a853bdf3-06f9-4d2f-aa83-0278a05a7cdd	800000	UPI	\N	2026-12-12	\N	5
7d07f027-791c-4439-932d-f3c959cdc745	2b9819a4-6205-4a77-8c63-1e717f6254b9	f1bfaad3-c6bb-4e53-8444-7a49efc8101b	150000	UPI	\N	2026-12-21	\N	6
efa929c5-e8f4-4900-9155-dc4868590bb4	2b9819a4-6205-4a77-8c63-1e717f6254b9	f834c982-abee-4c23-ba5c-3f55ac691eec	50000	Cash	\N	2026-12-19	\N	7
986d7438-a809-4cfe-941a-3f8678a139f7	2b9819a4-6205-4a77-8c63-1e717f6254b9	5a16b001-b7af-464d-abea-1554f368e837	400000	UPI	\N	2026-12-11	\N	8
b0c5c3af-77d4-40fb-b821-bf6df56bcfad	2b9819a4-6205-4a77-8c63-1e717f6254b9	45166a79-50ea-403d-9e34-082ae547edb0	800000	Card	\N	2026-12-09	\N	9
72cfbb84-b2dc-4de1-aeaf-5ccb90a8fd19	2b9819a4-6205-4a77-8c63-1e717f6254b9	e3fee1b4-4b7d-4492-919d-41ad7a4d3b81	250000	Cash	\N	2026-12-13	\N	10
0d15d064-186e-456d-ab30-edd38e452301	2b9819a4-6205-4a77-8c63-1e717f6254b9	30d3251a-2742-43ee-83ae-8cad508fe0dc	1000000	UPI	\N	2026-12-01	\N	11
187cd83e-db11-4398-b044-fb8ce00fdf84	2b9819a4-6205-4a77-8c63-1e717f6254b9	d4aeb546-929c-45a1-87b5-28873d4ca804	600000	UPI	\N	2026-11-11	\N	12
a89181f1-afbc-4e9c-87ed-4bae14e8c02a	2b9819a4-6205-4a77-8c63-1e717f6254b9	003dbeea-d5a4-47a4-adf7-909381b3fa50	3500000	Bank transfer	\N	2026-10-22	\N	13
b2277a43-966b-49bc-abec-0096a24f4bde	2b9819a4-6205-4a77-8c63-1e717f6254b9	a493caa9-e29d-45aa-8026-d98bb73deb2d	5000000	Card	\N	2026-09-22	\N	14
17b7083a-8a50-49bc-af7c-6cfd330f79b8	2b9819a4-6205-4a77-8c63-1e717f6254b9	bf351bd3-55da-4d3f-93a4-d0fe5a22829a	7000000	Bank transfer	\N	2026-08-23	\N	15
\.


--
-- Data for Name: payroll; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payroll (id, clinic_id, staff_id, month, lop_days, advance_paise, other_deduction_paise, bonus_paise, net_paise, paid, paid_on, mode) FROM stdin;
e265001d-4ab0-4820-b50c-b6a01da4b00b	2b9819a4-6205-4a77-8c63-1e717f6254b9	96519eeb-6f0d-4cfa-9467-dc3ba59a5fb8	2026-12-01	2.0	200000	0	0	1451700	f	\N	\N
f7745541-b5f2-4df9-baa7-bf61a3ab2245	2b9819a4-6205-4a77-8c63-1e717f6254b9	114dd678-f2e2-4ed8-b672-3b9f0c34d21d	2026-12-01	0.0	0	0	0	1191000	t	2026-12-20	Cash
\.


--
-- Data for Name: platform_admins; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.platform_admins (user_id) FROM stdin;
\.


--
-- Data for Name: prescriptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prescriptions (id, clinic_id, patient_id, rx_date, doctor, items, advice) FROM stdin;
385b5afe-1408-409d-ad94-5196e7d5c64e	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2026-11-11	Dr. Meera Rao	[["Azithromycin 500 mg", "1-0-0 after food", "3 days"], ["Paracetamol 650 mg", "1-0-1 if pain", "3 days"]]	Avoid chewing on the left side. Warm salt-water rinse twice a day.
\.


--
-- Data for Name: price_list; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.price_list (id, clinic_id, treatment, rate_paise, seq) FROM stdin;
265cfc40-e710-43f5-98c0-b3f416aa981c	2b9819a4-6205-4a77-8c63-1e717f6254b9	Consultation	50000	1
9e7c2f7f-e753-401d-abce-424dea44fa98	2b9819a4-6205-4a77-8c63-1e717f6254b9	X-ray (IOPA)	30000	2
3f4a9312-5c69-4386-a113-22b3ca00e708	2b9819a4-6205-4a77-8c63-1e717f6254b9	OPG X-ray	80000	3
233bf4db-cf76-4adf-a5f1-52047113f0f9	2b9819a4-6205-4a77-8c63-1e717f6254b9	Scaling & cleaning	150000	4
b892b701-683c-44c2-8a10-0f2e671bcd14	2b9819a4-6205-4a77-8c63-1e717f6254b9	Composite filling	180000	5
a31ae3fc-0a9d-425f-924d-d80d43bbf58a	2b9819a4-6205-4a77-8c63-1e717f6254b9	Root canal treatment	600000	6
9409b3f3-cb26-488b-a2b8-a7789c279d09	2b9819a4-6205-4a77-8c63-1e717f6254b9	Zirconia crown	900000	7
d0caa899-42bf-4c27-8456-9c22f32d0639	2b9819a4-6205-4a77-8c63-1e717f6254b9	PFM crown	500000	8
108c4904-f321-40f5-87af-4a637c93aa8f	2b9819a4-6205-4a77-8c63-1e717f6254b9	Extraction	250000	9
afa3a50c-46ad-4f5a-a9b3-e8eb008211f4	2b9819a4-6205-4a77-8c63-1e717f6254b9	Implant	3500000	10
36376061-ee0c-4011-a876-183705fec740	2b9819a4-6205-4a77-8c63-1e717f6254b9	Teeth whitening	800000	11
3f385ac0-2c0b-4575-bf97-656e45439ea9	2b9819a4-6205-4a77-8c63-1e717f6254b9	Clear aligners	8500000	12
cfa11065-cabe-40e2-bb4b-d5aa382ea8c0	2b9819a4-6205-4a77-8c63-1e717f6254b9	Complete denture	2200000	13
04e09967-7e2c-4b18-897f-fbefb161e017	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Consultation	50000	14
a0e3e018-7b01-4dcc-ac02-c6b4f57a328f	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	X-ray (IOPA)	30000	15
231e7c0e-dcef-4e22-a727-0c2e52ce5408	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	OPG X-ray	80000	16
24f761be-fd66-4191-ba80-cdb5a42e134f	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Scaling & cleaning	150000	17
ff22e36d-9bb0-4987-adea-62d1856bcaf9	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Composite filling	180000	18
dce320af-66cf-4c48-8471-b5ba4f4c41b1	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Root canal treatment	600000	19
5ac79343-3ba2-4596-99e6-eb4c6afeaf39	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Zirconia crown	900000	20
5d1c03b7-01af-4b0b-afda-dc0f4fcc888c	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	PFM crown	500000	21
190cb731-0d9d-4f9c-b41e-2c06328cb6ba	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Extraction	250000	22
03bdc6c1-f82c-453f-9d4b-1e708ee200a6	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Implant	3500000	23
fe71c39d-e2ba-46b6-871d-a8dc56a580f8	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Teeth whitening	800000	24
e650a448-468a-4f14-948a-918d8dbebd62	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Clear aligners	8500000	25
2379e49c-0300-42d8-a76c-b62b5012d1c2	85064941-b7ef-48c4-8d88-2c7ef6e6b6b7	Complete denture	2200000	26
\.


--
-- Data for Name: purchase_orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.purchase_orders (id, clinic_id, number, vendor_id, items, amount_paise, ordered_on, expected_on, received_on, tracking, status, paid, bill_path) FROM stdin;
ea356447-c621-4444-b4f0-06cee9f9cc68	2b9819a4-6205-4a77-8c63-1e717f6254b9	PO-101	ae48b62e-90fa-46d2-aa30-45816a4a32c5	Composite A2 × 10, RCT files × 5	1450000	2026-12-18	2026-12-23	\N	Courier 5550123	Shipped	f	
40497604-908f-4eee-ad64-bcc27ef7eb6f	2b9819a4-6205-4a77-8c63-1e717f6254b9	PO-100	fd37a66d-6c23-460e-8267-5b9bc2669265	Gloves × 20 boxes, masks × 10 boxes	680000	2026-12-13	2026-12-16	2026-12-16	Hand delivery	Received	t	bill_PO100.pdf
c39c2619-f728-4a03-a96e-7831a0a5be80	2b9819a4-6205-4a77-8c63-1e717f6254b9	PO-102	26228caf-ea91-4c75-a2ed-f113c1f72bff	GIC cement × 4, zinc oxide eugenol × 2, alginate × 3	390000	2026-12-20	2026-12-24	\N		Ordered	f	
\.


--
-- Data for Name: staff; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.staff (id, clinic_id, name, role, phone, email, joined_on, dob, address, aadhaar_last4, pan, bank_account_masked, ifsc, basic_paise, allowances_paise, pf_paise, esi_paise, is_active, pt_paise, tds_paise, seq) FROM stdin;
71818186-4292-4b2c-9d14-717957a25c25	2b9819a4-6205-4a77-8c63-1e717f6254b9	Dr. Meera Rao	Associate dentist	+91 99000 55531	\N	2023-06-01	\N	Madhapur	\N	\N		\N	7500000	1500000	180000	0	t	20000	650000	1
22a04b09-7582-4e7e-b105-6c78110a70f8	2b9819a4-6205-4a77-8c63-1e717f6254b9	Dr. Rahul Varma	Implantologist (visiting)	+91 99000 55532	\N	2024-02-10	\N	Jubilee Hills	\N	\N		\N	6000000	0	0	0	t	20000	600000	2
f373fd74-e2ce-4b86-9b9d-fd925daf2184	2b9819a4-6205-4a77-8c63-1e717f6254b9	Swathi	Dental assistant	+91 99000 55533	\N	2022-11-15	\N	Kondapur	\N	\N		\N	1600000	600000	180000	16500	t	20000	0	3
96519eeb-6f0d-4cfa-9467-dc3ba59a5fb8	2b9819a4-6205-4a77-8c63-1e717f6254b9	Naveen	Dental assistant	+91 99000 55534	\N	2024-07-01	\N	Miyapur	\N	\N		\N	1500000	500000	180000	15000	t	20000	0	4
acdf5a94-291b-40bc-88f8-a5196dcba56a	2b9819a4-6205-4a77-8c63-1e717f6254b9	Pooja	Front desk	+91 99000 55535	\N	2024-01-08	\N	Madhapur	\N	\N		\N	1300000	500000	156000	13500	t	15000	0	5
114dd678-f2e2-4ed8-b672-3b9f0c34d21d	2b9819a4-6205-4a77-8c63-1e717f6254b9	Ramesh	Housekeeping	+91 99000 55536	\N	2021-04-01	\N	Borabanda	\N	\N		\N	1000000	200000	0	9000	t	0	0	6
\.


--
-- Data for Name: staff_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.staff_documents (id, staff_id, name, doc_type, file_path, uploaded_at) FROM stdin;
24804230-30e8-439e-aebf-22021637b7e8	71818186-4292-4b2c-9d14-717957a25c25	DCI_reg.pdf	Dental Council registration		2025-08-08 00:00:00+05:30
ff315d22-4989-4027-9f37-f44bbbe3f1d5	71818186-4292-4b2c-9d14-717957a25c25	aadhaar.jpg	Aadhaar		2025-08-08 00:00:00+05:30
777d26d7-e179-4da2-b977-e21e26a90507	f373fd74-e2ce-4b86-9b9d-fd925daf2184	aadhaar.jpg	Aadhaar		2025-01-20 00:00:00+05:30
\.


--
-- Data for Name: stock_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.stock_items (id, clinic_id, item, qty, unit, min_qty, seq) FROM stdin;
0577f9eb-091d-4ba8-b9e3-914ccec7603a	2b9819a4-6205-4a77-8c63-1e717f6254b9	Gloves	14	boxes	10	1
7f895ca5-0c7c-401e-9d65-308a7e529423	2b9819a4-6205-4a77-8c63-1e717f6254b9	Composite A2	3	syringes	5	2
83b56656-9f3e-43f8-97b9-2277bd1a9261	2b9819a4-6205-4a77-8c63-1e717f6254b9	Local anaesthetic	40	cartridges	30	3
aa6a9d9b-f39b-4f7a-806b-300749716c55	2b9819a4-6205-4a77-8c63-1e717f6254b9	Impression material	2	packs	4	4
105c6c58-dbc4-4955-92de-49faefa04dbb	2b9819a4-6205-4a77-8c63-1e717f6254b9	Face masks	8	boxes	10	5
e61112f2-2413-43e8-985d-b2608e9a1a0e	2b9819a4-6205-4a77-8c63-1e717f6254b9	RCT files	25	packs	15	6
\.


--
-- Data for Name: treatment_steps; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.treatment_steps (id, clinic_id, patient_id, "position", label, status) FROM stdin;
6eb4e36e-1790-4bf6-894f-59312269ac25	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	0	Consultation & X-ray	1
c8ad348e-44c8-423d-bab5-8e3b5aaa3b53	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	1	Root canal – sitting 1	1
53736bc1-b6d2-4698-8dc1-9b5dafa54c48	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	2	Root canal – sitting 2	2
bf504d8d-36e6-4cfc-bcd2-ab07dbaf679e	2b9819a4-6205-4a77-8c63-1e717f6254b9	a808665b-ed5c-429f-90c0-a38999b14101	3	Crown fitting	0
f428cb59-dd91-4aac-b568-d97b6b11c5ad	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	0	Scan & aligner plan	1
99798673-469a-496a-a004-e44b8fa57a38	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	1	Aligners 1–3	1
6cf232d9-60fe-4758-a992-18e68d6f140f	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	2	Aligners 4–6	2
01e88a23-7c9b-4d07-b91d-a830d6bee71d	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	3	Aligners 7–12	0
1debb0ac-9a04-449a-93f4-cc894d60d569	2b9819a4-6205-4a77-8c63-1e717f6254b9	5fd80d90-9dc3-4236-be96-7cab2bf201a0	4	Retainers	0
c73bc2a3-1faa-4dc0-a2f5-edb42570db43	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	0	Implant placement	1
0fcb676e-da54-4d6b-bcbe-be2d8f2c59bf	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	1	Healing (3 months)	1
441f9469-6f8b-4b8e-aa91-2c896a0111ef	2b9819a4-6205-4a77-8c63-1e717f6254b9	53915c67-9830-4323-bc03-60488f47663a	2	Implant crown	2
f94ad407-a888-4e0f-ba92-1fdd5678b054	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	0	Impressions	1
3eb811f0-8e27-40ce-94ee-5e39543ce74b	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	1	Trial fitting	2
95c0675a-1d4a-440e-ba8f-04e5b1f0ca82	2b9819a4-6205-4a77-8c63-1e717f6254b9	c1c8c1cb-0450-4594-b1c5-026be6336761	2	Final denture	0
\.


--
-- Data for Name: vendors; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.vendors (id, clinic_id, name, contact, phone, supplies, gstin, address, seq) FROM stdin;
ae48b62e-90fa-46d2-aa30-45816a4a32c5	2b9819a4-6205-4a77-8c63-1e717f6254b9	Hyderabad Dental Depot	Mahesh	+91 98490 55541	Composite, bonding agents, RCT files, burs		Koti, Hyderabad	1
fd37a66d-6c23-460e-8267-5b9bc2669265	2b9819a4-6205-4a77-8c63-1e717f6254b9	Medi Glove Traders	Anil	+91 98490 55542	Gloves, masks, disposables		Secunderabad	2
26228caf-ea91-4c75-a2ed-f113c1f72bff	2b9819a4-6205-4a77-8c63-1e717f6254b9	Sri Lakshmi Dental Suppliers	Lakshmi	+91 98490 55543	GIC cement, zinc oxide, impression material		Dilsukhnagar	3
\.


--
-- Name: activity_log_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.activity_log_id_seq', 8, true);


--
-- Name: appointments_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.appointments_seq_seq', 14, true);


--
-- Name: banners_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.banners_seq_seq', 3, true);


--
-- Name: claims_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.claims_seq_seq', 4, true);


--
-- Name: clinics_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.clinics_seq_seq', 5, true);


--
-- Name: instagram_reels_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.instagram_reels_seq_seq', 4, true);


--
-- Name: invoices_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.invoices_seq_seq', 16, true);


--
-- Name: lab_orders_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lab_orders_seq_seq', 4, true);


--
-- Name: labs_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.labs_seq_seq', 4, true);


--
-- Name: messages_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.messages_seq_seq', 5, true);


--
-- Name: patients_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patients_seq_seq', 13, true);


--
-- Name: payments_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.payments_seq_seq', 18, true);


--
-- Name: price_list_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.price_list_seq_seq', 65, true);


--
-- Name: staff_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.staff_seq_seq', 6, true);


--
-- Name: stock_items_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.stock_items_seq_seq', 9, true);


--
-- Name: vendors_seq_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.vendors_seq_seq', 3, true);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: activity_log activity_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: banners banners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_pkey PRIMARY KEY (id);


--
-- Name: broadcasts broadcasts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.broadcasts
    ADD CONSTRAINT broadcasts_pkey PRIMARY KEY (id);


--
-- Name: claims claims_clinic_id_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claims
    ADD CONSTRAINT claims_clinic_id_number_key UNIQUE (clinic_id, number);


--
-- Name: claims claims_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claims
    ADD CONSTRAINT claims_pkey PRIMARY KEY (id);


--
-- Name: clinic_users clinic_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_pkey PRIMARY KEY (user_id);


--
-- Name: clinical_notes clinical_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_pkey PRIMARY KEY (id);


--
-- Name: clinics clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: instagram_reels instagram_reels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instagram_reels
    ADD CONSTRAINT instagram_reels_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_clinic_id_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_clinic_id_number_key UNIQUE (clinic_id, number);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: lab_documents lab_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_documents
    ADD CONSTRAINT lab_documents_pkey PRIMARY KEY (id);


--
-- Name: lab_orders lab_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_pkey PRIMARY KEY (id);


--
-- Name: lab_payments lab_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_payments
    ADD CONSTRAINT lab_payments_pkey PRIMARY KEY (id);


--
-- Name: labs labs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.labs
    ADD CONSTRAINT labs_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: patients patients_clinic_id_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_clinic_id_code_key UNIQUE (clinic_id, code);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payments payments_razorpay_payment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_razorpay_payment_id_key UNIQUE (razorpay_payment_id);


--
-- Name: payroll payroll_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll
    ADD CONSTRAINT payroll_pkey PRIMARY KEY (id);


--
-- Name: payroll payroll_staff_id_month_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll
    ADD CONSTRAINT payroll_staff_id_month_key UNIQUE (staff_id, month);


--
-- Name: platform_admins platform_admins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.platform_admins
    ADD CONSTRAINT platform_admins_pkey PRIMARY KEY (user_id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (id);


--
-- Name: price_list price_list_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.price_list
    ADD CONSTRAINT price_list_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_clinic_id_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_clinic_id_number_key UNIQUE (clinic_id, number);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);


--
-- Name: staff_documents staff_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_documents
    ADD CONSTRAINT staff_documents_pkey PRIMARY KEY (id);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (id);


--
-- Name: treatment_steps step_position; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT step_position UNIQUE (patient_id, "position");


--
-- Name: stock_items stock_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_items
    ADD CONSTRAINT stock_items_pkey PRIMARY KEY (id);


--
-- Name: treatment_steps treatment_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_pkey PRIMARY KEY (id);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: appointments_clinic_id_appt_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_clinic_id_appt_date_idx ON public.appointments USING btree (clinic_id, appt_date);


--
-- Name: messages_clinic_id_patient_id_sent_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX messages_clinic_id_patient_id_sent_at_idx ON public.messages USING btree (clinic_id, patient_id, sent_at);


--
-- Name: patients_clinic_id_phone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX patients_clinic_id_phone_idx ON public.patients USING btree (clinic_id, phone);


--
-- Name: activity_log activity_log_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_log
    ADD CONSTRAINT activity_log_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: appointments appointments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: appointments appointments_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: banners banners_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banners
    ADD CONSTRAINT banners_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: broadcasts broadcasts_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.broadcasts
    ADD CONSTRAINT broadcasts_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: claims claims_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claims
    ADD CONSTRAINT claims_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: claims claims_clinic_id_invoice_number_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claims
    ADD CONSTRAINT claims_clinic_id_invoice_number_fkey FOREIGN KEY (clinic_id, invoice_number) REFERENCES public.invoices(clinic_id, number);


--
-- Name: claims claims_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.claims
    ADD CONSTRAINT claims_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: clinic_users clinic_users_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: clinic_users clinic_users_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: clinical_notes clinical_notes_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: clinical_notes clinical_notes_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinical_notes
    ADD CONSTRAINT clinical_notes_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: documents documents_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: documents documents_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: expenses expenses_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: instagram_reels instagram_reels_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instagram_reels
    ADD CONSTRAINT instagram_reels_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoices invoices_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: invoices invoices_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: lab_documents lab_documents_lab_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_documents
    ADD CONSTRAINT lab_documents_lab_id_fkey FOREIGN KEY (lab_id) REFERENCES public.labs(id) ON DELETE CASCADE;


--
-- Name: lab_orders lab_orders_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: lab_orders lab_orders_lab_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_lab_id_fkey FOREIGN KEY (lab_id) REFERENCES public.labs(id);


--
-- Name: lab_orders lab_orders_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: lab_payments lab_payments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_payments
    ADD CONSTRAINT lab_payments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: lab_payments lab_payments_lab_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_payments
    ADD CONSTRAINT lab_payments_lab_id_fkey FOREIGN KEY (lab_id) REFERENCES public.labs(id);


--
-- Name: labs labs_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.labs
    ADD CONSTRAINT labs_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: messages messages_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: messages messages_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: patients patients_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: patients patients_portal_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_portal_user_id_fkey FOREIGN KEY (portal_user_id) REFERENCES auth.users(id);


--
-- Name: payments payments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: payments payments_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: payroll payroll_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll
    ADD CONSTRAINT payroll_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: payroll payroll_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll
    ADD CONSTRAINT payroll_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE CASCADE;


--
-- Name: platform_admins platform_admins_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.platform_admins
    ADD CONSTRAINT platform_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: price_list price_list_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.price_list
    ADD CONSTRAINT price_list_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: purchase_orders purchase_orders_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: purchase_orders purchase_orders_vendor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_vendor_id_fkey FOREIGN KEY (vendor_id) REFERENCES public.vendors(id);


--
-- Name: staff staff_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: staff_documents staff_documents_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_documents
    ADD CONSTRAINT staff_documents_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE CASCADE;


--
-- Name: stock_items stock_items_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_items
    ADD CONSTRAINT stock_items_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: treatment_steps treatment_steps_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: treatment_steps treatment_steps_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE CASCADE;


--
-- Name: vendors vendors_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: activity_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

--
-- Name: appointments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

--
-- Name: banners; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;

--
-- Name: broadcasts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.broadcasts ENABLE ROW LEVEL SECURITY;

--
-- Name: claims; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;

--
-- Name: clinics clinic_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinic_admin ON public.clinics USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());


--
-- Name: clinics clinic_owner_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinic_owner_update ON public.clinics FOR UPDATE USING (((id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))));


--
-- Name: clinics clinic_self; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinic_self ON public.clinics FOR SELECT USING (((id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: clinic_users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinic_users ENABLE ROW LEVEL SECURITY;

--
-- Name: clinical_notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinical_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: clinics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;

--
-- Name: clinic_users cu_self; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY cu_self ON public.clinic_users FOR SELECT USING (((user_id = auth.uid()) OR public.is_platform_admin()));


--
-- Name: broadcasts doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.broadcasts USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: expenses doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.expenses USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: payroll doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.payroll USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: purchase_orders doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.purchase_orders USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: staff doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.staff USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: stock_items doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.stock_items USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: vendors doctor_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctor_only ON public.vendors USING ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())) WITH CHECK ((((clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin()));


--
-- Name: documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

--
-- Name: expenses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

--
-- Name: instagram_reels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.instagram_reels ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

--
-- Name: invoices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice_items items_via_invoice; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY items_via_invoice ON public.invoice_items USING ((EXISTS ( SELECT 1
   FROM public.invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND ((i.clinic_id = public.my_clinic()) OR public.is_platform_admin())))));


--
-- Name: lab_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lab_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: lab_orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lab_orders ENABLE ROW LEVEL SECURITY;

--
-- Name: lab_payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lab_payments ENABLE ROW LEVEL SECURITY;

--
-- Name: lab_documents labdocs_via_lab; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY labdocs_via_lab ON public.lab_documents USING ((EXISTS ( SELECT 1
   FROM public.labs l
  WHERE ((l.id = lab_documents.lab_id) AND ((l.clinic_id = public.my_clinic()) OR public.is_platform_admin())))));


--
-- Name: labs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: patients; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

--
-- Name: payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

--
-- Name: payroll; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payroll ENABLE ROW LEVEL SECURITY;

--
-- Name: prescriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: price_list; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.price_list ENABLE ROW LEVEL SECURITY;

--
-- Name: purchase_orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

--
-- Name: staff; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

--
-- Name: staff_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: staff_documents staffdocs_doctor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY staffdocs_doctor ON public.staff_documents USING ((EXISTS ( SELECT 1
   FROM public.staff s
  WHERE ((s.id = staff_documents.staff_id) AND (((s.clinic_id = public.my_clinic()) AND (public.my_role() = ANY (ARRAY['owner'::text, 'doctor'::text]))) OR public.is_platform_admin())))));


--
-- Name: stock_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;

--
-- Name: activity_log tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.activity_log USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: appointments tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.appointments USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: banners tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.banners USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: claims tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.claims USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: clinical_notes tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.clinical_notes USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: documents tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.documents USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: instagram_reels tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.instagram_reels USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: invoices tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.invoices USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: lab_orders tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.lab_orders USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: lab_payments tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.lab_payments USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: labs tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.labs USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: messages tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.messages USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: patients tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.patients USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: payments tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.payments USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: prescriptions tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.prescriptions USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: price_list tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.price_list USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: treatment_steps tenant_rw; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY tenant_rw ON public.treatment_steps USING (((clinic_id = public.my_clinic()) OR public.is_platform_admin())) WITH CHECK (((clinic_id = public.my_clinic()) OR public.is_platform_admin()));


--
-- Name: treatment_steps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.treatment_steps ENABLE ROW LEVEL SECURITY;

--
-- Name: vendors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict P9V7BhqpmRrzHXG34l7hGGnKNhcPg257BwkRnoaaNMUcUShbfXI5qUj0uiuIfO6

