export class PanelError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function requireValue(condition, message = 'Please check the details and try again.') {
  if (!condition) throw new PanelError(message);
}

function required(value, label) {
  requireValue(typeof value === 'string' && value.trim(), 'Enter ' + label + '.');
  return value.trim();
}

function paise(value, positive = false) {
  const n = Number(value ?? 0);
  const p = Math.round(n * 100);
  requireValue(Number.isSafeInteger(p) && p >= (positive ? 1 : 0) && Math.abs(n * 100 - p) < 0.0001,
    'Please enter a valid amount.');
  return p;
}

// SQL identifiers and field lists are defined below, never taken from the request.
async function insert(db, table, fields) {
  const names = Object.keys(fields);
  const params = names.map((_, i) => '$' + (i + 1));
  const sql = `insert into ${table} (${names.join(',')}) values (${params.join(',')}) returning id`;
  return (await db.query(sql, Object.values(fields))).rows[0].id;
}

export async function createClinic(db, d, prices) {
  const id = await insert(db, 'clinics', {
    name: required(d.name, 'a clinic name'), city: d.city || '', address: d.city || '',
    doctor_contact: d.contact || '', plan: d.plan || 'Basic', phone: '', hours: '', logo_path: ''
  });
  for (const [t, r] of prices) await change(db, id, 'price', {t, r});
  return id;
}

