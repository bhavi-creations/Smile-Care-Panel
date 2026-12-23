<?php
// Clinic data for the panel (PHP version of database/read.js).
// Each query is scoped to the active clinic. PostgreSQL serializes dates directly
// to ISO strings and converts stored paise to rupees for the existing forms.
require_once __DIR__ . '/helpers.php';

function clinic_lists(): array
{
    return [
    'patients' => <<<'SQL'
select code id, name, phone, coalesce(age::text,'') age, gender, area, email,
    source, referred_by ref, main_treatment treat, joined_on joined, payer,
    scheme_id sid, employer emp, department dept,
    jsonb_build_object('c',conditions,'allergy',coalesce(allergies[1],''),'meds',medications,
      'complaint',complaint,'dx',med_notes) med,
    array(select jsonb_build_array(label,status) from treatment_steps
      where clinic_id=$1 and patient_id=p.id order by position) plan
    from patients p where clinic_id=$1 order by seq desc
SQL,
    'prices' => <<<'SQL'
select id, treatment, rate_paise/100.0 rate from price_list where clinic_id=$1 order by seq
SQL,
    'notes' => <<<'SQL'
select p.code pid, n.visit_date date, n.tooth, n.procedure proc, n.notes note,
    n.doctor doc, n.next_visit next from clinical_notes n join patients p on p.id=n.patient_id
    where n.clinic_id=$1 order by n.created_at
SQL,
    'rx' => <<<'SQL'
select p.code pid, r.rx_date date, r.doctor doc, r.items, r.advice
    from prescriptions r join patients p on p.id=r.patient_id where r.clinic_id=$1 order by r.rx_date
SQL,
    'docs' => <<<'SQL'
select p.code pid, d.name, d.doc_type type, d.uploaded_at::date date
    from documents d join patients p on p.id=d.patient_id where d.clinic_id=$1 order by uploaded_at
SQL,
    'appts' => <<<'SQL'
select a.id, p.code pid, a.appt_date date, to_char(a.appt_time,'HH24:MI') time,
    a.doctor doc, a.reason what, a.status from appointments a join patients p on p.id=a.patient_id
    where a.clinic_id=$1 order by a.seq
SQL,
    'inv' => <<<'SQL'
select i.number id, p.code pid, i.invoice_date date, i.doctor doc,
    i.discount_paise/100.0 disc, i.note, array(select jsonb_build_object(
      't',treatment,'tooth',tooth,'qty',qty,'rate',rate_paise/100.0)
      from invoice_items where invoice_id=i.id order by position) items
    from invoices i join patients p on p.id=i.patient_id where i.clinic_id=$1 order by i.seq desc
SQL,
    'pays' => <<<'SQL'
select i.number inv, x.paid_on date, x.amount_paise/100.0 amt, x.mode
    from payments x join invoices i on i.id=x.invoice_id where x.clinic_id=$1 order by x.seq desc
SQL,
    'claims' => <<<'SQL'
select c.number id, p.code pid, c.invoice_number inv, c.amount_paise/100.0 amt,
    c.approved_paise/100.0 approved, c.submitted_on sub, c.status, c.preauth_ref ref
    from claims c join patients p on p.id=c.patient_id where c.clinic_id=$1 order by c.seq desc
SQL,
    'labsM' => <<<'SQL'
select id, name, contact, phone, address addr, works, notes note
    from labs where clinic_id=$1 order by seq
SQL,
    'labDocs' => <<<'SQL'
select lab_id lid, d.name, d.doc_type type, d.uploaded_at::date date
    from lab_documents d join labs l on l.id=d.lab_id where l.clinic_id=$1 order by uploaded_at
SQL,
    'labPays' => <<<'SQL'
select lab_id lid, paid_on date, amount_paise/100.0 amt, mode
    from lab_payments where clinic_id=$1 order by paid_on desc
SQL,
    'labs' => <<<'SQL'
select l.id, p.code pid, l.work, l.tooth, l.shade, l.lab_id lid, l.sent_on sent, l.due_on due,
    l.status, l.cost_paise/100.0 cost, l.attachment_name file from lab_orders l
    join patients p on p.id=l.patient_id where l.clinic_id=$1 order by l.seq
SQL,
    'staff' => <<<'SQL'
select s.id, name, role, phone, joined_on joined, address addr, bank_account_masked bank,
    basic_paise/100.0 basic, allowances_paise/100.0 allow, pf_paise/100.0 pf, esi_paise/100.0 esi,
    pt_paise/100.0 pt, tds_paise/100.0 tds, array(select jsonb_build_object(
      'name',name,'type',doc_type,'date',uploaded_at::date)
      from staff_documents where staff_id=s.id order by uploaded_at) docs
    from staff s where clinic_id=$1 order by seq
SQL,
    'payroll' => <<<'SQL'
select staff_id, to_char(month,'YYYY-MM') as "month", lop_days lop, advance_paise/100.0 adv,
    paid, paid_on "on", mode from payroll where clinic_id=$1
SQL,
    'expenses' => <<<'SQL'
select id, spent_on date, category cat, description item, amount_paise/100.0 amt, mode
    from expenses where clinic_id=$1 order by spent_on
SQL,
    'vendors' => <<<'SQL'
select id, name, contact, phone, supplies, gstin gst, address addr from vendors
    where clinic_id=$1 order by seq
SQL,
    'pos' => <<<'SQL'
select number id, vendor_id vid, items, amount_paise/100.0 amt, ordered_on ordered,
    expected_on expected, received_on recv, tracking track, status, paid, bill_path file
    from purchase_orders where clinic_id=$1 order by ordered_on desc
SQL,
    'stock' => <<<'SQL'
select id, item, qty, unit, min_qty min from stock_items where clinic_id=$1 order by seq
SQL,
    'messages' => <<<'SQL'
select p.code pid, case m.from_side when 'patient' then 'pt' else 'cl' end f,
    m.body t, to_char(m.sent_at,'HH24:MI') at, m.channel ch, m.read_by_clinic seen
    from messages m join patients p on p.id=m.patient_id where m.clinic_id=$1 order by m.seq
SQL,
    'banners' => <<<'SQL'
select id, title, subtitle sub, show_from "from", show_until "to", tone, is_on "on"
    from banners where clinic_id=$1 order by seq desc
SQL,
    'reels' => <<<'SQL'
select id, title, url from instagram_reels where clinic_id=$1 order by seq
SQL,
    'log' => <<<'SQL'
select to_char(at,'YYYY-MM-DD HH24:MI') at, actor who, action t
    from activity_log where clinic_id=$1 order by id desc limit 60
SQL,
    'hist' => <<<'SQL'
select to_char(m,'Mon') l,
    (select coalesce(sum(amount_paise),0)/100.0 from payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval '1 month') coll,
    (select count(*) from patients where clinic_id=$1 and joined_on>=m and joined_on<m+interval '1 month') newp,
    ((select coalesce(sum(amount_paise),0) from expenses where clinic_id=$1 and spent_on>=m and spent_on<m+interval '1 month')+
     (select coalesce(sum(amount_paise),0) from lab_payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval '1 month')+
     (select coalesce(sum(net_paise),0) from payroll where clinic_id=$1 and paid and month=m))/100.0 spend
    from generate_series(date_trunc('month',current_date)-interval '5 months',
      date_trunc('month',current_date)-interval '1 month',interval '1 month') m order by m
SQL,
    ];
}

