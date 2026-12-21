<?php
// XAMPP shortcut. Keep the API and the interface on the same loopback origin.
$panel = 'http://127.0.0.1:3000/';
header('Cache-Control: no-store');
$context = stream_context_create(['http' => ['timeout' => 1, 'follow_location' => 0]]);
$health = @file_get_contents($panel . 'health', false, $context);
if ($health !== false && (json_decode($health, true)['app'] ?? null) === 'smile-care') {
    header('Location: ' . $panel, true, 302);
    exit;
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="3">
<title>Start Smile Care Panel</title>
<style>
body{margin:12vh auto;padding:0 24px;max-width:36rem;color:#11296b;font:1rem/1.6 system-ui,sans-serif}
a{color:inherit} h1{font-size:1.65rem} p{color:#2f4a96}
</style>
</head>
<body>
<main>
  <h1>Start Smile Care Panel</h1>
  <p>Double-click <strong>Start Smile Care.cmd</strong> in the project folder and leave the window open.</p>
  <p>This page will open the panel automatically when the server is ready.</p>
  <a href="<?= $panel ?>">Open the local panel</a>
</main>
</body>
</html>
