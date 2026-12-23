<?php
// Clinic API (PHP version of server.js). The panel calls:
//   GET  api.php            list clinics          POST api.php            add a clinic
//   GET  api.php?id=<uuid>  read one clinic       POST api.php?id=<uuid>  save a form action
//   GET  api.php?health     startup check
require __DIR__ . '/includes/headers.php';
require __DIR__ . '/includes/database.php';

send_panel_headers();

function json_response(int $status, $value): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo is_string($value) ? $value : json_out($value);
    exit;
}

/** @return array{0: array, 1: bool} the body and whether body.data is a JSON object */
function json_body(): array
{
    if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') throw new PanelError('Expected JSON.', 415);
    $raw = '';
    $in = fopen('php://input', 'rb');
    while (!feof($in)) {
        $raw .= fread($in, 65536);
        if (strlen($raw) > 4 * 1024 * 1024) throw new PanelError('The submitted data exceeds 4 MB.', 413);
    }
    $object = json_decode($raw, false);
    if (!($object instanceof stdClass)) throw new PanelError('Invalid JSON.');
    $dataIsObject = isset($object->data) && $object->data instanceof stdClass;
    return [json_decode($raw, true), $dataIsObject];
}

function allowed_request(): bool
{
    $host = $_SERVER['HTTP_HOST'] ?? '';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $port = $_SERVER['SERVER_PORT'] ?? '';
    // APP_HOST in .env (e.g. panel.example.com) limits the panel to that domain.
    // Without APP_HOST the panel answers on its own domain (subdomain, localhost).
    $live = array_values(array_filter(array_map('trim', explode(',', env('APP_HOST')))));
    $hosts = $live ? array_merge(['127.0.0.1', 'localhost', '127.0.0.1:' . $port, 'localhost:' . $port], $live) : [$host];
    $origins = [];
    foreach ($hosts as $h) array_push($origins, 'http://' . $h, 'https://' . $h);
    return $host !== '' && in_array($host, $hosts, true) && ($origin === '' || in_array($origin, $origins, true));
}

try {
    load_env();
    if (!allowed_request()) throw new PanelError('Local requests only.', 403);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'GET' && isset($_GET['health'])) json_response(200, ['app' => 'smile-care']);
    $id = $_GET['id'] ?? '';
    if (!is_string($id) || ($id !== '' && !preg_match('/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/D', $id))) {
        throw new PanelError('Not found.', 404);
    }
    if (($_SERVER['HTTP_X_SMILE_CARE'] ?? '') !== 'panel') throw new PanelError('Open the local Smile Care panel.', 403);
    if ($method === 'GET') {
        $db = open_database();
        if ($id === '') json_response(200, list_clinics($db));
        $clinic = read_clinic($db, $id);
        if (!$clinic) throw new PanelError('Clinic not found.', 404);
        json_response(200, $clinic);
    }
    if ($method === 'POST') {
        [$body, $dataIsObject] = json_body();
        $db = open_database();
        if ($id === '') json_response(201, ['id' => add_clinic($db, $body)]);
        json_response(200, save_action($db, $id, $body, $dataIsObject));
    }
    throw new PanelError('Method not allowed.', 405);
} catch (PanelError $error) {
    json_response($error->status, ['error' => $error->getMessage()]);
} catch (PDOException $error) {
    $code = (string)($error->errorInfo[0] ?? $error->getCode());
    $mysql = strtolower(env('DB_DRIVER')) === 'mysql';
    if (preg_match('/^(22|23)/', $code) || ($mysql && in_array($error->errorInfo[1] ?? 0, [1265, 1366, 3819, 4025], true))) {
        json_response(400, ['error' => 'Check dates, numbers and required fields. No changes saved.']);
    }
    error_log('Smile Care request failed ' . $code . ' ' . $error->getMessage());
    if (substr($code, 0, 2) === '08' && env('DB_NAME') !== '') {
        json_response(503, ['error' => 'Could not connect to the database. Check the settings in .env and that the server is running, then reload.']);
    }
    json_response(500, ['error' => 'Database request failed. Check the server and reload before retrying.']);
} catch (Throwable $error) {
    error_log('Smile Care request failed ' . get_class($error) . ' ' . $error->getMessage());
    json_response(500, ['error' => 'Database request failed. Check the server and reload before retrying.']);
}
