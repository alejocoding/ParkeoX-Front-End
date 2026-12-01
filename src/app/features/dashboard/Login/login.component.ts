import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrl: '../../../shared/styles/auth-form.css'
})
export class LoginComponent {

  // CONSTANTES
  passwordFieldType: string = 'password';

  email: string = '';
  password: string = '';
  mensajeError: string = '';
  /** true mientras hay una petición en curso: bloquea reenvíos. */
  cargando: boolean = false;

  constructor(
    private http: HttpClient,
    private router: Router,
    private authService: AuthService,
    private alertas: AlertService
  ) {}

  showPassword() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
  }

  login(): void {

    if (this.cargando) return;

    this.mensajeError = '';

    const error = V.email(this.email) ?? (this.password ? null : 'La contraseña es obligatoria.');
    if (error) {
      this.mensajeError = error;
      return;
    }

    this.cargando = true;

    this.http.post<{ token: string }>(
      'http://localhost:8080/auth/login',
      {
        email: this.email.trim().toLowerCase(),
        password: this.password
      }
    ).subscribe({

      next: (response) => {
        this.cargando = false;

        if (!response?.token) {
          this.mensajeError = 'El servidor no devolvió una sesión válida. Intenta de nuevo.';
          return;
        }

        this.authService.saveToken(response.token);

        // cada rol entra a su propia interfaz
        const destino = this.authService.homeRoute();

        if (destino === '/login') {
          localStorage.removeItem('token');
          this.mensajeError = 'Tu cuenta no tiene un rol válido asignado. Contacta al administrador.';
          return;
        }

        this.router.navigate([destino]);
      },

      error: (error) => {
        this.cargando = false;
        console.error('Error:', error);

        if (error.status === 401) {
          this.mensajeError = 'Correo electrónico o contraseña incorrectos.';
        } else if (error.status === 403) {
          this.alertas.aviso(
            'Acceso restringido',
            error.error?.message || 'Licencia vencida o cuenta inactiva. Contáctate al 314 282 2521 para resolverlo.'
          );
        } else {
          this.alertas.error(error, 'No se pudo iniciar sesión');
        }
      }
    });
  }
}
