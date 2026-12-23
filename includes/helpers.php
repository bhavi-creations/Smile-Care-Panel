<?php
// Shared helpers. They reproduce the JavaScript rules of the old Node server
// (truthy values, Number(), trim) so that every form behaves exactly as before.

class PanelError extends Exception
{
    public int $status;

    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function is_list_array($value): bool
{
    if (!is_array($value)) return false;
    $i = 0;
    foreach ($value as $key => $_) {
        if ($key !== $i++) return false;
    }
    return true;
}

// JavaScript truthiness: '', 0, NaN, null, false are falsy; '0' and [] are truthy.
function truthy($v): bool
{
    if ($v === null || $v === false || $v === '' || $v === 0) return false;
    if (is_float($v)) return $v != 0.0 && !is_nan($v);
    return true;
}

// a || b
function orv($v, $default)
{
    return truthy($v) ? $v : $default;
}

function js_trim(string $s): string
{
    $t = preg_replace('/(*UCP)^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u', '', $s);
    return $t === null ? trim($s) : $t;
}

// Number(value) for JSON values. Missing keys are handled by num_of().
function js_number($v): float
{
    if ($v === null) return 0.0;
    if (is_bool($v)) return $v ? 1.0 : 0.0;
    if (is_int($v) || is_float($v)) return (float)$v;
    if (is_string($v)) {
        $s = js_trim($v);
        if ($s === '') return 0.0;
        if (preg_match('/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i', $s)) return (float)$s;
        if (preg_match('/^([+-]?)Infinity$/', $s, $m)) return $m[1] === '-' ? -INF : INF;
        if (preg_match('/^0x([0-9a-f]+)$/i', $s, $m)) return (float)hexdec($m[1]);
        if (preg_match('/^0o([0-7]+)$/i', $s, $m)) return (float)octdec($m[1]);
        if (preg_match('/^0b([01]+)$/i', $s, $m)) return (float)bindec($m[1]);
        return NAN;
    }
    if (is_array($v)) {
        if (!$v) return 0.0;
        if (is_list_array($v) && count($v) === 1 && !is_array($v[0])) return js_number($v[0] === null ? '' : js_string($v[0]));
    }
    return NAN;
}

// Number(d[key]); a missing key is undefined, which is NaN.
function num_of($d, string $key): float
{
    return is_array($d) && array_key_exists($key, $d) ? js_number($d[$key]) : NAN;
}

function is_safe_integer(float $n): bool
{
    return is_finite($n) && floor($n) == $n && abs($n) <= 9007199254740991;
}

function js_float_string(float $n): string
{
    if (is_nan($n)) return 'NaN';
    if (is_infinite($n)) return $n > 0 ? 'Infinity' : '-Infinity';
    if (floor($n) == $n && abs($n) < 1e21) return number_format($n, 0, '.', '');
    return json_encode($n);
}

// String(value) as JavaScript writes it in text.
function js_string($v): string
{
    if ($v === null) return 'null';
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_int($v)) return (string)$v;
    if (is_float($v)) return js_float_string($v);
    if (is_array($v)) {
        if (!is_list_array($v)) return '[object Object]';
        return implode(',', array_map(fn($x) => $x === null ? '' : js_string($x), $v));
    }
    return (string)$v;
}

// 'text' + d.key (a missing key prints as undefined, as before).
function js_cat($d, string $key): string
{
    return is_array($d) && array_key_exists($key, $d) ? js_string($d[$key]) : 'undefined';
}

function v($d, string $key)
{
    return is_array($d) && array_key_exists($key, $d) ? $d[$key] : null;
}

function require_value($condition, string $message = 'Please check the details and try again.'): void
{
    if (!truthy($condition)) throw new PanelError($message);
}

function required($value, string $label): string
{
    require_value(is_string($value) && js_trim($value) !== '', 'Enter ' . $label . '.');
    return js_trim($value);
}

function paise($value, bool $positive = false): int
{
    $n = js_number($value ?? 0);
    $p = floor($n * 100 + 0.5); // Math.round
    require_value(is_safe_integer($p) && $p >= ($positive ? 1 : 0) && abs($n * 100 - $p) < 0.0001,
        'Please enter a valid amount.');
    return (int)$p;
}

function json_out($value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
}

// Values are sent to PostgreSQL the same way the Node pg driver sent them.
function pg_value($v)
{
    if ($v === null) return null;
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_int($v)) return (string)$v;
    if (is_float($v)) return js_float_string($v);
    if (is_array($v)) return is_list_array($v) ? pg_array($v) : json_out($v);
    return (string)$v;
}

function pg_array(array $list): string
{
    $parts = [];
    foreach ($list as $item) {
        if ($item === null) {
            $parts[] = 'NULL';
        } elseif (is_list_array($item)) {
            $parts[] = pg_array($item);
        } else {
            $text = is_array($item) ? json_out($item) : pg_value($item);
            $parts[] = '"' . str_replace(['\\', '"'], ['\\\\', '\\"'], $text) . '"';
        }
    }
    return '{' . implode(',', $parts) . '}';
}

// Small wrapper so the SQL keeps its $1, $2 placeholders from the Node version.
class Db
{
    public PDO $pdo;
    public bool $mysql;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
        $this->mysql = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
    }

    /** @return array{rows: array, rowCount: int} */
    public function query(string $sql, array $values = []): array
    {
        if (!$values && strpos($sql, '$1') === false) {
            $stmt = $this->pdo->query($sql);
        } else {
            $params = [];
            $sql = preg_replace_callback('/\$(\d+)/', function ($m) use (&$params, $values) {
                $value = $values[(int)$m[1] - 1] ?? null;
                if (!$this->mysql) $value = pg_value($value);
                elseif (is_array($value)) $value = json_out($value);
                elseif (is_bool($value)) $value = (int)$value;
                $params[] = $value;
                return '?';
            }, $sql);
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($params);
        }
        $rows = $stmt->columnCount() ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];
        return ['rows' => $rows, 'rowCount' => $stmt->columnCount() ? count($rows) : $stmt->rowCount()];
    }
}
