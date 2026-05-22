import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { VotacionesService } from '../../services/votaciones';


@Component({
  selector: 'app-votaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './votaciones.html',
  styleUrl: './votaciones.css',
})
export class Votaciones implements OnInit{
  idUsuario: string | null = null;
  idParticipacion: number = 4796; //participacion de prueba
  notaSeleccionada: number = 5;//nota de prueba

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  //array del 1 al 10 para mostrar en el select
  notasPosibles: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  constructor(
    private auth: AuthService,
    private votacionesService: VotacionesService
  ) {}

  ngOnInit(): void {
    //obtenemos el ID del usuario al cargar el componente
    this.idUsuario = this.auth.obtenerIdUsuario();
    if(!this.idUsuario) {
      this.mensajeServidor = 'No se ha encontrado el ID del usuario. Por favor, inicia sesión.';
      this.errorServidor = true;
    }
  }

  enviarVotacion(): void {
    if(!this.idUsuario) return;

    const datosVoto = {
      id_usuario: this.idUsuario,
      id_participacion: this.idParticipacion,
      nota: Number(this.notaSeleccionada)
    };

    this.votacionesService.guardarVoto(datosVoto).subscribe({
      next: (res) => {
        this.errorServidor = false;
        this.mensajeServidor = res.mensaje || 'Voto guardado exitosamente.';
      },
      error: (err) => {
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al guardar la votacion';
      }
    });
  }
}
