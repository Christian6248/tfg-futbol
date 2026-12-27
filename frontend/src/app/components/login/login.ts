import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { fragmentoInvitacion } from '../../utils/invitacion-grupo';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './login.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './login.css',
})
export class Login {
  verPassword = false;
  formLogin: FormGroup;
  mensajeServidor: string = '';
  errorServidor: boolean = false;
  get invitacion(): string | null { return fragmentoInvitacion(this.route.snapshot.fragment); }

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    // Inicializamos el formulario de login
    this.formLogin = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]]
    });
  }

  onSubmit(): void {
    if (this.formLogin.valid) {
      this.authService.login(this.formLogin.value).subscribe({
        next: (res) => {
          this.errorServidor = false;
          this.mensajeServidor = 'Inicio de sesión correcto';
          console.log('ID del usuario guardado: ', this.authService.obtenerIdUsuario());

          const invitacion = this.invitacion;
          if (invitacion) {
            this.router.navigate(['/app/retos'], { fragment: invitacion });
          } else this.router.navigate(['/app/partidos']);
        },
        error: (err) => {
          this.errorServidor = true;
          this.mensajeServidor = err.error?.mensaje || 'Error al iniciar sesión';
        }
      });
    }
  }

  entrarComoInvitado(): void {
    this.authService.loginComoInvitado();
    console.log('Navegando en modo invitado...');
    this.router.navigate(['/app/buscar']);
  }
}
