import { Routes } from '@angular/router';
import { Registro } from './components/registro/registro';
import { Login } from './components/login/login';
import { Votaciones } from './components/votaciones/votaciones';
import { PartidoLista } from './components/partido-lista/partido-lista';
import { Ranking } from './components/ranking/ranking';
import { Buscar } from './components/buscar/buscar';
import { Perfil } from './components/perfil/perfil';
import { EquipoDetalle } from './components/equipo-detalle/equipo-detalle';
import { JugadorDetalle } from './components/jugador-detalle/jugador-detalle';

export const routes: Routes = [
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: 'registro', component: Registro },
    { path: 'login', component: Login },
    { path: 'votaciones/:idPartido', component: Votaciones },
    { path: 'partidos', component: PartidoLista },
    { path: 'ranking', component: Ranking },
    { path: 'buscar', component: Buscar },
    { path: 'perfil', component: Perfil },
    { path: 'equipo/:idEquipo', component: EquipoDetalle }, 
    { path: 'jugador/:idJugador', component: JugadorDetalle },
    { path: '**', redirectTo: 'login' }    
];
