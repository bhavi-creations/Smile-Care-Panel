import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../database/index.js';
import { panelServer } from '../server.js';

let pool, db, server, origin;

// The server uses a single transaction for this test run. Each HTTP write
// gets its own savepoint so that a failed request can roll back independently.
before(async () => {
  pool = await openDatabase();
  db = await pool.connect();
  await db.query('BEGIN');
  const nested = {
    begin:'SAVEPOINT request',
    commit:'RELEASE SAVEPOINT request',
    rollback:'ROLLBACK TO SAVEPOINT request'
  };
  server = panelServer({
    query: db.query.bind(db),
    async connect() {
      return {query: (sql, args) => db.query(nested[sql] || sql, args), release() {}};
    }
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  server?.close();
  if (db) {
    await db.query('ROLLBACK');
    db.release();
  }
  await pool?.end();
});

async function api(id, body, expected = 200) {
  const response = await fetch(origin+'/api/clinics'+(id ? '/'+id : ''), {
    method:body ? 'POST' : 'GET',
    headers:{'X-Smile-Care':'panel','Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  const data = await response.json();
  assert.equal(response.status, expected, body?.action + ' ' + (data.error || ''));
  return data;
}

async function clinic(name) {
  const {id} = await api('',{name},201);
  let revision = 0;
  return {
    id,
    read: () => api(id),
    async save(action,data,status=200) {
      const response = await api(id,{revision,action,data},status);
      if (status === 200) {
        assert.equal(response.state.revision,++revision);
        assert.equal(response.state.tenant,id);
      }
      return response.result;
    }
  };
}

test('local links serve the same panel and the startup check identifies Smile Care',async () => {
  const health = await fetch(origin+'/health');
  assert.equal(health.status,200);
  assert.deepEqual(await health.json(),{app:'smile-care'});
  const panel = await (await fetch(origin+'/')).text();
  assert.match(panel,/<title>Smile Care Panel<\/title>/);
  for (const path of ['/index.html','/index.php','/prototype','/prototype/','/prototype/index.html','/prototype/index.php']) {
    const response = await fetch(origin+path);
    assert.equal(response.status,200,path);
    assert.match(response.headers.get('content-type'),/^text\/html/);
    assert.ok(await response.text() === panel,path);
  }
  assert.ok(Array.isArray(await api('')));
});

test('only the panel assets and same-origin API are available',async () => {
  for (const path of ['/database/schema.sql','/.local/smile_app.txt','/server.js']) {
    assert.equal((await fetch(origin+path)).status,404);
  }
  assert.equal((await fetch(origin+'/api/clinics')).status,403);
  assert.equal((await fetch(origin+'/api/clinics',{headers:{
    origin:'https://example.org','X-Smile-Care':'panel'
  }})).status,403);
});

test('clinic isolation, import, portal registration, edits and concurrent updates',async () => {
  const a = await clinic('Test A'), b = await clinic('Test B');
  const pid = await a.save('reg',{name:"O'Brien",phone:'111'});
  assert.equal(pid,'P1001');
  await api(a.id,{revision:0,action:'addpt',data:{name:'Stale',phone:'222'}},409);
  await a.save('import',{rows:[{name:'Import'}, {name:'Second'}]});
  await a.save('ptedit',{pid,name:'Test Patient',phone:'111',age:'21'});
  await a.save('med',{pid,c:['Example'],allergy:'Test'});
  await a.save('plan',{pid,t:'Initial visit'});
  await a.save('planst',{pid,id:0});
  const order = await a.save('req',{pid,what:'Consult',date:'2030-01-31',time:'11:00'});
  await a.save('ast',{id:order,value:'Booked'});
  await b.save('ast',{id:order,value:'Done'},404);
  const aData = await a.read(), bData = await b.read();
  assert.equal(aData.appts[0].status,'Booked');
  assert.equal(aData.appts[0].date,'2030-01-31');
  assert.equal(aData.patients.length,3);
  const patient = aData.patients.find(p=>p.id===pid);
  assert.equal(patient.med.allergy,'Test');
  assert.deepEqual(patient.plan,[['Initial visit',2]]);
  assert.equal(bData.patients.length,0);
  assert.equal(bData.appts.length,0);
  assert.equal(bData.revision,0);
});

test('invoice lines, balances, rollback on invalid payment and scheme claims',async () => {
  const c = await clinic('Billing test');
  const pid = await c.save('addpt',{name:'Example',phone:'111',payer:'EHS'});
  const bill = {pid,items:[{t:'Demo',qty:2,rate:125.25}],date:'2030-02-01',disc:10,mode:'UPI'};
  await c.save('inv',{...bill,pay:241},400);
  const invalid = await c.read();
  assert.equal(invalid.inv.length,0);
  assert.equal(invalid.pays.length,0);
  const inv = await c.save('inv',{...bill,pay:100});
  await c.save('pay',{inv,amt:141,mode:'Cash'},400);
  await c.save('pay',{inv,amt:140.50,mode:'Cash'});
  const claim = await c.save('claim',{pid,inv,amt:240.50,status:'Submitted'});
  await c.save('cst',{id:claim,value:'Approved'});
  const saved = await c.read();
  assert.equal(saved.pays.length,2);
  assert.equal(saved.inv[0].items[0].rate,125.25);
  assert.equal(saved.claims[0].approved,240.50);
  assert.equal(saved.pays.reduce((sum,p)=>sum+p.amt,0),240.50);
});

test('staff, lab work, vendors, stock, chat, prices and offers persist', async () => {
  const c = await clinic('Other modules');
  const pid = await c.save('addpt',{name:'Example',phone:'222'});
  const staff = await c.save('staff',{name:'Staff',role:'Test',basic:1000});
  await c.save('prm',{id:staff,lop:1,adv:2});
  await c.save('paysal',{id:staff,mode:'Cash'});
  const lid = await c.save('labm',{name:'Lab'});
  const job = await c.save('lab',{pid,lid,work:'Demo lab',cost:200});
  await c.save('lst',{id:job,value:'Trial ready'});
  const vid = await c.save('ven',{name:'Vendor'});
  const po = await c.save('po',{vid,items:'Test',amt:170});
  await c.save('track',{id:po,value:'Reference'});
  await c.save('post',{id:po,value:'Received'});
  await c.save('popay',{id:po});
  const stock = await c.save('item',{item:'Test',min:4,qty:2});
  await c.save('qty',{id:stock,value:1});
  await c.save('msg',{pid,side:'pt',ch:'portal',t:'Test message'});
  assert.deepEqual((await c.read()).unread,[pid]);
  await c.save('chatwith',{pid});
  const price = await c.save('price',{t:'Demo fee',r:100});
  await c.save('delprice',{id:price});
  const banner = await c.save('ban',{title:'Test',from:'2030-01-01',to:'2030-01-30',tone:'blue'});
  await c.save('bt',{id:banner});
  await c.save('set',{name:'Updated clinic',addr:'Address',phone:'123',hours:'9 to 5'});
  const saved = await c.read();
  assert.equal(saved.clinic.name,'Updated clinic');
  assert.equal(saved.banners[0].on,false);
  assert.equal(saved.stock[0].qty,3);
  assert.equal(saved.labs[0].status,'Trial ready');
  assert.equal(saved.pos[0].paid,true);
  assert.equal(saved.pos[0].track,'Reference');
  assert.equal(saved.pos[0].status,'Received');
  assert.equal(saved.chats[pid][0].t,'Test message');
  assert.deepEqual(saved.unread,[]);
  assert.ok(!saved.prices.some(p=>p[2]===price));
  assert.equal(Object.values(saved.payroll)[0][staff].paid,true);
});
