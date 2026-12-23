<?php
// Database connection, first-time setup and saving (PHP version of database/index.js).
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/sample.php';
require_once __DIR__ . '/write.php';
require_once __DIR__ . '/read.php';

date_default_timezone_set('Asia/Kolkata');

// Read settings without modifying the PHP process. Some shared hosts disable putenv().
function read_env_file(string $file): array
{
    $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) throw new PanelError('PHP could not read the database configuration. Check file permissions.', 503);
    $settings = [];
    foreach ($lines as $line) {
        $line = preg_replace('/^\xEF\xBB\xBF/', '', $line);
        if (!preg_match('/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/', $line, $m)) continue;
        $value = $m[2];
        if (preg_match('/^"(.*)"$/s', $value, $q)) {
            $value = str_replace('\n', "\n", $q[1]);
        } elseif (preg_match("/^'(.*)'$/s", $value, $q)) {
            $value = $q[1];
        } else {
            $value = preg_replace('/\s+#.*$/', '', $value);
        }
        $settings[$m[1]] = $value;
    }
    return $settings;
}

function server_setting(string $name): ?string
{
    $value = function_exists('getenv') ? getenv($name) : false;
    if ($value === false || $value === '') $value = $_ENV[$name] ?? $_SERVER[$name] ?? null;
    return is_string($value) && $value !== '' ? $value : null;
}

function load_env(): array
{
    static $settings;
    if (isset($settings)) return $settings;
    $file = dirname(__DIR__) . '/.env';
    $values = is_file($file) ? read_env_file($file) : [];
    $hosting = __DIR__ . '/hosting.php';
    // Use the private package only when the server and .env have no database selected.
    if (server_setting('DB_NAME') === null && empty($values['DB_NAME']) && is_file($hosting)) {
        if (!is_readable($hosting)) throw new PanelError('PHP cannot read includes/hosting.php. Check file permissions.', 503);
        $config = require $hosting;
        if (!is_array($config) || empty($config['DB_NAME'])) {
            throw new PanelError('The hosting configuration is incomplete. Re-extract the private subdomain ZIP.', 503);
        }
        $values = $config + $values;
    }
    return $settings = $values;
}

function env(string $name, string $default = ''): string
{
    return server_setting($name) ?? load_env()[$name] ?? $default;
}

// Without DB_NAME the app uses the private local PostgreSQL cluster in .local (development only).
function connection_config(): array
{
    if (env('DB_NAME') !== '') {
        if (env('DB_USER') === '' || env('DB_PASSWORD') === '') throw new PanelError('Set DB_USER and DB_PASSWORD in .env.', 503);
        $driver = strtolower(env('DB_DRIVER', 'pgsql'));
        if (!in_array($driver, ['pgsql', 'mysql'], true)) throw new PanelError('Set DB_DRIVER to mysql or pgsql in .env.', 503);
        return ['driver' => $driver, 'host' => env('DB_HOST', '127.0.0.1'),
            'port' => (int)env('DB_PORT', $driver === 'mysql' ? '3306' : '5432'), 'database' => env('DB_NAME'),
            'user' => env('DB_USER'), 'password' => env('DB_PASSWORD'), 'ssl' => env('DB_SSL') === 'true'];
    }
    $home = dirname(__DIR__) . '/.local/';
    if (!is_file($home . 'smile_app.txt')) {
        throw new PanelError('Database settings are missing. Extract the private subdomain ZIP beside index.php or configure .env.', 503);
    }
    $port = is_file($home . 'postgres-port.txt') ? (int)trim(file_get_contents($home . 'postgres-port.txt')) : 55432;
    if ($port < 1 || $port > 65535) throw new RuntimeException('Set .local/postgres-port.txt to a port number between 1 and 65535.');
    return ['driver' => 'pgsql', 'local' => true, 'host' => '127.0.0.1', 'port' => $port, 'database' => 'smile_care', 'user' => 'smile_app',
        'password' => trim(file_get_contents($home . 'smile_app.txt')), 'ssl' => false];
}

