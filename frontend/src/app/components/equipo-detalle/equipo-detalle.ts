import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EquiposService } from '../../services/equipos'; 

@Component({
  selector: 'app-equipo-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './equipo-detalle.html',
  styleUrl: './equipo-detalle.css',
})
export class EquipoDetalle implements OnInit {
  idEquipo: number = 0;
  equipoData: any = null;
  activeTab: 'datos' | 'partidos' | 'jugadores' = 'datos';
  mensajeError: string = '';

  constructor(
    private route: ActivatedRoute,
    private equiposService: EquiposService
  ) {}

  ngOnInit(): void {
    this.idEquipo = Number(this.route.snapshot.paramMap.get('idEquipo'));
    this.cargarDetalleEquipo();
  }

  cargarDetalleEquipo(): void {
    this.equiposService.obtenerDetalle(this.idEquipo).subscribe({
      next: (res: any) => {
        if(res.exito) {
           this.equipoData = res.datos;
        }
      },
      error: (err) => {
        const errorReal = err.error?.mensaje || err.message;
        console.error("Fallo exacto de Supabase:", errorReal); 
        this.mensajeError = "Fallo DB: " + errorReal; 
      }
    });
  }

  changeTab(tab: 'datos' | 'partidos' | 'jugadores') {
    this.activeTab = tab;
  }
}