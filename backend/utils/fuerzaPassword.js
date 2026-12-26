// El análisis se realiza en memoria. No se envían contraseñas a servicios externos.
let verificador;

function puntuacionPassword(password, datos = {}) {
  if (!verificador) {
    const { ZxcvbnFactory } = require('@zxcvbn-ts/core');
    const comun = require('@zxcvbn-ts/language-common');
    const ingles = require('@zxcvbn-ts/language-en');
    const espanol = require('@zxcvbn-ts/language-es-es');
    verificador = new ZxcvbnFactory({
      graphs: comun.adjacencyGraphs,
      dictionary: { ...comun.dictionary, ...ingles.dictionary, ...espanol.dictionary }
    });
  }
  const correo = typeof datos.email === 'string' ? datos.email.trim() : '';
  const nombre = typeof datos.nickname === 'string' ? datos.nickname.trim() : '';
  return verificador.check(password.slice(0, 100), [correo, correo.split('@')[0], nombre, 'FutVote']
    .filter(Boolean)).score;
}

module.exports = { puntuacionPassword };