// Caller owns the transaction and locks the clinic via its revision.
export async function change(db, clinic, action, d, sample = false) {
  const add = (table, fields) => insert(db, table, {clinic_id: clinic, ...fields});
  const query = (sql, ...values) => db.query(sql, [clinic, ...values]);
  async function one(sql, ...values) {
    const result = await query(sql, ...values);
    if (!result.rowCount) throw new PanelError('Record not found in this clinic.', 404);
    return result.rows[0];
  }
  const patient = () => one('select id, payer from patients where clinic_id=$1 and code=$2', d.pid);
  const lookup = (table, id) => one(`select id from ${table} where clinic_id=$1 and id=$2`, id);
  const update = (table, id, fields) => {
    const sets = Object.keys(fields).map((name, i) => name + '=$' + (i + 3));
    return one(`update ${table} set ${sets.join(',')} where clinic_id=$1 and id=$2`, id, ...Object.values(fields));
  };
  async function next(table, prefix, start, field = 'number') {
    const {n} = await one(`select greatest($2, coalesce(max(substring(${field} from '[0-9]+$')::int),0)+1) n
      from ${table} where clinic_id=$1`, start);
    return prefix + n;
  }
  const date = (column, value) => sample && value ? {[column]: value} : {};

  switch (action) {
    case 'set':
      return one('update clinics set name=$2,address=$3,phone=$4,hours=$5 where id=$1',
        required(d.name,'a clinic name'), d.addr, d.phone, d.hours);
    case 'logo':
      requireValue(typeof d.logo === 'string' && d.logo.length <= 2000100 &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d.logo), 'Select a PNG, JPEG or WebP logo under 1.5 MB.');
      return one('update clinics set logo_path=$2 where id=$1', d.logo);
    case 'rzp':
      requireValue(!d.on || d.key, 'Enter a test Key ID first.');
      return one('update clinics set razorpay_enabled=$2, razorpay_key_id=$3 where id=$1', !!d.on, d.key);
    case 'price':
      return add('price_list', {treatment:required(d.t,'a treatment'), rate_paise:paise(d.r)});
    case 'delprice':
      return one('delete from price_list where clinic_id=$1 and id=$2', d.id);
    case 'import':
    case 'addpt':
    case 'reg':
    case 'ptedit': {
      const rows = action === 'import' ? d.rows : [d];
      requireValue(Array.isArray(rows) && rows.length, 'No patients to import.');
      let code = await next('patients', '', 1001, 'code');
      for (const p of rows) {
        const details = {
          name:required(p.name,'a patient name'), phone:p.phone || '', age:p.age || null,
          gender:p.gender || '', area:p.area || '', email:p.email || '', source:p.source || 'Walk-in',
          referred_by:p.ref || '', main_treatment:p.treat || 'Consultation', payer:p.payer || 'Self pay',
          scheme_id:p.sid || '', employer:p.emp || '', department:p.dept || ''
        };
        if (action === 'ptedit') return update('patients', (await patient()).id, details);
        requireValue(action === 'import' || details.phone.trim(), 'Enter a phone number.');
        await add('patients', {...details, code:'P'+code++, complaint:p.complaint || '',
          conditions:[], allergies:[], medications:'', med_notes:'', ...date('joined_on',p.joined),
          registered_via:action === 'reg' ? 'portal' : action === 'import' ? 'import' : 'desk'});
      }
      return 'P' + (code - 1);
    }
    case 'med':
      requireValue(Array.isArray(d.c));
      return update('patients', (await patient()).id, {conditions:d.c, allergies:d.allergy ? [d.allergy] : [],
        medications:d.meds, complaint:d.complaint, med_notes:d.dx});
    case 'plan':
      return one(`insert into treatment_steps (clinic_id,patient_id,position,label,status)
        select $1,$2,count(*),$3,$4 from treatment_steps where clinic_id=$1 and patient_id=$2`,
        (await patient()).id, required(d.t,'a step'), sample ? d.status : 0);
    case 'planst':
      return one(`update treatment_steps set status=case status when 0 then 2 when 2 then 1 else 0 end
        where clinic_id=$1 and patient_id=$2 and position=$3`, (await patient()).id, d.id);
    case 'note':
      return add('clinical_notes', {patient_id:(await patient()).id, visit_date:d.date, tooth:d.tooth,
        procedure:required(d.proc,'a procedure'), notes:d.note, doctor:d.doc, next_visit:d.next || null});
    case 'rx':
      requireValue(Array.isArray(d.items) && d.items.length && d.items.every(x=>Array.isArray(x) && x[0]),
        'Add at least one medicine.');
      return add('prescriptions', {patient_id:(await patient()).id, doctor:d.doc, items:JSON.stringify(d.items),
        advice:d.advice, ...date('rx_date',d.date)});
    case 'book':
    case 'req':
      return add('appointments', {patient_id:(await patient()).id, appt_date:d.date, appt_time:d.time,
        doctor:action === 'req' ? 'To be assigned' : d.doc, reason:required(d.what,'a reason'),
        status:sample ? d.status : action === 'req' ? 'Requested' : 'Booked', requested_by_patient:action === 'req'});
    case 'ast':
      return update('appointments', d.id, {status:d.value});
    case 'inv': {
      const number = sample ? d.id : await next('invoices','INV-',2100);
      const discount = paise(d.disc);
      requireValue(Array.isArray(d.items) && d.items.length, 'Add at least one treatment.');
      const invoice_id = await add('invoices', {number, patient_id:(await patient()).id, invoice_date:d.date,
        doctor:d.doc, discount_paise:discount, note:d.note});
      let total = 0;
      for (const [position, item] of d.items.entries()) {
        const qty = Number(item.qty);
        const rate_paise = paise(item.rate);
        requireValue(Number.isSafeInteger(qty) && qty > 0, 'Enter a positive quantity.');
        total += qty * rate_paise;
        await insert(db, 'invoice_items', {invoice_id, position, treatment:required(item.t,'a treatment'),
          tooth:item.tooth, qty, rate_paise});
      }
      requireValue(Number.isSafeInteger(total) && discount <= total, 'Discount cannot exceed the subtotal.');
      const amount = paise(d.pay);
      requireValue(amount <= total - discount, 'Payment exceeds the invoice total.');
      if (amount) await add('payments', {invoice_id, amount_paise:amount, mode:d.mode});
      return number;
    }
    case 'pay': {
      const invoice = await one(`select id, (select sum(qty*rate_paise) from invoice_items where invoice_id=i.id)
        -discount_paise-coalesce((select sum(amount_paise) from payments where invoice_id=i.id),0) balance
        from invoices i where clinic_id=$1 and number=$2`, d.inv);
      const amount = paise(d.amt, true);
      requireValue(amount <= Number(invoice.balance), 'Payment exceeds the remaining balance.');
      return add('payments', {invoice_id:invoice.id, amount_paise:amount, mode:d.mode, ...date('paid_on',d.date)});
    }
    case 'claim': {
      const p = await patient();
      if (d.inv) await one('select id from invoices where clinic_id=$1 and number=$2 and patient_id=$3', d.inv, p.id);
      const number = sample ? d.id : await next('claims','CL-',304);
      const amount = paise(d.amt, true);
      await add('claims', {number, patient_id:p.id, invoice_number:d.inv || null, scheme:p.payer,
        amount_paise:amount, status:d.status, preauth_ref:d.ref, ...date('submitted_on',d.sub),
        approved_paise:sample ? paise(d.approved) : ['Approved','Paid'].includes(d.status) ? amount : 0});
      return number;
    }
    case 'cst':
      return one(`update claims set status=$3, approved_paise=case when $3 in ('Approved','Paid')
        and approved_paise=0 then amount_paise else approved_paise end where clinic_id=$1 and number=$2`, d.id, d.value);
    case 'labm':
    case 'labedit': {
      const fields = {contact:d.contact, phone:d.phone, address:d.addr, works:d.works, notes:d.note};
      return action === 'labm' ? add('labs', {name:required(d.name,'a lab name'), ...fields}) : update('labs', d.id, fields);
    }
    case 'lab':
      await lookup('labs', d.lid);
      return add('lab_orders', {lab_id:d.lid, patient_id:(await patient()).id, work:required(d.work,'lab work'),
        tooth:d.tooth, shade:d.shade, due_on:d.due, cost_paise:paise(d.cost), attachment_name:d.file,
        status:sample ? d.status : 'Sent', ...date('sent_on',d.sent)});
    case 'lst':
      return update('lab_orders', d.id, {status:d.value});
    case 'labpay':
      await lookup('labs', d.lid);
      return add('lab_payments', {lab_id:d.lid, amount_paise:paise(d.amt,true), mode:d.mode, ...date('paid_on',d.date)});
    case 'up':
    case 'stdoc':
    case 'labdoc': {
      const fields = {name:required(d.name,'a document name'), doc_type:d.type || '', file_path:'',
        ...date('uploaded_at',d.date)};
      if (action === 'up') return add('documents', {patient_id:(await patient()).id, ...fields});
      if (action === 'stdoc') return insert(db, 'staff_documents', {staff_id:(await lookup('staff', d.id)).id, ...fields});
      return insert(db, 'lab_documents', {lab_id:(await lookup('labs', d.id)).id, ...fields});
    }
    case 'staff':
    case 'stedit': {
      const fields = {name:required(d.name,'a name'), role:required(d.role,'a role'), phone:d.phone,
        joined_on:d.joined || null, address:d.addr, bank_account_masked:d.bank,
        basic_paise:paise(d.basic), allowances_paise:paise(d.allow), pf_paise:paise(d.pf),
        esi_paise:paise(d.esi), pt_paise:paise(d.pt), tds_paise:paise(d.tds)};
      return action === 'staff' ? add('staff', fields) : update('staff', d.id, fields);
    }
    case 'prm':
    case 'paysal': {
      await lookup('staff',d.id);
      const month = "date_trunc('month',current_date)::date";
      await query(`insert into payroll (clinic_id,staff_id,month) values ($1,$2,${month})
        on conflict (staff_id,month) do nothing`,d.id);
      if (action === 'prm') {
        requireValue(d.lop >= 0 && d.lop <= 30);
        await one(`update payroll set lop_days=$3, advance_paise=$4 where clinic_id=$1 and staff_id=$2
          and month=${month}`,d.id, Number(d.lop), paise(d.adv));
      } else {
        await one(`update payroll set paid=true, paid_on=coalesce($3::date,current_date), mode=$4
          where clinic_id=$1 and staff_id=$2 and month=${month} and not paid`,d.id,sample ? d.on : null,d.mode);
      }
      return one(`update payroll p set net_paise=basic_paise+allowances_paise-pf_paise-esi_paise-pt_paise-tds_paise
        -advance_paise-round(lop_days*(basic_paise+allowances_paise)/3000)*100 from staff s
        where p.clinic_id=$1 and staff_id=$2 and p.month=${month} and p.staff_id=s.id`,d.id);
    }
    case 'exp':
      return add('expenses',{spent_on:d.date, category:d.cat, description:required(d.item,'an expense'),
        amount_paise:paise(d.amt,true), mode:d.mode});
    case 'ven':
      return add('vendors',{name:required(d.name,'a vendor name'),contact:d.contact,phone:d.phone,
        supplies:d.supplies,gstin:d.gst,address:d.addr});
    case 'po': {
      await lookup('vendors',d.vid);
      const number = sample ? d.id : await next('purchase_orders','PO-',101);
      await add('purchase_orders',{number,vendor_id:d.vid,items:required(d.items,'items'),amount_paise:paise(d.amt),
        expected_on:d.expected || null,bill_path:d.file, ...date('ordered_on',d.ordered),
        ...(sample ? {received_on:d.recv,tracking:d.track,status:d.status,paid:d.paid} : {})});
      return number;
    }
    case 'popay':
      return one('update purchase_orders set paid=true where clinic_id=$1 and number=$2', d.id);
    case 'track':
      return one('update purchase_orders set tracking=$3 where clinic_id=$1 and number=$2', d.id, d.value);
    case 'post':
      return one(`update purchase_orders set status=$3,received_on=case when $3='Received'
        then current_date end where clinic_id=$1 and number=$2`, d.id, d.value);
    case 'item':
      return add('stock_items',{item:required(d.item,'an item'),qty:d.qty,unit:d.unit || 'units',min_qty:d.min});
    case 'qty':
      requireValue([1,-1].includes(Number(d.value)));
      return one('update stock_items set qty=greatest(0,qty+$3) where clinic_id=$1 and id=$2',d.id,d.value);
    case 'msg':
      requireValue(['pt','cl'].includes(d.side));
      return add('messages',{patient_id:(await patient()).id, from_side:d.side === 'pt' ? 'patient' : 'clinic',
        channel:d.ch,body:required(d.t,'a message'),read_by_clinic:sample ? d.seen : d.side === 'cl',
        ...date('sent_at',d.sent)});
    case 'chatwith':
      await query('update messages set read_by_clinic=true where clinic_id=$1 and patient_id=$2',(await patient()).id);
      return;
    case 'ban':
      return add('banners',{title:required(d.title,'a title'), subtitle:d.sub,show_from:d.from,show_until:d.to,
        tone:d.tone,is_on:sample ? d.on : true});
    case 'bt':
      return one('update banners set is_on=not is_on where clinic_id=$1 and id=$2',d.id);
    case 'bdel':
      return one('delete from banners where clinic_id=$1 and id=$2',d.id);
    case 'reel':
      await one('update clinics set instagram_handle=$2 where id=$1',String(d.handle || '').replace(/^@/,'').trim());
      if (d.url) return add('instagram_reels',{title:d.title || 'New reel',url:d.url});
      return;
    case 'delreel':
      return one('delete from instagram_reels where clinic_id=$1 and id=$2',d.id);
    case 'bc':
      return add('broadcasts',{audience:d.aud,template_name:'demo',body:required(d.msg,'a message'),
        recipients:d.count});
    default:
      throw new PanelError('Unknown action.');
  }
}