// Only the existing private Windows cluster can be started by a localhost request.
function start_local_postgres(int $port): bool
{
    $home = dirname(__DIR__) . '/.local/';
    $version = trim((string)@file_get_contents($home . 'postgres/PG_VERSION'));
    if (!preg_match('/^\d+$/D', $version) || !function_exists('proc_open')) return false;
    $bin = env('PG_BIN') ?: env('ProgramFiles', 'C:/Program Files') . '/PostgreSQL/' . $version . '/bin';
    $ctl = $bin . '/pg_ctl.exe';
    if (!is_file($ctl)) return false;

    // Two tabs may have seen the same connection refusal. Only start one server.
    $lock = @fopen($home . 'postgres-start.lock', 'c');
    if (!$lock) return false;
    try {
        if (!flock($lock, LOCK_EX)) return false;
        $socket = @stream_socket_client("tcp://127.0.0.1:$port", $errno, $message, 0.25);
        if ($socket) {
            fclose($socket);
            return true;
        }
        // On Windows pg_ctl and the server cannot both redirect output to the same file.
        $process = @proc_open(
            [$ctl, '-D', $home . 'postgres', '-l', $home . 'postgres.log', '-o', "-p $port -h 127.0.0.1", '-t', '15', '-w', 'start'],
            [0 => ['file', 'NUL', 'r'], 1 => ['file', $home . 'pg_ctl.log', 'a'], 2 => ['redirect', 1]],
            $pipes, $home, null, ['bypass_shell' => true]
        );
        return is_resource($process) && proc_close($process) === 0;
    } finally {
        fclose($lock);
    }
}

