import { ChangeDetectionStrategy, ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth.service';

/** Minutos restantes a partir de los cuales la alerta cambia de color. */
const AVISO_MIN = 5;
const CRITICO_MIN = 1;

/**
 * Mini alerta fija abajo a la derecha con el tiempo que le queda a la sesión.
 * El conteo corre fuera de Angular y solo refresca este componente, para no
 * disparar la detección de cambios de toda la app cada segundo.
 */
@Component({
  selector: 'app-session-timer',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button *ngIf="restanteMs !== null" type="button" class="session-timer" [ngClass]="nivel" [class.mini]="minimizado"
            (click)="minimizado = !minimizado" role="status" aria-live="off"
            [attr.aria-label]="'La sesión expira en ' + texto"
            [title]="minimizado ? 'La sesión expira en ' + texto : 'Clic para minimizar'">
      <i class="fas" [ngClass]="nivel === 'normal' ? 'fa-clock' : 'fa-hourglass-half'"></i>
      <span *ngIf="!minimizado">La sesión expira en <b>{{ texto }}</b></span>
      <b *ngIf="minimizado">{{ texto }}</b>
    </button>
  `,
  styleUrl: './session-timer.component.css'
})
export class SessionTimerComponent implements OnInit, OnDestroy {

  restanteMs: number | null = null;
  minimizado = false;
  private intervalo?: ReturnType<typeof setInterval>;

  constructor(
    private auth: AuthService,
    private zona: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.actualizar();
    this.zona.runOutsideAngular(() => {
      this.intervalo = setInterval(() => {
        this.actualizar();
        this.cdr.detectChanges();
      }, 1000);
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalo);
  }

  /** Sin `exp` en el token no se muestra nada. El cierre de sesión lo hace AuthService. */
  private actualizar(): void {
    const exp = this.auth.getPayload()?.exp;
    this.restanteMs = exp ? Math.max(0, exp * 1000 - Date.now()) : null;
  }

  get nivel(): 'normal' | 'aviso' | 'critico' {
    const min = (this.restanteMs ?? 0) / 60_000;
    if (min <= CRITICO_MIN) return 'critico';
    if (min <= AVISO_MIN) return 'aviso';
    return 'normal';
  }

  /** "1 h 05 min" si falta una hora o más; si no, "MM:SS". */
  get texto(): string {
    const total = Math.floor((this.restanteMs ?? 0) / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const dos = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${h} h ${dos(m)} min` : `${dos(m)}:${dos(s)}`;
  }
}
