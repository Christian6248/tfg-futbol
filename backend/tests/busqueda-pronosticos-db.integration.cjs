const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const carpeta = path.resolve(__dirname, '../../supabase/migrations');
const leer = nombre => {
  const archivo = fs.readdirSync(carpeta).find(f => f.endsWith('_' + nombre + '.sql'));
  if (!archivo) throw new Error('Migración no encontrada ' + nombre);
  return fs.readFileSync(path.join(carpeta, archivo), 'utf8');
};

test('búsqueda, grupos, cierre histórico y comparación de criterios', async () => {
  const db = new PGlite();
  const consulta = async (sql, params = []) => (await db.query(sql, params)).rows;
  const accion = async (nombre, datos = {}) => (await consulta(
    'select public.pronosticos_v1($1, $2::jsonb) as dato', [nombre, JSON.stringify(datos)]))[0].dato;
  const usuario = async id => db.exec("select set_config('request.jwt.claim.sub', '" + id + "', false)");
  const a = '00000000-0000-0000-0000-000000000001';
  const b = '00000000-0000-0000-0000-000000000002';
  const c = '00000000-0000-0000-0000-000000000003';
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create table usuario(id_usuario uuid primary key, nickname text, id_equipo_favorito integer);
      create table equipo(id_equipo integer primary key, nombre text, logo_url text, pais text);
      create table competicion(id_competicion integer primary key, nombre text, pais text, categoria text);
      create table jugador(id_jugador integer primary key, nombre text, posicion text);
      create table partido(id_partido integer primary key, fecha timestamp, estado integer, estado_proveedor text,
        id_competicion integer, id_equipo_local integer, id_equipo_visitante integer);
      create table participacion(id_participacion integer primary key, id_jugador integer,
        id_equipo integer, id_partido integer);
      create table votacion_partido(id_usuario uuid, id_partido integer, nota_partido smallint,
        nota_arbitro smallint, primary key(id_usuario,id_partido));
      create table votacion_jugador(id_usuario uuid, id_participacion integer, nota smallint,
        primary key(id_usuario,id_participacion));
      create table seguimiento(id_seguidor uuid, id_seguido uuid);
    `);
    await db.exec(leer('buscador_fichas_y_pronosticos'));
    // PGlite no incluye pg_cron. El planificador se verifica en Supabase.
    await db.exec(leer('grupos_pronosticos_y_criterios').split('-- El cierre se ejecuta')[0]);
    const mantenimiento = leer('mantenimiento_historial_y_perfiles');
    await db.exec(mantenimiento.replace(/^select cron\.schedule\(.*$/gm, ''));
    await db.exec(leer('distinguir_clubes_y_selecciones'));
    await db.exec(leer('gestion_grupos_e_invitaciones'));
    await db.exec(leer('buscar_invitables_por_seguimiento'));
    await db.exec(leer('recompensas_y_personalizacion'));
    await db.exec(leer('preferencias_competiciones'));
    await db.exec(leer('seleccion_y_limite_semanal_retos'));
    await db.exec(`
      insert into usuario(id_usuario,nickname) values ('${a}','Ana'),('${b}','Bea'),('${c}','Cris');
      insert into equipo values (1,'Madrid',null,'España'),(2,'Arsenal',null,'Inglaterra'),(3,'Brasil',null,'Brasil');
      insert into competicion values (10,'Liga','España','liga'),(20,'Premier','Inglaterra','liga'),(30,'Mundial','Internacional','selecciones');
      insert into jugador values (11,'Rodrygo','F'),(12,'Jugador','D');
      update jugador set nacionalidad = 'Brasil' where id_jugador = 11;
      insert into partido(id_partido,fecha,estado,id_competicion,id_equipo_local,id_equipo_visitante)
        values (1,now() at time zone 'UTC' + interval '2 days',0,10,1,2),
          (2,now() at time zone 'UTC' - interval '2 days',1,20,2,1),
          (3,now() at time zone 'UTC' - interval '1 day',1,30,3,2);
      insert into participacion values (101,11,1,2),(102,12,2,2),(103,11,3,3);
    `);
    assert.equal((await consulta("select * from buscar_equipos_v2('', 'España', 10)")).length, 1);
    const jugadores = await consulta("select * from buscar_jugadores_v2('', 'Brasil', 20, 1)");
    assert.equal(jugadores[0].equipo, 'Madrid');
    assert.equal((await consulta("select * from buscar_jugadores_v2('', 'Brasil', 30)"))[0].equipo, 'Madrid');
    assert.equal((await consulta("select * from buscar_jugadores_v2('', 'Brasil', null, 2)")).length, 0);
    assert.equal((await consulta("select * from partidos_para_retos_v1('Madrid')")).length, 1);
    assert.equal((await consulta("select * from partidos_para_retos_v1('no existe')")).length, 0);
    assert.equal((await consulta("select has_function_privilege('anon','public.pronosticos_v1(text,jsonb)','execute') as permiso"))[0].permiso, false);
    await usuario(a);
    await db.exec(`insert into seguimiento values ('${a}','${b}'),('${c}','${a}'),('${b}','${a}')`);
    const red = async (relacion, texto = '', offset = 0, grupo = null) => (await consulta(
      'select buscar_invitables_v1($1,$2::uuid,$3,$4) as dato', [texto, grupo, relacion, offset]))[0].dato;
    assert.deepEqual((await red('siguiendo')).personas.map(p => p.nombre), ['Bea']);
    assert.deepEqual((await red('seguidores')).personas.map(p => p.nombre), ['Bea', 'Cris']);
    assert.deepEqual((await red('mutuos')).personas.map(p => p.nombre), ['Bea']);
    assert.equal((await red('mutuos')).personas[0].seguidor, true);
    assert.equal((await red('comunidad', 'Cris')).personas[0].siguiendo, false);
    assert.equal((await red('comunidad', '')).personas.length, 0);
    await assert.rejects(() => red('siguiendo', '', 0, '00000000-0000-0000-0000-000000000099'), /Solo quien/);
    await db.exec(`insert into usuario(id_usuario,nickname)
      select md5('persona' || n)::uuid, 'Persona ' || lpad(n::text, 2, '0') from generate_series(1,25) n;
      insert into seguimiento select '${a}'::uuid, md5('persona' || n)::uuid from generate_series(1,25) n;`);
    assert.equal((await red('siguiendo')).personas.length, 20);
    assert.equal((await red('siguiendo')).hayMas, true);
    assert.equal((await red('siguiendo', '', 20)).personas.length, 6);
    const grupo = (await accion('crear', { nombre: 'Amigos' })).id;
    await accion('invitar', { grupo, nombre: 'Bea' });
    await accion('crear_reto', { grupo, partido: 1 });
    const reto = (await accion('detalle', { grupo })).retos[0].id;
    await db.exec("update partido set fecha = fecha + interval '1 hour' where id_partido = 1");
    const inicioReprogramado = (await consulta('select inicio from futvote_privado.reto where id = $1', [reto]))[0].inicio;
    assert.equal(new Date(inicioReprogramado).getTime() > Date.now(), true);
    await accion('pronosticar', { grupo, reto, valor: 7.5 });
    await usuario(c);
    await assert.rejects(() => accion('detalle', { grupo }), /No perteneces/);
    await usuario(b);
    await accion('responder', { grupo, aceptar: true });
    assert.equal((await accion('detalle', { grupo })).retos[0].pronosticos.length, 0);
    await accion('pronosticar', { grupo, reto, valor: 7 });
    await usuario(a);
    const segundoGrupo = (await accion('crear', { nombre: 'Otro grupo' })).id;
    await accion('crear_reto', { grupo: segundoGrupo, partido: 1 });
    const segundoReto = (await accion('detalle', { grupo: segundoGrupo })).retos[0].id;
    await accion('pronosticar', { grupo: segundoGrupo, reto: segundoReto, valor: 2 });
    await usuario(b);
    await db.exec(`
      insert into votacion_partido values ('${a}',1,7,8),('${b}',1,8,6);
      insert into votacion_jugador values ('${a}',101,9),('${b}',101,6);
    `);
    const comparacion = (await consulta('select comparar_criterios_v1($1) as dato', [a]))[0].dato;
    assert.equal(comparacion.cantidad, 3);
    assert.equal(comparacion.suma, 6);
    assert.equal(comparacion.media, 2);
    await db.exec(`
      update futvote_privado.reto set inicio = now() - interval '25 hours';
      update futvote_privado.historial_nota set instante = now() - interval '2 hours';
      update votacion_partido set nota_partido = 10 where id_usuario = '${a}' and id_partido = 1;
    `);
    await assert.rejects(() => accion('pronosticar', { grupo, reto, valor: 9 }), /plazo/);
    const cerrado = (await accion('detalle', { grupo })).retos[0];
    assert.equal(cerrado.objetivo, 7.5);
    assert.equal(cerrado.votos, 2);
    assert.equal(cerrado.pronosticos.find(p => p.usuario === a).ganador, true);
    assert.equal(cerrado.pronosticos.find(p => p.usuario === a).puntos, 100);
    assert.equal(cerrado.pronosticos.find(p => p.usuario === b).puntos, 90);
    await usuario(a);
    const personalizar = async (accion, preferencias = {}) => (await consulta(
      'select personalizacion_v1($1,$2::jsonb) as dato', [accion, JSON.stringify(preferencias)]))[0].dato;
    assert.equal((await personalizar('obtener')).puntos, 100);
    await assert.rejects(() => personalizar('guardar', { tema: 'matrix', campo: 'automatico', adorno: 'ninguno' }), /bloqueada/);
    await db.exec(`insert into futvote_privado.puntos_recompensa
      select '${a}'::uuid, n, 100 from generate_series(90,98) n`);
    const elegida = { tema: 'matrix', campo: 'carbon', adorno: 'flores' };
    assert.deepEqual((await personalizar('guardar', elegida)).preferencias, elegida);
    await usuario(b);
    assert.equal((await personalizar('obtener')).puntos, 90);
    await usuario(a);
    await usuario(c);
    await assert.rejects(() => consulta('select comparar_criterios_v1($1)', [a]), /seguimiento mutuo/);
    const gestion = async (nombre, datos = {}) => (await consulta(
      'select grupos_v2($1,$2::jsonb) as dato', [nombre, JSON.stringify(datos)]))[0].dato;
    await usuario(a);
    const nuevo = (await gestion('crear', { nombre: 'Porra', usuarios: [b] })).id;
    await gestion('crear_reto', { grupo: nuevo, partido: 1 });
    await assert.rejects(() => gestion('crear_reto', { grupo: nuevo, partido: 1 }), /ya tiene un reto/);
    assert.equal((await gestion('detalle', { grupo: nuevo })).pendientes[0].id, b);
    assert.equal((await gestion('buscar', { grupo: nuevo, texto: 'Bea' }))[0].estado, 'pendiente');
    await gestion('enlace_crear', { grupo: nuevo });
    const token = (await gestion('detalle', { grupo: nuevo })).enlace.token;
    await usuario(b);
    await assert.rejects(() => gestion('detalle', { grupo: nuevo }), /No perteneces/);
    await gestion('responder', { grupo: nuevo, aceptar: true });
    assert.equal((await gestion('detalle', { grupo: nuevo })).enlace, null);
    await assert.rejects(() => gestion('expulsar', { grupo: nuevo, usuario: a }), /Solo quien/);
    await usuario(c);
    assert.equal((await gestion('enlace_ver', { token })).nombre, 'Porra');
    await gestion('enlace_unirse', { token });
    await usuario(a);
    await gestion('expulsar', { grupo: nuevo, usuario: c });
    await usuario(c);
    await assert.rejects(() => gestion('enlace_ver', { token }), /Enlace no válido/);
    await usuario(a);
    await gestion('transferir', { grupo: nuevo, usuario: b });
    await gestion('salir', { grupo: nuevo });
    await usuario(b);
    assert.equal((await gestion('detalle', { grupo: nuevo })).creador, b);
    await gestion('eliminar', { grupo: nuevo, confirmacion: 'Porra' });
    assert.equal((await gestion('listar')).grupos.some(g => g.id === nuevo), false);

    await usuario(a);
    const grupoSugerencias = (await gestion('crear', { nombre: 'Sugerencias', usuarios: [b] })).id;
    await usuario(b);
    await gestion('responder', { grupo: grupoSugerencias, aceptar: true });
    await db.exec(`insert into usuario_competicion_seguida values
      ('${a}',10,1),('${a}',20,2),('${b}',10,1),('${b}',30,2);
      insert into partido(id_partido,fecha,estado,id_competicion,id_equipo_local,id_equipo_visitante) values
      (4,now() at time zone 'UTC' + interval '3 days',0,20,1,2),
      (5,now() at time zone 'UTC' + interval '4 days',0,30,3,2),
      (6,now() at time zone 'UTC' + interval '5 days',0,20,2,1);`);
    const opciones = async (g, texto = '', modo = 'sugeridos', offset = 0, fecha = null) => (await consulta(
      'select opciones_retos_v2($1,$2,$3::date,$4,$5) as dato', [g, texto, fecha, modo, offset]))[0].dato;
    await assert.rejects(() => opciones(grupoSugerencias), /Solo quien/);
    await usuario(a);
    const sugeridos = await opciones(grupoSugerencias);
    assert.deepEqual(sugeridos.partidos.map(p => p.motivo), ['compartida','propia','propia','grupo']);
    assert.equal(sugeridos.cupo.restantes, 2);
    assert.equal((await opciones(grupoSugerencias, 'Premier', 'todos')).partidos.length, 2);
    assert.equal((await opciones(grupoSugerencias, 'inexistente', 'todos')).partidos.length, 0);
    await gestion('crear_reto', { grupo: grupoSugerencias, partido: 1 });
    assert.equal((await opciones(grupoSugerencias, '', 'cupo')).cupo.restantes, 1);
    await gestion('crear_reto', { grupo: grupoSugerencias, partido: 4 });
    assert.equal((await opciones(grupoSugerencias, '', 'cupo')).cupo.restantes, 0);
    await assert.rejects(() => gestion('crear_reto', { grupo: grupoSugerencias, partido: 5 }), /dos retos esta semana/);
    await assert.rejects(() => accion('crear_reto', { grupo: grupoSugerencias, partido: 6 }), /dos retos esta semana/);
    await db.exec(`update futvote_privado.reto set creado_en = creado_en - interval '8 days' where grupo = '${grupoSugerencias}'`);
    await gestion('crear_reto', { grupo: grupoSugerencias, partido: 5 });
    await usuario(c);
    const sinPreferencias = (await gestion('crear', { nombre: 'Sin preferencias' })).id;
    assert.equal((await opciones(sinPreferencias)).partidos.every(p => p.motivo === 'general'), true);
    const semana = (await consulta("select futvote_privado.cupo_retos($1,'2027-03-28 12:00Z') as dato", [sinPreferencias]))[0].dato;
    assert.equal(semana.desde, '2027-03-21T23:00:00+00:00');
    assert.equal(semana.hasta, '2027-03-28T22:00:00+00:00');
  } finally { await db.close(); }
});