function connect_postgres(array $c): PDO
{
    if (!in_array('pgsql', PDO::getAvailableDrivers(), true)) {
        throw new PanelError('Enable pdo_pgsql in php.ini and restart Apache, then reload.', 503);
    }
    $dsn = 'pgsql:host=' . $c['host'] . ';port=' . $c['port'] . ';dbname=' . $c['database'] . ';connect_timeout=5'
        . ($c['ssl'] ? ';sslmode=require' : '');
    $connect = fn() => new PDO($dsn, $c['user'], $c['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    try {
        return $connect();
    } catch (PDOException $error) {
        if (empty($c['local']) || PHP_OS_FAMILY !== 'Windows' || is_file(dirname(__DIR__) . '/.env')
            || !in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
            || !preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/iD', $_SERVER['HTTP_HOST'] ?? '')
            || !preg_match('/connection refused|\b10061\b/i', $error->getMessage())) {
            throw $error;
        }
        if (!start_local_postgres($c['port'])) {
            error_log('Smile Care could not start local PostgreSQL on port ' . $c['port'] . '. Check .local/pg_ctl.log and .local/postgres.log.');
            throw new PanelError('Could not start the local database. Run "Start Smile Care.cmd" in the project folder, then reload.', 503);
        }
        return $connect();
    }
}

function transaction(Db $db, callable $fn)
{
    $db->pdo->beginTransaction();
    try {
        $result = $fn($db);
        $db->pdo->commit();
        return $result;
    } catch (Throwable $error) {
        if ($db->pdo->inTransaction()) $db->pdo->rollBack();
        throw $error;
    }
}

function seed(Db $db): void
{
    $sample = sample_data();
    $sampleDate = sample_day(0);
    [$first, $second] = $sample['clinics'];
    $clinic = create_clinic($db, $first, $sample['prices']);
    $other = create_clinic($db, $second, $sample['prices']);
    foreach ([[$clinic, $first], [$other, $second]] as [$id, $details]) {
        $db->query('update clinics set client_since=$2 where id=$1', [$id, $details['since']]);
    }
    $save = fn(string $action, array $data) => change($db, $clinic, $action, $data, true);
    $save('set', $sample['clinic']);
    foreach ($sample['patients'] as $p) {
        $pid = $save('addpt', $p);
        $save('med', array_merge(['pid' => $pid], $p['med']));
        foreach ($p['plan'] as [$t, $status]) $save('plan', ['pid' => $pid, 't' => $t, 'status' => $status]);
    }
    foreach (['notes' => 'note', 'rx' => 'rx', 'appts' => 'book', 'inv' => 'inv', 'pays' => 'pay',
        'claims' => 'claim', 'docs' => 'up', 'expenses' => 'exp', 'stock' => 'item', 'banners' => 'ban'] as $key => $action) {
        foreach ($sample[$key] as $row) $save($action, $row);
    }
    $ids = [];
    foreach ($sample['labsM'] as $lab) $ids[$lab['id']] = $save('labm', $lab);
    foreach ($sample['labs'] as $row) $save('lab', array_merge($row, ['lid' => $ids[$row['lid']]]));
    foreach ($sample['labDocs'] as $doc) $save('labdoc', array_merge($doc, ['id' => $ids[$doc['lid']]]));
    foreach ($sample['labPays'] as $pay) $save('labpay', array_merge($pay, ['lid' => $ids[$pay['lid']]]));
    foreach ($sample['vendors'] as $v) $ids[$v['id']] = $save('ven', $v);
    foreach ($sample['pos'] as $po) $save('po', array_merge($po, ['vid' => $ids[$po['vid']]]));
    foreach ($sample['staff'] as $staff) {
        $id = $save('staff', $staff);
        foreach ($staff['docs'] as $doc) $save('stdoc', array_merge($doc, ['id' => $id]));
        $pay = $sample['payroll'][substr($sampleDate, 0, 7)][$staff['id']] ?? null;
        if ($pay) $save('prm', array_merge($pay, ['id' => $id]));
        if ($pay && !empty($pay['paid'])) $save('paysal', array_merge($pay, ['id' => $id]));
    }
    foreach ($sample['chats'] as $pid => $messages) {
        foreach ($messages as $msg) $save('msg', array_merge(['pid' => $pid], $msg, ['side' => $msg['f'],
            'sent' => $sampleDate . ' ' . $msg['at'], 'seen' => !in_array($pid, $sample['unread'], true)]));
    }
    foreach ($sample['insta']['reels'] as $reel) $save('reel', array_merge($reel, ['handle' => $sample['insta']['handle']]));
    foreach ($sample['log'] as $log) $db->query(
        'insert into activity_log(clinic_id,at,actor,action) values ($1,$2,$3,$4)', [$clinic, $log['at'], $log['who'], $log['t']]);
}

function open_database(): Db
{
    load_env();
    $config = connection_config();
    if ($config['driver'] === 'mysql') {
        require_once __DIR__ . '/mysql.php';
        return open_mysql_database($config);
    }
    $pdo = connect_postgres($config);
    $pdo->exec("set timezone to 'Asia/Kolkata'");
    $db = new Db($pdo);
    // Tables and sample records are created once, on the first request.
    $installed = fn() => $db->query("select (to_regclass('public.clinics') is not null)::int installed")['rows'][0]['installed'] == 1;
    if (!$installed()) {
        transaction($db, function (Db $db) use ($installed) {
            $db->query('select pg_advisory_xact_lock(55432)');
            if ($installed()) return;
            foreach (['standalone', 'schema', 'panel'] as $name) {
                $db->pdo->exec(file_get_contents(dirname(__DIR__) . '/database/' . $name . '.sql'));
            }
            seed($db);
        });
    }
    return $db;
}

function add_clinic(Db $db, $data)
{
    return transaction($db, fn(Db $db) => create_clinic($db, $data, sample_data()['prices']));
}

function save_action(Db $db, $id, array $body, bool $dataIsObject)
{
    $revision = $body['revision'] ?? null;
    $action = $body['action'] ?? null;
    $data = $body['data'] ?? null;
    $role = $body['role'] ?? null;
    $integer = is_int($revision) || (is_float($revision) && is_safe_integer($revision));
    if (!$integer || !$dataIsObject) {
        throw new PanelError('Invalid form submission.');
    }
    if (!is_array($data)) $data = [];
    return transaction($db, function (Db $db) use ($id, $revision, $action, $data, $role) {
        $locked = $db->query('update clinics set revision=revision+1 where id=$1 and revision=$2 and is_active', [$id, $revision]);
        if (!$locked['rowCount']) throw new PanelError('Another window changed this clinic. Reload before editing again.', 409);
        $result = change($db, $id, $action, $data);
        $actor = in_array($action, ['reg', 'req'], true) || ($action === 'msg' && v($data, 'side') === 'pt')
            ? 'Patient' : ($role === 'desk' ? 'Front desk' : 'Doctor');
        $descriptions = [
            'addpt' => 'Added patient ' . js_cat($data, 'name'), 'ptedit' => 'Updated patient ' . js_cat($data, 'name'), 'import' => 'Imported patients',
            'reg' => 'Registered patient ' . js_cat($data, 'name'), 'inv' => 'Created invoice ' . js_string($result), 'pay' => 'Recorded payment for ' . js_cat($data, 'inv'),
            'claim' => 'Created claim ' . js_string($result), 'cst' => 'Updated claim ' . js_cat($data, 'id'), 'po' => 'Placed ' . js_string($result), 'post' => 'Updated ' . js_cat($data, 'id'),
            'popay' => 'Paid ' . js_cat($data, 'id'), 'bc' => 'Saved demo broadcast', 'set' => 'Updated clinic details', 'rzp' => 'Updated demo payment settings'
        ];
        $description = is_string($action) ? ($descriptions[$action] ?? null) : null;
        if ($description) $db->query('insert into activity_log(clinic_id,actor,action) values ($1,$2,$3)', [$id, $actor, $description]);
        $out = ['state' => read_clinic($db, $id)];
        if ($result !== null) $out = ['result' => $result] + $out;
        return $out;
    });
}
