import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { EquiposService } from '../../services/equipos';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro implements OnInit {
  formRegistro: FormGroup;
  mensajeServidor: string = '';
  errorServidor: boolean = false;
  listaEquipos: any[] = []; // Contenedor para rellenar el select dinámicamente

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private equiposService: EquiposService, // Servicio para cargar los clubes
    private router: Router
  ) {
    // Inicializamos el formulario reactivo con todas las validaciones necesarias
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
      // Formateamos el payload asegurando que el ID del equipo se envíe como tipo numérico
      const payload = {
        ...this.formRegistro.value,
        id_equipo_favorito: Number(this.formRegistro.value.id_equipo_favorito)
      };

      this.authService.registrar(payload).subscribe({
        next: (res) => {
          this.errorServidor = false;
          this.mensajeServidor = res.mensaje || 'Registro completado con éxito';
          
          // Si tu endpoint de registro ya loguea automáticamente guardando el ID del usuario:
          if (res && res.datos && res.datos.id) {
            localStorage.setItem('id_usuario', res.datos.id);
            localStorage.removeItem('invitado'); // Rompe el estado de invitado si existía
          }

          this.formRegistro.reset();
          
          // Redirección directa al flujo principal de partidos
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