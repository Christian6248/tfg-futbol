import { Routes } from '@angular/router';

export const routes: Routes = [
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: 'registro', loadComponent: () => import('./components/registro/registro').then(m => m.Registro) },
    { path: 'login', loadComponent: () => import('./components/login/login').then(m => m.Login) },
    { path: 'votaciones/:idPartido', loadComponent: () => import('./components/votaciones/votaciones').then(m => m.Votaciones) },
    { path: 'partidos', loadComponent: () => import('./components/partido-lista/partido-lista').then(m => m.PartidoLista) },
    { path: 'ranking', loadComponent: () => import('./components/ranking/ranking').then(m => m.Ranking) },
    { path: 'buscar', loadComponent: () => import('./components/buscar/buscar').then(m => m.Buscar) },
    { path: 'perfil', loadComponent: () => import('./components/perfil/perfil').then(m => m.Perfil) },
    { path: 'equipo/:idEquipo', loadComponent: () => import('./components/equipo-detalle/equipo-detalle').then(m => m.EquipoDetalle) }, 
    { path: 'jugador/:idJugador', loadComponent: () => import('./components/jugador-detalle/jugador-detalle').then(m => m.JugadorDetalle) },
    { path: '**', redirectTo: 'login' }    
];
