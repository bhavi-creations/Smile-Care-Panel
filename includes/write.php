<?php
// Form actions (PHP version of database/write.js). Each action is scoped to one clinic.
require_once __DIR__ . '/helpers.php';

// SQL identifiers and field lists are defined below, never taken from the request.
function db_insert(Db $db, string $table, array $fields)
{
    if ($db->mysql) $fields['id'] = mysql_uuid();
    $names = array_keys($fields);
    if ($db->mysql) $names = array_map(fn($name) => '`' . $name . '`', $names);
    $params = [];
    foreach ($names as $i => $_) $params[] = '$' . ($i + 1);
    $sql = 'insert into ' . $table . ' (' . implode(',', $names) . ') values (' . implode(',', $params) . ')';
    $result = $db->query($sql . ($db->mysql ? '' : ' returning id'), array_values($fields));
    return $db->mysql ? $fields['id'] : $result['rows'][0]['id'];
}

function create_clinic(Db $db, $d, array $prices)
{
    $id = db_insert($db, 'clinics', [
        'name' => required(v($d, 'name'), 'a clinic name'), 'city' => orv(v($d, 'city'), ''), 'address' => orv(v($d, 'city'), ''),
        'doctor_contact' => orv(v($d, 'contact'), ''), 'plan' => orv(v($d, 'plan'), 'Basic'), 'phone' => '', 'hours' => '', 'logo_path' => ''
    ]);
    foreach ($prices as [$t, $r]) change($db, $id, 'price', ['t' => $t, 'r' => $r]);
    return $id;
}

