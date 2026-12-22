import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PerfilPublico, SocialService } from '../../services/social';
import { colorNota, degradadoTarjetaNota } from '../../utils/color-nota';
import { resumenFeed } from '../../utils/resumen-feed';

@Component({
  selector: 'app-persona', standalone: true, imports: [CommonModule, RouterLink],
  template: `
    <section class="persona">
      <a routerLink="/app/feed">← Volver a la comunidad</a>
      <p *ngIf="cargando" role="status">Cargando perfil…</p>
      <p *ngIf="error" role="alert">{{ error }}</p>
      <ng-container *ngIf="perfil as p">
        <header>
          <span class="avatar">{{ p.nickname.charAt(0).toUpperCase() }}</span>
          <h1>{{ p.nickname }}</h1>
          <button *ngIf="!p.propio" type="button" [class.siguiendo]="p.siguiendo" [disabled]="pendiente" (click)="seguir()">{{ p.siguiendo ? 'Dejar de seguir' : 'Seguir' }}</button>
        </header>
        <h2>Valoraciones recientes</h2>
        <p *ngIf="!p.actividad.length">Todavía no hay valoraciones.</p>
        <a class="actividad" *ngFor="let entrada of p.actividad" [routerLink]="['/app/feed/valoracion', entrada.id]"
          [class.tarjeta-ondas]="resumen(entrada).nota != null" [class.con-nota]="resumen(entrada).nota != null"
          [style.--nota-rgb]="colorNota(resumen(entrada).nota)"
          [style.--nota-degradado]="degradado(resumen(entrada).nota)">
          <span>Jornada {{ entrada.jornada }}</span>
          <strong>{{ entrada.local }} {{ entrada.goles_local ?? '–' }} : {{ entrada.goles_visitante ?? '–' }} {{ entrada.visitante }}</strong>
          <span>{{ resumen(entrada).titulo }}</span>
        </a>
      </ng-container>
    </section>
  `,
  styleUrl: './persona.css'
})
export class Persona implements OnInit {
  perfil: PerfilPublico | null = null;
  cargando = false;
  pendiente = false;
  error = '';
  readonly resumen = resumenFeed;
  readonly colorNota = colorNota;
  readonly degradado = degradadoTarjetaNota;
  constructor(private route: ActivatedRoute, private social: SocialService) {}
  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.cargando = true; this.error = ''; this.perfil = null;
      this.social.perfil(params.get('id') || '').subscribe({
        next: res => { this.perfil = res.datos; this.cargando = false; },
        error: () => { this.cargando = false; this.error = 'No se pudo cargar el perfil.'; }
      });
    });
  }
  seguir(): void {
    const p = this.perfil;
    if (!p || p.propio || this.pendiente) return;
    this.pendiente = true; this.error = '';
    this.social.seguir(p.id_usuario, !p.siguiendo).subscribe({
      next: res => { p.siguiendo = res.siguiendo; this.pendiente = false; },
      error: () => { this.pendiente = false; this.error = 'No se pudo actualizar el seguimiento.'; }
    });
  }
}
