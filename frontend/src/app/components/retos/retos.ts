import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { GrupoDetalle, GruposService, ListaGrupos, PartidoProximo, Reto } from '../../services/grupos';

@Component({
  selector: 'app-retos', standalone: true, imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './retos.html', styleUrl: './retos.css', changeDetection: ChangeDetectionStrategy.Eager
})
export class Retos implements OnInit, OnDestroy {
  lista: ListaGrupos = { grupos: [], invitaciones: [] };
  grupo: GrupoDetalle | null = null;
  partidos: PartidoProximo[] = [];
  nombreGrupo = '';
  nombreInvitado = '';
  partidoSeleccionado = '';
  valores: Record<string, number | null> = {};
  ocupado = false;
  error = '';
  aviso = '';
  cargandoPartidos = false;
  partidosConsultados = false;
  textoPartido = '';
  fechaPartido = '';
  private temporizador?: ReturnType<typeof setInterval>;
  private activo = true;
  constructor(private api: GruposService, public auth: AuthService, private cd: ChangeDetectorRef) {}
  get soyCreador(): boolean { return !!this.grupo && this.grupo.creador === this.auth.obtenerIdUsuario(); }
  get clasificacion() { return [...(this.grupo?.miembros || [])].sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre)); }
  abierto(r: Reto): boolean { return Date.now() < new Date(r.inicio).getTime(); }
  miValor(r: Reto): number | null {
    return r.pronosticos.find(p => p.usuario === this.auth.obtenerIdUsuario())?.valor ?? null;
  }
  ngOnInit(): void {
    if (this.auth.esDemo()) return;
    this.cargarLista();
    this.temporizador = setInterval(() => {
      if (this.grupo?.retos.some(r => !r.resuelto && Date.now() >= new Date(r.cierre).getTime()) && !this.ocupado) {
        this.abrirGrupo(this.grupo.id, false);
      }
    }, 60000);
  }
  ngOnDestroy(): void { this.activo = false; clearInterval(this.temporizador); }
  private fallar(e: any): void {
    if (!this.activo) return;
    this.ocupado = false; this.cargandoPartidos = false;
    this.error = e?.error?.mensaje || 'No se pudo completar la operación. Inténtalo de nuevo.';
    this.cd.markForCheck();
  }
  cargarLista(): void {
    this.ocupado = true; this.error = '';
    this.api.accion<ListaGrupos>('listar').subscribe({
      next: r => { if (!this.activo) return; this.lista = r.datos; this.ocupado = false; this.cd.markForCheck(); },
      error: e => this.fallar(e)
    });
  }
  volver(): void { this.grupo = null; this.aviso = ''; this.cargarLista(); }
  abrirGrupo(id: string, mostrarCarga = true): void {
    if (mostrarCarga) { this.ocupado = true; this.error = ''; this.aviso = ''; }
    this.api.accion<GrupoDetalle>('detalle', { grupo: id }).subscribe({
      next: r => {
        if (!this.activo) return;
        this.grupo = r.datos; this.ocupado = false;
        for (const reto of r.datos.retos) this.valores[reto.id] = this.miValor(reto);
        this.cd.markForCheck();
      }, error: e => this.fallar(e)
    });
  }
  private ejecutar(accion: string, datos: Record<string, unknown>, alGuardar: (r: any) => void): void {
    if (this.ocupado) return;
    this.ocupado = true; this.error = ''; this.aviso = '';
    this.api.accion<any>(accion, datos).subscribe({
      next: r => { if (!this.activo) return; this.ocupado = false; alGuardar(r.datos); this.cd.markForCheck(); },
      error: e => this.fallar(e)
    });
  }
  crearGrupo(): void {
    if (this.nombreGrupo.trim().length < 2) return;
    this.ejecutar('crear', { nombre: this.nombreGrupo.trim() }, r => {
      this.nombreGrupo = ''; this.abrirGrupo(r.id);
    });
  }
  responder(id: string, aceptar: boolean): void {
    this.ejecutar('responder', { grupo: id, aceptar }, () => { this.aviso = aceptar ? 'Invitación aceptada.' : 'Invitación rechazada.'; this.cargarLista(); });
  }
  invitar(): void {
    if (!this.grupo || !this.nombreInvitado.trim()) return;
    this.ejecutar('invitar', { grupo: this.grupo.id, nombre: this.nombreInvitado.trim() }, () => {
      this.nombreInvitado = ''; this.aviso = 'Invitación enviada.';
    });
  }
  cargarPartidos(): void {
    this.cargandoPartidos = true; this.error = '';
    let desde: string | null = null, hasta: string | null = null;
    if (this.fechaPartido) {
      const inicio = new Date(this.fechaPartido + 'T00:00:00');
      const fin = new Date(inicio); fin.setDate(fin.getDate() + 1);
      if (Number.isFinite(inicio.getTime())) { desde = inicio.toISOString(); hasta = fin.toISOString(); }
    }
    this.api.accion<PartidoProximo[]>('partidos', { texto: this.textoPartido.trim(), desde, hasta }).subscribe({
      next: r => { if (!this.activo) return; this.partidos = r.datos; this.partidosConsultados = true; this.cargandoPartidos = false; this.cd.markForCheck(); },
      error: e => this.fallar(e)
    });
  }
  crearReto(): void {
    if (!this.grupo || !this.partidoSeleccionado) return;
    const grupo = this.grupo.id;
    this.ejecutar('crear_reto', { grupo, partido: Number(this.partidoSeleccionado) }, () => {
      this.partidoSeleccionado = ''; this.aviso = 'Reto creado.'; this.abrirGrupo(grupo, false);
    });
  }
  guardarPronostico(r: Reto): void {
    const valor = this.valores[r.id];
    if (!this.grupo || valor == null || !Number.isFinite(valor) || valor < 0 || valor > 10 || Math.abs(Math.round(valor * 10) - valor * 10) > 0.000001) {
      this.error = 'Introduce una nota entre 0 y 10 con un decimal como máximo.'; return;
    }
    const grupo = this.grupo.id;
    this.ejecutar('pronosticar', { grupo, reto: r.id, valor }, () => {
      this.aviso = 'Pronóstico guardado.'; this.abrirGrupo(grupo, false);
    });
  }
}
