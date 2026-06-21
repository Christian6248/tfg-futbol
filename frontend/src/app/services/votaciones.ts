import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class VotacionesService {
  //URL del controlador de votaciones del backend
  private apiUrl = 'http://localhost:4000/api/votaciones';
  constructor(private http: HttpClient) {}

  //obtener jugadores de un partido para mostrar en votaciones
  obtenerJugadoresPartido(id_partido: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/partido/${id_partido}`);
  }

  //envia o actualiza la nota de un jugaodor
  guardarVoto(voto: {id_usuario: string; id_participacion: number; nota: number }): Observable<any> {
    return this.http.post<any>(this.apiUrl, voto);
  }

  //envia la votacion del partido y del arbitro
  votarPartidoGlobal(datosVoto: {id_partido: number; id_usuario: string; nota_partido: number; nota_arbitro: number }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/partido`, datosVoto);  
  }

  //guarda todos los votos de los jugadores
  guardarVotosMasivos(datos: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/jugadores/masiva`, datos);
  }

  //obtener las valoraciones previas
  obtenerVotosPrevios(idUsuario: string, idPartido: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/usuario/${idUsuario}/partido/${idPartido}`);
  }

  // Añade este método dentro de tu VotacionesService junto a los demás
  obtenerMediasComunidad(idPartido: number): Observable<any> {
    return this.http.get(`http://localhost:4000/api/partidos/${idPartido}/medias`);
  }

  private partidosUrl = 'http://localhost:4000/api/partidos';

  obtenerDetallePartido(id_partido: number): Observable<any> {
    return this.http.get<any>(`${this.partidosUrl}/${id_partido}`);
  }
}
