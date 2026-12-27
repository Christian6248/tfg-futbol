-- Solo se registra el historial que todavía puede influir en un reto.
create index on futvote_privado.reto (partido) where resuelto_en is null;
create function futvote_privado.nota_relevante(p_partido integer) returns boolean
language sql volatile security definer set search_path = '' as $$
  select exists (select 1 from public.partido p where p.id_partido = p_partido
    and p.id_competicion is not null and (p.fecha at time zone 'UTC') + interval '24 hours' >= clock_timestamp())
    or exists (select 1 from futvote_privado.reto r where r.partido = p_partido
      and r.resuelto_en is null and r.inicio + interval '24 hours' >= clock_timestamp());
$$;
create or replace function futvote_privado.registrar_nota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.id_usuario = new.id_usuario and old.id_partido = new.id_partido
     and old.nota_partido is not distinct from new.nota_partido then return new; end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and
      (old.id_usuario <> new.id_usuario or old.id_partido <> new.id_partido)) then
    if futvote_privado.nota_relevante(old.id_partido)
       and exists (select 1 from public.usuario where id_usuario = old.id_usuario)
       and exists (select 1 from public.partido where id_partido = old.id_partido) then
      insert into futvote_privado.historial_nota(partido, usuario, nota)
        values (old.id_partido, old.id_usuario, null);
    end if;
  end if;
  if tg_op <> 'DELETE' then
    if futvote_privado.nota_relevante(new.id_partido) then
      insert into futvote_privado.historial_nota(partido, usuario, nota)
        values (new.id_partido, new.id_usuario, new.nota_partido);
    end if;
    return new;
  end if;
  return old;
end;
$$;
create function futvote_privado.limpiar_historial() returns void
language sql security definer set search_path = '' as $$
  delete from futvote_privado.historial_nota h where h.id in (
    select x.id from futvote_privado.historial_nota x join public.partido p on p.id_partido = x.partido
    where (p.fecha at time zone 'UTC') + interval '48 hours' < now()
      and not exists (select 1 from futvote_privado.reto r where r.partido = x.partido and r.resuelto_en is null)
    limit 10000
  );
$$;
revoke all on function futvote_privado.nota_relevante(integer) from public, anon, authenticated;
revoke all on function futvote_privado.limpiar_historial() from public, anon, authenticated;
select cron.schedule('futvote-limpiar-historial', '17 3 * * *', 'select futvote_privado.limpiar_historial()');

create function public.partidos_para_retos_v1(
  p_texto text default '', p_desde timestamptz default null, p_hasta timestamptz default null
) returns table(id_partido integer, inicio timestamptz, local text, visitante text, competicion text)
language sql stable security invoker set search_path = '' as $$
  select p.id_partido, p.fecha at time zone 'UTC', l.nombre::text, v.nombre::text, c.nombre::text
  from public.partido p join public.equipo l on l.id_equipo = p.id_equipo_local
  join public.equipo v on v.id_equipo = p.id_equipo_visitante
  join public.competicion c on c.id_competicion = p.id_competicion
  where p.estado = 0 and p.fecha > (greatest(now(), coalesce(p_desde, now())) at time zone 'UTC')
    and (p_hasta is null or p.fecha < (p_hasta at time zone 'UTC'))
    and (coalesce(p_texto, '') = '' or strpos(lower(l.nombre || ' ' || v.nombre || ' ' || c.nombre),
      lower(left(p_texto, 80))) > 0)
  order by p.fecha, p.id_partido limit 100;
$$;
revoke all on function public.partidos_para_retos_v1(text,timestamptz,timestamptz) from public, anon;
grant execute on function public.partidos_para_retos_v1(text,timestamptz,timestamptz) to authenticated;

