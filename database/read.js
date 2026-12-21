// Each query is scoped to the active clinic. PostgreSQL serializes dates directly
// to ISO strings and converts stored paise to rupees for the existing forms.
const lists = {
  patients: `select code id, name, phone, coalesce(age::text,'') age, gender, area, email,
    source, referred_by ref, main_treatment treat, joined_on joined, payer,
    scheme_id sid, employer emp, department dept,
    jsonb_build_object('c',conditions,'allergy',coalesce(allergies[1],''),'meds',medications,
      'complaint',complaint,'dx',med_notes) med,
    array(select jsonb_build_array(label,status) from treatment_steps
      where clinic_id=$1 and patient_id=p.id order by position) plan
    from patients p where clinic_id=$1 order by seq desc`,
  prices: `select id, treatment, rate_paise/100.0 rate from price_list where clinic_id=$1 order by seq`,
  notes: `select p.code pid, n.visit_date date, n.tooth, n.procedure proc, n.notes note,
    n.doctor doc, n.next_visit next from clinical_notes n join patients p on p.id=n.patient_id
    where n.clinic_id=$1 order by n.created_at`,
  rx: `select p.code pid, r.rx_date date, r.doctor doc, r.items, r.advice
    from prescriptions r join patients p on p.id=r.patient_id where r.clinic_id=$1 order by r.rx_date`,
  docs: `select p.code pid, d.name, d.doc_type type, d.uploaded_at::date date
    from documents d join patients p on p.id=d.patient_id where d.clinic_id=$1 order by uploaded_at`,
  appts: `select a.id, p.code pid, a.appt_date date, to_char(a.appt_time,'HH24:MI') time,
    a.doctor doc, a.reason what, a.status from appointments a join patients p on p.id=a.patient_id
    where a.clinic_id=$1 order by a.seq`,
  inv: `select i.number id, p.code pid, i.invoice_date date, i.doctor doc,
    i.discount_paise/100.0 disc, i.note, array(select jsonb_build_object(
      't',treatment,'tooth',tooth,'qty',qty,'rate',rate_paise/100.0)
      from invoice_items where invoice_id=i.id order by position) items
    from invoices i join patients p on p.id=i.patient_id where i.clinic_id=$1 order by i.seq desc`,
  pays: `select i.number inv, x.paid_on date, x.amount_paise/100.0 amt, x.mode
    from payments x join invoices i on i.id=x.invoice_id where x.clinic_id=$1 order by x.seq desc`,
  claims: `select c.number id, p.code pid, c.invoice_number inv, c.amount_paise/100.0 amt,
    c.approved_paise/100.0 approved, c.submitted_on sub, c.status, c.preauth_ref ref
    from claims c join patients p on p.id=c.patient_id where c.clinic_id=$1 order by c.seq desc`,
  labsM: `select id, name, contact, phone, address addr, works, notes note
    from labs where clinic_id=$1 order by seq`,
  labDocs: `select lab_id lid, d.name, d.doc_type type, d.uploaded_at::date date
    from lab_documents d join labs l on l.id=d.lab_id where l.clinic_id=$1 order by uploaded_at`,
  labPays: `select lab_id lid, paid_on date, amount_paise/100.0 amt, mode
    from lab_payments where clinic_id=$1 order by paid_on desc`,
  labs: `select l.id, p.code pid, l.work, l.tooth, l.shade, l.lab_id lid, l.sent_on sent, l.due_on due,
    l.status, l.cost_paise/100.0 cost, l.attachment_name file from lab_orders l
    join patients p on p.id=l.patient_id where l.clinic_id=$1 order by l.seq`,
  staff: `select s.id, name, role, phone, joined_on joined, address addr, bank_account_masked bank,
    basic_paise/100.0 basic, allowances_paise/100.0 allow, pf_paise/100.0 pf, esi_paise/100.0 esi,
    pt_paise/100.0 pt, tds_paise/100.0 tds, array(select jsonb_build_object(
      'name',name,'type',doc_type,'date',uploaded_at::date)
      from staff_documents where staff_id=s.id order by uploaded_at) docs
    from staff s where clinic_id=$1 order by seq`,
  payroll: `select staff_id, to_char(month,'YYYY-MM') as "month", lop_days lop, advance_paise/100.0 adv,
    paid, paid_on "on", mode from payroll where clinic_id=$1`,
  expenses: `select id, spent_on date, category cat, description item, amount_paise/100.0 amt, mode
    from expenses where clinic_id=$1 order by spent_on`,
  vendors: `select id, name, contact, phone, supplies, gstin gst, address addr from vendors
    where clinic_id=$1 order by seq`,
  pos: `select number id, vendor_id vid, items, amount_paise/100.0 amt, ordered_on ordered,
    expected_on expected, received_on recv, tracking track, status, paid, bill_path file
    from purchase_orders where clinic_id=$1 order by ordered_on desc`,
  stock: `select id, item, qty, unit, min_qty min from stock_items where clinic_id=$1 order by seq`,
  messages: `select p.code pid, case m.from_side when 'patient' then 'pt' else 'cl' end f,
    m.body t, to_char(m.sent_at,'HH24:MI') at, m.channel ch, m.read_by_clinic seen
    from messages m join patients p on p.id=m.patient_id where m.clinic_id=$1 order by m.seq`,
  banners: `select id, title, subtitle sub, show_from "from", show_until "to", tone, is_on "on"
    from banners where clinic_id=$1 order by seq desc`,
  reels: `select id, title, url from instagram_reels where clinic_id=$1 order by seq`,
  log: `select to_char(at,'YYYY-MM-DD HH24:MI') at, actor who, action t
    from activity_log where clinic_id=$1 order by id desc limit 60`,
  hist: `select to_char(m,'Mon') l,
    (select coalesce(sum(amount_paise),0)/100.0 from payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval '1 month') coll,
    (select count(*) from patients where clinic_id=$1 and joined_on>=m and joined_on<m+interval '1 month') newp,
    ((select coalesce(sum(amount_paise),0) from expenses where clinic_id=$1 and spent_on>=m and spent_on<m+interval '1 month')+
     (select coalesce(sum(amount_paise),0) from lab_payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval '1 month')+
     (select coalesce(sum(net_paise),0) from payroll where clinic_id=$1 and paid and month=m))/100.0 spend
    from generate_series(date_trunc('month',current_date)-interval '5 months',
      date_trunc('month',current_date)-interval '1 month',interval '1 month') m order by m`
};

