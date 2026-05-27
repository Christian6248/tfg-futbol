import { Routes } from '@angular/router';
import { Registro } from './components/registro/registro';
import { Login } from './components/login/login';
import { Votaciones } from './components/votaciones/votaciones';
import { PartidoLista } from './components/partido-lista/partido-lista';
import { Ranking } from './components/ranking/ranking';

export const routes: Routes = [
    // Redirige a login por defecto
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    //Rutas
    { path: 'registro', component: Registro },
    { path: 'login', component: Login },
    { path: 'votaciones/:idPartido', component: Votaciones },
    { path: 'partidos', component: PartidoLista },
    { path: 'ranking', component: Ranking }
];
