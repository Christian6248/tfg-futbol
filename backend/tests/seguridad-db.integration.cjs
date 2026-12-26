const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

// Esquema mínimo que reproduce las tablas y los roles usados por la migración.
const esquema = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  create table public.equipo (id_equipo integer primary key, nombre text, logo_url text);
  create table public.jugador (id_jugador integer primary key, nombre text, posicion text);
  create table public.arbitro (id_arbitro integer primary key, nombre text);
  create table public.partido (id_partido integer primary key, id_equipo_local integer,
    id_equipo_visitante integer, jornada integer, fecha timestamp, goles_local integer, goles_visitante integer);
  create table public.participacion (id_participacion integer primary key, id_partido integer,
    id_jugador integer, id_equipo integer, titular boolean, posicion_campo text, grid text);
  create table public.evento_partido (id_evento uuid primary key default gen_random_uuid());
  create table public.usuario (id_usuario uuid primary key, email text not null,
    nickname text not null, id_equipo_favorito integer references public.equipo);
  create table public.votacion_jugador (id_voto uuid primary key default gen_random_uuid(),
    id_usuario uuid references public.usuario, id_participacion integer references public.participacion,
    nota smallint, updated_at timestamptz, unique (id_usuario, id_participacion));
  create table public.votacion_partido (id_voto_partido uuid primary key default gen_random_uuid(),
    id_usuario uuid references public.usuario, id_partido integer references public.partido,
    nota_partido smallint, nota_arbitro smallint, updated_at timestamptz, unique (id_usuario, id_partido));
  create table public.seguimiento (id_seguidor uuid references public.usuario,
    id_seguido uuid references public.usuario, created_at timestamptz not null default now(), primary key (id_seguidor, id_seguido),
    check (id_seguidor <> id_seguido));
  create view public.vista_top_equipos as select id_usuario from public.votacion_jugador;
  create view public.vista_top_jugadores as select id_usuario from public.votacion_jugador;
  grant all on all tables in schema public to public, anon, authenticated, service_role;
  insert into public.equipo values (1, 'Equipo');
  insert into public.jugador values (1, 'Jugador', 'G');
  insert into public.partido values (1, 1, 1, 1, '2023-01-01', 1, 0);
  insert into public.participacion values (1, 1, 1, 1, true, 'G', '1:1');
  insert into public.usuario values
    ('11111111-1111-4111-8111-111111111111', 'a@example.test', 'Ana', 1),
    ('22222222-2222-4222-8222-222222222222', 'b@example.test', 'Bea', null);
