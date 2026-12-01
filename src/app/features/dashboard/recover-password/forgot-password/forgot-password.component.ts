import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RecoverPasswordService } from '../../../../services/recover-password.service';
import { AlertService } from '../../../../core/services/alert.service';
import * as V from '../../../../core/utils/validators';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrl: '../../../../shared/styles/auth-form.css'
})
export class ForgotPasswordComponent {
  email: string = '';
  cargando: boolean = false;
  mensajeError: string = '';

  constructor(
    private http: HttpClient,
    private router: Router,
    private recoverPasswordService: RecoverPasswordService,
    private alertas: AlertService
  ) {}

  enviarCodigo(): void {

    if (this.cargando) return;
    this.mensajeError = '';

    const error = V.email(this.email);
    if (error) {
      this.mensajeError = error;
      return;
    }

    this.cargando = true;
    const email = this.email.trim().toLowerCase();

    this.http.post(
      'http://localhost:8080/auth/forgot-password',
      { email }
    ).subscribe({

      next: () => {
        this.cargando = false;
        this.recoverPasswordService.email = email;
        this.alertas.exito('Código enviado', `Revisa la bandeja de ${email}`);
        this.router.navigate(['/verify-code']);
      },

      error: (error) => {
        this.cargando = false;
        console.error('Error:', error);
        this.mensajeError = error.status === 404
          ? 'No existe una cuenta registrada con ese correo.'
          : this.alertas.mensaje(error);
      }
    });
  }
}
