import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompeticionesService, Competicion } from '../../services/competiciones';
import { formatearTemporada } from '../../utils/temporada';

@Component({
  selector:'app-competiciones', standalone:true, imports:[RouterLink],
  template:`<main class="catalogo">
    <a routerLink="/app/partidos">← Partidos</a><h1>Competiciones</h1>
    @if (cargando) { <p role="status">Cargando competiciones…</p> }
    @if (error) { <p role="alert">No se pudo cargar el catálogo. <button (click)="cargar()">Reintentar</button></p> }
    <label>Buscar competición <input type="search" [value]="busqueda" (input)="busqueda = $any($event.target).value" placeholder="Nombre o país"></label>
    <div class="lista">
      @for (c of filtradas; track c.id_competicion) {
        @if (c.temporadas.length) {
          <a class="tarjeta" [routerLink]="['/app/competicion',c.id_competicion]" [queryParams]="{temporada:c.temporadas[0].temporada}">
            <img [src]="logo(c.id_competicion)" alt="" (error)="$any($event.target).style.visibility = 'hidden'">
            <span><strong>{{ c.nombre }}</strong><small>{{ c.pais }} · {{ temporada(c.temporadas[0].temporada) }}</small></span><b>›</b>
          </a>
        }
      } @empty { @if (!cargando && !error) { <p>No hay coincidencias.</p> } }
    </div>
  </main>`,
  styles:[`.catalogo { max-width:860px; margin:auto; display:grid; gap:16px; color:var(--fv-text-main); }
    h1 { margin:0; letter-spacing:-.04em; } a { color:var(--fv-text-muted); text-decoration:none; }
    label { display:grid; gap:6px; font-weight:650; } input { min-height:44px; padding:0 12px; border:1px solid var(--fv-panel-line); border-radius:12px; background:var(--fv-control-bg); color:var(--fv-text-main); font:inherit; }
    .lista { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr)); gap:10px; }
    .tarjeta { display:flex; align-items:center; gap:12px; min-height:74px; padding:12px; border:1px solid var(--fv-panel-line); border-radius:15px; background:var(--fv-panel-bg); color:var(--fv-text-main); }
    img { width:42px; height:42px; object-fit:contain; } span { display:grid; gap:3px; flex:1; } small { color:var(--fv-text-muted); } b { font-size:22px; }`]
})
export class Competiciones implements OnInit {
  lista:Competicion[] = []; busqueda = ''; cargando = false; error = false;
  readonly temporada = formatearTemporada;
  constructor(private servicio:CompeticionesService) {}
  ngOnInit():void { this.cargar(); }
  cargar():void {
    this.cargando = true; this.error = false;
    this.servicio.obtenerCatalogo().subscribe({ next:r => { this.lista = r.competiciones; this.cargando = false; },
      error:() => { this.error = true; this.cargando = false; } });
  }
  get filtradas():Competicion[] {
    const q = this.busqueda.trim().toLocaleLowerCase('es');
    return this.lista.filter(c => (c.nombre + ' ' + c.pais).toLocaleLowerCase('es').includes(q));
  }
  logo(id:number):string { return [140,39,135,78,61,2,3,848,13,1,4,5,9].includes(id)
    ? '/competiciones/' + id + '.png' : 'https://media.api-sports.io/football/leagues/' + id + '.png'; }
}