// Only static projections are used to build SQL. No database secrets or
// inactive clinics' records are included in the response.
const query = `select id tenant, revision, instagram_handle handle,
  jsonb_build_object('name', name, 'addr', address, 'phone', phone, 'hours', hours,
    'logo', logo_path, 'rzp', jsonb_build_object('on',razorpay_enabled,'key',razorpay_key_id)) clinic,
  ${Object.entries(lists).map(([key, sql]) => `array(select to_jsonb(r) from (${sql}) r) as "${key}"`).join(',\n')}
  from clinics where id=$1 and is_active`;

export async function readClinic(db, id) {
  const {rows:[row]} = await db.query(query, [id]);
  if (!row) return null;
  const {messages, payroll, handle, reels, prices, ...data} = row;
  data.prices = prices.map(p => [p.treatment, p.rate, p.id]);
  data.insta = {handle: handle || '', reels};
  data.payroll = {};
  for (const {month, staff_id, ...entry} of payroll) {
    (data.payroll[month] ??= {})[staff_id] = entry;
  }
  data.chats = {};
  const unread = new Set();
  for (const {pid, seen, ...message} of messages) {
    (data.chats[pid] ??= []).push(message);
    if (!seen && message.f === 'pt') unread.add(pid);
  }
  data.unread = [...unread];
  return data;
}

export async function listClinics(db) {
  const {rows} = await db.query(`select id, name, city, doctor_contact contact, logo_path logo,
    plan, client_since::text since, (select count(*)::int from patients where clinic_id=c.id) patients
    from clinics c where is_active order by seq`);
  return rows;
}
