import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { VotacionesService } from '../../services/votaciones';
import { Observable } from 'rxjs/internal/Observable';


@Component({
  selector: 'app-votaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './votaciones.html',
  styleUrl: './votaciones.css',
})
export class Votaciones implements OnInit{
  idUsuario: string | null = null;
  idPartidoActivo: number = 0; 
  listaParticipaciones: any[] = []; //aqui se guardarian las participaciones del partido para mostrar en el select
  notaSeleccionada: number = 5;//nota de prueba

  mensajeServidor: string = '';
  errorServidor: boolean = false;

  notaArbitro: number = 5; //nota de prueba para el arbitro
  notaPartido: number = 5; //nota de prueba para el partido en general
  notasPosibles: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  constructor(
    private auth: AuthService,
    private votacionesService: VotacionesService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Obtenemos el ID del usuario
    this.idUsuario = this.auth.obtenerIdUsuario();
    if (!this.idUsuario) {
      this.mensajeServidor = 'No se ha encontrado el ID del usuario. Por favor, inicia sesión.';
      this.errorServidor = true;
      return;
    }

    // Capturamos el idPartido de la URL de forma limpia y lo pasamos a número
    const idParam = this.route.snapshot.paramMap.get('idPartido');
    if (idParam) {
      this.idPartidoActivo = Number(idParam);
      console.log('--- ID de partido capturado desde la URL: ---', this.idPartidoActivo);
      this.cargarJugadores();
    } else {
      this.errorServidor = true;
      this.mensajeServidor = 'No se ha especificado ningún código de partido en la URL.';
    }
  }

  cargarJugadores(): void {
    console.log('--- 2. Lanzando petición al servicio para el partido:', this.idPartidoActivo);

    this.votacionesService.obtenerJugadoresPartido(this.idPartidoActivo).subscribe({
      next: (res) => {
        console.log('--- 3. Respuesta cruda recibida del backend:', res);
        if (res.exito) {
          console.log('Array de datos dentro de res.datos:', res.datos);
          this.listaParticipaciones = res.datos.map((part: any) => ({
            ...part,
            notaSeleccionada: 5 //nota de prueba, aqui se podria cargar la nota previa del usuario si ya voto
          }));
          console.log('listaParticipaciones procesada y lista:', this.listaParticipaciones);
        }
      },
      error: (err) => {
        console.log('--- 4. Error recibido del backend:', err);
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al cargar los jugadores del partido';
      }
    });
  }

  // Método para votar a un jugador individual de la lista
  votarJugador(participacion: any): void {
    if (!this.idUsuario) return;

    const datosVoto = {
      id_usuario: this.idUsuario,
      id_participacion: participacion.id_participacion,
      nota: Number(participacion.notaSeleccionada)
    };

    this.votacionesService.guardarVoto(datosVoto).subscribe({
      next: (res) => {
        this.errorServidor = false;
        this.mensajeServidor = `¡Nota guardada para ${participacion.jugador.nombre}!`;
      },
      error: (err) => {
        this.errorServidor = true;
        this.mensajeServidor = err.error?.mensaje || 'Error al guardar el voto.';
      }
    });
  }

  guardarVotacionGlobal(): void {
    const idUsuarioReal = this.auth.obtenerIdUsuario();
      
      if (!idUsuarioReal) {
        this.errorServidor = true;
        this.mensajeServidor = 'Debes iniciar sesion para poder votar.';
        return;
      }

      const datosGlobales = {
        id_partido: this.idPartidoActivo,
        id_usuario: idUsuarioReal,
        nota_partido: Number(this.notaPartido),
        nota_arbitro: Number(this.notaArbitro)
      };

      //llamamos al servicio
      this.votacionesService.votarPartidoGlobal(datosGlobales).subscribe({
        next: (res: any) => {
          if (res.exito) {
            this.errorServidor = false;
            this.mensajeServidor = 'Notas del partido y arbitro guardadas correctamente.';
            console.log('Votacion del partido guardada con éxito');
          }
        },
        error: (err: any) => {
          this.errorServidor = true;
          this.mensajeServidor = err.error?.mensaje || 'Error al guardar la votacion';
        }
      })
  }

  guardarTodoElFormulario(): void {
    if (!this.idUsuario) return;

    // Mapeamos los votos de los jugadores asegurando que todo sea numérico
    const arrayVotosJugadores = this.listaParticipaciones.map(part => ({
      id_participacion: Number(part.id_participacion),
      nota: Number(part.notaSeleccionada)
    }));

    const payloadJugadores = {
      id_usuario: this.idUsuario,
      votos: arrayVotosJugadores
    };

    // Preparamos los datos del partido con el nombre exacto que espera el servicio
    const datosVoto = {
      id_partido: Number(this.idPartidoActivo),
      id_usuario: this.idUsuario,
      nota_partido: Number(this.notaPartido),
      nota_arbitro: Number(this.notaArbitro)
    };

    this.mensajeServidor = 'Guardando tus valoraciones...';
    this.errorServidor = false;

    console.log('🚀 1. Enviando votos masivos de jugadores:', payloadJugadores);

    // Primer envío: Votos de la plantilla
    this.votacionesService.guardarVotosMasivos(payloadJugadores).subscribe({
      next: (resMasivo) => {
        console.log('✅ 2. Votos masivos guardados correctamente:', resMasivo);
        
        console.log('🚀 3. Enviando valoración global del encuentro:', datosVoto);
        
        // Segundo envío: Notas del encuentro y árbitro
        this.votacionesService.votarPartidoGlobal(datosVoto).subscribe({
          next: (resGlobal) => {
            console.log('✅ 4. Votación global guardada correctamente:', resGlobal);
            this.errorServidor = false;
            this.mensajeServidor = '¡Evaluación del partido completa guardada con éxito! 🎉';
            
          },
          error: (errGlobal) => {
            console.error('❌ Error crítico en el endpoint GLOBAL:', errGlobal);
            this.errorServidor = true;
            this.mensajeServidor = errGlobal.error?.mensaje || 'Error al guardar la valoración del partido y árbitro.';
          }
        });
      },
      error: (errMasivo) => {
        console.error('❌ Error crítico en el endpoint MASIVO de jugadores:', errMasivo);
        this.errorServidor = true;
        this.mensajeServidor = errMasivo.error?.mensaje || 'Error al procesar las notas de los jugadores.';
      }
    });
  }

}
