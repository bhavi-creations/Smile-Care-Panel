<?php
// MySQL/MariaDB adapter. Local PostgreSQL does not load this file.
function mysql_uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function open_mysql_database(array $c): Db
{
    if (!in_array('mysql', PDO::getAvailableDrivers(), true)) {
        throw new PanelError('Enable the pdo_mysql extension for this PHP site, then reload.', 503);
    }
    $dsn = 'mysql:host=' . $c['host'] . ';port=' . $c['port'] . ';dbname=' . $c['database'] . ';charset=utf8mb4';
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 5,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
        PDO::MYSQL_ATTR_FOUND_ROWS => true, // Unchanged updates still matched the requested record.
        PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
    ];
    if ($c['ssl']) {
        if (env('DB_SSL_CA') === '') throw new PanelError('Set DB_SSL_CA for the MySQL TLS connection.', 503);
        $options[PDO::MYSQL_ATTR_SSL_CA] = env('DB_SSL_CA');
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }
    try {
        $pdo = new PDO($dsn, $c['user'], $c['password'], $options);
    } catch (PDOException $error) {
        error_log('Smile Care MySQL connection failed, driver code ' . ($error->errorInfo[1] ?? $error->getCode()));
        throw new PanelError('Could not connect to MySQL. Check the host, database name, password and database user permissions.', 503);
    }
    $pdo->exec("set time_zone = '+05:30'");
    $pdo->exec('set session transaction isolation level repeatable read');
    $db = new Db($pdo);
    if (!mysql_installed($pdo)) install_mysql($db);
    return $db;
}

function mysql_installed(PDO $pdo): bool
{
    try {
        return (bool)$pdo->query('select 1 from smile_care_install where version=1')->fetchColumn();
    } catch (PDOException $error) {
        if ($error->getCode() !== '42S02') throw $error; // Only a missing table starts setup.
        return false;
    }
}

function install_mysql(Db $db): void
{
    $pdo = $db->pdo;
    $lock = "concat('smile_care_', md5(database()))";
    if (!$pdo->query("select get_lock($lock, 10)")->fetchColumn()) {
        throw new PanelError('Database setup is in progress. Reload in a few seconds.', 503);
    }
    try {
        if (mysql_installed($pdo)) return;
        $tables = $pdo->query('show tables')->fetchAll(PDO::FETCH_COLUMN);
        if ($tables && !in_array('smile_care_install', $tables, true)) {
            throw new PanelError('This database already contains other tables. Select an empty Smile Care database in the hosting settings.', 503);
        }
        // MySQL commits DDL immediately. Rerun incomplete setup before seeding in one transaction.
        $schema = file_get_contents(dirname(__DIR__) . '/database/mysql.sql');
        if (!$schema) throw new PanelError('Upload database/mysql.sql before opening the panel.', 503);
        foreach (explode(';', $schema) as $sql) {
            if (trim($sql) !== '') $pdo->exec($sql);
        }
        transaction($db, function (Db $db) {
            if (!$db->pdo->query('select 1 from clinics limit 1')->fetchColumn()) seed($db);
            $db->pdo->exec('insert into smile_care_install (version) values (1)');
        });
    } finally {
        $pdo->query("select release_lock($lock)")->closeCursor();
    }
}

