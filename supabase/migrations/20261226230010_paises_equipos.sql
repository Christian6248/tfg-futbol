-- País de cada equipo según API-Football. Los identificadores pertenecen al proveedor.
-- Los equipos restantes se completan con su liga nacional cuando no hay ambigüedad.
alter table public.equipo add column pais text;
alter table public.equipo add constraint equipo_pais_longitud check (pais is null or char_length(trim(pais)) between 1 and 80);

with paises(pais, ids) as (values
  ('Albania', array[694,708,778,2256,3327,3339]::bigint[]),
  ('Alemania', array[25,157,160,165,167,168,169,172,173,180,182,192]::bigint[]),
  ('Andorra', array[591,703,1110,3342,3345]::bigint[]),
  ('Arabia Saudí', array[23]::bigint[]),
  ('Argentina', array[26,435,436,437,438,439,444,445,448,450,451,456,458,460]::bigint[]),
  ('Armenia', array[582,709,1094,2276,3682,3683,3684]::bigint[]),
  ('Australia', array[20]::bigint[]),
  ('Austria', array[571,601,637,775,781,1025,1026]::bigint[]),
  ('Azerbaiyán', array[556,627,648,1096,2270,5503,13976]::bigint[]),
  ('Bélgica', array[1,554,569,631,740,741,742,1393]::bigint[]),
  ('Bielorrusia', array[385,387,388,389,391,392,394,1100]::bigint[]),
  ('Bolivia', array[2381,3637,3700,3702,3706,3711,15702]::bigint[]),
  ('Bosnia', array[588,654,679,1113,3361,3364,3381]::bigint[]),
  ('Brasil', array[6,119,120,121,124,125,126,127,130,131,134,154,794,1062]::bigint[]),
  ('Bulgaria', array[566,634,646,851,853,1103,1426]::bigint[]),
  ('Camerún', array[1530]::bigint[]),
  ('Canadá', array[5529]::bigint[]),
  ('Catar', array[1569]::bigint[]),
  ('Chile', array[2315,2316,2318,2325,2328,2329,2331,2336,2337,2383,2994]::bigint[]),
  ('Chipre', array[602,614,1106,2247,3402,3403,3408]::bigint[]),
  ('Colombia', array[8,1125,1127,1128,1135,1137,1142,1144,1462]::bigint[]),
  ('Corea del Sur', array[17]::bigint[]),
  ('Costa Rica', array[29]::bigint[]),
  ('Croacia', array[3,561,608,616,620]::bigint[]),
  ('Dinamarca', array[21,397,398,400,406,407,2070,2073]::bigint[]),
  ('Ecuador', array[1148,1150,1152,1153,1156,1157,1158,2382]::bigint[]),
  ('Escocia', array[247,249,250,251,252,254,256,257,1108,1386]::bigint[]),
  ('Eslovaquia', array[656,773,1120,2257,3549,3554]::bigint[]),
  ('Eslovenia', array[552,615,677,1091,4197,4359,4360,4374]::bigint[]),
  ('España', array[9,529,530,531,533,536,541,543,547,548,727]::bigint[]),
  ('Estados Unidos', array[2384]::bigint[]),
  ('Estonia', array[687,1101,2273,2274,3528,3529]::bigint[]),
  ('Finlandia', array[649,650,689,1099,1163,1164,1165,1169,2080]::bigint[]),
  ('Francia', array[2,79,80,81,83,84,85,91,94,96,106,116]::bigint[]),
  ('Gales', array[352,354,356,357,358,767,2191,2194]::bigint[]),
  ('Georgia', array[685,705,1104,2262,3499,3502]::bigint[]),
  ('Ghana', array[1504]::bigint[]),
  ('Gibraltar', array[667,698,1093,10125,16135]::bigint[]),
  ('Grecia', array[553,575,617,619,1117,1123]::bigint[]),
  ('Hungría', array[610,651,769,2390,2391,2392,2394,2414,5111]::bigint[]),
  ('Inglaterra', array[10,33,34,40,42,47,48,49,50,51,66]::bigint[]),
  ('Irán', array[22]::bigint[]),
  ('Irlanda', array[584,652,670,776,3842,3843,3854]::bigint[]),
  ('Irlanda del Norte', array[583,697,771,2266,5352,5354]::bigint[]),
  ('Islandia', array[18,271,272,274,275,276,278]::bigint[]),
  ('Islas Feroe', array[580,678,701,1098,4133]::bigint[]),
  ('Israel', array[563,604,657,1116,4195,4495,4505]::bigint[]),
  ('Italia', array[487,489,492,496,497,499,500,502,505,768]::bigint[]),
  ('Jamaica', array[2385]::bigint[]),
  ('Japón', array[12]::bigint[]),
  ('Kazajistán', array[562,664,692,1095,2259,4554,4563]::bigint[]),
  ('Kosovo', array[1111,12733,12772,14281,14393,14395,15576]::bigint[]),
  ('Letonia', array[661,1092,4135,4153,4160,10124]::bigint[]),
  ('Liechtenstein', array[660,1107]::bigint[]),
  ('Lituania', array[586,612,1097,3861,3870,3872,3874,18878]::bigint[]),
  ('Luxemburgo', array[578,626,658,684,1102,2030,2036,11907]::bigint[]),
  ('Macedonia', array[609,1105,2265,4194,4196,4346,4348]::bigint[]),
  ('Malta', array[696,1112,2264,2277,3884,4625,4626,4628,14507]::bigint[]),
  ('Marruecos', array[31]::bigint[]),
  ('México', array[16]::bigint[]),
  ('Moldavia', array[568,691,1114,2271,4632,4633]::bigint[]),
  ('Montenegro', array[579,673,1109,3738,3740,3742,3745]::bigint[]),
  ('Noruega', array[319,321,325,327,329,331,759,1090]::bigint[]),
  ('Países Bajos', array[194,197,201,209,410,415,1118]::bigint[]),
  ('Panamá', array[11]::bigint[]),
  ('Paraguay', array[1174,1175,1176,1179,1182,1187,2380]::bigint[]),
  ('Perú', array[30,2540,2541,2546,2553,2554,2555]::bigint[]),
  ('Polonia', array[24,336,337,338,339,343,347,348,3491]::bigint[]),
  ('Portugal', array[27,211,212,217,224,228,240,762]::bigint[]),
  ('República Checa', array[560,567,628,640,770,3713,3714,3719]::bigint[]),
  ('Rumanía', array[559,632,774,2246,2585,2596,20034]::bigint[]),
  ('Rusia', array[4]::bigint[]),
  ('San Marino', array[700,1115,2249,2260,5298,5308]::bigint[]),
  ('Senegal', array[13]::bigint[]),
  ('Serbia', array[14,573,598,702,2254,2644,2646,2656]::bigint[]),
  ('Suecia', array[5,363,364,367,372,374,375,377]::bigint[]),
  ('Suiza', array[15,551,565,606,644,783,1011,2184]::bigint[]),
  ('Túnez', array[28]::bigint[]),
  ('Turquía', array[549,564,607,611,645,777,998,1002,3563]::bigint[]),
  ('Ucrania', array[550,572,599,772,1121,3623,6489,6496]::bigint[]),
  ('Uruguay', array[7,2348,2350,2355,2356,2358,2361,2365,2370]::bigint[]),
  ('Venezuela', array[2379,2806,2807,2808,2810,2811,2812,2814,2825,2827]::bigint[])
)
update public.equipo e set pais = p.pais from paises p where e.id_equipo = any(p.ids);

with ligas as (
  select x.id_equipo, min(c.pais) as pais
  from public.partido p join public.competicion c using (id_competicion)
  cross join lateral (values (p.id_equipo_local), (p.id_equipo_visitante)) x(id_equipo)
  where c.categoria = 'liga' and c.pais is not null
  group by x.id_equipo having count(distinct c.pais) = 1
)
update public.equipo e set pais = l.pais from ligas l where e.id_equipo = l.id_equipo and e.pais is null;

comment on column public.equipo.pais is 'País del equipo según API-Football, o liga nacional inequívoca';
