const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated;
      create table usuario(id_usuario uuid primary key,id_equipo_favorito int);
      create table equipo(id_equipo int primary key,nombre text,logo_url text);
      create table jugador(id_jugador int primary key,nombre text,posicion text);
      create table arbitro(id_arbitro int primary key,nombre text);
      create table partido(id_partido int primary key,id_equipo_local int,id_equipo_visitante int,id_arbitro int,
        id_competicion int,temporada int,jornada int,ronda text,fecha timestamp,goles_local int,goles_visitante int);
      create table participacion(id_participacion int primary key,id_partido int,id_jugador int,id_equipo int,posicion_campo text);
      create table votacion_jugador(id_usuario uuid,id_participacion int,nota int);
      create table votacion_partido(id_usuario uuid,id_partido int,nota_partido int,nota_arbitro int);
      create table resumen_votos_jugador(id_participacion int,suma_notas bigint,total_votos bigint);
      create table resumen_votos_partido(id_partido int,suma_partido bigint,votos_partido bigint,suma_arbitro bigint,votos_arbitro bigint);
      grant select on all tables in schema public to authenticated, anon;
      insert into usuario values ('11111111-1111-4111-8111-111111111111',1);
      insert into equipo values (1,'Club A','a'),(2,'Club B','b');
      insert into jugador values (1,'Delantero','F'),(2,'Medio','M');
      insert into partido values (1,1,2,null,140,2025,1,'R1','2025-01-01',2,1);
      insert into participacion values (1,1,1,1,'M'),(2,1,2,2,'F');
      insert into votacion_jugador values ('11111111-1111-4111-8111-111111111111',1,9),('11111111-1111-4111-8111-111111111111',2,7);
      insert into votacion_partido values ('11111111-1111-4111-8111-111111111111',1,8,7);
      insert into resumen_votos_jugador values (1,27,3),(2,21,3);
    `);
    const anterior = path.resolve(__dirname, '../../supabase/migrations/20261226220608_rankings_y_medias_publicas.sql');
    await db.exec(fs.readFileSync(anterior, 'utf8'));
    const ruta = path.resolve(__dirname, '../../supabase/migrations/20261226232301_posiciones_y_resumen_publico.sql');
    await db.exec(fs.readFileSync(ruta, 'utf8'));
    await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);");
    const perfil = (await db.query("select resumen_perfil_publico_v1('11111111-1111-4111-8111-111111111111') as r")).rows[0].r;
    assert.deepEqual([perfil.partidos,perfil.jugadores,perfil.arbitros,perfil.favoritos,perfil.resto], [1,2,1,1,1]);
    assert.deepEqual([perfil.mediaFavorito,perfil.mediaResto,perfil.topJugadores[0].nombre], [9,7,'Delantero']);
    const ranking = (await db.query("select ranking_comunidad_v1('jugadores',140,2025,'Attacker',null) as r")).rows[0].r;
    assert.equal(ranking.datos[0].posicion, 'Delantero');
    await db.exec('reset role; set role anon;');
    await assert.rejects(db.query("select resumen_perfil_publico_v1('11111111-1111-4111-8111-111111111111')"));
    console.log('Correcto. Posición habitual, resumen y permisos comprobados en PostgreSQL local.');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
