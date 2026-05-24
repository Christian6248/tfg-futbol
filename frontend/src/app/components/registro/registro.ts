import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-registro',
  standalone: true,// formulario reactivo
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro {
  formRegistro: FormGroup;
  mensajeServidor: string = '';
  errorServidor: boolean = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    //inicializamos el formulario con validaciones
    this.formRegistro = this.fb.group({
      email: ['', [Validators.required, Validators.email]],//validación de email
      password: ['', [Validators.required, Validators.minLength(6)]],//validación de contraseña
      nickname: ['', [Validators.required, Validators.minLength(3)]]//validación de nickname
    });
  }

  //metodo que se ejecuta cuando le damos al boton de registrar
  onSubmit(): void {
    //si el registro es exitoso, mostramos el mensaje del servidor y limpiamos el formulario
    if(this.formRegistro.valid){
      this.authService.registrar(this.formRegistro.value).subscribe({
        next: (res) => {
          this.errorServidor = false;
          this.mensajeServidor = res.mensaje;
          this.formRegistro.reset(); //limpiamos el formulario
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
