import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RecoverPasswordService } from '../../../../services/recover-password.service';
import { AlertService } from '../../../../core/services/alert.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  selector: 'app-verify-code',
  templateUrl: './verify-code.component.html',
  styleUrl: './verify-code.component.css'
})
export class VerifyCodeComponent implements OnInit {
  code: string = '';
  email: string = '';
  cargando: boolean = false;
  mensajeError: string = '';

  constructor(
    private http: HttpClient,
    private router: Router,
    private recoverPasswordService: RecoverPasswordService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.email = this.recoverPasswordService.email;

    if (!this.email) {
      this.router.navigate(['/forgot-password']);
    }
  }

  verificarCodigo(): void {

    if (this.cargando) return;
    this.mensajeError = '';

    const code = (this.code ?? '').trim();
    if (!code) {
      this.mensajeError = 'Ingresa el código de verificación.';
      return;
    }
    if (!/^\d{4,8}$/.test(code)) {
      this.mensajeError = 'El código solo contiene números (revisa el correo que te enviamos).';
      return;
    }

    this.cargando = true;

    this.http.post<{ resetToken: string }>(
      'http://localhost:8080/auth/verify-code',
      { email: this.email, code }
    ).subscribe({

      next: (response) => {
        this.cargando = false;
        this.recoverPasswordService.resetToken = response.resetToken;
        this.router.navigate(['/reset-password']);
      },

      error: (error) => {
        this.cargando = false;
        console.error('Error:', error);
        this.mensajeError = error.status === 400 || error.status === 401 || error.status === 404
          ? 'El código es incorrecto o ya expiró. Solicita uno nuevo si es necesario.'
          : this.alertas.mensaje(error);
      }
    });
  }
}
