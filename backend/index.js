require('dotenv').config();
const {sincronizarEquipos} = require('./services/equipoServices');
const {sincronizarJugadores} = require('./services/jugadorService');
const {sincronizarArbitros} = require('./services/arbitroService');
const {sincronizarPartidos} = require('./services/partidoService');
const {sincronizarParticipaciones} = require('./services/participacionService');

async function iniciarApp() {
    console.log("Iniciando aplicación...");

    //llamadas a otros servicios en el futuro

    //await sincronizarEquipos();
    //await sincronizarJugadores();
    //await sincronizarArbitros();
    //await sincronizarPartidos();
    await sincronizarParticipaciones();

    console.log("Aplicación iniciada correctamente.");
}

iniciarApp();