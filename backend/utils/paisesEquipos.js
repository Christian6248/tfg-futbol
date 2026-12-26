// Códigos ISO 3166-1 y federaciones británicas usadas por API-Football.
const codigos = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const normalizar = valor => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nombres = new Map();
const ingles = new Intl.DisplayNames(['en'], { type: 'region' });
const espanol = new Intl.DisplayNames(['es'], { type: 'region' });
for (const codigo of codigos) {
  const nombre = espanol.of(codigo);
  nombres.set(normalizar(ingles.of(codigo)), nombre);
  nombres.set(normalizar(nombre), nombre);
}
for (const [nombre, variantes] of Object.entries({
  Inglaterra: ['England'], Escocia: ['Scotland'], Gales: ['Wales'],
  'Irlanda del Norte': ['Northern Ireland'], 'República de Irlanda': ['Republic of Ireland'],
  'Estados Unidos': ['United States of America', 'USA'], 'República Checa': ['Czech Republic'],
  'Corea del Sur': ['South Korea', 'Korea Republic'], 'Corea del Norte': ['North Korea'],
  Turquía: ['Turkey', 'Türkiye'], 'Costa de Marfil': ["Ivory Coast", "Cote d'Ivoire"],
  'Bosnia y Herzegovina': ['Bosnia and Herzegovina'], 'Macedonia del Norte': ['North Macedonia'],
  'Emiratos Árabes Unidos': ['United Arab Emirates'], 'Arabia Saudí': ['Saudi Arabia'],
  'Congo': ['Congo Republic'], 'República Democrática del Congo': ['DR Congo', 'Congo DR']
})) {
  for (const variante of [nombre, ...variantes]) nombres.set(normalizar(variante), nombre);
}

function nombrePais(valor) {
  if (typeof valor !== 'string' || !valor.trim() || /^(world|international|europe|south america|unknown)$/i.test(valor.trim())) return null;
  return nombres.get(normalizar(valor)) || valor.trim();
}

module.exports = { nombrePais };
