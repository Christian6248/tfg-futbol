-- Datos del perfil del jugador, separados de su posición en cada acta.
alter table public.jugador add column if not exists nacionalidad text;
alter table public.jugador add column if not exists foto_url text;

create index if not exists participacion_jugador_reciente_idx
  on public.participacion (id_jugador, id_partido desc);
create index if not exists partido_competicion_local_busqueda_idx
  on public.partido (id_competicion, id_equipo_local);
create index if not exists partido_competicion_visitante_busqueda_idx
  on public.partido (id_competicion, id_equipo_visitante);

create or replace function public.buscar_equipos_v2(
  p_texto text default '', p_pais text default null,
  p_competicion integer default null, p_ultimo integer default 0, p_limite integer default 16
) returns table(id_equipo integer, nombre text, logo_url text, pais text)
language sql stable security invoker set search_path = '' as $$
  select e.id_equipo, e.nombre::text, e.logo_url::text, e.pais
  from public.equipo e
  where e.id_equipo > greatest(coalesce(p_ultimo, 0), 0)
    and (coalesce(p_texto, '') = '' or e.nombre ilike '%' || p_texto || '%')
    and (p_pais is null or e.pais = p_pais)
    and (p_competicion is null or exists (
      select 1 from public.partido p where p.id_competicion = p_competicion
        and (p.id_equipo_local = e.id_equipo or p.id_equipo_visitante = e.id_equipo)
    ))
  order by e.id_equipo limit least(greatest(coalesce(p_limite, 16), 1), 101);
$$;

create or replace function public.buscar_jugadores_v2(
  p_texto text default '', p_pais text default null, p_competicion integer default null,
  p_equipo integer default null, p_posiciones text[] default null,
  p_ultimo integer default 0, p_limite integer default 16
) returns table(id_jugador integer, nombre text, posicion text, nacionalidad text,
  foto_url text, id_equipo integer, equipo text, equipo_logo text)
language sql stable security invoker set search_path = '' as $$
  select j.id_jugador, j.nombre::text, j.posicion::text, j.nacionalidad, j.foto_url,
    club.id_equipo, club.nombre, club.logo_url
  from public.jugador j
  left join lateral (
    select e.id_equipo, e.nombre::text, e.logo_url::text
    from public.participacion a
    join public.partido p on p.id_partido = a.id_partido
    join public.equipo e on e.id_equipo = a.id_equipo
    where a.id_jugador = j.id_jugador and p.fecha <= (now() at time zone 'UTC')
    order by p.fecha desc, p.id_partido desc, a.id_participacion desc limit 1
  ) club on true
  where j.id_jugador > greatest(coalesce(p_ultimo, 0), 0)
    and (coalesce(p_texto, '') = '' or j.nombre ilike '%' || p_texto || '%')
    and (p_pais is null or j.nacionalidad = p_pais)
    and (p_posiciones is null or j.posicion = any(p_posiciones))
    and (p_equipo is null or club.id_equipo = p_equipo)
    and (p_competicion is null or exists (
      select 1 from public.participacion a join public.partido p on p.id_partido = a.id_partido
      where a.id_jugador = j.id_jugador and a.id_equipo = club.id_equipo
        and p.id_competicion = p_competicion
    ))
  order by j.id_jugador limit least(greatest(coalesce(p_limite, 16), 1), 101);
$$;

create or replace function public.filtros_busqueda_v2()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'paisesEquipos', coalesce((select jsonb_agg(pais order by pais) from
      (select distinct pais from public.equipo where pais is not null and pais <> '') x), '[]'::jsonb),
    'paisesJugadores', coalesce((select jsonb_agg(nacionalidad order by nacionalidad) from
      (select distinct nacionalidad from public.jugador where nacionalidad is not null and nacionalidad <> '') x), '[]'::jsonb),
    'competiciones', coalesce((select jsonb_agg(to_jsonb(c) order by c.nombre) from
      (select id_competicion, nombre, pais from public.competicion) c), '[]'::jsonb)
  );
$$;

