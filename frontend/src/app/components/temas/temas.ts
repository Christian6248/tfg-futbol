import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Personalizacion } from '../personalizacion/personalizacion';

@Component({
  selector: 'app-temas', standalone: true, imports: [RouterLink, Personalizacion],
  template: `<main class="temas-page">
    <a routerLink="/app/perfil">← Mi perfil</a>
    <h1>Temas y personalización</h1>
    <app-personalizacion />
  </main>`,
  styles: [`.temas-page { max-width:860px; margin:auto; display:grid; gap:16px; padding-bottom:24px; color:var(--fv-text-main); }
    h1 { margin:0; font-size:clamp(26px,5vw,36px); letter-spacing:-.035em; }
    a { color:var(--fv-text-muted); text-decoration:none; font-weight:650; }`]
})
export class Temas {}
