function rolJwt(clave) {
  try { return JSON.parse(Buffer.from(clave.split('.')[1], 'base64url').toString('utf8')).role; }
  catch { return null; }
}

const esClavePublica = clave => typeof clave === 'string' &&
  (clave.startsWith('sb_publishable_') || rolJwt(clave) === 'anon');
const esClaveServicio = clave => typeof clave === 'string' &&
  (clave.startsWith('sb_secret_') || rolJwt(clave) === 'service_role');

module.exports = { esClavePublica, esClaveServicio };
