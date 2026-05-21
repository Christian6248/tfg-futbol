import { Routes } from '@angular/router';
import { Registro } from './components/registro/registro';
import { Login } from './components/login/login';

export const routes: Routes = [
    //ruta por defecto que redirige a login
    { path: '', redirectTo: 'login', pathMatch: 'full' },

    //nueva ruta de registro
    { path: 'registro', component: Registro },
    //nueva ruta de login
    { path: 'login', component: Login }
];
