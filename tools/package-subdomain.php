<?php
// Local build only. The output contains credentials and must stay private.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$root = dirname(__DIR__);
require_once $root . '/includes/database.php';
if (!class_exists('ZipArchive')) {
    fwrite(STDERR, "Run php -d extension=zip tools/package-subdomain.php\n");
    exit(1);
}
$source = $root . '/.local/live/.env';
$settings = read_env_file($source);
if (($settings['DB_DRIVER'] ?? '') !== 'mysql') {
    throw new RuntimeException('Set DB_DRIVER=mysql in .local/live/.env.');
}
foreach (['DB_NAME', 'DB_USER', 'DB_PASSWORD'] as $key) {
    if (($settings[$key] ?? '') === '') throw new RuntimeException("Missing $key in .local/live/.env.");
}
$settings = array_intersect_key($settings, array_flip([
    'DB_DRIVER', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_SSL', 'DB_SSL_CA', 'APP_HOST'
]));
if (empty($settings['APP_HOST'])) unset($settings['APP_HOST']);
$config = "<?php\n// Private database settings. Keep this file out of source control.\n"
    . "if (!function_exists('connection_config')) { http_response_code(404); exit; }\n"
    . 'return ' . var_export($settings, true) . ";\n";

// Explicit list excludes local databases, backups, development tools and other secrets.
$files = [
    'index.php', 'api.php', '.htaccess', 'database/.htaccess', 'database/mysql.sql',
    'assets/css/style.css', 'assets/img/bhavi-logo.webp', 'assets/js/app.js', 'assets/js/table-labels.js',
    'includes/.htaccess', 'includes/database.php', 'includes/helpers.php', 'includes/headers.php',
    'includes/mysql.php', 'includes/read.php', 'includes/sample.php', 'includes/write.php',
];
foreach ($files as $file) {
    if (!is_readable($root . '/' . $file)) throw new RuntimeException("Missing $file.");
}
$path = $root . '/.local/Smile-Care-Subdomain-Private.zip';
$zip = new ZipArchive();
if ($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
    throw new RuntimeException('Could not open the private ZIP for writing.');
}
foreach ($files as $file) {
    if (!$zip->addFile($root . '/' . $file, $file)) throw new RuntimeException("Could not add $file.");
}
if (!$zip->addFromString('includes/hosting.php', $config) || !$zip->close()) {
    throw new RuntimeException('Could not finish the private ZIP.');
}
echo "Created $path\nKeep this ZIP private. Extract the files outside the public web directory.\n";
