<?php
// Original sample records. Inserted only when creating a new database.

function sample_day(int $offset): string
{
    return (new DateTime('today'))->modify(($offset >= 0 ? '+' : '') . $offset . ' day')->format('Y-m-d');
}

function sample_data(): array
{
    $d = fn(int $o) => sample_day($o);
    $T = $d(0);
    $MK = substr($T, 0, 7);
    $DOCS = ['Dr. Meera Rao', 'Dr. Rahul Varma'];
    $med = fn(array $c = [], string $allergy = '', string $meds = '', string $complaint = '', string $dx = '') => compact('c', 'allergy', 'meds', 'complaint', 'dx');
    $it = fn($t, $tooth, $qty, $rate) => compact('t', 'tooth', 'qty', 'rate');

    $S = [
        'clinic' => ['name' => 'Your Dental Clinic', 'addr' => 'Your clinic address', 'phone' => '+91 40 5555 0101', 'hours' => 'Mon–Sat, 10 am – 8 pm'],
        'prices' => [['Consultation', 500], ['X-ray (IOPA)', 300], ['OPG X-ray', 800], ['Scaling & cleaning', 1500], ['Composite filling', 1800], ['Root canal treatment', 6000], ['Zirconia crown', 9000], ['PFM crown', 5000], ['Extraction', 2500], ['Implant', 35000], ['Teeth whitening', 8000], ['Clear aligners', 85000], ['Complete denture', 22000]],
        'patients' => [
            ['id' => 'P1001', 'name' => 'Ravi Kumar', 'phone' => '+91 98480 55501', 'age' => 42, 'gender' => 'M', 'area' => 'Kukatpally', 'email' => '', 'source' => 'Referral', 'ref' => 'Dr. Suresh (GP)', 'treat' => 'Root canal + crown', 'joined' => $d(-40), 'med' => $med(['Diabetes'], 'Penicillin', 'Metformin 500 mg', 'Pain in lower left back tooth while chewing', 'Irreversible pulpitis, tooth 36'), 'plan' => [['Consultation & X-ray', 1], ['Root canal – sitting 1', 1], ['Root canal – sitting 2', 2], ['Crown fitting', 0]]],
            ['id' => 'P1002', 'name' => 'Sneha Reddy', 'phone' => '+91 99490 55502', 'age' => 29, 'gender' => 'F', 'area' => 'Madhapur', 'email' => '', 'source' => 'Instagram', 'ref' => '', 'treat' => 'Clear aligners', 'joined' => $d(-90), 'med' => $med([], '', '', 'Crowded front teeth', 'Mild crowding, upper and lower'), 'plan' => [['Scan & aligner plan', 1], ['Aligners 1–3', 1], ['Aligners 4–6', 2], ['Aligners 7–12', 0], ['Retainers', 0]]],
            ['id' => 'P1003', 'name' => 'Mohammed Irfan', 'phone' => '+91 90000 55503', 'age' => 35, 'gender' => 'M', 'area' => 'Tolichowki', 'email' => '', 'source' => 'Google', 'ref' => '', 'treat' => 'Implant', 'joined' => $d(-60), 'med' => $med(['High BP'], '', 'Amlodipine 5 mg', 'Missing lower right back tooth', 'Missing 46'), 'plan' => [['Implant placement', 1], ['Healing (3 months)', 1], ['Implant crown', 2]]],
            ['id' => 'P1004', 'name' => 'Lakshmi Devi', 'phone' => '+91 94400 55504', 'age' => 58, 'gender' => 'F', 'area' => 'Ameerpet', 'email' => '', 'source' => 'Referral', 'ref' => 'Ravi Kumar (patient)', 'treat' => 'Complete denture', 'joined' => $d(-20), 'med' => $med(['Diabetes', 'Thyroid'], '', 'Metformin, Thyronorm', 'Difficulty chewing', 'Completely edentulous'), 'plan' => [['Impressions', 1], ['Trial fitting', 2], ['Final denture', 0]]],
            ['id' => 'P1005', 'name' => 'Arjun Varma', 'phone' => '+91 97010 55505', 'age' => 24, 'gender' => 'M', 'area' => 'Gachibowli', 'email' => '', 'source' => 'Facebook', 'ref' => '', 'treat' => 'Teeth whitening', 'joined' => $d(-12), 'med' => $med(), 'plan' => []],
            ['id' => 'P1006', 'name' => 'Priya Sharma', 'phone' => '+91 98660 55506', 'age' => 31, 'gender' => 'F', 'area' => 'Kondapur', 'email' => '', 'source' => 'Walk-in', 'ref' => '', 'treat' => 'Scaling & cleaning', 'joined' => $d(-5), 'med' => $med(), 'plan' => []],
            ['id' => 'P1007', 'name' => 'Kiran Goud', 'phone' => '+91 95050 55507', 'age' => 47, 'gender' => 'M', 'area' => 'Miyapur', 'email' => '', 'source' => 'WhatsApp', 'ref' => '', 'treat' => 'Extraction', 'joined' => $d(-8), 'med' => $med(['On blood thinners'], '', 'Aspirin 75 mg', 'Loose lower tooth', 'Grade III mobility, 48'), 'plan' => []],
            ['id' => 'P1008', 'name' => 'Ananya Iyer', 'phone' => '+91 93910 55508', 'age' => 9, 'gender' => 'F', 'area' => 'Madhapur', 'email' => '', 'source' => 'Referral', 'ref' => 'Sneha Reddy (patient)', 'treat' => 'Kids filling', 'joined' => $d(-3), 'med' => $med(), 'plan' => []],
            ['id' => 'P1009', 'name' => 'Venkat Naidu', 'phone' => '+91 98490 55509', 'age' => 63, 'gender' => 'M', 'area' => 'Banjara Hills', 'email' => '', 'source' => 'Google', 'ref' => '', 'treat' => 'Implants (2)', 'joined' => $d(-120), 'med' => $med(['Heart condition'], 'Sulfa drugs', '', '', 'Missing 36, 46'), 'plan' => []],
            ['id' => 'P1010', 'name' => 'Fatima Begum', 'phone' => '+91 91000 55510', 'age' => 38, 'gender' => 'F', 'area' => 'Mehdipatnam', 'email' => '', 'source' => 'Instagram', 'ref' => '', 'treat' => 'Smile design', 'joined' => $d(-2), 'med' => $med(), 'plan' => []],
        ],
        'notes' => [
            ['pid' => 'P1001', 'date' => $d(-40), 'tooth' => '36', 'proc' => 'Consultation & X-ray', 'note' => 'Deep caries on 36 reaching pulp. RCT and crown advised.', 'doc' => $DOCS[0], 'next' => ''],
            ['pid' => 'P1001', 'date' => $d(-10), 'tooth' => '36', 'proc' => 'Root canal – sitting 1', 'note' => 'Access opening, working length taken, dressing placed.', 'doc' => $DOCS[0], 'next' => $T],
            ['pid' => 'P1003', 'date' => $d(-60), 'tooth' => '46', 'proc' => 'Implant', 'note' => 'Implant 4.2 × 10 mm placed. Healing cap on.', 'doc' => $DOCS[1], 'next' => ''],
            ['pid' => 'P1005', 'date' => $d(-12), 'tooth' => '', 'proc' => 'Teeth whitening', 'note' => 'In-office whitening, 2 shades lighter.', 'doc' => $DOCS[0], 'next' => $d(-2)],
            ['pid' => 'P1009', 'date' => $d(-120), 'tooth' => '36, 46', 'proc' => 'Implant', 'note' => 'Two implants placed. Review in 6 months.', 'doc' => $DOCS[1], 'next' => $d(3)],
        ],
        'rx' => [['pid' => 'P1001', 'date' => $d(-40), 'doc' => $DOCS[0], 'items' => [['Azithromycin 500 mg', '1-0-0 after food', '3 days'], ['Paracetamol 650 mg', '1-0-1 if pain', '3 days']], 'advice' => 'Avoid chewing on the left side. Warm salt-water rinse twice a day.']],
        'appts' => [
            ['id' => 'A1', 'pid' => 'P1006', 'date' => $T, 'time' => '10:00', 'doc' => $DOCS[0], 'what' => 'Scaling & cleaning', 'status' => 'Done'],
            ['id' => 'A2', 'pid' => 'P1001', 'date' => $T, 'time' => '11:30', 'doc' => $DOCS[0], 'what' => 'Root canal – sitting 2', 'status' => 'Checked in'],
            ['id' => 'A3', 'pid' => 'P1010', 'date' => $T, 'time' => '12:30', 'doc' => $DOCS[1], 'what' => 'Smile design consult', 'status' => 'Booked'],
            ['id' => 'A4', 'pid' => 'P1003', 'date' => $T, 'time' => '16:00', 'doc' => $DOCS[1], 'what' => 'Implant crown review', 'status' => 'Booked'],
            ['id' => 'A5', 'pid' => 'P1008', 'date' => $T, 'time' => '17:30', 'doc' => $DOCS[0], 'what' => 'Kids filling', 'status' => 'Booked'],
            ['id' => 'A6', 'pid' => 'P1002', 'date' => $d(1), 'time' => '18:00', 'doc' => $DOCS[0], 'what' => 'Aligner check', 'status' => 'Booked'],
            ['id' => 'A7', 'pid' => 'P1004', 'date' => $d(1), 'time' => '11:00', 'doc' => $DOCS[0], 'what' => 'Denture trial fitting', 'status' => 'Booked'],
            ['id' => 'A8', 'pid' => 'P1001', 'date' => $d(6), 'time' => '11:00', 'doc' => $DOCS[0], 'what' => 'Crown fitting', 'status' => 'Booked'],
            ['id' => 'A9', 'pid' => 'P1001', 'date' => $d(-40), 'time' => '10:30', 'doc' => $DOCS[0], 'what' => 'Consultation & X-ray', 'status' => 'Done'],
            ['id' => 'A10', 'pid' => 'P1001', 'date' => $d(-10), 'time' => '12:00', 'doc' => $DOCS[0], 'what' => 'Root canal – sitting 1', 'status' => 'Done'],
        ],
        'inv' => [
            ['id' => 'INV-2041', 'pid' => 'P1001', 'date' => $d(-40), 'doc' => $DOCS[0], 'items' => [$it('Root canal treatment', '36', 1, 6000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2052', 'pid' => 'P1001', 'date' => $d(-10), 'doc' => $DOCS[0], 'items' => [$it('Zirconia crown', '36', 1, 9000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2010', 'pid' => 'P1002', 'date' => $d(-90), 'doc' => $DOCS[0], 'items' => [$it('Clear aligners', '', 1, 85000)], 'disc' => 0, 'note' => 'Paying in 3 parts'],
            ['id' => 'INV-2030', 'pid' => 'P1003', 'date' => $d(-60), 'doc' => $DOCS[1], 'items' => [$it('Implant', '46', 1, 35000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2047', 'pid' => 'P1004', 'date' => $d(-20), 'doc' => $DOCS[0], 'items' => [$it('Complete denture', '', 1, 22000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2050', 'pid' => 'P1005', 'date' => $d(-12), 'doc' => $DOCS[0], 'items' => [$it('Teeth whitening', '', 1, 8000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2058', 'pid' => 'P1006', 'date' => $T, 'doc' => $DOCS[0], 'items' => [$it('Scaling & cleaning', '', 1, 1500)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2053', 'pid' => 'P1007', 'date' => $d(-8), 'doc' => $DOCS[0], 'items' => [$it('Extraction', '48', 1, 2500), $it('X-ray (IOPA)', '48', 1, 300)], 'disc' => 300, 'note' => ''],
            ['id' => 'INV-1990', 'pid' => 'P1009', 'date' => $d(-120), 'doc' => $DOCS[1], 'items' => [$it('Implant', '36', 1, 35000), $it('Implant', '46', 1, 35000)], 'disc' => 0, 'note' => ''],
            ['id' => 'INV-2057', 'pid' => 'P1010', 'date' => $d(-2), 'doc' => $DOCS[1], 'items' => [$it('Consultation', '', 1, 500)], 'disc' => 0, 'note' => ''],
        ],
        'pays' => [
            ['inv' => 'INV-2058', 'date' => $T, 'amt' => 1500, 'mode' => 'UPI'], ['inv' => 'INV-2057', 'date' => $d(-2), 'amt' => 500, 'mode' => 'Cash'], ['inv' => 'INV-2052', 'date' => $d(-10), 'amt' => 4000, 'mode' => 'UPI'],
            ['inv' => 'INV-2050', 'date' => $d(-12), 'amt' => 8000, 'mode' => 'Card'], ['inv' => 'INV-2053', 'date' => $d(-8), 'amt' => 2500, 'mode' => 'Cash'], ['inv' => 'INV-2047', 'date' => $d(-20), 'amt' => 10000, 'mode' => 'UPI'],
            ['inv' => 'INV-2041', 'date' => $d(-40), 'amt' => 6000, 'mode' => 'UPI'], ['inv' => 'INV-2030', 'date' => $d(-60), 'amt' => 35000, 'mode' => 'Bank transfer'], ['inv' => 'INV-2010', 'date' => $d(-90), 'amt' => 50000, 'mode' => 'Card'],
            ['inv' => 'INV-1990', 'date' => $d(-120), 'amt' => 70000, 'mode' => 'Bank transfer'],
        ],
        'labsM' => [
            ['id' => 'LB1', 'name' => 'Sai Dental Lab', 'contact' => 'Srinivas', 'phone' => '+91 98480 55520', 'addr' => 'Ameerpet, Hyderabad', 'works' => 'Crowns, bridges, implant crowns', 'note' => 'Pickup daily at 6 pm'],
            ['id' => 'LB2', 'name' => 'Precision Lab', 'contact' => 'Sanjay', 'phone' => '+91 98480 55521', 'addr' => 'Secunderabad', 'works' => 'Complete and partial dentures', 'note' => ''],
            ['id' => 'LB3', 'name' => 'ClearAlign', 'contact' => 'Nisha', 'phone' => '+91 98480 55522', 'addr' => 'Bengaluru (courier)', 'works' => 'Clear aligners, retainers', 'note' => 'Send scans by email'],
            ['id' => 'LB4', 'name' => 'Smile Ceramics', 'contact' => 'Ravi T.', 'phone' => '+91 98480 55523', 'addr' => 'Kukatpally, Hyderabad', 'works' => 'Veneers, zirconia, e.max', 'note' => ''],
        ],
        'labDocs' => [['lid' => 'LB1', 'name' => 'Rate card – Sai Dental Lab.pdf', 'date' => $d(-100)], ['lid' => 'LB3', 'name' => 'Agreement – ClearAlign.pdf', 'date' => $d(-200)]],
        'labPays' => [['lid' => 'LB1', 'date' => $d(-4), 'amt' => 3500, 'mode' => 'UPI'], ['lid' => 'LB3', 'date' => $d(-30), 'amt' => 12000, 'mode' => 'Bank transfer']],
        'labs' => [
            ['id' => 'L1', 'pid' => 'P1001', 'work' => 'Zirconia crown', 'tooth' => '36', 'shade' => 'A2', 'lid' => 'LB1', 'sent' => $d(-3), 'due' => $d(4), 'status' => 'In progress', 'cost' => 2200, 'file' => ''],
            ['id' => 'L2', 'pid' => 'P1004', 'work' => 'Complete denture', 'tooth' => '', 'shade' => '', 'lid' => 'LB2', 'sent' => $d(-6), 'due' => $d(1), 'status' => 'Trial ready', 'cost' => 6500, 'file' => ''],
            ['id' => 'L3', 'pid' => 'P1002', 'work' => 'Aligner set 4–6', 'tooth' => '', 'shade' => '', 'lid' => 'LB3', 'sent' => $d(-10), 'due' => $d(-1), 'status' => 'In progress', 'cost' => 12000, 'file' => 'Scan_Sneha.stl'],
            ['id' => 'L4', 'pid' => 'P1003', 'work' => 'Implant crown', 'tooth' => '46', 'shade' => 'A3', 'lid' => 'LB1', 'sent' => $d(-14), 'due' => $d(-4), 'status' => 'Received', 'cost' => 3500, 'file' => ''],
        ],
        'staff' => [
            ['id' => 'S1', 'name' => 'Dr. Meera Rao', 'role' => 'Associate dentist', 'phone' => '+91 99000 55531', 'joined' => '2023-06-01', 'addr' => 'Madhapur', 'bank' => '', 'basic' => 75000, 'allow' => 15000, 'pf' => 1800, 'esi' => 0, 'pt' => 200, 'tds' => 6500, 'docs' => [['type' => 'Dental Council registration', 'name' => 'DCI_reg.pdf', 'date' => $d(-500)], ['type' => 'Aadhaar', 'name' => 'aadhaar.jpg', 'date' => $d(-500)]]],
            ['id' => 'S2', 'name' => 'Dr. Rahul Varma', 'role' => 'Implantologist (visiting)', 'phone' => '+91 99000 55532', 'joined' => '2024-02-10', 'addr' => 'Jubilee Hills', 'bank' => '', 'basic' => 60000, 'allow' => 0, 'pf' => 0, 'esi' => 0, 'pt' => 200, 'tds' => 6000, 'docs' => []],
            ['id' => 'S3', 'name' => 'Swathi', 'role' => 'Dental assistant', 'phone' => '+91 99000 55533', 'joined' => '2022-11-15', 'addr' => 'Kondapur', 'bank' => '', 'basic' => 16000, 'allow' => 6000, 'pf' => 1800, 'esi' => 165, 'pt' => 200, 'tds' => 0, 'docs' => [['type' => 'Aadhaar', 'name' => 'aadhaar.jpg', 'date' => $d(-700)]]],
            ['id' => 'S4', 'name' => 'Naveen', 'role' => 'Dental assistant', 'phone' => '+91 99000 55534', 'joined' => '2024-07-01', 'addr' => 'Miyapur', 'bank' => '', 'basic' => 15000, 'allow' => 5000, 'pf' => 1800, 'esi' => 150, 'pt' => 200, 'tds' => 0, 'docs' => []],
            ['id' => 'S5', 'name' => 'Pooja', 'role' => 'Front desk', 'phone' => '+91 99000 55535', 'joined' => '2024-01-08', 'addr' => 'Madhapur', 'bank' => '', 'basic' => 13000, 'allow' => 5000, 'pf' => 1560, 'esi' => 135, 'pt' => 150, 'tds' => 0, 'docs' => []],
            ['id' => 'S6', 'name' => 'Ramesh', 'role' => 'Housekeeping', 'phone' => '+91 99000 55536', 'joined' => '2021-04-01', 'addr' => 'Borabanda', 'bank' => '', 'basic' => 10000, 'allow' => 2000, 'pf' => 0, 'esi' => 90, 'pt' => 0, 'tds' => 0, 'docs' => []],
        ],
        'payroll' => [],
        'expenses' => [
            ['id' => 'E1', 'date' => $d(-19), 'cat' => 'Rent', 'item' => 'Clinic rent', 'amt' => 45000, 'mode' => 'Bank transfer'],
            ['id' => 'E2', 'date' => $d(-10), 'cat' => 'Electricity', 'item' => 'Power bill', 'amt' => 6200, 'mode' => 'UPI'],
            ['id' => 'E3', 'date' => $d(-7), 'cat' => 'Dental materials', 'item' => 'Composite, bonding agent, files', 'amt' => 18500, 'mode' => 'UPI'],
            ['id' => 'E4', 'date' => $d(-5), 'cat' => 'Marketing', 'item' => 'Instagram ads', 'amt' => 5000, 'mode' => 'Card'],
            ['id' => 'E5', 'date' => $d(-3), 'cat' => 'Maintenance', 'item' => 'Dental chair service', 'amt' => 2500, 'mode' => 'Cash'],
        ],
        'stock' => [
            ['item' => 'Gloves', 'qty' => 14, 'min' => 10, 'unit' => 'boxes'], ['item' => 'Composite A2', 'qty' => 3, 'min' => 5, 'unit' => 'syringes'], ['item' => 'Local anaesthetic', 'qty' => 40, 'min' => 30, 'unit' => 'cartridges'],
            ['item' => 'Impression material', 'qty' => 2, 'min' => 4, 'unit' => 'packs'], ['item' => 'Face masks', 'qty' => 8, 'min' => 10, 'unit' => 'boxes'], ['item' => 'RCT files', 'qty' => 25, 'min' => 15, 'unit' => 'packs'],
        ],
        'docs' => [['pid' => 'P1001', 'type' => 'X-ray', 'name' => 'OPG_Ravi.jpg', 'date' => $d(-40)], ['pid' => 'P1001', 'type' => 'Treatment notes', 'name' => 'RCT_chart.pdf', 'date' => $d(-10)], ['pid' => 'P1003', 'type' => 'X-ray', 'name' => 'Implant_IOPA.jpg', 'date' => $d(-60)]],
        'chats' => [
            'P1001' => [['f' => 'pt', 't' => 'Hello, is my crown ready?', 'at' => '09:12', 'ch' => 'portal'], ['f' => 'cl', 't' => 'Hi Ravi, the lab is making it now. Fitting is planned for next week.', 'at' => '09:20', 'ch' => 'portal']],
            'P1002' => [['f' => 'cl', 't' => 'Reminder: aligner check tomorrow at 6 pm.', 'at' => '08:00', 'ch' => 'whatsapp'], ['f' => 'pt', 't' => 'Thanks, I will come.', 'at' => '08:15', 'ch' => 'whatsapp']],
            'P1004' => [['f' => 'pt', 't' => 'Can I come at 12 instead of 11 tomorrow?', 'at' => '10:05', 'ch' => 'whatsapp']],
        ],
        'unread' => ['P1004'],
        'banners' => [
            ['id' => 'B1', 'title' => 'Christmas & New Year smile offer', 'sub' => '20% off teeth whitening and free check-up for the family', 'from' => $d(-5), 'to' => $d(16), 'tone' => 'coral', 'on' => true],
            ['id' => 'B2', 'title' => 'World Oral Health Day', 'sub' => 'Free dental check-up for kids under 12', 'from' => $d(88), 'to' => $d(92), 'tone' => 'blue', 'on' => true],
            ['id' => 'B3', 'title' => 'Diwali smile week', 'sub' => 'Flat ₹1,000 off on aligners', 'from' => $d(-60), 'to' => $d(-50), 'tone' => 'gold', 'on' => false],
        ],
    ];
    $S['clinic']['name'] = 'Your Dental Clinic';
    $S['clinic']['logo'] = '';
    $payers = [
        'P1004' => ['payer' => 'EHS', 'sid' => 'EHS-TS-55104', 'emp' => 'Retd. teacher', 'dept' => 'School Education'],
        'P1007' => ['payer' => 'EHS', 'sid' => 'EHS-TS-55107', 'emp' => 'EMP 55107', 'dept' => 'Revenue Dept.'],
        'P1009' => ['payer' => 'CGHS', 'sid' => 'CGHS-HYD-55109', 'emp' => 'Pensioner', 'dept' => 'Central Govt.'],
        'P1003' => ['payer' => 'Insurance', 'sid' => 'POL-55103', 'emp' => '', 'dept' => 'Star Health'],
        'P1010' => ['payer' => 'Corporate', 'sid' => '', 'emp' => 'EMP 5510', 'dept' => 'Infosys tie-up'],
    ];
    foreach ($S['patients'] as &$p) {
        $p = array_merge($p, ['payer' => 'Self pay', 'sid' => '', 'emp' => '', 'dept' => ''], $payers[$p['id']] ?? []);
    }
    unset($p);
    $S['claims'] = [
        ['id' => 'CL-301', 'pid' => 'P1004', 'inv' => 'INV-2047', 'amt' => 12000, 'approved' => 0, 'sub' => $d(-15), 'status' => 'Query raised', 'ref' => 'Need OPG copy'],
        ['id' => 'CL-302', 'pid' => 'P1007', 'inv' => 'INV-2053', 'amt' => 2500, 'approved' => 2500, 'sub' => $d(-7), 'status' => 'Approved', 'ref' => ''],
        ['id' => 'CL-298', 'pid' => 'P1009', 'inv' => 'INV-1990', 'amt' => 40000, 'approved' => 36000, 'sub' => $d(-110), 'status' => 'Paid', 'ref' => 'UTR 5559'],
        ['id' => 'CL-303', 'pid' => 'P1003', 'inv' => 'INV-2030', 'amt' => 20000, 'approved' => 0, 'sub' => $d(-50), 'status' => 'Rejected', 'ref' => 'Implant not covered'],
    ];
    $S['insta'] = ['handle' => 'yourclinic', 'reels' => [['title' => 'What happens in a root canal?', 'url' => 'https://www.instagram.com/'], ['title' => 'Aligners vs braces', 'url' => 'https://www.instagram.com/'], ['title' => 'Kids’ first dental visit', 'url' => 'https://www.instagram.com/'], ['title' => 'Teeth whitening before & after', 'url' => 'https://www.instagram.com/']]];
    $S['log'] = [['at' => $d(0) . ' 09:05', 'who' => 'Front desk', 't' => 'Checked in Ravi Kumar'], ['at' => $d(0) . ' 10:20', 'who' => 'Doctor', 't' => 'Saved visit notes for Priya Sharma']];
    $S['clinics'] = [['id' => 'T1', 'name' => 'Your Dental Clinic', 'city' => 'Your city', 'contact' => 'Doctor name', 'plan' => 'Pro', 'since' => $d(-200)], ['id' => 'T2', 'name' => 'Second Client Clinic', 'city' => 'Another city', 'contact' => 'Doctor name', 'plan' => 'Basic', 'since' => $d(-30)]];
    $S['vendors'] = [
        ['id' => 'V1', 'name' => 'Hyderabad Dental Depot', 'contact' => 'Mahesh', 'phone' => '+91 98490 55541', 'supplies' => 'Composite, bonding agents, RCT files, burs', 'gst' => '', 'addr' => 'Koti, Hyderabad'],
        ['id' => 'V2', 'name' => 'Medi Glove Traders', 'contact' => 'Anil', 'phone' => '+91 98490 55542', 'supplies' => 'Gloves, masks, disposables', 'gst' => '', 'addr' => 'Secunderabad'],
        ['id' => 'V3', 'name' => 'Sri Lakshmi Dental Suppliers', 'contact' => 'Lakshmi', 'phone' => '+91 98490 55543', 'supplies' => 'GIC cement, zinc oxide, impression material', 'gst' => '', 'addr' => 'Dilsukhnagar'],
    ];
    $S['pos'] = [
        ['id' => 'PO-101', 'vid' => 'V1', 'items' => 'Composite A2 × 10, RCT files × 5', 'amt' => 14500, 'ordered' => $d(-3), 'expected' => $d(2), 'status' => 'Shipped', 'track' => 'Courier 5550123', 'paid' => false, 'file' => ''],
        ['id' => 'PO-100', 'vid' => 'V2', 'items' => 'Gloves × 20 boxes, masks × 10 boxes', 'amt' => 6800, 'ordered' => $d(-8), 'expected' => $d(-5), 'recv' => $d(-5), 'status' => 'Received', 'track' => 'Hand delivery', 'paid' => true, 'file' => 'bill_PO100.pdf'],
        ['id' => 'PO-102', 'vid' => 'V3', 'items' => 'GIC cement × 4, zinc oxide eugenol × 2, alginate × 3', 'amt' => 3900, 'ordered' => $d(-1), 'expected' => $d(3), 'status' => 'Ordered', 'track' => '', 'paid' => false, 'file' => ''],
    ];
    $S['payroll'][$MK] = ['S4' => ['lop' => 2, 'adv' => 2000, 'paid' => false], 'S6' => ['lop' => 0, 'adv' => 0, 'paid' => true, 'mode' => 'Cash', 'on' => $d(-1)]];
    array_push($S['inv'],
        ['id' => 'INV-2054', 'pid' => 'P1003', 'date' => $d(-4), 'doc' => $DOCS[1], 'items' => [$it('Zirconia crown', '46', 1, 15000)], 'disc' => 0, 'note' => 'Implant crown'],
        ['id' => 'INV-2055', 'pid' => 'P1010', 'date' => $d(-1), 'doc' => $DOCS[1], 'items' => [$it('Composite filling', '11, 21', 2, 4500), $it('Teeth whitening', '', 1, 8000), $it('Zirconia crown', '12, 22', 2, 14000)], 'disc' => 0, 'note' => 'Smile design'],
        ['id' => 'INV-2049', 'pid' => 'P1006', 'date' => $d(-9), 'doc' => $DOCS[0], 'items' => [$it('Teeth whitening', '', 1, 8000)], 'disc' => 0, 'note' => '']);
    array_unshift($S['pays'],
        ['inv' => 'INV-2055', 'date' => $d(-1), 'amt' => 35000, 'mode' => 'Razorpay (online)'], ['inv' => 'INV-2047', 'date' => $d(-1), 'amt' => 6000, 'mode' => 'Cash'], ['inv' => 'INV-2010', 'date' => $d(-6), 'amt' => 20000, 'mode' => 'Card'], ['inv' => 'INV-2054', 'date' => $d(-4), 'amt' => 15000, 'mode' => 'Bank transfer'], ['inv' => 'INV-2049', 'date' => $d(-9), 'amt' => 8000, 'mode' => 'UPI']);
    return $S;
}
