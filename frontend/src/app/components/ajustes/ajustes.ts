import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_FUTVOTE } from '../../../environments/api';
import { AuthService } from '../../services/auth';
import { almacenamiento, esVistaPrevia, iniciarVistaPrevia } from '../../services/almacenamiento';
import { CompeticionesService, Competicion } from '../../services/competiciones';
import { InicioService } from '../../services/inicio';
import { PersonalizacionService } from '../../services/personalizacion';
import { SeguimientoCompeticiones } from '../../services/seguimiento-competiciones';
import { agruparClubesPorPais, Club } from '../../utils/clubes';
import { Personalizacion } from '../personalizacion/personalizacion';

type Seccion = 'cuenta' | 'apariencia' | 'futbol' | 'seguridad';

@Component({
  selector: 'app-ajustes',
  standalone: true,
  imports: [FormsModule, RouterLink, Personalizacion],
  templateUrl: './ajustes.html',
  styleUrl: './ajustes.css'
})
export class Ajustes implements OnInit, OnDestroy {
  readonly secciones: { id: Seccion; nombre: string; icono: string }[] = [
    { id: 'cuenta', nombre: 'Cuenta', icono: 'fa-user' },
    { id: 'apariencia', nombre: 'Apariencia', icono: 'fa-palette' },
    { id: 'futbol', nombre: 'Fútbol', icono: 'fa-futbol' },
    { id: 'seguridad', nombre: 'Seguridad', icono: 'fa-shield-halved' }
  ];
  seccion: Seccion = 'cuenta';
  readonly vistaPrevia = esVistaPrevia();
  nombre = '';
  nombreGuardado = '';
  email = '';
  emailNuevo = '';
  passwordActual = '';
  passwordNueva = '';
  passwordRepetida = '';
  tipoCredencial: 'email' | 'password' = 'password';
  mensaje = '';
  error = '';
  guardando = false;
  cargandoCuenta = false;
  errorCuenta = '';
  cargandoFutbol = false;
  errorFutbol = '';
  clubes: Club[] = [];
  competiciones: Competicion[] = [];
  favorito: number | null = null;
  favoritoGuardado: number | null = null;
  seguidas: number[] = [];
  seguidasGuardadas: number[] = [];
  buscarClub = '';
  private readonly subs = new Subscription();
  private cuentaCargada = false;
  private futbolCargado = false;
  private readonly api = API_FUTVOTE;

  constructor(
    public auth: AuthService, private http: HttpClient, private ruta: ActivatedRoute,
    private router: Router, private inicio: InicioService, private catalogo: CompeticionesService,
    private seguimiento: SeguimientoCompeticiones, public personalizacion: PersonalizacionService
  ) {}

  get tieneCuenta(): boolean { return !!this.auth.obtenerIdUsuario() && !this.auth.esInvitado(); }
  get cuentaReal(): boolean { return this.tieneCuenta && !this.auth.esDemo(); }
  get cuentaDisponible(): boolean { return this.cuentaCargada; }
  get gruposClubes() {
    const grupos = agruparClubesPorPais(this.clubes, this.buscarClub);
    if (this.favorito && !grupos.some(g => g.clubes.some(c => c.id_equipo === this.favorito))) {
      const actual = this.clubes.find(c => c.id_equipo === this.favorito);
      if (actual) grupos.unshift({ pais: 'Selección actual', clubes: [actual] });
    }
    return grupos;
  }
  get cambioFavorito(): boolean { return this.favorito !== this.favoritoGuardado; }
  get cambioSeguidas(): boolean { return this.seguidas.join(',') !== this.seguidasGuardadas.join(','); }

  ngOnInit(): void {
    this.subs.add(this.ruta.paramMap.subscribe(params => {
      const valor = params.get('seccion');
      if (!this.secciones.some(s => s.id === valor)) {
        void this.router.navigate(['/app/ajustes/cuenta'], { replaceUrl: true });
        return;
      }
      this.seccion = valor as Seccion;
      this.mensaje = ''; this.error = '';
      this.limpiarCredenciales();
      if (this.seccion === 'cuenta' || this.seccion === 'seguridad') this.cargarCuenta();
      if (this.seccion === 'futbol') this.cargarFutbol();
    }));
  }

  cargarCuenta(): void {
    if (this.cuentaCargada || this.cargandoCuenta || !this.tieneCuenta) return;
    this.errorCuenta = '';
    this.nombre = this.nombreGuardado = almacenamiento().getItem('nickname_usuario') || '';
    this.email = almacenamiento().getItem('email_usuario') || '';
    if (!this.cuentaReal) { this.cuentaCargada = true; return; }
    this.cargandoCuenta = true;
    this.subs.add(this.http.get<{ cuenta: { nickname: string; email: string } }>(this.api + 'auth/cuenta')
      .subscribe({
        next: r => {
          this.nombre = this.nombreGuardado = r.cuenta.nickname;
          this.email = r.cuenta.email;
          almacenamiento().setItem('nickname_usuario', this.nombre);
          almacenamiento().setItem('email_usuario', this.email);
          this.cargandoCuenta = false; this.cuentaCargada = true;
        },
        error: () => { this.cargandoCuenta = false; this.errorCuenta = 'No se pudo cargar la cuenta.'; }
      }));
  }

  guardarNombre(): void {
    const nickname = this.nombre.trim();
    if (!this.tieneCuenta || this.guardando || !nickname || nickname.length > 50 || nickname === this.nombreGuardado) return;
    this.iniciarGuardado();
    this.subs.add(this.http.patch<{ usuario: { nickname: string } }>(this.api + 'auth/perfil', { nickname })
      .subscribe({
        next: r => {
          this.nombre = this.nombreGuardado = r.usuario.nickname;
          almacenamiento().setItem('nickname_usuario', this.nombre);
          this.finalizarGuardado('Nombre actualizado.');
        },
        error: e => this.fallarGuardado(e.error?.mensaje || 'No se pudo guardar el nombre.')
      }));
  }

