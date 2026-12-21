import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

const home = fileURLToPath(new URL('../.local/', import.meta.url));
const data = join(home, 'postgres');
const host = '127.0.0.1';
const portFile = join(home, 'postgres-port.txt');
const port = existsSync(portFile) ? Number(readFileSync(portFile,'utf8').trim()) : 55432;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Set .local/postgres-port.txt to a port number between 1 and 65535.');
}
const database = 'smile_care';
const user = 'smile_app';

function pgBin() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  if (process.platform !== 'win32') return '';
  const base = join(process.env.ProgramFiles, 'PostgreSQL');
  if (existsSync(base)) {
    const version = readdirSync(base).filter(v => /^\d+$/.test(v)).sort((a,b) => b-a)[0];
    if (version) return join(base, version, 'bin');
  }
  return '';
}

function run(program, args, options = {}) {
  const result = spawnSync(join(pgBin(), program), args, { windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr?.toString() || program + ' failed');
  return result.stdout?.toString();
}

function passwordFile(role) {
  const path = join(home, role + '.txt');
  if (!existsSync(path)) {
    if (existsSync(join(data, 'PG_VERSION'))) throw new Error('Missing local credentials for ' + role);
    writeFileSync(path, randomBytes(32).toString('hex'), {flag: 'wx', mode: 0o600});
  }
  return path;
}

// Keep this app separate from the system PostgreSQL service and its users.
export async function localConnection() {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const admin = passwordFile('smile_admin');
  const password = readFileSync(passwordFile(user), 'utf8').trim();
  if (!existsSync(join(data, 'PG_VERSION'))) {
    console.log('Creating the local PostgreSQL cluster…');
    run('initdb', ['-D', data, '-U', 'smile_admin', '--pwfile', admin,
      '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C']);
  }
  const config = { host, port, user, password, database, connectionTimeoutMillis: 5000 };
  const adminConfig = { ...config, database: 'postgres', user: 'smile_admin',
    password: readFileSync(admin, 'utf8').trim() };
  let client = new pg.Client(adminConfig);
  try {
    await client.connect();
  } catch (error) {
    if (error.code !== 'ECONNREFUSED') throw error;
    // The long-running postmaster must not inherit a pipe from spawnSync.
    run('pg_ctl', ['-D', data, '-l', join(home, 'postgres.log'), '-o', '-p ' + port + ' -h ' + host, '-w', 'start'],
      {stdio: 'ignore'});
    client = new pg.Client(adminConfig);
    await client.connect();
  }
  try {
    // A copied project may have the same credentials as the original installation.
    const { rows: [{ data_directory }] } = await client.query('SHOW data_directory');
    if (relative(data, data_directory)) {
      throw new Error('Port ' + port + ' belongs to a different PostgreSQL folder. Set a free port in .local/postgres-port.txt.');
    }
    if (!(await client.query("SELECT 1 FROM pg_roles WHERE rolname='smile_app'")).rowCount) {
      await client.query('CREATE ROLE smile_app LOGIN PASSWORD ' + pg.escapeLiteral(password));
    }
    if (!(await client.query('SELECT 1 FROM pg_database WHERE datname=$1', [database])).rowCount) {
      await client.query('CREATE DATABASE smile_care OWNER smile_app');
    }
  } finally {
    await client.end();
  }
  return config;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'stop') {
    run('pg_ctl', ['-D', data, '-w', 'stop']);
    console.log('Stopped the Smile Care database.');
  } else {
    const config = await localConnection();
    console.log('Local PostgreSQL ready on ' + host + ':' + port + '/' + database);
    if (process.argv[2] === 'backup') {
      const path = join(home, 'smile-care-' + Date.now() + '.backup');
      run('pg_dump', ['-h', host, '-p', String(port), '-U', user, '-Fc', '-f', path, database],
        {env: {...process.env, PGPASSWORD: config.password}});
      console.log('Saved ' + path);
    }
  }
}
