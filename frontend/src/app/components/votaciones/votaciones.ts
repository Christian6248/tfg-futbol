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
    this.votacionesService.obtenerJugadoresPartido(this.idPartidoActivo).subscribe({
      next: (res: any) => {
        // Asumiendo que res.datos contiene el array de participaciones del backend
        this.listaParticipaciones = res.datos || [];
        
        // Inicializamos a 5 por defecto por si acaso no hay votos previos
        this.listaParticipaciones.forEach(part => part.notaSeleccionada = 5);
        this.notaPartido = 5;
        this.notaArbitro = 5;

        // Si hay un usuario logueado, vamos a buscar si tiene votos guardados en Supabase
        if (this.idUsuario) {
          this.cargarVotosPreviosDelUsuario();
        }
      },
      error: (err) => {
        console.error('Error al cargar jugadores:', err);
        this.errorServidor = true;
        this.mensajeServidor = 'Error al cargar la plantilla del partido.';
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

    console.log(' Enviando votos masivos de jugadores:', payloadJugadores);

    // Primer envío: Votos de la plantilla
    this.votacionesService.guardarVotosMasivos(payloadJugadores).subscribe({
      next: (resMasivo) => {
        console.log(' Votos masivos guardados correctamente:', resMasivo);
        
        console.log(' Enviando valoración global del encuentro:', datosVoto);
        
        // Segundo envío: Notas del encuentro y árbitro
        this.votacionesService.votarPartidoGlobal(datosVoto).subscribe({
          next: (resGlobal) => {
            console.log(' Votación global guardada correctamente:', resGlobal);
            this.errorServidor = false;
            this.mensajeServidor = '¡Evaluación del partido completa guardada con éxito! 🎉';
            
          },
          error: (errGlobal) => {
            console.error(' Error crítico en el endpoint GLOBAL:', errGlobal);
            this.errorServidor = true;
            this.mensajeServidor = errGlobal.error?.mensaje || 'Error al guardar la valoración del partido y árbitro.';
          }
        });
      },
      error: (errMasivo) => {
        console.error(' Error crítico en el endpoint MASIVO de jugadores:', errMasivo);
        this.errorServidor = true;
        this.mensajeServidor = errMasivo.error?.mensaje || 'Error al procesar las notas de los jugadores.';
      }
    });
  }


  cargarVotosPreviosDelUsuario(): void {
    if (!this.idUsuario || !this.idPartidoActivo) return;

    this.votacionesService.obtenerVotosPrevios(this.idUsuario, this.idPartidoActivo).subscribe({
      next: (res: any) => {
        if (res.exito) {
          console.log(' Votos previos recuperados del backend:', res);

          // Si hay voto global (partido y árbitro), lo precargamos
          if (res.votoGlobal) {
            this.notaPartido = res.votoGlobal.nota_partido;
            this.notaArbitro = res.votoGlobal.nota_arbitro;
            console.log(` Notas globales restauradas -> Partido: ${this.notaPartido}, Árbitro: ${this.notaArbitro}`);
          }

          // Si hay votos de jugadores, recorremos la lista del HTML y cruzamos los IDs
          if (res.votosJugadores && Object.keys(res.votosJugadores).length > 0) {
            this.listaParticipaciones.forEach(part => {
              // Si el ID de esta participación existe en el mapa que nos manda el backend, le asignamos su nota
              if (res.votosJugadores[part.id_participacion] !== undefined) {
                part.notaSeleccionada = res.votosJugadores[part.id_participacion];
              }
            });
            console.log(' Notas de la plantilla restauradas en los selectores.');
          }
        }
      },
      error: (err) => {
        console.warn(' No se pudieron recuperar votos previos (puede ser la primera vez que vota):', err);
      }
    });
  }

  irAlLogin(): void {
    this.router.navigate(['/login']);
  }
}