revoke all on function public.buscar_equipos_v2(text,text,integer,integer,integer) from public;
revoke all on function public.buscar_jugadores_v2(text,text,integer,integer,text[],integer,integer) from public;
revoke all on function public.filtros_busqueda_v2() from public;
grant execute on function public.buscar_equipos_v2(text,text,integer,integer,integer) to anon, authenticated;
grant execute on function public.buscar_jugadores_v2(text,text,integer,integer,text[],integer,integer) to anon, authenticated;
grant execute on function public.filtros_busqueda_v2() to anon, authenticated;

-- Perfiles públicos verificados mediante API-Football.
update public.jugador j set nacionalidad = v.pais, foto_url = coalesce(j.foto_url, v.foto)
from (values
(3, 'Alemania', 'https://media.api-sports.io/football/players/3.png'::text),
(5, 'Suiza', 'https://media.api-sports.io/football/players/5.png'::text),
(6, 'Argentina', 'https://media.api-sports.io/football/players/6.png'::text),
(8, 'Portugal', 'https://media.api-sports.io/football/players/8.png'::text),
(9, 'Marruecos', 'https://media.api-sports.io/football/players/9.png'::text),
(13, 'Francia', 'https://media.api-sports.io/football/players/13.png'::text),
(14, 'Alemania', 'https://media.api-sports.io/football/players/14.png'::text),
(15, 'Dinamarca', 'https://media.api-sports.io/football/players/15.png'::text),
(16, 'Alemania', 'https://media.api-sports.io/football/players/16.png'::text),
(17, 'Estados Unidos', 'https://media.api-sports.io/football/players/17.png'::text),
(18, 'Inglaterra', 'https://media.api-sports.io/football/players/18.png'::text),
(19, 'Alemania', 'https://media.api-sports.io/football/players/19.png'::text),
(20, 'Bélgica', 'https://media.api-sports.io/football/players/20.png'::text),
(22, 'Dinamarca', 'https://media.api-sports.io/football/players/22.png'::text),
(23, 'España', 'https://media.api-sports.io/football/players/23.png'::text),
(24, 'Alemania', 'https://media.api-sports.io/football/players/24.png'::text),
(26, 'Alemania', 'https://media.api-sports.io/football/players/26.png'::text),
(29, 'Eslovenia', 'https://media.api-sports.io/football/players/29.png'::text),
(31, 'Uruguay', 'https://media.api-sports.io/football/players/31.png'::text),
(33, 'Francia', 'https://media.api-sports.io/football/players/33.png'::text),
(37, 'Argentina', 'https://media.api-sports.io/football/players/37.png'::text),
(39, 'Montenegro', 'https://media.api-sports.io/football/players/39.png'::text),
(44, 'España', 'https://media.api-sports.io/football/players/44.png'::text),
(45, 'Francia', 'https://media.api-sports.io/football/players/45.png'::text),
(48, 'España', 'https://media.api-sports.io/football/players/48.png'::text),
(49, 'Ghana', 'https://media.api-sports.io/football/players/49.png'::text),
(50, 'España', 'https://media.api-sports.io/football/players/50.png'::text),
(52, 'España', 'https://media.api-sports.io/football/players/52.png'::text),
(53, 'Argentina', 'https://media.api-sports.io/football/players/53.png'::text),
(54, 'España', 'https://media.api-sports.io/football/players/54.png'::text),
(55, 'España', 'https://media.api-sports.io/football/players/55.png'::text),
(56, 'Francia', 'https://media.api-sports.io/football/players/56.png'::text),
(58, 'España', 'https://media.api-sports.io/football/players/58.png'::text),
(59, 'España', 'https://media.api-sports.io/football/players/59.png'::text),
(67, 'Surinam', 'https://media.api-sports.io/football/players/67.png'::text),
(68, 'Angola', 'https://media.api-sports.io/football/players/68.png'::text),
(69, 'Bélgica', 'https://media.api-sports.io/football/players/69.png'::text),
(71, 'Brasil', 'https://media.api-sports.io/football/players/71.png'::text),
(74, 'Marruecos', 'https://media.api-sports.io/football/players/74.png'::text),
(77, 'Bélgica', 'https://media.api-sports.io/football/players/77.png'::text),
(78, 'Bélgica', 'https://media.api-sports.io/football/players/78.png'::text),
(80, 'Nigeria', 'https://media.api-sports.io/football/players/80.png'::text),
(81, 'Senegal', 'https://media.api-sports.io/football/players/81.png'::text),
(82, 'Senegal', 'https://media.api-sports.io/football/players/82.png'::text),
(83, 'Países Bajos', 'https://media.api-sports.io/football/players/83.png'::text),
(85, 'Bélgica', 'https://media.api-sports.io/football/players/85.png'::text),
(86, 'Bélgica', 'https://media.api-sports.io/football/players/86.png'::text),
(95, 'Francia', 'https://media.api-sports.io/football/players/95.png'::text),
(96, 'Brasil', 'https://media.api-sports.io/football/players/96.png'::text),
(98, 'Alemania', 'https://media.api-sports.io/football/players/98.png'::text),
(102, 'Francia', 'https://media.api-sports.io/football/players/102.png'::text),
(103, 'Costa de Marfil', 'https://media.api-sports.io/football/players/103.png'::text),
(104, 'Brasil', 'https://media.api-sports.io/football/players/104.png'::text),
(105, 'Senegal', 'https://media.api-sports.io/football/players/105.png'::text),
(107, 'Francia', 'https://media.api-sports.io/football/players/107.png'::text),
(109, 'Rusia', 'https://media.api-sports.io/football/players/109.png'::text),
(110, 'Francia', 'https://media.api-sports.io/football/players/110.png'::text),
(111, 'Portugal', 'https://media.api-sports.io/football/players/111.png'::text),
(116, 'Francia', 'https://media.api-sports.io/football/players/116.png'::text),
(118, 'Portugal', 'https://media.api-sports.io/football/players/118.png'::text),
(119, 'Colombia', 'https://media.api-sports.io/football/players/119.png'::text),
(120, 'Francia', 'https://media.api-sports.io/football/players/120.png'::text),
(121, 'Montenegro', 'https://media.api-sports.io/football/players/121.png'::text),
(123, 'Italia', 'https://media.api-sports.io/football/players/123.png'::text),
(124, 'Países Bajos', 'https://media.api-sports.io/football/players/124.png'::text),
(126, 'España', 'https://media.api-sports.io/football/players/126.png'::text),
(127, 'Alemania', 'https://media.api-sports.io/football/players/127.png'::text),
(130, 'Portugal', 'https://media.api-sports.io/football/players/130.png'::text),
(131, 'España', 'https://media.api-sports.io/football/players/131.png'::text),
(133, 'Francia', 'https://media.api-sports.io/football/players/133.png'::text),
(134, 'España', 'https://media.api-sports.io/football/players/134.png'::text),
(136, 'España', 'https://media.api-sports.io/football/players/136.png'::text),
(137, 'España', 'https://media.api-sports.io/football/players/137.png'::text),
(138, 'Francia', 'https://media.api-sports.io/football/players/138.png'::text),
(139, 'Francia', 'https://media.api-sports.io/football/players/139.png'::text),
(143, 'España', 'https://media.api-sports.io/football/players/143.png'::text),
(146, 'España', 'https://media.api-sports.io/football/players/146.png'::text),
(147, 'Brasil', 'https://media.api-sports.io/football/players/147.png'::text),
(149, 'Croacia', 'https://media.api-sports.io/football/players/149.png'::text),
(150, 'Brasil', 'https://media.api-sports.io/football/players/150.png'::text),
(151, 'Chile', 'https://media.api-sports.io/football/players/151.png'::text),
(153, 'Francia', 'https://media.api-sports.io/football/players/153.png'::text),
(155, 'España', 'https://media.api-sports.io/football/players/155.png'::text),
(158, 'Argentina', 'https://media.api-sports.io/football/players/158.png'::text),
(161, 'Inglaterra', 'https://media.api-sports.io/football/players/161.png'::text),
(164, 'Gales', 'https://media.api-sports.io/football/players/164.png'::text),
(166, 'Argentina', 'https://media.api-sports.io/football/players/166.png'::text),
(168, 'Colombia', 'https://media.api-sports.io/football/players/168.png'::text),
(169, 'Inglaterra', 'https://media.api-sports.io/football/players/169.png'::text),
(170, 'Bélgica', 'https://media.api-sports.io/football/players/170.png'::text),
(171, 'Inglaterra', 'https://media.api-sports.io/football/players/171.png'::text),
(172, 'Inglaterra', 'https://media.api-sports.io/football/players/172.png'::text),
(174, 'Dinamarca', 'https://media.api-sports.io/football/players/174.png'::text),
(175, 'Inglaterra', 'https://media.api-sports.io/football/players/175.png'::text),
(176, 'Argentina', 'https://media.api-sports.io/football/players/176.png'::text),
(177, 'Inglaterra', 'https://media.api-sports.io/football/players/177.png'::text),
(178, 'Brasil', 'https://media.api-sports.io/football/players/178.png'::text),
(179, 'Francia', 'https://media.api-sports.io/football/players/179.png'::text),
(180, 'Inglaterra', 'https://media.api-sports.io/football/players/180.png'::text),
(182, 'Inglaterra', 'https://media.api-sports.io/football/players/182.png'::text),
(184, 'Inglaterra', 'https://media.api-sports.io/football/players/184.png'::text),
(186, 'Corea del Sur', 'https://media.api-sports.io/football/players/186.png'::text),
(189, 'Italia', 'https://media.api-sports.io/football/players/189.png'::text),
(190, 'Portugal', 'https://media.api-sports.io/football/players/190.png'::text),
(193, 'Italia', 'https://media.api-sports.io/football/players/193.png'::text),
(194, 'Países Bajos', 'https://media.api-sports.io/football/players/194.png'::text),
(196, 'República de Irlanda', 'https://media.api-sports.io/football/players/196.png'::text),
(198, 'Eslovaquia', 'https://media.api-sports.io/football/players/198.png'::text),
(200, 'Italia', 'https://media.api-sports.io/football/players/200.png'::text),
(203, 'Italia', 'https://media.api-sports.io/football/players/203.png'::text),
(207, 'Croacia', 'https://media.api-sports.io/football/players/207.png'::text),
(211, 'Uruguay', 'https://media.api-sports.io/football/players/211.png'::text),
(213, 'Senegal', 'https://media.api-sports.io/football/players/213.png'::text),
(214, 'Argentina', 'https://media.api-sports.io/football/players/214.png'::text),
(215, 'Italia', 'https://media.api-sports.io/football/players/215.png'::text),
(221, 'Curazao', 'https://media.api-sports.io/football/players/221.png'::text),
(231, 'Países Bajos', 'https://media.api-sports.io/football/players/231.png'::text),
(240, 'Países Bajos', 'https://media.api-sports.io/football/players/240.png'::text),
(243, 'Marruecos', 'https://media.api-sports.io/football/players/243.png'::text),
(247, 'Países Bajos', 'https://media.api-sports.io/football/players/247.png'::text),
(249, 'Países Bajos', 'https://media.api-sports.io/football/players/249.png'::text),
(253, 'Francia', 'https://media.api-sports.io/football/players/253.png'::text),
(258, 'España', 'https://media.api-sports.io/football/players/258.png'::text),
(259, 'Brasil', 'https://media.api-sports.io/football/players/259.png'::text),
(269, 'Francia', 'https://media.api-sports.io/football/players/269.png'::text),
(270, 'Francia', 'https://media.api-sports.io/football/players/270.png'::text),
(277, 'Francia', 'https://media.api-sports.io/football/players/277.png'::text),
(278, 'Francia', 'https://media.api-sports.io/football/players/278.png'::text),
(279, 'Francia', 'https://media.api-sports.io/football/players/279.png'::text),
(280, 'Brasil', 'https://media.api-sports.io/football/players/280.png'::text),
(281, 'República de Irlanda', 'https://media.api-sports.io/football/players/281.png'::text),
(283, 'Inglaterra', 'https://media.api-sports.io/football/players/283.png'::text),
(284, 'Inglaterra', 'https://media.api-sports.io/football/players/284.png'::text),
(285, 'Países Bajos', 'https://media.api-sports.io/football/players/285.png'::text),
(286, 'Camerún', 'https://media.api-sports.io/football/players/286.png'::text),
(288, 'España', 'https://media.api-sports.io/football/players/288.png'::text),
(294, 'Guinea', 'https://media.api-sports.io/football/players/294.png'::text),
(314, 'España', 'https://media.api-sports.io/football/players/314.png'::text),
(326, 'Brasil', 'https://media.api-sports.io/football/players/326.png'::text),
(347, 'Montenegro', 'https://media.api-sports.io/football/players/347.png'::text),
(354, 'Serbia', 'https://media.api-sports.io/football/players/354.png'::text),
(357, 'Serbia', 'https://media.api-sports.io/football/players/357.png'::text),
(360, 'Serbia', 'https://media.api-sports.io/football/players/360.png'::text),
(372, 'Brasil', 'https://media.api-sports.io/football/players/372.png'::text),
(374, 'Brasil', 'https://media.api-sports.io/football/players/374.png'::text),
(376, 'Portugal', 'https://media.api-sports.io/football/players/376.png'::text),
(378, 'Brasil', 'https://media.api-sports.io/football/players/378.png'::text),
(385, 'España', 'https://media.api-sports.io/football/players/385.png'::text),
(390, 'Brasil', 'https://media.api-sports.io/football/players/390.png'::text),
(399, 'Alemania', 'https://media.api-sports.io/football/players/399.png'::text),
(403, 'Serbia', 'https://media.api-sports.io/football/players/403.png'::text),
(414, 'España', 'https://media.api-sports.io/football/players/414.png'::text),
(424, 'Alemania', 'https://media.api-sports.io/football/players/424.png'::text),
(434, 'Brasil', 'https://media.api-sports.io/football/players/434.png'::text),
(452, 'Brasil', 'https://media.api-sports.io/football/players/452.png'::text),
(497, 'Alemania', 'https://media.api-sports.io/football/players/497.png'::text),
(500, 'Brasil', 'https://media.api-sports.io/football/players/500.png'::text),
(517, 'Colombia', 'https://media.api-sports.io/football/players/517.png'::text),
(550, 'Dinamarca', 'https://media.api-sports.io/football/players/550.png'::text),
(568, 'Brasil', 'https://media.api-sports.io/football/players/568.png'::text),
(583, 'Portugal', 'https://media.api-sports.io/football/players/583.png'::text),
(634, 'España', 'https://media.api-sports.io/football/players/634.png'::text),
(652, 'Brasil', 'https://media.api-sports.io/football/players/652.png'::text),
(655, 'Brasil', 'https://media.api-sports.io/football/players/655.png'::text),
(668, 'Francia', 'https://media.api-sports.io/football/players/668.png'::text),
(696, 'Brasil', 'https://media.api-sports.io/football/players/696.png'::text),
(743, 'Brasil', 'https://media.api-sports.io/football/players/743.png'::text),
(745, 'España', 'https://media.api-sports.io/football/players/745.png'::text),
(748, 'España', 'https://media.api-sports.io/football/players/748.png'::text),
(844, 'Uruguay', 'https://media.api-sports.io/football/players/844.png'::text),
(860, 'Brasil', 'https://media.api-sports.io/football/players/860.png'::text),
(919, 'España', 'https://media.api-sports.io/football/players/919.png'::text),
(924, 'Francia', 'https://media.api-sports.io/football/players/924.png'::text),
(930, 'España', 'https://media.api-sports.io/football/players/930.png'::text),
(1165, 'Brasil', 'https://media.api-sports.io/football/players/1165.png'::text),
(1484, 'Argentina', 'https://media.api-sports.io/football/players/1484.png'::text),
(1563, 'Marruecos', 'https://media.api-sports.io/football/players/1563.png'::text),
(1584, 'España', 'https://media.api-sports.io/football/players/1584.png'::text),
(2047, 'España', 'https://media.api-sports.io/football/players/2047.png'::text),
(2464, 'Argentina', 'https://media.api-sports.io/football/players/2464.png'::text),
(2486, 'Colombia', 'https://media.api-sports.io/football/players/2486.png'::text),
(2670, 'España', 'https://media.api-sports.io/football/players/2670.png'::text),
(2717, 'Marruecos', 'https://media.api-sports.io/football/players/2717.png'::text),
(8587, 'Marruecos', 'https://media.api-sports.io/football/players/8587.png'::text),
(10009, 'Brasil', 'https://media.api-sports.io/football/players/10009.png'::text),
(11471, 'Chile', 'https://media.api-sports.io/football/players/11471.png'::text),
(13062, 'Brasil', 'https://media.api-sports.io/football/players/13062.png'::text),
(18807, 'Portugal', 'https://media.api-sports.io/football/players/18807.png'::text),
(18833, 'España', 'https://media.api-sports.io/football/players/18833.png'::text),
(26302, 'España', 'https://media.api-sports.io/football/players/26302.png'::text),
(31406, 'Nigeria', 'https://media.api-sports.io/football/players/31406.png'::text),
(46657, 'España', 'https://media.api-sports.io/football/players/46657.png'::text),
(46688, 'España', 'https://media.api-sports.io/football/players/46688.png'::text),
(46769, 'España', 'https://media.api-sports.io/football/players/46769.png'::text),
(46782, 'España', 'https://media.api-sports.io/football/players/46782.png'::text),
(47237, 'Colombia', 'https://media.api-sports.io/football/players/47237.png'::text),
(47250, 'Togo', 'https://media.api-sports.io/football/players/47250.png'::text),
(47263, 'España', 'https://media.api-sports.io/football/players/47263.png'::text),
(47271, 'España', 'https://media.api-sports.io/football/players/47271.png'::text),
(47296, 'Argentina', 'https://media.api-sports.io/football/players/47296.png'::text),
(47307, 'España', 'https://media.api-sports.io/football/players/47307.png'::text),
(47361, 'Serbia', 'https://media.api-sports.io/football/players/47361.png'::text),
(47487, 'España', 'https://media.api-sports.io/football/players/47487.png'::text),
(47499, 'Turquía', 'https://media.api-sports.io/football/players/47499.png'::text),
(47547, 'España', 'https://media.api-sports.io/football/players/47547.png'::text),
(47553, 'Cabo Verde', 'https://media.api-sports.io/football/players/47553.png'::text),
(47557, 'Argentina', 'https://media.api-sports.io/football/players/47557.png'::text),
(51588, 'Uruguay', 'https://media.api-sports.io/football/players/51588.png'::text),
(101814, 'Uruguay', 'https://media.api-sports.io/football/players/101814.png'::text),
(122233, 'Brasil', 'https://media.api-sports.io/football/players/122233.png'::text),
(127426, 'España', 'https://media.api-sports.io/football/players/127426.png'::text),
(133609, 'España', 'https://media.api-sports.io/football/players/133609.png'::text),
(135334, 'Uruguay', 'https://media.api-sports.io/football/players/135334.png'::text),
(162058, 'España', 'https://media.api-sports.io/football/players/162058.png'::text),
(162127, 'España', 'https://media.api-sports.io/football/players/162127.png'::text),
(182770, 'España', 'https://media.api-sports.io/football/players/182770.png'::text),
(195923, 'España', 'https://media.api-sports.io/football/players/195923.png'::text),
(265785, 'Brasil', 'https://media.api-sports.io/football/players/265785.png'::text),
(290106, 'España', 'https://media.api-sports.io/football/players/290106.png'::text),
(297311, 'España', 'https://media.api-sports.io/football/players/297311.png'::text),
(305803, 'Brasil', 'https://media.api-sports.io/football/players/305803.png'::text),
(337963, 'Brasil', 'https://media.api-sports.io/football/players/337963.png'::text),
(348328, 'España', 'https://media.api-sports.io/football/players/348328.png'::text)
) as v(id, pais, foto)
where j.id_jugador = v.id and j.nacionalidad is null;