  cargarFutbol(): void {
    if (this.futbolCargado || this.cargandoFutbol) return;
    this.cargandoFutbol = true; this.errorFutbol = '';
    const peticiones = new Subscription();
    let pendientes = 3, fallo = false;
    const terminar = (error = false) => {
      fallo ||= error;
      if (--pendientes === 0) {
        this.cargandoFutbol = false; this.futbolCargado = !fallo;
        if (fallo) this.errorFutbol = 'No se pudieron cargar todas las preferencias de fútbol.';
      }
    };
    peticiones.add(this.http.get<{ datos: Club[] }>(this.api + 'equipos').subscribe({
      next: r => { this.clubes = r.datos; terminar(); }, error: () => terminar(true)
    }));
    peticiones.add(this.catalogo.obtenerCatalogo().subscribe({
      next: r => { this.competiciones = r.competiciones; terminar(!r.disponible); }, error: () => terminar(true)
    }));
    peticiones.add(this.inicio.obtenerPreferencias().subscribe({
      next: r => {
        this.favorito = this.favoritoGuardado = r.favorito?.id_equipo ?? null;
        this.seguidas = [...r.seguidas]; this.seguidasGuardadas = [...r.seguidas]; this.seguimiento.sincronizar(r.seguidas); terminar();
      }, error: () => terminar(true)
    }));
    this.subs.add(peticiones);
  }

  guardarFavorito(): void {
    if (this.guardando || !this.cambioFavorito) return;
    this.iniciarGuardado();
    const guardarLocal = () => {
      if (this.favorito) almacenamiento().setItem('id_equipo_favorito', String(this.favorito));
      else almacenamiento().removeItem('id_equipo_favorito');
      this.favoritoGuardado = this.favorito;
      this.finalizarGuardado('Club favorito actualizado.');
    };
    if (!this.cuentaReal) { guardarLocal(); return; }
    this.subs.add(this.http.post<{ exito: boolean }>(this.api + 'auth/equipo-favorito',
      { id_equipo_favorito: this.favorito }).subscribe({
      next: r => r.exito ? guardarLocal() : this.fallarGuardado('No se pudo guardar el club.'),
      error: () => this.fallarGuardado('No se pudo guardar el club.')
    }));
  }

  quitarCompeticion(id: number): void { this.seguidas = this.seguidas.filter(n => n !== id); }
  moverCompeticion(id: number, direccion: number): void {
    const i = this.seguidas.indexOf(id), destino = i + direccion;
    if (i < 0 || destino < 0 || destino >= this.seguidas.length) return;
    const orden = [...this.seguidas];
    [orden[i], orden[destino]] = [orden[destino], orden[i]];
    this.seguidas = orden;
  }
  nombreCompeticion(id: number): string {
    return this.competiciones.find(c => c.id_competicion === id)?.nombre || 'Competición ' + id;
  }
  guardarCompeticiones(): void {
    if (this.guardando || !this.cambioSeguidas) return;
    this.iniciarGuardado();
    const orden = [...this.seguidas];
    this.subs.add(this.seguimiento.guardar(orden).subscribe({
      next: () => { this.seguidasGuardadas = orden; this.finalizarGuardado('Competiciones actualizadas.'); },
      error: () => this.fallarGuardado('No se pudieron guardar las competiciones.')
    }));
  }

  cambiarTipo(tipo: 'email' | 'password'): void {
    this.tipoCredencial = tipo; this.mensaje = ''; this.error = ''; this.limpiarCredenciales();
  }
  private limpiarCredenciales(): void {
    this.passwordActual = ''; this.passwordNueva = ''; this.passwordRepetida = ''; this.emailNuevo = '';
  }
  guardarCredenciales(): void {
    if (!this.cuentaReal || this.guardando || !this.passwordActual) return;
    const nuevo = this.tipoCredencial === 'email' ? this.emailNuevo.trim() : this.passwordNueva;
    if (this.tipoCredencial === 'password' && (nuevo.length < 12 || nuevo.length > 128 || nuevo !== this.passwordRepetida)) {
      this.error = 'Las contraseñas deben coincidir y tener entre 12 y 128 caracteres.'; return;
    }
    this.iniciarGuardado();
    this.subs.add(this.http.post<{ email: string; emailPendiente: boolean }>(this.api + 'auth/credenciales',
      { tipo: this.tipoCredencial, actual: this.passwordActual, nuevo }).subscribe({
      next: r => {
        this.email = r.email;
        almacenamiento().setItem('email_usuario', r.email);
        this.limpiarCredenciales();
        this.finalizarGuardado(r.emailPendiente ? 'Revisa tu correo para confirmar el cambio.' : 'Acceso actualizado.');
      },
      error: e => { this.passwordActual = ''; this.fallarGuardado(e.error?.mensaje || 'No se pudo actualizar el acceso.'); }
    }));
  }
  cerrarSesion(): void {
    if (this.vistaPrevia) { iniciarVistaPrevia(); void this.router.navigate(['/app/feed']); return; }
    this.auth.logout(); void this.router.navigate(['/login']);
  }
  private iniciarGuardado(): void { this.guardando = true; this.mensaje = ''; this.error = ''; }
  private finalizarGuardado(mensaje: string): void { this.guardando = false; this.mensaje = mensaje; }
  private fallarGuardado(error: string): void { this.guardando = false; this.error = error; }
  ngOnDestroy(): void { this.subs.unsubscribe(); this.limpiarCredenciales(); }
}
