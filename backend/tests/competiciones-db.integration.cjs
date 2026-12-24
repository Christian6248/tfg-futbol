const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table public.partido (id_partido integer primary key, id_equipo_local integer, id_equipo_visitante integer);
      create table public.participacion (id_participacion integer primary key, id_jugador integer, id_equipo integer, id_partido integer);
      create table public.evento_partido (id_partido integer, tipo_evento text);
      create table public.votacion_jugador (id_participacion integer);
      grant all on public.partido to service_role;
      insert into public.partido (id_partido) values (123);`);
    const ruta = path.resolve(__dirname, '../../supabase/migrations/20261223233127_competiciones_y_temporadas.sql');
    await db.exec(fs.readFileSync(ruta, 'utf8'));
    const catalogo = require('../config/catalogoCompeticiones.json');
    const filas = (await db.query('select * from public.competicion order by id_competicion')).rows;
    assert.deepEqual(filas, [...catalogo].sort((a, b) => a.id_competicion - b.id_competicion));
    assert.equal((await db.query('select id_competicion from partido where id_partido=123')).rows[0].id_competicion, null);
    await db.exec('set role anon');
    assert.equal((await db.query('select count(*)::int as n from competicion')).rows[0].n, catalogo.length);
    await assert.rejects(db.exec('insert into competicion_temporada values (140,2022,null,null,null,null)'));
    await db.exec('reset role; set role service_role');
    await db.exec('insert into competicion_temporada (id_competicion,temporada) values (140,2022),(2,2024)');
    await db.exec("update partido set id_competicion=140,temporada=2022,ronda='Regular Season - 1' where id_partido=123");
    await assert.rejects(db.exec('update partido set temporada=2024 where id_partido=123'));
    await assert.rejects(db.exec('update partido set id_competicion=null where id_partido=123'));
    console.log('Correcto. Catálogo, integridad, conservación y permisos comprobados en PostgreSQL local.');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
