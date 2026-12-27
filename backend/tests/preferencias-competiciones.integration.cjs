const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  const uno = '11111111-1111-4111-8111-111111111111';
  const dos = '22222222-2222-4222-8222-222222222222';
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated;
      create table usuario(id_usuario uuid primary key);
      create table competicion(id_competicion integer primary key);
      grant select on competicion to authenticated;
      insert into usuario values ('${uno}'), ('${dos}');
      insert into competicion values (140), (39), (2);
    `);
    const sql = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261227000806_preferencias_competiciones.sql'), 'utf8');
    await db.exec(sql);
    const entrar = async id => db.exec("reset role; set role authenticated; select set_config('request.jwt.claim.sub','" + id + "',false);");
    const leer = async () => (await db.query('select id_competicion from usuario_competicion_seguida order by orden')).rows.map(r => r.id_competicion);
    await entrar(uno);
    await db.query('select guardar_competiciones_seguidas($1::integer[])', [[39, 140]]);
    assert.deepEqual(await leer(), [39, 140]);
    await assert.rejects(db.query('select guardar_competiciones_seguidas($1::integer[])', [[39, 999]]));
    await assert.rejects(db.query('select guardar_competiciones_seguidas($1::integer[])', [[39, 39]]));
    assert.deepEqual(await leer(), [39, 140]);
    await entrar(dos);
    assert.deepEqual(await leer(), []);
    await assert.rejects(db.query('insert into usuario_competicion_seguida values ($1, 2, 1)', [uno]));
    await db.query('select guardar_competiciones_seguidas($1::integer[])', [[2]]);
    await entrar(uno);
    await db.query('select guardar_competiciones_seguidas($1::integer[])', [[140, 39]]);
    assert.deepEqual(await leer(), [140, 39]);
    await db.query('select guardar_competiciones_seguidas($1::integer[])', [[]]);
    assert.deepEqual(await leer(), []);
    await db.exec('reset role; set role anon;');
    await assert.rejects(db.query('select guardar_competiciones_seguidas($1::integer[])', [[39]]));
    console.log('Preferencias, orden y aislamiento entre cuentas comprobados.');
  } finally { await db.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
