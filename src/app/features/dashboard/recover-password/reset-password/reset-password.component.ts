import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RecoverPasswordService } from '../../../../services/recover-password.service';
import { AlertService } from '../../../../core/services/alert.service';
import * as V from '../../../../core/utils/validators';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  selector: 'app-reset-password',
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.css'
})
export class ResetPasswordComponent implements OnInit {
  newPassword: string = '';
  confirmPassword: string = '';
  cargando: boolean = false;
  mensajeError: string = '';

  constructor(
    private http: HttpClient,
    private router: Router,
    private recoverPasswordService: RecoverPasswordService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    if (!this.recoverPasswordService.resetToken) {
      this.router.navigate(['/forgot-password']);
    }
  }

  restablecer(): void {

    if (this.cargando) return;
    this.mensajeError = '';

    if (!this.newPassword || !this.confirmPassword) {
      this.mensajeError = 'Completa ambos campos.';
      return;
    }

    const errorClave = V.password(this.newPassword, 'La nueva contraseña');
    if (errorClave) {
      this.mensajeError = errorClave;
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.mensajeError = 'Las contraseñas no coinciden.';
      return;
    }

    this.cargando = true;

    this.http.post(
      'http://localhost:8080/auth/reset-password',
      {
        resetToken: this.recoverPasswordService.resetToken,
        newPassword: this.newPassword
      }
    ).subscribe({

      next: () => {
        this.cargando = false;
        this.recoverPasswordService.reset();
        this.alertas.exito('Contraseña actualizada', 'Ya puedes iniciar sesión con tu nueva contraseña');
        this.router.navigate(['/login']);
      },

      error: (error) => {
        this.cargando = false;
        console.error('Error:', error);
        this.mensajeError = error.status === 400 || error.status === 401
          ? 'El proceso expiró. Solicita un nuevo código para continuar.'
          : this.alertas.mensaje(error);
      }
    });
  }
}
