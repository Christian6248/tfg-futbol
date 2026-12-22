import { Component, OnInit, isDevMode } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EntradaFeed, PerfilSocial, SocialService } from '../../services/social';
import { AuthService } from '../../services/auth';
import { buscarEjemplo, comunidadEjemplo, feedEjemplo, restaurarEjemplos, seguirEjemplo } from '../../demo/social-demo';
import { timeout } from 'rxjs';
import { colorNota, fondoNota, degradadoTarjetaNota } from '../../utils/color-nota';
import { resumenFeed } from '../../utils/resumen-feed';
import { EstadoPartidoComponent, estadoPartido, etiquetasEstado } from '../estado-partido/estado-partido';

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, EstadoPartidoComponent],
  templateUrl: './feed.html',
  styleUrl: './feed.css'
})
export class Feed implements OnInit {
  readonly estadoPartido = estadoPartido;
  readonly etiquetasEstado = etiquetasEstado;
  readonly colorNota = colorNota;
  readonly fondoNota = fondoNota;
  readonly degradadoNota = degradadoTarjetaNota;
  readonly resumenFeed = resumenFeed;
  readonly logosFallidos = new Set<string>();
  marcarLogoFallido(url: string | null | undefined): void { if (url) this.logosFallidos.add(url); }
  entradas: EntradaFeed[] = [];
  perfiles: PerfilSocial[] = [];
  vista: 'actividad' | 'personas' = 'actividad';
  consulta = '';
  cargando = false;
  buscado = false;
  hayMas = false;
  error = '';
  aviso = '';
  modoEjemplo = false;
  seguidos = false;
  get pestanaActiva(): 'comunidad' | 'siguiendo' | 'personas' {
    return this.vista === 'personas' ? 'personas' : this.seguidos ? 'siguiendo' : 'comunidad';
  }
  pendientes = new Set<string>();
  private solicitud = 0;

  constructor(private social: SocialService, public auth: AuthService) {}
  get permiteEjemplos(): boolean { return isDevMode() || this.auth.esDemo(); }
  ngOnInit(): void {
    if (this.auth.esDemo()) this.mostrarEjemplos();
    else if (this.auth.isSessionActive()) this.cargar();
  }
  cambiarOrigen(seguidos: boolean): void {
    if (this.vista === 'actividad' && this.seguidos === seguidos) return;
    this.seguidos = seguidos;
    this.vista = 'actividad';
    this.error = '';
    if (this.modoEjemplo) this.entradas = seguidos ? feedEjemplo() : comunidadEjemplo();
    else this.cargar();
  }

  mostrarEjemplos(): void {
    if (!this.permiteEjemplos) return;
    this.solicitud++;
    this.modoEjemplo = true;
    this.vista = 'actividad';
    this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
    this.perfiles = [];
    this.hayMas = false;
    this.cargando = false;
    this.error = '';
    this.aviso = '';
  }

  cargar(mas = false): void {
    const solicitud = ++this.solicitud;
    if (this.modoEjemplo) this.entradas = [];
    this.modoEjemplo = false;
    this.cargando = true;
    this.aviso = '';
    this.error = '';
    this.social.feed(mas ? this.entradas.length : 0, this.seguidos).pipe(timeout(15000)).subscribe({
      next: res => {
        if (solicitud !== this.solicitud) return;
        this.modoEjemplo = false;
        this.entradas = mas ? [...this.entradas, ...res.datos] : res.datos;
        this.hayMas = res.datos.length === 20;
        this.cargando = false;
      },
      error: () => {
        if (solicitud !== this.solicitud) return;
        this.cargando = false;
        this.error = mas ? 'No se pudo cargar más actividad. Inténtalo de nuevo.' : 'No se pudo cargar la actividad real. Inténtalo de nuevo.';
      }
    });
  }

  cambiarVista(vista: 'actividad' | 'personas'): void {
    if (this.modoEjemplo) this.solicitud++;
    this.vista = vista;
    this.error = '';
    if (vista === 'actividad') {
      if (this.modoEjemplo) this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
      else this.cargar();
    }
  }
  restaurar(): void {
    restaurarEjemplos();
    this.mostrarEjemplos();
  }
  buscar(): void {
    if (this.consulta.trim().length < 2) return;
    this.buscado = true;
    this.error = '';
    if (this.modoEjemplo) {
      this.perfiles = buscarEjemplo(this.consulta);
      return;
    }
    this.cargando = true;
    this.social.buscar(this.consulta.trim()).pipe(timeout(5000)).subscribe({
      next: res => { this.perfiles = res.datos; this.cargando = false; },
      error: () => { this.cargando = false; this.error = 'No se pudieron buscar perfiles.'; }
    });
  }

  seguir(perfil: PerfilSocial): void {
    if (this.modoEjemplo) {
      perfil.siguiendo = seguirEjemplo(perfil.id_usuario, !perfil.siguiendo);
      this.entradas = this.seguidos ? feedEjemplo() : comunidadEjemplo();
      return;
    }
    if (this.pendientes.has(perfil.id_usuario)) return;
    this.pendientes.add(perfil.id_usuario); this.error = '';
    this.social.seguir(perfil.id_usuario, !perfil.siguiendo).pipe(timeout(5000)).subscribe({
      next: res => { perfil.siguiendo = res.siguiendo; this.pendientes.delete(perfil.id_usuario); },
      error: () => { this.pendientes.delete(perfil.id_usuario); this.error = 'No se pudo actualizar el seguimiento.'; }
    });
  }
}