// Only static projections are used to build SQL. No database secrets or
// inactive clinics' records are included in the response.
function clinic_query(): string
{
    $columns = [];
    foreach (clinic_lists() as $key => $sql) {
        $columns[] = 'array(select to_jsonb(r) from (' . $sql . ') r) as "' . $key . '"';
    }
    return "select id tenant, revision, instagram_handle handle,
  jsonb_build_object('name', name, 'addr', address, 'phone', phone, 'hours', hours,
    'logo', logo_path, 'rzp', jsonb_build_object('on',razorpay_enabled,'key',razorpay_key_id)) clinic,
  " . implode(",\n", $columns) . "
  from clinics where id=\$1 and is_active";
}

function read_clinic(Db $db, $id)
{
    if ($db->mysql) {
        // All lists and the revision must come from the same snapshot.
        $read = fn(Db $db) => mysql_clinic_row($db, $id);
        $row = $db->pdo->inTransaction() ? $read($db) : transaction($db, $read);
        if (!$row) return null;
    } else {
        $rows = $db->query('select row_to_json(x)::text j from (' . clinic_query() . ') x', [$id])['rows'];
        if (!$rows) return null;
        $row = json_decode($rows[0]['j']);
    }
    $data = new stdClass();
    foreach ($row as $key => $value) {
        if (!in_array($key, ['messages', 'payroll', 'handle', 'reels', 'prices'], true)) $data->$key = $value;
    }
    $data->prices = array_map(fn($p) => [$p->treatment, $p->rate, $p->id], $row->prices);
    $data->insta = (object)['handle' => orv($row->handle, ''), 'reels' => $row->reels];
    $data->payroll = new stdClass();
    foreach ($row->payroll as $entry) {
        $month = $entry->month;
        $staff = $entry->staff_id;
        unset($entry->month, $entry->staff_id);
        if (!isset($data->payroll->$month)) $data->payroll->$month = new stdClass();
        $data->payroll->$month->$staff = $entry;
    }
    $data->chats = new stdClass();
    $unread = [];
    foreach ($row->messages as $message) {
        $pid = $message->pid;
        $seen = $message->seen;
        unset($message->pid, $message->seen);
        if (!isset($data->chats->$pid)) $data->chats->$pid = [];
        $data->chats->$pid[] = $message;
        if (!$seen && $message->f === 'pt') $unread[$pid] = true;
    }
    $data->unread = array_map('strval', array_keys($unread));
    return $data;
}

// Returns the JSON text of the clinic list.
function list_clinics(Db $db): string
{
    if ($db->mysql) {
        return json_out($db->query('select id, name, city, doctor_contact contact, logo_path logo, plan,
            client_since since, (select count(*) from patients where clinic_id=c.id) patients
            from clinics c where is_active order by seq')['rows']);
    }
    $rows = $db->query("select coalesce(json_agg(c),'[]')::text j from (select id, name, city, doctor_contact contact, logo_path logo,
    plan, client_since::text since, (select count(*)::int from patients where clinic_id=c.id) patients
    from clinics c where is_active order by seq) c")['rows'];
    return $rows[0]['j'];
}