-- Una reprogramación anterior al inicio mueve el cierre de los retos abiertos.
create function futvote_privado.actualizar_calendario_retos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado_proveedor in ('CANC', 'ABD', 'AWD', 'WO', 'PST') then
    update futvote_privado.reto set resuelto_en = now(), objetivo = null, votos = null
      where partido = new.id_partido and resuelto_en is null;
  elsif new.fecha is distinct from old.fecha and new.fecha is not null then
    update futvote_privado.reto set inicio = new.fecha at time zone 'UTC'
      where partido = new.id_partido and resuelto_en is null and inicio > now();
  end if;
  return new;
end;
$$;
create trigger actualizar_calendario_retos after update of fecha, estado_proveedor on public.partido
  for each row execute function futvote_privado.actualizar_calendario_retos();
revoke all on function futvote_privado.actualizar_calendario_retos() from public, anon, authenticated;


-- Perfiles públicos verificados mediante API-Football.
update public.jugador j set nacionalidad = v.pais, foto_url = coalesce(j.foto_url, v.foto)
from (values
(99, 'Francia', 'https://media.api-sports.io/football/players/99.png'::text),
(206, 'Portugal', 'https://media.api-sports.io/football/players/206.png'::text),
(216, 'Argentina', 'https://media.api-sports.io/football/players/216.png'::text),
(217, 'Argentina', 'https://media.api-sports.io/football/players/217.png'::text),
(219, 'Italia', 'https://media.api-sports.io/football/players/219.png'::text),
(220, 'Italia', 'https://media.api-sports.io/football/players/220.png'::text),
(224, 'Países Bajos', 'https://media.api-sports.io/football/players/224.png'::text),
(226, 'Países Bajos', 'https://media.api-sports.io/football/players/226.png'::text),
(227, 'España', 'https://media.api-sports.io/football/players/227.png'::text),
(228, 'Países Bajos', 'https://media.api-sports.io/football/players/228.png'::text),
(233, 'Brasil', 'https://media.api-sports.io/football/players/233.png'::text),
(237, 'Uruguay', 'https://media.api-sports.io/football/players/237.png'::text),
(241, 'Chequia', 'https://media.api-sports.io/football/players/241.png'::text),
(244, 'Países Bajos', 'https://media.api-sports.io/football/players/244.png'::text),
(246, 'Países Bajos', 'https://media.api-sports.io/football/players/246.png'::text),
(248, 'México', 'https://media.api-sports.io/football/players/248.png'::text),
(257, 'Brasil', 'https://media.api-sports.io/football/players/257.png'::text),
(260, 'Francia', 'https://media.api-sports.io/football/players/260.png'::text),
(261, 'Alemania', 'https://media.api-sports.io/football/players/261.png'::text),
(262, 'Francia', 'https://media.api-sports.io/football/players/262.png'::text),
(263, 'Francia', 'https://media.api-sports.io/football/players/263.png'::text),
(264, 'Bélgica', 'https://media.api-sports.io/football/players/264.png'::text),
(271, 'Argentina', 'https://media.api-sports.io/football/players/271.png'::text),
(272, 'Francia', 'https://media.api-sports.io/football/players/272.png'::text),
(287, 'Croacia', 'https://media.api-sports.io/football/players/287.png'::text),
(289, 'Escocia', 'https://media.api-sports.io/football/players/289.png'::text),
(290, 'Países Bajos', 'https://media.api-sports.io/football/players/290.png'::text),
(292, 'Inglaterra', 'https://media.api-sports.io/football/players/292.png'::text),
(293, 'Inglaterra', 'https://media.api-sports.io/football/players/293.png'::text),
(295, 'Inglaterra', 'https://media.api-sports.io/football/players/295.png'::text),
(296, 'Inglaterra', 'https://media.api-sports.io/football/players/296.png'::text),
(297, 'Inglaterra', 'https://media.api-sports.io/football/players/297.png'::text),
(305, 'Bélgica', 'https://media.api-sports.io/football/players/305.png'::text),
(306, 'Egipto', 'https://media.api-sports.io/football/players/306.png'::text),
(312, 'Italia', 'https://media.api-sports.io/football/players/312.png'::text),
(315, 'Rumanía', 'https://media.api-sports.io/football/players/315.png'::text),
(317, 'Albania', 'https://media.api-sports.io/football/players/317.png'::text),
(319, 'Italia', 'https://media.api-sports.io/football/players/319.png'::text),
(320, 'Serbia', 'https://media.api-sports.io/football/players/320.png'::text),
(322, 'Portugal', 'https://media.api-sports.io/football/players/322.png'::text),
(324, 'Guinea', 'https://media.api-sports.io/football/players/324.png'::text),
(325, 'Italia', 'https://media.api-sports.io/football/players/325.png'::text),
(327, 'Argelia', 'https://media.api-sports.io/football/players/327.png'::text),
(328, 'España', 'https://media.api-sports.io/football/players/328.png'::text),
(329, 'Polonia', 'https://media.api-sports.io/football/players/329.png'::text),
(332, 'Bélgica', 'https://media.api-sports.io/football/players/332.png'::text),
(333, 'Polonia', 'https://media.api-sports.io/football/players/333.png'::text),
(334, 'Italia', 'https://media.api-sports.io/football/players/334.png'::text),
(340, 'Serbia', 'https://media.api-sports.io/football/players/340.png'::text),
(349, 'Serbia', 'https://media.api-sports.io/football/players/349.png'::text),
(355, 'Eslovaquia', 'https://media.api-sports.io/football/players/355.png'::text),
(361, 'Serbia', 'https://media.api-sports.io/football/players/361.png'::text),
(364, 'Serbia', 'https://media.api-sports.io/football/players/364.png'::text),
(366, 'Serbia', 'https://media.api-sports.io/football/players/366.png'::text),
(369, 'Portugal', 'https://media.api-sports.io/football/players/369.png'::text),
(370, 'Brasil', 'https://media.api-sports.io/football/players/370.png'::text),
(371, 'Brasil', 'https://media.api-sports.io/football/players/371.png'::text),
(375, 'República Democrática del Congo', 'https://media.api-sports.io/football/players/375.png'::text),
(380, 'Portugal', 'https://media.api-sports.io/football/players/380.png'::text),
(381, 'Portugal', 'https://media.api-sports.io/football/players/381.png'::text),
(386, 'Camerún', 'https://media.api-sports.io/football/players/386.png'::text),
(407, 'Francia', 'https://media.api-sports.io/football/players/407.png'::text),
(409, 'Argelia', 'https://media.api-sports.io/football/players/409.png'::text),
(412, 'Marruecos', 'https://media.api-sports.io/football/players/412.png'::text),
(415, 'Estados Unidos', 'https://media.api-sports.io/football/players/415.png'::text),
(418, 'Alemania', 'https://media.api-sports.io/football/players/418.png'::text),
(420, 'Austria', 'https://media.api-sports.io/football/players/420.png'::text),
(421, 'Suiza', 'https://media.api-sports.io/football/players/421.png'::text),
(422, 'Turquía', 'https://media.api-sports.io/football/players/422.png'::text),
(423, 'Gales', 'https://media.api-sports.io/football/players/423.png'::text),
(429, 'Uruguay', 'https://media.api-sports.io/football/players/429.png'::text),
(430, 'Turquía', 'https://media.api-sports.io/football/players/430.png'::text),
(433, 'Brasil', 'https://media.api-sports.io/football/players/433.png'::text),
(438, 'Noruega', 'https://media.api-sports.io/football/players/438.png'::text),
(454, 'Turquía', 'https://media.api-sports.io/football/players/454.png'::text),
(471, 'Georgia', 'https://media.api-sports.io/football/players/471.png'::text),
(482, 'Rusia', 'https://media.api-sports.io/football/players/482.png'::text),
(483, 'Georgia', 'https://media.api-sports.io/football/players/483.png'::text),
(484, 'Rusia', 'https://media.api-sports.io/football/players/484.png'::text),
(495, 'Alemania', 'https://media.api-sports.io/football/players/495.png'::text),
(498, 'Alemania', 'https://media.api-sports.io/football/players/498.png'::text),
(499, 'Alemania', 'https://media.api-sports.io/football/players/499.png'::text),
(501, 'Alemania', 'https://media.api-sports.io/football/players/501.png'::text),
(502, 'Alemania', 'https://media.api-sports.io/football/players/502.png'::text),
(503, 'Alemania', 'https://media.api-sports.io/football/players/503.png'::text),
(505, 'Austria', 'https://media.api-sports.io/football/players/505.png'::text),
(506, 'Alemania', 'https://media.api-sports.io/football/players/506.png'::text),
(507, 'España', 'https://media.api-sports.io/football/players/507.png'::text),
(508, 'Francia', 'https://media.api-sports.io/football/players/508.png'::text),
(509, 'Canadá', 'https://media.api-sports.io/football/players/509.png'::text),
(510, 'Alemania', 'https://media.api-sports.io/football/players/510.png'::text),
(511, 'Alemania', 'https://media.api-sports.io/football/players/511.png'::text),
(512, 'Corea del Sur', 'https://media.api-sports.io/football/players/512.png'::text),
(513, 'Portugal', 'https://media.api-sports.io/football/players/513.png'::text),
(519, 'Francia', 'https://media.api-sports.io/football/players/519.png'::text),
(521, 'Polonia', 'https://media.api-sports.io/football/players/521.png'::text),
(522, 'Alemania', 'https://media.api-sports.io/football/players/522.png'::text),
(523, 'Marruecos', 'https://media.api-sports.io/football/players/523.png'::text),
(526, 'Camerún', 'https://media.api-sports.io/football/players/526.png'::text),
(527, 'Portugal', 'https://media.api-sports.io/football/players/527.png'::text),
(529, 'Argentina', 'https://media.api-sports.io/football/players/529.png'::text),
(530, 'Países Bajos', 'https://media.api-sports.io/football/players/530.png'::text),
(531, 'Países Bajos', 'https://media.api-sports.io/football/players/531.png'::text),
(532, 'Países Bajos', 'https://media.api-sports.io/football/players/532.png'::text),
(533, 'Dinamarca', 'https://media.api-sports.io/football/players/533.png'::text),
(535, 'Países Bajos', 'https://media.api-sports.io/football/players/535.png'::text),
(536, 'Países Bajos', 'https://media.api-sports.io/football/players/536.png'::text),
(537, 'Países Bajos', 'https://media.api-sports.io/football/players/537.png'::text),
(538, 'Países Bajos', 'https://media.api-sports.io/football/players/538.png'::text),
(539, 'Países Bajos', 'https://media.api-sports.io/football/players/539.png'::text),
(541, 'Países Bajos', 'https://media.api-sports.io/football/players/541.png'::text),
(542, 'Países Bajos', 'https://media.api-sports.io/football/players/542.png'::text),
(545, 'Marruecos', 'https://media.api-sports.io/football/players/545.png'::text),
(547, 'Países Bajos', 'https://media.api-sports.io/football/players/547.png'::text),
(549, 'Chequia', 'https://media.api-sports.io/football/players/549.png'::text),
(552, 'Brasil', 'https://media.api-sports.io/football/players/552.png'::text),
(556, 'Serbia', 'https://media.api-sports.io/football/players/556.png'::text),
(557, 'Grecia', 'https://media.api-sports.io/football/players/557.png'::text),
(561, 'Nigeria', 'https://media.api-sports.io/football/players/561.png'::text),
(563, 'España', 'https://media.api-sports.io/football/players/563.png'::text),
(567, 'Portugal', 'https://media.api-sports.io/football/players/567.png'::text),
(570, 'Argentina', 'https://media.api-sports.io/football/players/570.png'::text),
(574, 'Croacia', 'https://media.api-sports.io/football/players/574.png'::text),
(581, 'Portugal', 'https://media.api-sports.io/football/players/581.png'::text),
(596, 'Portugal', 'https://media.api-sports.io/football/players/596.png'::text),
(602, 'Grecia', 'https://media.api-sports.io/football/players/602.png'::text),
(606, 'Grecia', 'https://media.api-sports.io/football/players/606.png'::text),
(607, 'Grecia', 'https://media.api-sports.io/football/players/607.png'::text),
(611, 'Croacia', 'https://media.api-sports.io/football/players/611.png'::text),
(612, 'Argentina', 'https://media.api-sports.io/football/players/612.png'::text),
(614, 'Chile', 'https://media.api-sports.io/football/players/614.png'::text),
(616, 'Kosovo', 'https://media.api-sports.io/football/players/616.png'::text),
(618, 'Brasil', 'https://media.api-sports.io/football/players/618.png'::text),
(619, 'España', 'https://media.api-sports.io/football/players/619.png'::text),
(627, 'Inglaterra', 'https://media.api-sports.io/football/players/627.png'::text),
(628, 'España', 'https://media.api-sports.io/football/players/628.png'::text),
(633, 'Alemania', 'https://media.api-sports.io/football/players/633.png'::text),
(637, 'Alemania', 'https://media.api-sports.io/football/players/637.png'::text),
(644, 'Alemania', 'https://media.api-sports.io/football/players/644.png'::text),
(645, 'Inglaterra', 'https://media.api-sports.io/football/players/645.png'::text),
(646, 'Francia', 'https://media.api-sports.io/football/players/646.png'::text),
(647, 'Portugal', 'https://media.api-sports.io/football/players/647.png'::text),
(653, 'Francia', 'https://media.api-sports.io/football/players/653.png'::text),
(656, 'Francia', 'https://media.api-sports.io/football/players/656.png'::text),
(658, 'Argelia', 'https://media.api-sports.io/football/players/658.png'::text),
(659, 'Francia', 'https://media.api-sports.io/football/players/659.png'::text),
(662, 'Francia', 'https://media.api-sports.io/football/players/662.png'::text),
(663, 'Francia', 'https://media.api-sports.io/football/players/663.png'::text),
(664, 'Francia', 'https://media.api-sports.io/football/players/664.png'::text),
(665, 'Costa de Marfil', 'https://media.api-sports.io/football/players/665.png'::text),
(667, 'Países Bajos', 'https://media.api-sports.io/football/players/667.png'::text),
(670, 'Francia', 'https://media.api-sports.io/football/players/670.png'::text),
(671, 'Burkina Faso', 'https://media.api-sports.io/football/players/671.png'::text),
(672, 'Ucrania', 'https://media.api-sports.io/football/players/672.png'::text),
(679, 'Brasil', 'https://media.api-sports.io/football/players/679.png'::text),
(683, 'Ucrania', 'https://media.api-sports.io/football/players/683.png'::text),
(686, 'Brasil', 'https://media.api-sports.io/football/players/686.png'::text),
(690, 'Ucrania', 'https://media.api-sports.io/football/players/690.png'::text),
(691, 'Brasil', 'https://media.api-sports.io/football/players/691.png'::text),
(702, 'Alemania', 'https://media.api-sports.io/football/players/702.png'::text),
(709, 'Chequia', 'https://media.api-sports.io/football/players/709.png'::text),
(711, 'Austria', 'https://media.api-sports.io/football/players/711.png'::text),
(713, 'Alemania', 'https://media.api-sports.io/football/players/713.png'::text),
(714, 'Alemania', 'https://media.api-sports.io/football/players/714.png'::text),
(715, 'Austria', 'https://media.api-sports.io/football/players/715.png'::text),
(716, 'Alemania', 'https://media.api-sports.io/football/players/716.png'::text),
(718, 'Alemania', 'https://media.api-sports.io/football/players/718.png'::text),
(719, 'Austria', 'https://media.api-sports.io/football/players/719.png'::text),
(724, 'Argelia', 'https://media.api-sports.io/football/players/724.png'::text),
(725, 'Alemania', 'https://media.api-sports.io/football/players/725.png'::text),
(726, 'Croacia', 'https://media.api-sports.io/football/players/726.png'::text),
(730, 'Bélgica', 'https://media.api-sports.io/football/players/730.png'::text),
(731, 'Costa Rica', 'https://media.api-sports.io/football/players/731.png'::text),
(733, 'España', 'https://media.api-sports.io/football/players/733.png'::text),
(746, 'España', 'https://media.api-sports.io/football/players/746.png'::text),
(786, 'Italia', 'https://media.api-sports.io/football/players/786.png'::text),
(794, 'Chequia', 'https://media.api-sports.io/football/players/794.png'::text),
(815, 'Eslovaquia', 'https://media.api-sports.io/football/players/815.png'::text),
(824, 'Islandia', 'https://media.api-sports.io/football/players/824.png'::text),
(864, 'Alemania', 'https://media.api-sports.io/football/players/864.png'::text),
(865, 'Brasil', 'https://media.api-sports.io/football/players/865.png'::text),
(876, 'Italia', 'https://media.api-sports.io/football/players/876.png'::text),
(877, 'Italia', 'https://media.api-sports.io/football/players/877.png'::text),
(882, 'España', 'https://media.api-sports.io/football/players/882.png'::text),
(896, 'Inglaterra', 'https://media.api-sports.io/football/players/896.png'::text),
(897, 'Inglaterra', 'https://media.api-sports.io/football/players/897.png'::text),
(902, 'Serbia', 'https://media.api-sports.io/football/players/902.png'::text),
(907, 'Bélgica', 'https://media.api-sports.io/football/players/907.png'::text),
(926, 'República Centroafricana', 'https://media.api-sports.io/football/players/926.png'::text),
(927, 'Corea del Sur', 'https://media.api-sports.io/football/players/927.png'::text),
(932, 'Dinamarca', 'https://media.api-sports.io/football/players/932.png'::text),
(961, 'Suiza', 'https://media.api-sports.io/football/players/961.png'::text),
(962, 'Camerún', 'https://media.api-sports.io/football/players/962.png'::text),
(963, 'Finlandia', 'https://media.api-sports.io/football/players/963.png'::text),
(969, 'Croacia', 'https://media.api-sports.io/football/players/969.png'::text),
(972, 'Alemania', 'https://media.api-sports.io/football/players/972.png'::text),
(973, 'Alemania', 'https://media.api-sports.io/football/players/973.png'::text),
(979, 'Alemania', 'https://media.api-sports.io/football/players/979.png'::text),
(984, 'Alemania', 'https://media.api-sports.io/football/players/984.png'::text),
(987, 'Brasil', 'https://media.api-sports.io/football/players/987.png'::text),
(989, 'Alemania', 'https://media.api-sports.io/football/players/989.png'::text),
(990, 'Suiza', 'https://media.api-sports.io/football/players/990.png'::text),
(993, 'Francia', 'https://media.api-sports.io/football/players/993.png'::text),
(995, 'Georgia', 'https://media.api-sports.io/football/players/995.png'::text),
(996, 'Kosovo', 'https://media.api-sports.io/football/players/996.png'::text),
(1053, 'Argentina', 'https://media.api-sports.io/football/players/1053.png'::text),
(1082, 'Austria', 'https://media.api-sports.io/football/players/1082.png'::text),
(1083, 'Camerún', 'https://media.api-sports.io/football/players/1083.png'::text),
(1211, 'Argentina', 'https://media.api-sports.io/football/players/1211.png'::text),
(1260, 'Brasil', 'https://media.api-sports.io/football/players/1260.png'::text),
(1262, 'Brasil', 'https://media.api-sports.io/football/players/1262.png'::text),
(1290, 'Uruguay', 'https://media.api-sports.io/football/players/1290.png'::text),
(1344, 'Chile', 'https://media.api-sports.io/football/players/1344.png'::text),
(1477, 'Uruguay', 'https://media.api-sports.io/football/players/1477.png'::text),
(1493, 'Argentina', 'https://media.api-sports.io/football/players/1493.png'::text),
(1688, 'Argentina', 'https://media.api-sports.io/football/players/1688.png'::text),
(1706, 'Colombia', 'https://media.api-sports.io/football/players/1706.png'::text),
(1771, 'Brasil', 'https://media.api-sports.io/football/players/1771.png'::text),
(1788, 'Paraguay', 'https://media.api-sports.io/football/players/1788.png'::text),
(1845, 'Angola', 'https://media.api-sports.io/football/players/1845.png'::text),
(1909, 'Brasil', 'https://media.api-sports.io/football/players/1909.png'::text),
(2038, 'Brasil', 'https://media.api-sports.io/football/players/2038.png'::text),
(2087, 'Uruguay', 'https://media.api-sports.io/football/players/2087.png'::text),
(2283, 'Brasil', 'https://media.api-sports.io/football/players/2283.png'::text),
(2387, 'Bolivia', 'https://media.api-sports.io/football/players/2387.png'::text),
(2388, 'Bolivia', 'https://media.api-sports.io/football/players/2388.png'::text),
(2393, 'Bolivia', 'https://media.api-sports.io/football/players/2393.png'::text),
(2401, 'Bolivia', 'https://media.api-sports.io/football/players/2401.png'::text),
(2402, 'Bolivia', 'https://media.api-sports.io/football/players/2402.png'::text),
(2403, 'Bolivia', 'https://media.api-sports.io/football/players/2403.png'::text),
(2404, 'Bolivia', 'https://media.api-sports.io/football/players/2404.png'::text),
(2408, 'Bolivia', 'https://media.api-sports.io/football/players/2408.png'::text),
(2410, 'Brasil', 'https://media.api-sports.io/football/players/2410.png'::text),
(2412, 'Brasil', 'https://media.api-sports.io/football/players/2412.png'::text),
(2414, 'Brasil', 'https://media.api-sports.io/football/players/2414.png'::text),
(2415, 'Perú', 'https://media.api-sports.io/football/players/2415.png'::text),
(2422, 'Perú', 'https://media.api-sports.io/football/players/2422.png'::text),
(2425, 'Perú', 'https://media.api-sports.io/football/players/2425.png'::text),
(2429, 'Perú', 'https://media.api-sports.io/football/players/2429.png'::text),
(2430, 'Perú', 'https://media.api-sports.io/football/players/2430.png'::text),
(2434, 'Perú', 'https://media.api-sports.io/football/players/2434.png'::text),
(2436, 'Perú', 'https://media.api-sports.io/football/players/2436.png'::text),
(2437, 'Venezuela', 'https://media.api-sports.io/football/players/2437.png'::text),
(2440, 'Venezuela', 'https://media.api-sports.io/football/players/2440.png'::text),
(2701, 'Marruecos', 'https://media.api-sports.io/football/players/2701.png'::text),
(24760, 'Georgia', 'https://media.api-sports.io/football/players/24760.png'::text),
(30510, 'España', 'https://media.api-sports.io/football/players/30510.png'::text),
(41552, 'Senegal', 'https://media.api-sports.io/football/players/41552.png'::text),
(46904, 'España', 'https://media.api-sports.io/football/players/46904.png'::text),
(47013, 'España', 'https://media.api-sports.io/football/players/47013.png'::text),
(47153, 'España', 'https://media.api-sports.io/football/players/47153.png'::text),
(47247, 'España', 'https://media.api-sports.io/football/players/47247.png'::text),
(47251, 'Guadalupe', 'https://media.api-sports.io/football/players/47251.png'::text)
) as v(id, pais, foto)
where j.id_jugador = v.id and j.nacionalidad is null;