// Reuse the portable projections from read.php and assemble ordered child lists in PHP.
function mysql_clinic_row(Db $db, string $id): ?object
{
    $fetch = function (string $sql) use ($db, $id) {
        return array_map(fn($item) => (object)$item, $db->query($sql, [$id])['rows']);
    };
    $c = $fetch('select id, revision, instagram_handle, name, address, phone, hours, logo_path,
        razorpay_enabled, razorpay_key_id from clinics where id=$1 and is_active')[0] ?? null;
    if (!$c) return null;
    $row = (object)[
        'tenant' => $c->id, 'revision' => (int)$c->revision, 'handle' => $c->instagram_handle,
        'clinic' => (object)['name' => $c->name, 'addr' => $c->address, 'phone' => $c->phone,
            'hours' => $c->hours, 'logo' => $c->logo_path,
            'rzp' => (object)['on' => (bool)$c->razorpay_enabled, 'key' => $c->razorpay_key_id]],
    ];

    $queries = clinic_lists();
    $queries['patients'] = 'select code id, name, phone, cast(age as char) age,
        gender, area, email, source, referred_by ref, main_treatment treat, joined_on joined, payer,
        scheme_id sid, employer emp, department dept, conditions, allergies, medications, complaint, med_notes
        from patients where clinic_id=$1 order by seq desc';
    $queries['notes'] = 'select p.code pid, n.visit_date date, n.tooth, n.`procedure` proc, n.notes note,
        n.doctor doc, n.next_visit `next` from clinical_notes n join patients p on p.id=n.patient_id
        where n.clinic_id=$1 order by n.seq';
    $queries['docs'] = 'select p.code pid, d.name, d.doc_type type, date(d.uploaded_at) date from documents d
        join patients p on p.id=d.patient_id where d.clinic_id=$1 order by d.uploaded_at';
    $queries['appts'] = "select a.id, p.code pid, a.appt_date date, time_format(a.appt_time,'%H:%i') time,
        a.doctor doc, a.reason what, a.status from appointments a join patients p on p.id=a.patient_id
        where a.clinic_id=\$1 order by a.seq";
    $queries['inv'] = 'select i.number id, p.code pid, i.invoice_date date, i.doctor doc,
        i.discount_paise/100 disc, i.note from invoices i join patients p on p.id=i.patient_id
        where i.clinic_id=$1 order by i.seq desc';
    $queries['labDocs'] = 'select lab_id lid, d.name, d.doc_type type, date(d.uploaded_at) date
        from lab_documents d join labs l on l.id=d.lab_id where l.clinic_id=$1 order by d.uploaded_at';
    $queries['staff'] = 'select id, name, role, phone, joined_on joined, address addr, bank_account_masked bank,
        basic_paise/100 basic, allowances_paise/100 `allow`, pf_paise/100 pf, esi_paise/100 esi,
        pt_paise/100 pt, tds_paise/100 tds from staff where clinic_id=$1 order by seq';
    $queries['payroll'] = "select staff_id, date_format(month,'%Y-%m') month, lop_days lop,
        advance_paise/100 adv, paid, paid_on `on`, mode from payroll where clinic_id=\$1";
    $queries['messages'] = "select p.code pid, if(m.from_side='patient','pt','cl') f, m.body t,
        date_format(m.sent_at,'%H:%i') `at`, m.channel ch, m.read_by_clinic seen
        from messages m join patients p on p.id=m.patient_id where m.clinic_id=\$1 order by m.seq";
    $queries['banners'] = 'select id, title, subtitle sub, show_from `from`, show_until `to`, tone, is_on `on`
        from banners where clinic_id=$1 order by seq desc';
    $queries['log'] = "select date_format(`at`,'%Y-%m-%d %H:%i') `at`, actor who, action t
        from activity_log where clinic_id=\$1 order by id desc limit 60";
    $queries['hist'] = <<<'SQL'
select date_format(m,'%b') l,
    (select coalesce(sum(amount_paise),0)/100 from payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval 1 month) coll,
    (select count(*) from patients where clinic_id=$1 and joined_on>=m and joined_on<m+interval 1 month) newp,
    ((select coalesce(sum(amount_paise),0) from expenses where clinic_id=$1 and spent_on>=m and spent_on<m+interval 1 month)+
     (select coalesce(sum(amount_paise),0) from lab_payments where clinic_id=$1 and paid_on>=m and paid_on<m+interval 1 month)+
     (select coalesce(sum(net_paise),0) from payroll where clinic_id=$1 and paid and month=m))/100 spend
from (select date_format(current_date,'%Y-%m-01') - interval n month m
    from (select 1 n union all select 2 union all select 3 union all select 4 union all select 5) offsets) months
order by m
SQL;

    // PDO returns DECIMAL as text and BOOLEAN as integers. Preserve the API's JSON types.
    $numeric = ['prices' => ['rate'], 'inv' => ['disc'], 'pays' => ['amt'], 'claims' => ['amt','approved'],
        'labPays' => ['amt'], 'labs' => ['cost'], 'staff' => ['basic','allow','pf','esi','pt','tds'],
        'payroll' => ['adv','lop'], 'expenses' => ['amt'], 'pos' => ['amt'], 'hist' => ['coll','spend']];
    $boolean = ['messages' => 'seen', 'banners' => 'on', 'pos' => 'paid', 'payroll' => 'paid'];
    foreach ($queries as $key => $sql) {
        $row->$key = $fetch($sql);
        foreach ($row->$key as $item) {
            foreach ($numeric[$key] ?? [] as $name) $item->$name = (float)$item->$name;
            if (isset($boolean[$key])) {
                $name = $boolean[$key];
                $item->$name = (bool)$item->$name;
            }
        }
    }
    foreach ($row->rx as $rx) $rx->items = json_decode($rx->items);

    $plans = [];
    foreach ($fetch('select p.code, t.label, t.status from treatment_steps t join patients p on p.id=t.patient_id
        where t.clinic_id=$1 order by t.position') as $t) {
        $plans[$t->code][] = [$t->label, (int)$t->status];
    }
    foreach ($row->patients as $p) {
        $p->age = $p->age ?? '';
        $p->med = (object)['c' => json_decode($p->conditions), 'allergy' => json_decode($p->allergies)[0] ?? '',
            'meds' => $p->medications, 'complaint' => $p->complaint, 'dx' => $p->med_notes];
        unset($p->conditions, $p->allergies, $p->medications, $p->complaint, $p->med_notes);
        $p->plan = $plans[$p->id] ?? [];
    }
    $lines = [];
    foreach ($fetch('select i.number, x.treatment t, x.tooth, x.qty, x.rate_paise/100 rate
        from invoice_items x join invoices i on i.id=x.invoice_id where i.clinic_id=$1 order by x.position') as $x) {
        $lines[$x->number][] = (object)['t' => $x->t, 'tooth' => $x->tooth, 'qty' => (int)$x->qty, 'rate' => (float)$x->rate];
    }
    foreach ($row->inv as $invoice) $invoice->items = $lines[$invoice->id] ?? [];
    $docs = [];
    foreach ($fetch('select staff_id, d.name, doc_type type, date(uploaded_at) date from staff_documents d
        join staff s on s.id=d.staff_id where s.clinic_id=$1 order by d.uploaded_at') as $doc) {
        $docs[$doc->staff_id][] = (object)['name' => $doc->name, 'type' => $doc->type, 'date' => $doc->date];
    }
    foreach ($row->staff as $person) $person->docs = $docs[$person->id] ?? [];
    return $row;
}
