import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { EquiposService } from '../../services/equipos';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CustomSelect, OpcionSelect } from '../custom-select/custom-select';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [
    ReactiveFormsModule, 
    CommonModule, 
    RouterLink,
    CustomSelect
  ],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro implements OnInit {
  formRegistro: FormGroup;
  mensajeServidor: string = '';
  errorServidor: boolean = false;
  listaEquipos: any[] = [];

  get opcionesClubes(): OpcionSelect[] {
    return this.listaEquipos.map(eq => ({ valor: eq.id_equipo, etiqueta: eq.nombre }));
  }

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private equiposService: EquiposService,
    private router: Router
  ) {
    this.formRegistro = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      nickname: ['', [Validators.required, Validators.minLength(3)]],
      id_equipo_favorito: ['', [Validators.required]] 
    });
  }

  ngOnInit(): void {
    this.cargarClubesDesplegable();
  }

  cargarClubesDesplegable(): void {
    this.equiposService.obtenerTodos().subscribe({
      next: (res: any) => {
        if (res.exito) {
          this.listaEquipos = res.datos;
        }
      },
      error: (err) => {
        console.error('Error al cargar la lista de clubes para el registro:', err);
      }
    });
  }

  onSubmit(): void {
    if (this.formRegistro.valid) {
      const payload = {
        ...this.formRegistro.value,
        id_equipo_favorito: Number(this.formRegistro.value.id_equipo_favorito)
      };

      this.authService.registrar(payload).subscribe({
        next: (res) => {
          this.errorServidor = false;
          this.mensajeServidor = res.mensaje || 'Registro completado con éxito';
          
          // Limpiar por completo cualquier sesión previa
          this.authService.logout();

          if (res && res.datos && res.datos.id) {
            localStorage.setItem('id_usuario', res.datos.id);
            localStorage.setItem('nickname_usuario', res.datos.nickname || 'Aficionado');
            localStorage.setItem('email_usuario', res.datos.email || '');
            if (res.datos.id_equipo_favorito) {
              localStorage.setItem('id_equipo_favorito', String(res.datos.id_equipo_favorito));
            }
            if (res.token) {
              localStorage.setItem('token', res.token);
            }
            localStorage.removeItem('invitado');
          }

          this.formRegistro.reset();
          this.router.navigate(['/partidos']);
        },
        error: (err) => {
          this.errorServidor = true;
          this.mensajeServidor = err.error?.mensaje || 'Error al conectar con el servidor';
        }
      });
    }
  }
}