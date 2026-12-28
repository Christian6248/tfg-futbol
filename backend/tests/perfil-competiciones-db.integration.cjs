const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema futvote_privado;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth, futvote_privado to authenticated;
      create table competicion(id_competicion int primary key,nombre text,pais text,categoria text);
      create table competicion_temporada(id_competicion int,temporada int);
      create table equipo(id_equipo int primary key,nombre text,logo_url text);
      create table partido(id_partido int primary key,fecha timestamp,estado int,ronda text,jornada int,
        goles_local int,goles_visitante int,penaltis_local int,penaltis_visitante int,id_equipo_local int,
        id_equipo_visitante int,id_competicion int,temporada int);
      create table participacion(id_participacion int primary key,id_partido int);
      create table votacion_partido(id_usuario uuid,id_partido int,nota_partido int);
      create table votacion_jugador(id_usuario uuid,id_participacion int,nota int);
      create table futvote_privado.puntos_recompensa(usuario uuid,partido int,puntos int);
      create table futvote_privado.personalizacion(usuario uuid primary key,tema text,campo text,adorno text);
      create table futvote_privado.grupo(id uuid, nombre text);
      create table futvote_privado.miembro(grupo uuid,usuario uuid);
      create table futvote_privado.reto(id uuid,grupo uuid,partido int,inicio timestamptz,resuelto_en timestamptz,objetivo numeric);
      create table futvote_privado.pronostico(reto uuid,usuario uuid,valor numeric,puntos int);
      grant select on all tables in schema public to anon,authenticated;
      grant select on all tables in schema futvote_privado to authenticated;
      insert into competicion values (140,'LaLiga','España','liga');
      insert into competicion_temporada values (140,2024);
      insert into equipo values (1,'A',null),(2,'B',null);
      insert into partido values
        (1,'2024-01-01',2,'Regular Season - 1',1,2,1,null,null,1,2,140,2024),
        (2,'2024-02-01',2,'Regular Season - 2',2,1,1,null,null,2,1,140,2024);
      insert into participacion values (1,1),(2,2);
      insert into votacion_partido values
        ('11111111-1111-4111-8111-111111111111',1,10),('11111111-1111-4111-8111-111111111111',2,10),
        ('22222222-2222-4222-8222-222222222222',1,9),('22222222-2222-4222-8222-222222222222',2,5);
      insert into votacion_jugador values
        ('11111111-1111-4111-8111-111111111111',1,7),('11111111-1111-4111-8111-111111111111',2,9);
      insert into futvote_privado.puntos_recompensa values ('11111111-1111-4111-8111-111111111111',1,300);
      insert into futvote_privado.grupo values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Grupo');
      insert into futvote_privado.miembro values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111');
      insert into futvote_privado.reto values
        ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1,now()+interval '1 day',null,null),
        ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',2,now()+interval '2 days',null,null);
    `);
    const sql = fs.readFileSync(path.resolve(__dirname,'../../supabase/migrations/20261228003029_perfil_y_fichas_competicion.sql'),'utf8');
    await db.exec(sql);
    await db.exec(fs.readFileSync(path.resolve(__dirname,'../../supabase/migrations/20261228003526_ordenar_panel_retos.sql'),'utf8'));
    await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false)");
    const consultar = async q => (await db.query(q)).rows[0].r;
    const top = await consultar("select top_partidos_perfil_v2('11111111-1111-4111-8111-111111111111') r");
    assert.deepEqual(top.map(p => p.id),[2,1]);
    assert.equal(top[0].mediaJugadores,9);
    const ficha = await consultar('select ficha_competicion_v1(140,2024) r');
    assert.equal(ficha.partidos.length,2); assert.equal(ficha.partidos[0].nota,9.5);
    assert.equal(await consultar('select ficha_competicion_v1(140,2023) r'),null);
    const panel = await consultar('select panel_retos_v1() r');
    assert.equal(panel[0].estado,'pendiente'); assert.equal(panel[0].id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await consultar(`select futvote_privado.personalizacion_v1('guardar','{"tema":"estadio","campo":"automatico","adorno":"ninguno"}') r`);
    await assert.rejects(consultar(`select futvote_privado.personalizacion_v1('guardar','{"tema":"retro","campo":"automatico","adorno":"ninguno"}') r`));
    await db.exec("select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false)");
    assert.deepEqual(await consultar('select panel_retos_v1() r'),[]);
    await db.exec('reset role; set role anon');
    await assert.rejects(consultar('select panel_retos_v1() r'));
    assert.equal((await consultar('select ficha_competicion_v1(140,2024) r')).nombre,'LaLiga');
    console.log('Correcto. Desempates, temporadas, retos y permisos comprobados.');
  } finally { await db.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
