const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create table equipo (id_equipo int primary key, nombre text, logo_url text);
      create table jugador (id_jugador int primary key, nombre text, posicion text);
      create table arbitro (id_arbitro int primary key, nombre text);
      create table partido (id_partido int primary key, id_equipo_local int, id_equipo_visitante int,
        id_arbitro int, id_competicion int, temporada int, jornada int, ronda text, fecha timestamp,
        goles_local smallint, goles_visitante smallint);
      create table participacion (id_participacion int primary key, id_partido int, id_jugador int,
        id_equipo int, posicion_campo text);
      create table votacion_jugador (id_participacion int, nota smallint);
      create table votacion_partido (id_partido int, nota_partido smallint, nota_arbitro smallint);
      insert into equipo values (1,'Real','r'),(2,'Barça','b');
      insert into jugador values (1,'Portero','Goalkeeper'),(2,'Delantero','Attacker');
      insert into arbitro values (1,'Árbitro');
      insert into partido values (1,1,2,1,140,2025,1,'R1','2025-01-01',2,1),
        (2,1,2,1,140,2024,2,'R2','2024-01-01',0,0), (3,1,2,1,null,null,null,null,null,null,null);
      insert into participacion values (1,1,1,1,'G'),(2,1,2,2,'F'),(3,2,1,1,'G');
      insert into votacion_jugador values (1,8),(1,9),(1,10),(2,10),(2,10),(3,2);
      insert into votacion_partido values (1,8,7),(1,9,9),(2,2,null),(3,0,0);
      grant select on all tables in schema public to anon, authenticated;
    `);
    const ruta = path.resolve(__dirname, '../../supabase/migrations/20261226220608_rankings_y_medias_publicas.sql');
    await db.exec(fs.readFileSync(ruta, 'utf8'));
    const resumenes = path.resolve(__dirname, '../../supabase/migrations/20261226220937_resumenes_votos_incrementales.sql');
    await db.exec(fs.readFileSync(resumenes, 'utf8'));
    // Supabase concede permisos directos mediante privilegios predeterminados.
    await db.exec('grant execute on function actualizar_resumen_jugador(), actualizar_resumen_partido() to anon, authenticated');
    const permisos = path.resolve(__dirname, '../../supabase/migrations/20261226222246_restringir_disparadores_resumen.sql');
    await db.exec(fs.readFileSync(permisos, 'utf8'));
    const permisosApi = (await db.query("select has_function_privilege('anon','actualizar_resumen_jugador()','execute') as anon, has_function_privilege('authenticated','actualizar_resumen_partido()','execute') as auth")).rows[0];
    assert.deepEqual(permisosApi, { anon: false, auth: false });
    await db.exec('set role anon');
    async function ranking(tipo, competicion = 140, temporada = 2025, posicion = null, equipo = null) {
      return (await db.query('select public.ranking_comunidad_v1($1,$2,$3,$4,$5) as r',
        [tipo, competicion, temporada, posicion, equipo])).rows[0].r;
    }
    const jugadores = await ranking('jugadores');
    assert.deepEqual(jugadores.datos.map(j => [j.id_jugador, j.notaMedia, j.votosEmitidos]), [[1,9,3]]);
    assert.equal(jugadores.datos[0].posicion, 'Portero');
    assert.equal(jugadores.equipos.length, 2);
    assert.equal((await ranking('jugadores', 140, 2025, 'Attacker')).datos.length, 0);
    assert.equal((await ranking('jugadores', 140, 2025, null, 'Barça')).datos.length, 0);
    assert.equal((await ranking('arbitros')).datos[0].notaMedia, 8);
    assert.equal((await ranking('partidos')).datos[0].partido, 'Real vs Barça');
    assert.deepEqual((await ranking('equipos')).datos.map(e => e.votosEmitidos), [2,2]);
    assert.equal((await ranking('partidos', null, null)).datos[0].notaMedia, 0);
    assert.equal((await ranking('partidos', 140, 2023)).datos.length, 0);
    const medias = (await db.query('select * from public.medias_partidos_publicas($1) order by id_partido', [[1,2,3]])).rows;
    assert.deepEqual(medias.map(m => [m.id_partido, Number(m.nota_media), Number(m.total_votos), Number(m.suma_notas)]),
      [[1,8.5,2,17],[2,2,1,2],[3,0,1,0]]);
    await assert.rejects(ranking('desconocido'));
    await assert.rejects(db.exec('update public.resumen_votos_jugador set total_votos = 100'));
    await db.exec('reset role; insert into votacion_jugador values (1,6);');
    let fila = (await db.query('select * from resumen_votos_jugador where id_participacion=1')).rows[0];
    assert.deepEqual([Number(fila.suma_notas), Number(fila.total_votos)], [33,4]);
    await db.exec('update votacion_jugador set nota=4, id_participacion=2 where nota=6;');
    fila = (await db.query('select * from resumen_votos_jugador where id_participacion=2')).rows[0];
    assert.deepEqual([Number(fila.suma_notas), Number(fila.total_votos)], [24,3]);
    await db.exec('delete from votacion_jugador where nota=4;');
    await db.exec('insert into votacion_partido values (2, null, 8); update votacion_partido set nota_partido=10 where nota_arbitro=8;');
    fila = (await db.query('select * from resumen_votos_partido where id_partido=2')).rows[0];
    assert.deepEqual([Number(fila.suma_partido), Number(fila.votos_partido), Number(fila.suma_arbitro), Number(fila.votos_arbitro)], [12,2,8,1]);
    await db.exec('delete from votacion_partido where nota_arbitro=8;');
    fila = (await db.query('select * from resumen_votos_partido where id_partido=2')).rows[0];
    assert.deepEqual([Number(fila.suma_partido), Number(fila.votos_partido), Number(fila.suma_arbitro), Number(fila.votos_arbitro)], [2,1,0,0]);
    console.log('Correcto. Rankings, filtros, medias y permisos comprobados en PostgreSQL local.');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
