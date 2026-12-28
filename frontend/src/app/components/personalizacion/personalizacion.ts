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
  constructor(public servicio: PersonalizacionService) {}
  ngOnInit(): void { this.servicio.actualizarPuntos(); }
  get preferencias() { return this.servicio.tema.preferencias(); }
  elegirTema(tema: TemaId): void {
    const adornos: Partial<Record<TemaId, AdornoId>> = {
      claro: 'ninguno', oscuro: 'ninguno', matrix: 'ninguno', navidad: 'nieve',
      halloween: 'telarana', pascua: 'flores', verano: 'sol'
    };
    this.servicio.guardar({ ...this.preferencias, tema, adorno: adornos[tema] || 'ninguno' });
  }
  elegirCampo(campo: CampoId): void { this.servicio.guardar({ ...this.preferencias, campo }); }
  elegirAdorno(adorno: AdornoId): void { this.servicio.guardar({ ...this.preferencias, adorno }); }
}
