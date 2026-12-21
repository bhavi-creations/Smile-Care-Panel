import { existsSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { localConnection } from './local.js';
import { sample, sampleDate } from './sample.js';
import { change, createClinic, PanelError } from './write.js';
import { readClinic } from './read.js';

async function seed(db) {
  const [first, second] = sample.clinics;
  const clinic = await createClinic(db, first, sample.prices);
  const other = await createClinic(db, second, sample.prices);
  for (const [id, details] of [[clinic, first],[other, second]]) {
    await db.query('update clinics set client_since=$2 where id=$1',[id,details.since]);
  }
  const save = (action, data) => change(db, clinic, action, data, true);
  await save('set',sample.clinic);
  for (const p of sample.patients) {
    const pid = await save('addpt',p);
    await save('med',{pid,...p.med});
    for (const [t,status] of p.plan) await save('plan',{pid,t,status});
  }
  for (const [key,action] of Object.entries({notes:'note',rx:'rx',appts:'book',inv:'inv',pays:'pay',
    claims:'claim',docs:'up',expenses:'exp',stock:'item',banners:'ban'})) {
    for (const row of sample[key]) await save(action,row);
  }
  const ids = {};
  for (const lab of sample.labsM) ids[lab.id] = await save('labm',lab);
  for (const row of sample.labs) await save('lab',{...row,lid:ids[row.lid]});
  for (const doc of sample.labDocs) await save('labdoc',{...doc,id:ids[doc.lid]});
  for (const pay of sample.labPays) await save('labpay',{...pay,lid:ids[pay.lid]});
  for (const v of sample.vendors) ids[v.id] = await save('ven',v);
  for (const po of sample.pos) await save('po',{...po,vid:ids[po.vid]});
  for (const staff of sample.staff) {
    const id = await save('staff',staff);
    for (const doc of staff.docs) await save('stdoc',{...doc,id});
    const pay = sample.payroll[sampleDate.slice(0,7)][staff.id];
    if (pay) await save('prm',{...pay,id});
    if (pay?.paid) await save('paysal',{...pay,id});
  }
  for (const [pid,messages] of Object.entries(sample.chats)) {
    for (const msg of messages) await save('msg',{pid,...msg,side:msg.f,
      sent:sampleDate+' '+msg.at,seen:!sample.unread.includes(pid)});
  }
  for (const reel of sample.insta.reels) await save('reel',{...reel,handle:sample.insta.handle});
  for (const log of sample.log) await db.query(
    'insert into activity_log(clinic_id,at,actor,action) values ($1,$2,$3,$4)',[clinic,log.at,log.who,log.t]);
}

export async function transaction(pool, fn) {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const result = await fn(db);
    await db.query('commit');
    return result;
  } catch (error) {
    await db.query('rollback');
    throw error;
  } finally {
    db.release();
  }
}

// Live server: put DB_NAME, DB_USER, DB_PASSWORD (optional DB_HOST, DB_PORT, DB_SSL) in .env.
// Without DB_NAME the app uses the private local PostgreSQL cluster as before.
const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export function liveConnection(env = process.env) {
  if (!env.DB_NAME) return null;
  if (!env.DB_USER || !env.DB_PASSWORD) throw new Error('Set DB_USER and DB_PASSWORD in .env.');
  return {host:env.DB_HOST || '127.0.0.1', port:Number(env.DB_PORT || 5432), database:env.DB_NAME,
    user:env.DB_USER, password:env.DB_PASSWORD, connectionTimeoutMillis:5000,
    ...(env.DB_SSL === 'true' ? {ssl:{rejectUnauthorized:false}} : {})};
}

export async function openDatabase() {
  const config = liveConnection() || await localConnection();
  const pool = new pg.Pool({...config, options:'-c timezone=Asia/Kolkata'});
  pool.on('error', error => console.error('PostgreSQL connection lost', error.code));
  try {
    await transaction(pool, async db => {
      await db.query('select pg_advisory_xact_lock(55432)');
      const {rows:[{installed}]} = await db.query("select to_regclass('public.clinics') is not null installed");
      if (installed) return;
      for (const name of ['standalone','schema','panel']) {
        await db.query(readFileSync(new URL('./'+name+'.sql',import.meta.url),'utf8'));
      }
      await seed(db);
    });
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export function addClinic(pool, data) {
  return transaction(pool, db => createClinic(db, data, sample.prices));
}

export function saveAction(pool, id, {revision,action,data,role}) {
  if (!Number.isInteger(revision) || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw new PanelError('Invalid form submission.');
  }
  return transaction(pool, async db => {
    const locked = await db.query('update clinics set revision=revision+1 where id=$1 and revision=$2 and is_active',[id,revision]);
    if (!locked.rowCount) throw new PanelError('Another window changed this clinic. Reload before editing again.',409);
    const result = await change(db, id, action, data);
    const actor = ['reg','req'].includes(action) || (action === 'msg' && data.side === 'pt')
      ? 'Patient' : role === 'desk' ? 'Front desk' : 'Doctor';
    const description = {
      addpt:'Added patient '+data.name, ptedit:'Updated patient '+data.name, import:'Imported patients',
      reg:'Registered patient '+data.name, inv:'Created invoice '+result, pay:'Recorded payment for '+data.inv,
      claim:'Created claim '+result, cst:'Updated claim '+data.id, po:'Placed '+result, post:'Updated '+data.id,
      popay:'Paid '+data.id, bc:'Saved demo broadcast',set:'Updated clinic details',rzp:'Updated demo payment settings'
    }[action];
    if (description) await db.query('insert into activity_log(clinic_id,actor,action) values ($1,$2,$3)',[id,actor,description]);
    return {result, state:await readClinic(db,id)};
  });
}