// Caller owns the transaction and locks the clinic via its revision.
function change(Db $db, $clinic, $action, $d, bool $sample = false)
{
    if (!is_array($d)) $d = [];
    if (!is_string($action)) throw new PanelError('Unknown action.');
    $add = fn(string $table, array $fields) => db_insert($db, $table, array_merge(['clinic_id' => $clinic], $fields));
    $query = fn(string $sql, ...$values) => $db->query($sql, array_merge([$clinic], $values));
    $one = function (string $sql, ...$values) use ($query) {
        $result = $query($sql, ...$values);
        if (!$result['rowCount']) throw new PanelError('Record not found in this clinic.', 404);
        return $result['rows'][0] ?? null;
    };
    $patient = fn() => $one('select id, payer from patients where clinic_id=$1 and code=$2', v($d, 'pid'));
    $lookup = fn(string $table, $id) => $one('select id from ' . $table . ' where clinic_id=$1 and id=$2', $id);
    $update = function (string $table, $id, array $fields) use ($one) {
        $sets = [];
        $i = 0;
        foreach (array_keys($fields) as $name) $sets[] = $name . '=$' . ($i++ + 3);
        return $one('update ' . $table . ' set ' . implode(',', $sets) . ' where clinic_id=$1 and id=$2', $id, ...array_values($fields));
    };
    $next = function (string $table, string $prefix, int $start, string $field = 'number') use ($one, $db) {
        $suffix = $db->mysql
            ? ($field === 'code' ? 'cast(substring(code,2) as unsigned)' : "cast(substring_index(number,'-',-1) as unsigned)")
            : "substring($field from '[0-9]+\$')::int";
        $row = $one("select coalesce(max($suffix),0)+1 n
      from $table where clinic_id=\$1");
        return $prefix . max($start, (int)$row['n']);
    };
    $date = fn(string $column, $value) => $sample && truthy($value) ? [$column => $value] : [];

    switch ($action) {
        case 'set':
            return $one('update clinics set name=$2,address=$3,phone=$4,hours=$5 where id=$1',
                required(v($d, 'name'), 'a clinic name'), v($d, 'addr'), v($d, 'phone'), v($d, 'hours'));
        case 'logo':
            $logo = v($d, 'logo');
            require_value(is_string($logo) && strlen($logo) <= 2000100 &&
                preg_match('/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/D', $logo), 'Select a PNG, JPEG or WebP logo under 1.5 MB.');
            return $one('update clinics set logo_path=$2 where id=$1', $logo);
        case 'rzp':
            require_value(!truthy(v($d, 'on')) || truthy(v($d, 'key')), 'Enter a test Key ID first.');
            return $one('update clinics set razorpay_enabled=$2, razorpay_key_id=$3 where id=$1', truthy(v($d, 'on')), v($d, 'key'));
        case 'price':
            return $add('price_list', ['treatment' => required(v($d, 't'), 'a treatment'), 'rate_paise' => paise(v($d, 'r'))]);
        case 'delprice':
            return $one('delete from price_list where clinic_id=$1 and id=$2', v($d, 'id'));
        case 'import':
        case 'addpt':
        case 'reg':
        case 'ptedit': {
            $rows = $action === 'import' ? v($d, 'rows') : [$d];
            require_value(is_list_array($rows) && count($rows), 'No patients to import.');
            $code = (int)$next('patients', '', 1001, 'code');
            foreach ($rows as $p) {
                if (!is_array($p)) $p = [];
                $details = [
                    'name' => required(v($p, 'name'), 'a patient name'), 'phone' => orv(v($p, 'phone'), ''), 'age' => orv(v($p, 'age'), null),
                    'gender' => orv(v($p, 'gender'), ''), 'area' => orv(v($p, 'area'), ''), 'email' => orv(v($p, 'email'), ''), 'source' => orv(v($p, 'source'), 'Walk-in'),
                    'referred_by' => orv(v($p, 'ref'), ''), 'main_treatment' => orv(v($p, 'treat'), 'Consultation'), 'payer' => orv(v($p, 'payer'), 'Self pay'),
                    'scheme_id' => orv(v($p, 'sid'), ''), 'employer' => orv(v($p, 'emp'), ''), 'department' => orv(v($p, 'dept'), '')
                ];
                if ($action === 'ptedit') return $update('patients', $patient()['id'], $details);
                require_value($action === 'import' || js_trim(js_string($details['phone'])) !== '', 'Enter a phone number.');
                $add('patients', array_merge($details, ['code' => 'P' . $code++, 'complaint' => orv(v($p, 'complaint'), ''),
                    'conditions' => [], 'allergies' => [], 'medications' => '', 'med_notes' => ''], $date('joined_on', v($p, 'joined')),
                    ['registered_via' => $action === 'reg' ? 'portal' : ($action === 'import' ? 'import' : 'desk')]));
            }
            return 'P' . ($code - 1);
        }
        case 'med':
            require_value(is_list_array(v($d, 'c')));
            return $update('patients', $patient()['id'], ['conditions' => v($d, 'c'), 'allergies' => truthy(v($d, 'allergy')) ? [v($d, 'allergy')] : [],
                'medications' => v($d, 'meds'), 'complaint' => v($d, 'complaint'), 'med_notes' => v($d, 'dx')]);
        case 'plan':
            return $one('insert into treatment_steps (clinic_id,patient_id,position,label,status)
        select $1,$2,count(*),$3,$4 from treatment_steps where clinic_id=$1 and patient_id=$2',
                $patient()['id'], required(v($d, 't'), 'a step'), $sample ? v($d, 'status') : 0);
        case 'planst':
            return $one('update treatment_steps set status=case status when 0 then 2 when 2 then 1 else 0 end
        where clinic_id=$1 and patient_id=$2 and position=$3', $patient()['id'], v($d, 'id'));
        case 'note':
            return $add('clinical_notes', ['patient_id' => $patient()['id'], 'visit_date' => v($d, 'date'), 'tooth' => v($d, 'tooth'),
                'procedure' => required(v($d, 'proc'), 'a procedure'), 'notes' => v($d, 'note'), 'doctor' => v($d, 'doc'), 'next_visit' => orv(v($d, 'next'), null)]);
        case 'rx': {
            $items = v($d, 'items');
            $valid = is_list_array($items) && count($items);
            if ($valid) foreach ($items as $x) {
                if (!(is_list_array($x) && truthy($x[0] ?? null))) { $valid = false; break; }
            }
            require_value($valid, 'Add at least one medicine.');
            return $add('prescriptions', array_merge(['patient_id' => $patient()['id'], 'doctor' => v($d, 'doc'), 'items' => json_out($items),
                'advice' => v($d, 'advice')], $date('rx_date', v($d, 'date'))));
        }
        case 'book':
        case 'req':
            return $add('appointments', ['patient_id' => $patient()['id'], 'appt_date' => v($d, 'date'), 'appt_time' => v($d, 'time'),
                'doctor' => $action === 'req' ? 'To be assigned' : v($d, 'doc'), 'reason' => required(v($d, 'what'), 'a reason'),
                'status' => $sample ? v($d, 'status') : ($action === 'req' ? 'Requested' : 'Booked'), 'requested_by_patient' => $action === 'req']);
        case 'ast':
            return $update('appointments', v($d, 'id'), ['status' => v($d, 'value')]);
        case 'inv': {
            $number = $sample ? v($d, 'id') : $next('invoices', 'INV-', 2100);
            $discount = paise(v($d, 'disc'));
            $items = v($d, 'items');
            require_value(is_list_array($items) && count($items), 'Add at least one treatment.');
            $invoice_id = $add('invoices', ['number' => $number, 'patient_id' => $patient()['id'], 'invoice_date' => v($d, 'date'),
                'doctor' => v($d, 'doc'), 'discount_paise' => $discount, 'note' => v($d, 'note')]);
            $total = 0;
            foreach ($items as $position => $item) {
                if (!is_array($item)) $item = [];
                $qty = num_of($item, 'qty');
                $rate_paise = paise(v($item, 'rate'));
                require_value(is_safe_integer($qty) && $qty > 0, 'Enter a positive quantity.');
                $qty = (int)$qty;
                $total += $qty * $rate_paise;
                db_insert($db, 'invoice_items', ['invoice_id' => $invoice_id, 'position' => $position, 'treatment' => required(v($item, 't'), 'a treatment'),
                    'tooth' => v($item, 'tooth'), 'qty' => $qty, 'rate_paise' => $rate_paise]);
            }
            require_value(is_int($total) && $total <= 9007199254740991 && $discount <= $total, 'Discount cannot exceed the subtotal.');
            $amount = paise(v($d, 'pay'));
            require_value($amount <= $total - $discount, 'Payment exceeds the invoice total.');
            if ($amount) $add('payments', ['invoice_id' => $invoice_id, 'amount_paise' => $amount, 'mode' => v($d, 'mode')]);
            return $number;
        }
        case 'pay': {
            $invoice = $one('select id, (select sum(qty*rate_paise) from invoice_items where invoice_id=i.id)
        -discount_paise-coalesce((select sum(amount_paise) from payments where invoice_id=i.id),0) balance
        from invoices i where clinic_id=$1 and number=$2', v($d, 'inv'));
            $amount = paise(v($d, 'amt'), true);
            require_value($amount <= js_number($invoice['balance']), 'Payment exceeds the remaining balance.');
            return $add('payments', array_merge(['invoice_id' => $invoice['id'], 'amount_paise' => $amount, 'mode' => v($d, 'mode')], $date('paid_on', v($d, 'date'))));
        }
        case 'claim': {
            $p = $patient();
            if (truthy(v($d, 'inv'))) $one('select id from invoices where clinic_id=$1 and number=$2 and patient_id=$3', v($d, 'inv'), $p['id']);
            $number = $sample ? v($d, 'id') : $next('claims', 'CL-', 304);
            $amount = paise(v($d, 'amt'), true);
            $add('claims', array_merge(['number' => $number, 'patient_id' => $p['id'], 'invoice_number' => orv(v($d, 'inv'), null), 'scheme' => $p['payer'],
                'amount_paise' => $amount, 'status' => v($d, 'status'), 'preauth_ref' => v($d, 'ref')], $date('submitted_on', v($d, 'sub')),
                ['approved_paise' => $sample ? paise(v($d, 'approved')) : (in_array(v($d, 'status'), ['Approved', 'Paid'], true) ? $amount : 0)]));
            return $number;
        }
        case 'cst':
            return $one("update claims set status=\$3, approved_paise=case when \$3 in ('Approved','Paid')
        and approved_paise=0 then amount_paise else approved_paise end where clinic_id=\$1 and number=\$2", v($d, 'id'), v($d, 'value'));
        case 'labm':
        case 'labedit': {
            $fields = ['contact' => v($d, 'contact'), 'phone' => v($d, 'phone'), 'address' => v($d, 'addr'), 'works' => v($d, 'works'), 'notes' => v($d, 'note')];
            return $action === 'labm' ? $add('labs', array_merge(['name' => required(v($d, 'name'), 'a lab name')], $fields)) : $update('labs', v($d, 'id'), $fields);
        }
        case 'lab':
            $lookup('labs', v($d, 'lid'));
            return $add('lab_orders', array_merge(['lab_id' => v($d, 'lid'), 'patient_id' => $patient()['id'], 'work' => required(v($d, 'work'), 'lab work'),
                'tooth' => v($d, 'tooth'), 'shade' => v($d, 'shade'), 'due_on' => v($d, 'due'), 'cost_paise' => paise(v($d, 'cost')), 'attachment_name' => v($d, 'file'),
                'status' => $sample ? v($d, 'status') : 'Sent'], $date('sent_on', v($d, 'sent'))));
        case 'lst':
            return $update('lab_orders', v($d, 'id'), ['status' => v($d, 'value')]);
        case 'labpay':
            $lookup('labs', v($d, 'lid'));
            return $add('lab_payments', array_merge(['lab_id' => v($d, 'lid'), 'amount_paise' => paise(v($d, 'amt'), true), 'mode' => v($d, 'mode')], $date('paid_on', v($d, 'date'))));
        case 'up':
        case 'stdoc':
        case 'labdoc': {
            $fields = array_merge(['name' => required(v($d, 'name'), 'a document name'), 'doc_type' => orv(v($d, 'type'), ''), 'file_path' => ''],
                $date('uploaded_at', v($d, 'date')));
            if ($action === 'up') return $add('documents', array_merge(['patient_id' => $patient()['id']], $fields));
            if ($action === 'stdoc') return db_insert($db, 'staff_documents', array_merge(['staff_id' => $lookup('staff', v($d, 'id'))['id']], $fields));
            return db_insert($db, 'lab_documents', array_merge(['lab_id' => $lookup('labs', v($d, 'id'))['id']], $fields));
        }
        case 'staff':
        case 'stedit': {
            $fields = ['name' => required(v($d, 'name'), 'a name'), 'role' => required(v($d, 'role'), 'a role'), 'phone' => v($d, 'phone'),
                'joined_on' => orv(v($d, 'joined'), null), 'address' => v($d, 'addr'), 'bank_account_masked' => v($d, 'bank'),
                'basic_paise' => paise(v($d, 'basic')), 'allowances_paise' => paise(v($d, 'allow')), 'pf_paise' => paise(v($d, 'pf')),
                'esi_paise' => paise(v($d, 'esi')), 'pt_paise' => paise(v($d, 'pt')), 'tds_paise' => paise(v($d, 'tds'))];
            return $action === 'staff' ? $add('staff', $fields) : $update('staff', v($d, 'id'), $fields);
        }
        case 'prm':
        case 'paysal': {
            $lookup('staff', v($d, 'id'));
            $month = $db->mysql ? "date_format(current_date,'%Y-%m-01')" : "date_trunc('month',current_date)::date";
            $conflict = $db->mysql ? 'on duplicate key update staff_id=staff_id' : 'on conflict (staff_id,month) do nothing';
            $query("insert into payroll (clinic_id,staff_id,month) values (\$1,\$2,$month) $conflict", v($d, 'id'));
            if ($action === 'prm') {
                $lop = num_of($d, 'lop');
                require_value($lop >= 0 && $lop <= 30);
                $one("update payroll set lop_days=\$3, advance_paise=\$4 where clinic_id=\$1 and staff_id=\$2
          and month=$month", v($d, 'id'), $lop, paise(v($d, 'adv')));
            } else {
                $one("update payroll set paid=true, paid_on=coalesce(cast(\$3 as date),current_date), mode=\$4
          where clinic_id=\$1 and staff_id=\$2 and month=$month and not paid", v($d, 'id'), $sample ? v($d, 'on') : null, v($d, 'mode'));
            }
            $updatePayroll = $db->mysql ? 'update payroll p join staff s on p.staff_id=s.id' : 'update payroll p';
            $from = $db->mysql ? '' : 'from staff s';
            return $one("$updatePayroll set net_paise=basic_paise+allowances_paise-pf_paise-esi_paise-pt_paise-tds_paise
        -advance_paise-round(lop_days*(basic_paise+allowances_paise)/3000)*100 $from
        where p.clinic_id=\$1 and staff_id=\$2 and p.month=$month and p.staff_id=s.id", v($d, 'id'));
        }
        case 'exp':
            return $add('expenses', ['spent_on' => v($d, 'date'), 'category' => v($d, 'cat'), 'description' => required(v($d, 'item'), 'an expense'),
                'amount_paise' => paise(v($d, 'amt'), true), 'mode' => v($d, 'mode')]);
        case 'ven':
            return $add('vendors', ['name' => required(v($d, 'name'), 'a vendor name'), 'contact' => v($d, 'contact'), 'phone' => v($d, 'phone'),
                'supplies' => v($d, 'supplies'), 'gstin' => v($d, 'gst'), 'address' => v($d, 'addr')]);
        case 'po': {
            $lookup('vendors', v($d, 'vid'));
            $number = $sample ? v($d, 'id') : $next('purchase_orders', 'PO-', 101);
            $add('purchase_orders', array_merge(['number' => $number, 'vendor_id' => v($d, 'vid'), 'items' => required(v($d, 'items'), 'items'), 'amount_paise' => paise(v($d, 'amt')),
                'expected_on' => orv(v($d, 'expected'), null), 'bill_path' => v($d, 'file')], $date('ordered_on', v($d, 'ordered')),
                $sample ? ['received_on' => v($d, 'recv'), 'tracking' => v($d, 'track'), 'status' => v($d, 'status'), 'paid' => v($d, 'paid')] : []));
            return $number;
        }
        case 'popay':
            return $one('update purchase_orders set paid=true where clinic_id=$1 and number=$2', v($d, 'id'));
        case 'track':
            return $one('update purchase_orders set tracking=$3 where clinic_id=$1 and number=$2', v($d, 'id'), v($d, 'value'));
        case 'post':
            return $one("update purchase_orders set status=\$3,received_on=case when \$3='Received'
        then current_date end where clinic_id=\$1 and number=\$2", v($d, 'id'), v($d, 'value'));
        case 'item':
            return $add('stock_items', ['item' => required(v($d, 'item'), 'an item'), 'qty' => v($d, 'qty'), 'unit' => orv(v($d, 'unit'), 'units'), 'min_qty' => v($d, 'min')]);
        case 'qty':
            require_value(in_array(num_of($d, 'value'), [1.0, -1.0], true));
            return $one('update stock_items set qty=greatest(0,qty+$3) where clinic_id=$1 and id=$2', v($d, 'id'), v($d, 'value'));
        case 'msg':
            require_value(in_array(v($d, 'side'), ['pt', 'cl'], true));
            return $add('messages', array_merge(['patient_id' => $patient()['id'], 'from_side' => v($d, 'side') === 'pt' ? 'patient' : 'clinic',
                'channel' => v($d, 'ch'), 'body' => required(v($d, 't'), 'a message'), 'read_by_clinic' => $sample ? v($d, 'seen') : v($d, 'side') === 'cl'],
                $date('sent_at', v($d, 'sent'))));
        case 'chatwith':
            $query('update messages set read_by_clinic=true where clinic_id=$1 and patient_id=$2', $patient()['id']);
            return null;
        case 'ban':
            return $add('banners', ['title' => required(v($d, 'title'), 'a title'), 'subtitle' => v($d, 'sub'), 'show_from' => v($d, 'from'), 'show_until' => v($d, 'to'),
                'tone' => v($d, 'tone'), 'is_on' => $sample ? v($d, 'on') : true]);
        case 'bt':
            return $one('update banners set is_on=not is_on where clinic_id=$1 and id=$2', v($d, 'id'));
        case 'bdel':
            return $one('delete from banners where clinic_id=$1 and id=$2', v($d, 'id'));
        case 'reel':
            $one('update clinics set instagram_handle=$2 where id=$1', js_trim(preg_replace('/^@/', '', js_string(orv(v($d, 'handle'), '')))));
            if (truthy(v($d, 'url'))) return $add('instagram_reels', ['title' => orv(v($d, 'title'), 'New reel'), 'url' => v($d, 'url')]);
            return null;
        case 'delreel':
            return $one('delete from instagram_reels where clinic_id=$1 and id=$2', v($d, 'id'));
        case 'bc':
            return $add('broadcasts', ['audience' => v($d, 'aud'), 'template_name' => 'demo', 'body' => required(v($d, 'msg'), 'a message'),
                'recipients' => v($d, 'count')]);
        default:
            throw new PanelError('Unknown action.');
    }
}
