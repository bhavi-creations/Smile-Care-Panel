<?php
// Smile Care Panel: the interface. Data is loaded from api.php (PHP + PostgreSQL).
require __DIR__ . '/includes/headers.php';
send_panel_headers();
header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Smile Care Panel</title>
<meta name="claude:search" content="A clickable prototype of Smile Care Panel, dental clinic software with a clinic admin panel and a patient web portal in white and blue. Several clinics each log in to their own panel with their own logo. The dashboard charts income, spending, patients and sources; the clinic keeps patient files with medical history, tooth chart and prescriptions, detailed invoices, EHS and insurance claims, labs, staff payroll, expenses, stock, WhatsApp chat, Instagram reels and offer banners. Similar to dental practice management software.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link href="assets/css/style.css" rel="stylesheet">
<script src="assets/js/table-labels.js"></script>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="g3d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9d3f0"/><stop offset="1" stop-color="#7d90c9"/></linearGradient></defs></svg>
<div id="app"><p style="padding:24px">Loading Smile Care Panel…</p></div>
<script src="assets/js/app.js"></script>
</body>
</html>
