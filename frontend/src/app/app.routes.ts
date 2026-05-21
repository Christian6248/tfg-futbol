import { Routes } from '@angular/router';
import { Registro } from './components/registro/registro';

export const routes: Routes = [
    //ruta por defecto que redirige a registro
    { path: '', redirectTo: 'registro', pathMatch: 'full' },

    //nueva ruta de registro
    { path: 'registro', component: Registro },
];
