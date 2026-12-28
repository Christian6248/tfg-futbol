import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PersonalizacionService } from '../../services/personalizacion';
import { CATALOGO_ADORNOS, CATALOGO_CAMPOS, CATALOGO_TEMAS, AdornoId, CampoId, TemaId } from '../../utils/catalogo-personalizacion';

@Component({
  selector: 'app-personalizacion', standalone: true, imports: [RouterLink],
  templateUrl: './personalizacion.html', styleUrl: './personalizacion.css'
})
export class Personalizacion implements OnInit {
  readonly temas = CATALOGO_TEMAS;
  readonly campos = CATALOGO_CAMPOS;
  readonly adornos = CATALOGO_ADORNOS;
  temaVista: TemaId | null = null;
  constructor(public servicio: PersonalizacionService) {}
  ngOnInit(): void { this.servicio.actualizarPuntos(); }
  get preferencias() { return this.servicio.tema.preferencias(); }
  get temaPrevisualizado(): TemaId { return this.temaVista || this.preferencias.tema; }
  get minimoTema():number { return this.temas.find(t => t.id === this.temaPrevisualizado)?.puntos || 0; }
  get adornoVista():AdornoId { return this.temaVista ? this.adornoParaTema(this.temaVista) : this.preferencias.adorno; }
  private adornoParaTema(tema:TemaId):AdornoId {
    const adornos:Record<TemaId,AdornoId> = {
      claro:'ninguno', oscuro:'ninguno', matrix:'ninguno', navidad:'nieve', halloween:'telarana',
      pascua:'flores', verano:'sol', estadio:'ninguno', aurora:'ninguno', arena:'ninguno',
      granate:'ninguno', oceano:'ninguno', lavanda:'ninguno', retro:'ninguno'
    };
    return adornos[tema];
  }
  previsualizarTema(tema:TemaId):void { this.temaVista = tema; }
  elegirTema(tema: TemaId): void {
    this.servicio.guardar({ ...this.preferencias, tema, adorno: this.adornoParaTema(tema) });
  }
  elegirCampo(campo: CampoId): void { this.servicio.guardar({ ...this.preferencias, campo }); }
  elegirAdorno(adorno: AdornoId): void { this.servicio.guardar({ ...this.preferencias, adorno }); }
}
