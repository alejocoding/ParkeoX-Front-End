import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, QueryList, ViewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { RecoverPasswordService } from '../../../../services/recover-password.service';
import { AlertService } from '../../../../core/services/alert.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  selector: 'app-verify-code',
  templateUrl: './verify-code.component.html',
  styleUrl: '../../../../shared/styles/auth-form.css'
})
export class VerifyCodeComponent implements OnInit {
  /** Longitud del código que envía el backend por correo. */
  readonly LARGO = 6;

  @ViewChildren('casilla') casillas!: QueryList<ElementRef<HTMLInputElement>>;

  digitos: string[] = Array(this.LARGO).fill('');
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

    const code = this.digitos.join('');
    this.code = code;
    if (!code) {
      this.mensajeError = 'Ingresa el código de verificación.';
      this.enfocar(0);
      return;
    }
    if (code.length !== this.LARGO || !/^\d+$/.test(code)) {
      this.mensajeError = `Ingresa los ${this.LARGO} dígitos del código que te enviamos.`;
      this.enfocar(this.digitos.findIndex(d => !d));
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

  // ---------- CASILLAS DEL CÓDIGO ----------

  alEscribir(i: number, e: Event): void {
    const input = e.target as HTMLInputElement;
    const solo = input.value.replace(/\D/g, '');
    if (solo.length > 1) {          // autocompletado del sistema o pegado en una casilla
      this.repartir(solo, i);
      return;
    }
    this.digitos[i] = solo;
    input.value = solo;
    if (solo) this.enfocar(i + 1);
    this.mensajeError = '';
  }

  alTeclear(i: number, e: KeyboardEvent): void {
    if (e.key === 'Backspace' && !this.digitos[i] && i > 0) {
      e.preventDefault();
      this.digitos[i - 1] = '';
      this.enfocar(i - 1);
    } else if (e.key === 'ArrowLeft') {
      this.enfocar(i - 1);
    } else if (e.key === 'ArrowRight') {
      this.enfocar(i + 1);
    }
  }

  alPegar(e: ClipboardEvent): void {
    e.preventDefault();
    this.repartir((e.clipboardData?.getData('text') ?? '').replace(/\D/g, ''), 0);
  }

  private repartir(texto: string, desde: number): void {
    for (let k = 0; k < this.LARGO - desde; k++) {
      this.digitos[desde + k] = texto[k] ?? this.digitos[desde + k];
    }
    this.digitos = [...this.digitos];
    const siguiente = this.digitos.findIndex(d => !d);
    this.enfocar(siguiente === -1 ? this.LARGO - 1 : siguiente);
    this.mensajeError = '';
  }

  private enfocar(i: number): void {
    const lista = this.casillas?.toArray() ?? [];
    if (i < 0 || i >= lista.length) return;
    setTimeout(() => lista[i].nativeElement.focus());
  }
}
