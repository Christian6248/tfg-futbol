import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { fragmentoInvitacion } from '../../utils/invitacion-grupo';
import { AuthService } from '../../services/auth';
import { guardarPerfilSesion } from '../../services/sesion-local';
import { EquiposService } from '../../services/equipos';
import { agruparClubesPorPais, Club, GrupoClubes } from '../../utils/clubes';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registro.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './registro.css',
})
export class Registro implements OnInit {
  readonly formRegistro: FormGroup;
  paso = 1;
  verPassword = false;
  enviando = false;
  completado = false;
  get invitacion(): string | null { return fragmentoInvitacion(this.route.snapshot.fragment); }
  mensajeServidor = '';
  listaEquipos: Club[] = [];
  busqueda = '';
  cargandoClubes = false;
  errorClubes = false;
  campoServidor = '';
  gruposAbiertos = new Set<string>();
  private cacheGrupos: { lista: Club[]; busqueda: string; grupos: GrupoClubes[] } | null = null;

  constructor(
    fb: FormBuilder,
    private authService: AuthService,
    private equiposService: EquiposService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.formRegistro = fb.group({
      nickname: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/\S/)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
      id_equipo_favorito: [null]
    });
  }

  ngOnInit(): void {
    this.cargarClubes();
  }

  cargarClubes(): void {
    this.cargandoClubes = true;
    this.errorClubes = false;
    this.equiposService.obtenerTodos().subscribe({
      next: (res) => {
        this.listaEquipos = res.exito && Array.isArray(res.datos) ? res.datos : [];
        this.errorClubes = !res.exito;
        this.cargandoClubes = false;
      },
      error: () => {
        this.errorClubes = true;
        this.cargandoClubes = false;
      }
    });
  }

  get clubesPorPais(): GrupoClubes[] {
    if (!this.cacheGrupos || this.cacheGrupos.lista !== this.listaEquipos || this.cacheGrupos.busqueda !== this.busqueda) {
      this.cacheGrupos = { lista: this.listaEquipos, busqueda: this.busqueda,
        grupos: agruparClubesPorPais(this.listaEquipos, this.busqueda) };
    }
    return this.cacheGrupos.grupos;
  }

  buscarClub(valor: string): void {
    this.busqueda = valor;
    this.gruposAbiertos = new Set(valor.trim() ? this.clubesPorPais.map(g => g.pais) : []);
  }

  alternarPais(pais: string): void {
    if (this.gruposAbiertos.has(pais)) this.gruposAbiertos.delete(pais);
    else this.gruposAbiertos.add(pais);
  }

  get nombreClubSeleccionado(): string {
    const id = this.formRegistro.get('id_equipo_favorito')?.value;
    return this.listaEquipos.find(club => club.id_equipo === id)?.nombre || '';
  }

  get fuerzaPassword(): number {
    const valor: string = this.formRegistro.get('password')?.value || '';
    if (valor.length < 12) return 0;
    return Number(valor.length >= 12) + Number(valor.length >= 16) +
      Number(/[a-z]/i.test(valor) && /[0-9]/.test(valor) && /[^a-z0-9]/i.test(valor));
  }

  errorCampo(nombre: string): string {
    const campo = this.formRegistro.get(nombre);
    if (!campo?.touched || !campo.errors) return '';
    if (campo.hasError('required')) return 'Este campo es obligatorio.';
    if (campo.hasError('pattern')) return 'Introduce un nombre de usuario válido.';
    if (campo.hasError('email')) return 'Introduce un correo electrónico válido.';
    if (campo.hasError('minlength')) {
      return nombre === 'password' ? 'Usa al menos 12 caracteres.' : 'Usa al menos 3 caracteres.';
    }
    if (campo.hasError('maxlength')) return 'Usa como máximo 128 caracteres.';
    return '';
  }

  avanzar(): void {
    this.mensajeServidor = '';
    this.campoServidor = '';
    const campos = ['nickname', 'email', 'password'];
    campos.forEach(nombre => this.formRegistro.get(nombre)?.markAsTouched());
    if (campos.some(nombre => this.formRegistro.get(nombre)?.invalid)) {
      const primero = campos.find(nombre => this.formRegistro.get(nombre)?.invalid);
      if (primero) document.getElementById(primero)?.focus();
      return;
    }
    this.paso = 2;
    this.enfocarPaso();
  }

  volver(): void {
    this.paso = 1;
    this.enfocarPaso();
  }

  private enfocarPaso(): void {
    setTimeout(() => document.getElementById('titulo-paso')?.focus());
  }

  elegirClub(id: number | null): void {
    const control = this.formRegistro.get('id_equipo_favorito');
    control?.setValue(control.value === id ? null : id);
  }

  onSubmit(): void {
    if (this.enviando) return;
    if (this.paso === 1) {
      this.avanzar();
      return;
    }
    if (this.formRegistro.invalid) {
      this.paso = 1;
      this.avanzar();
      return;
    }

    this.enviando = true;
    this.mensajeServidor = '';
    this.authService.registrar(this.formRegistro.value).subscribe({
      next: (res) => {
        this.enviando = false;
        if (!res?.exito) {
          this.mostrarErrorServidor(res);
          return;
        }
        if (!res.sesion || !res.datos?.id) {
          this.completado = true;
          this.formRegistro.get('password')?.reset();
          return;
        }
        guardarPerfilSesion(res.datos);
        if (this.invitacion) this.router.navigate(['/app/retos'], { fragment: this.invitacion });
        else this.router.navigate(['/app/partidos']);
      },
      error: (err) => {
        this.enviando = false;
        this.mostrarErrorServidor(err.error);
      }
    });
  }

  private mostrarErrorServidor(error: { mensaje?: string; campo?: string } | null | undefined): void {
    this.mensajeServidor = error?.mensaje || 'No se pudo conectar. Inténtalo de nuevo.';
    this.campoServidor = error?.campo || '';
    if (error?.campo === 'password' || error?.campo === 'email') {
      this.paso = 1;
      this.formRegistro.get(error.campo)?.markAsTouched();
      setTimeout(() => document.getElementById(error.campo!)?.focus());
    }
  }
}
