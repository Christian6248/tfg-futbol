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

  //envia o actualiza la nota de un jugaodor
  guardarVoto(voto: {id_usuario: string; id_participacion: number; nota: number }): Observable<any> {
    return this.http.post<any>(this.apiUrl, voto);
  }
}
