import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { guardarPerfilSesion } from '../../services/sesion-local';
import { EquiposService } from '../../services/equipos';

interface Club {
  id_equipo: number;
  nombre: string;
  logo_url?: string;
}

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
  mensajeServidor = '';
  listaEquipos: Club[] = [];
  busqueda = '';
  cargandoClubes = false;
  errorClubes = false;

  constructor(
    fb: FormBuilder,
    private authService: AuthService,
    private equiposService: EquiposService,
    private router: Router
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

  get clubesFiltrados(): Club[] {
    const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
    const texto = normalizar(this.busqueda.trim());
    return this.listaEquipos.filter(club => normalizar(club.nombre).includes(texto));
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
        this.router.navigate(['/app/partidos']);
      },
      error: (err) => {
        this.enviando = false;
        this.mostrarErrorServidor(err.error);
      }
    });
  }

  private mostrarErrorServidor(error: { mensaje?: string; campo?: string } | null | undefined): void {
    this.mensajeServidor = error?.mensaje || 'No se pudo conectar. Inténtalo de nuevo.';
    if (error?.campo === 'password') {
      this.paso = 1;
      this.formRegistro.get('password')?.markAsTouched();
      setTimeout(() => document.getElementById('password')?.focus());
    }
  }
}
