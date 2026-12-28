import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, Subscription, switchMap, of } from 'rxjs';
import { CompeticionesService, Competicion as DatosCompeticion } from '../../services/competiciones';
import { SeguimientoCompeticiones } from '../../services/seguimiento-competiciones';
import { EquipoCompeticion, FichaCompeticion, FaseCompeticion, PartidoCompeticion, TablaCompeticion,
  fasesEliminatorias, nombreRonda, tablasCompeticion } from '../../utils/clasificacion-competicion';
import { formatearTemporada } from '../../utils/temporada';

type Seccion = 'resumen' | 'tabla' | 'eliminatorias' | 'equipos' | 'partidos';
@Component({
  selector:'app-competicion', standalone:true, imports:[CommonModule,RouterLink],
  templateUrl:'./competicion.html', styleUrl:'./competicion.css'
})
export class Competicion implements OnInit, OnDestroy {
  ficha:FichaCompeticion | null = null; catalogo:DatosCompeticion | null = null;
  tablas:TablaCompeticion[] = []; fases:FaseCompeticion[] = []; equipos:EquipoCompeticion[] = [];
  seccion:Seccion = 'resumen'; cargando = false; error = ''; id = 0; temporada = 0; tablaActiva = 0; limite = 30;
  readonly temporadaTexto = formatearTemporada; readonly ronda = nombreRonda;
  readonly secciones:{ id:Seccion; nombre:string }[] = [
    {id:'resumen',nombre:'Resumen'}, {id:'tabla',nombre:'Clasificación'}, {id:'eliminatorias',nombre:'Eliminatorias'},
    {id:'equipos',nombre:'Equipos'}, {id:'partidos',nombre:'Partidos'}];
  private sub?:Subscription;
  constructor(private ruta:ActivatedRoute, private router:Router, private servicio:CompeticionesService,
    public seguimiento:SeguimientoCompeticiones) {}
  ngOnInit():void { this.seguimiento.cargar(); this.cargar(); }
  cargar():void {
    this.sub?.unsubscribe();
    this.sub = combineLatest([this.ruta.paramMap,this.ruta.queryParamMap,this.servicio.obtenerCatalogo()]).pipe(
      switchMap(([params,query,catalogo]) => {
        this.id = Number(params.get('id')); this.catalogo = catalogo.competiciones.find(c => c.id_competicion === this.id) || null;
        this.temporada = Number(query.get('temporada') || this.catalogo?.temporadas[0]?.temporada);
        this.cargando = true; this.error = ''; this.ficha = null; this.tablaActiva = 0;
        return this.catalogo && this.catalogo.temporadas.some(t => t.temporada === this.temporada)
          ? this.servicio.obtenerFicha(this.id,this.temporada).pipe(catchError(() => {
            this.error = 'No se pudo cargar la competición.'; return of(null);
          })) : of(null);
      })
    ).subscribe({ next:r => {
      this.cargando = false;
      if (!r) { this.error ||= 'Esta temporada no está disponible.'; return; }
      this.ficha = r.datos; this.tablas = tablasCompeticion(r.datos.partidos,r.datos.categoria);
      this.fases = fasesEliminatorias(r.datos.partidos);
      const equipos = new Map<number,EquipoCompeticion>();
      r.datos.partidos.forEach(p => { equipos.set(p.local.id,p.local); equipos.set(p.visitante.id,p.visitante); });
      this.equipos = [...equipos.values()].sort((a,b) => a.nombre.localeCompare(b.nombre));
    }, error:() => { this.cargando = false; this.error = 'No se pudo cargar la competición. Vuelve a abrir la ficha para reintentar.'; } });
  }
  cambiarTemporada(valor:string):void { void this.router.navigate([],{ relativeTo:this.ruta, queryParams:{temporada:Number(valor)} }); }
  logo():string { return [140,39,135,78,61,2,3,848,13,1,4,5,9].includes(this.id)
    ? '/competiciones/' + this.id + '.png' : 'https://media.api-sports.io/football/leagues/' + this.id + '.png'; }
  resultado(p:PartidoCompeticion):string {
    return p.golesLocal == null || p.golesVisitante == null ? '–' : p.golesLocal + ' : ' + p.golesVisitante;
  }
  ngOnDestroy():void { this.sub?.unsubscribe(); }
}