`;

async function comprobar() {
  const db = new PGlite();
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';
  const c = '33333333-3333-4333-8333-333333333333';
  const denegado = async sql => assert.rejects(() => db.exec(sql), /permission denied|row-level security/i);
  try {
    await db.exec(esquema);
    const social = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261216210226_perfiles_y_actividad_social.sql'), 'utf8');
    await db.exec(social);
    const migracion = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261224102937_proteger_accesos.sql'), 'utf8');
    await db.exec(migracion);
    await db.exec('set role anon');
    assert.equal((await db.query('select public.seguridad_accesos_version() as version')).rows[0].version, 1);
    assert.equal((await db.query('select nombre from public.equipo')).rows[0].nombre, 'Equipo');
    await db.exec('select id_partido, nota_partido from public.votacion_partido');
    await denegado('insert into public.equipo values (2, \'Otro\')');
    await denegado('select email from public.usuario');
    await denegado('select id_usuario from public.votacion_jugador');
    await denegado('select * from public.vista_top_equipos');
    await denegado('select * from public.vista_top_jugadores');
    await denegado("insert into public.votacion_jugador (id_usuario,id_participacion,nota) values ('" + a + "',1,8)");

    await db.exec('reset role; set role authenticated;');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [a]);
    assert.equal((await db.query('select nickname from public.usuario')).rows.length, 2);
    await denegado('select email from public.usuario');
    await denegado('select * from public.vista_top_equipos');
    await denegado('select * from public.vista_top_jugadores');
    await denegado('update public.equipo set nombre = \'Otro\'');
    await denegado("insert into public.votacion_jugador (id_usuario,id_participacion,nota) values ('" + b + "',1,8)");
    await denegado("insert into public.votacion_jugador (id_usuario,id_participacion,nota) values ('" + a + "',1,11)");
    await db.exec("insert into public.votacion_jugador (id_usuario,id_participacion,nota) values ('" + a + "',1,8)");
    await denegado("update public.votacion_jugador set id_usuario='" + b + "' where id_usuario='" + a + "'");
    await db.exec("insert into public.votacion_jugador (id_usuario,id_participacion,nota) values ('" + a + "',1,9) on conflict (id_usuario,id_participacion) do update set nota=excluded.nota,id_usuario=excluded.id_usuario,id_participacion=excluded.id_participacion");
    await db.exec("insert into public.votacion_partido (id_usuario,id_partido,nota_partido) values ('" + a + "',1,8)");
    await db.exec("insert into public.seguimiento values ('" + a + "','" + b + "')");
    await denegado("insert into public.seguimiento values ('" + b + "','" + a + "')");
    assert.equal((await db.query("update public.usuario set nickname='Ana nueva' where id_usuario=$1 returning id_usuario", [a])).rows.length, 1);
    await denegado("update public.usuario set nickname='   ' where id_usuario='" + a + "'");
    assert.equal((await db.query("update public.usuario set nickname='Intruso' where id_usuario=$1 returning id_usuario", [b])).rows.length, 0);

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [b]);
    assert.equal((await db.query('update public.votacion_jugador set nota=1 returning id_voto')).rows.length, 0);
    assert.equal((await db.query('delete from public.votacion_partido returning id_voto_partido')).rows.length, 0);
    assert.equal((await db.query('select * from public.seguimiento')).rows.length, 0);
    await db.exec("insert into public.votacion_partido (id_usuario,id_partido,nota_partido) values ('" + b + "',1,7)");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [a]);
    const feed = (await db.query('select public.actividad_social_v2(null,true,20,0) as datos')).rows[0].datos;
    assert.equal(feed.length, 1);
    assert.equal(feed[0].id_usuario, b);
    assert.equal(feed[0].nota_partido, 7);
    assert.equal(Object.hasOwn(feed[0], 'email'), false);
    const detalle = (await db.query('select public.detalle_actividad_social_v2($1) as datos', [feed[0].id])).rows[0].datos;
    assert.equal(detalle.nota_partido, 7);

    await db.exec('reset role');
    await db.query('insert into auth.users values ($1,$2,$3)', [c, 'c@example.test', { nickname: 'Cris', id_equipo_favorito: 1 }]);
    const perfil = (await db.query('select nickname,id_equipo_favorito from public.usuario where id_usuario=$1', [c])).rows[0];
    assert.deepEqual(perfil, { nickname: 'Cris', id_equipo_favorito: 1 });
    await db.exec('set role service_role; insert into public.equipo values (2, \'Importado\'); reset role;');
    console.log('Correcto. Políticas, privacidad, registro y sincronización comprobados en PostgreSQL local.');
  } finally {
    await db.close();
  }
}

async function comprobarMvp() {
  const db = new PGlite();
  try {
    await db.exec(esquema);
    await db.exec(fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261216210226_perfiles_y_actividad_social.sql'), 'utf8'));
    await db.exec(`alter table public.votacion_partido add column id_participacion_mvp integer;
      insert into public.equipo values (2, 'Otro equipo');
      insert into public.participacion values (2, 1, 1, 2, true, 'G', '1:2');`);
    await db.exec(fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261224102937_proteger_accesos.sql'), 'utf8'));
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", ['11111111-1111-4111-8111-111111111111']);
    await assert.rejects(() => db.exec(`insert into public.votacion_partido
      (id_usuario,id_partido,id_participacion_mvp) values ('11111111-1111-4111-8111-111111111111',1,2)`), /MVP debe pertenecer/);
    await db.exec(`insert into public.votacion_partido (id_usuario,id_partido,id_participacion_mvp)
      values ('11111111-1111-4111-8111-111111111111',1,1)`);
    await assert.rejects(() => db.exec('update public.votacion_partido set id_participacion_mvp=2'), /MVP debe pertenecer/);
  } finally {
    await db.close();
  }
}

async function comprobarIndices() {
  const db = new PGlite();
  try {
    await db.exec(`create table public.evento_partido (id_jugador integer);
      create table public.partido (id_arbitro integer);
      create table public.seguimiento (id_seguido uuid);
      create table public.usuario (id_equipo_favorito integer);`);
    const migracion = fs.readFileSync(path.resolve(__dirname, '../../supabase/migrations/20261224122737_indices_claves_foraneas.sql'), 'utf8');
    await db.exec(migracion);
    await db.exec(migracion);
    const indices = await db.query(`select indexname from pg_indexes where schemaname = 'public' order by indexname`);
    assert.deepEqual(indices.rows.map(fila => fila.indexname), [
      'evento_partido_id_jugador_idx', 'partido_id_arbitro_idx',
      'seguimiento_id_seguido_idx', 'usuario_id_equipo_favorito_idx'
    ]);
    console.log('Correcto. Los cuatro índices se crean y la migración admite repetición.');
  } finally {
    await db.close();
  }
}

comprobar().then(comprobarMvp).then(comprobarIndices).catch(error => { console.error(error); process.exitCode = 1; });
