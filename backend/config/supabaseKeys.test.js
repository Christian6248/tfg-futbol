const { esClavePublica, esClaveServicio } = require('./supabaseKeys');

const jwt = role => `cabecera.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.firma`;

test('distingue claves públicas y privilegiadas para evitar configuraciones cruzadas', () => {
  expect(esClavePublica('sb_publishable_prueba')).toBe(true);
  expect(esClavePublica(jwt('anon'))).toBe(true);
  expect(esClavePublica('sb_secret_prueba')).toBe(false);
  expect(esClavePublica(jwt('service_role'))).toBe(false);
  expect(esClaveServicio('sb_secret_prueba')).toBe(true);
  expect(esClaveServicio(jwt('service_role'))).toBe(true);
  expect(esClaveServicio('sb_publishable_prueba')).toBe(false);
  expect(esClaveServicio(undefined)).toBe(false);
});
