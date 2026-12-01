import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { CompanyService } from '../../../services/company.service';
import { Venta, VentasService } from '../../../services/ventas.service';
import { AlertService } from '../../../core/services/alert.service';

interface PuntoGrafico { x: number; y: number; total: number; etiqueta: string; }

/** Dimensiones internas (viewBox) del gráfico de líneas. */
const ANCHO = 860;
const ALTO = 200;

import { PermisosService } from '../../../core/services/permisos.service';
import { Permisos } from '../../../core/constants/permisos';
import { SiPermisoDirective } from '../../../shared/directives/si-permiso.directive';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SiPermisoDirective],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {

  readonly P = Permisos;
  private readonly permisos = inject(PermisosService);

  nombre: string | null = '';
  company: any = null;
  nit: any = null;
  cargando = true;
  errorCarga = '';
  todas: Venta[] = [];

  /** Periodo (en días) que aplica a indicadores, gráfico y vista previa. */
  dias = 30;
  readonly periodos = [7, 30, 90];
  readonly ancho = ANCHO;
  readonly alto = ALTO;

  constructor(
    private authService: AuthService,
    private companyService: CompanyService,
    public ventas: VentasService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.nombre = this.authService.getNombre();
    this.nit = this.authService.getcompany();

    // GLOBAL VARIABLE
    sessionStorage.setItem('company', this.nit ?? 'Sin compañía');

    this.companyService.getCompany(this.nit).subscribe({
      next: (data: any) => this.company = data.name,
      error: (err) => this.alertas.toast('error', this.alertas.mensaje(err))
    });

    this.calcularGrafico();
    this.cargarVentas();
  }

  cargarVentas(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.ventas.cargarTickets().subscribe({
      next: (v) => {
        this.todas = v;
        this.cargando = false;
        this.calcularGrafico();
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  get primerNombre(): string { return (this.nombre ?? '').split(/\s+/)[0] || 'de nuevo'; }

  // ---------- PERIODOS ----------

  /** Inicio (00:00) del día que está `n` días atrás. */
  private haceDias(n: number): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return d;
  }

  /** Ventas cerradas cuya fecha cae en [desde, hasta). */
  private entre(desde: Date, hasta: Date): Venta[] {
    return this.cerradas.filter(v => v.fecha >= desde && v.fecha < hasta);
  }

  private get cerradas(): Venta[] { return this.ventas.soloCerradas(this.todas); }
  private get inicioPeriodo(): Date { return this.haceDias(this.dias - 1); }
  private get manana(): Date { return this.haceDias(-1); }

  get delPeriodo(): Venta[] { return this.entre(this.inicioPeriodo, this.manana); }
  private get periodoAnterior(): Venta[] { return this.entre(this.haceDias(this.dias * 2 - 1), this.inicioPeriodo); }

  // ---------- INDICADORES ----------

  get ventasPeriodo(): number { return this.ventas.total(this.delPeriodo); }

  /** Variación % frente al periodo anterior del mismo tamaño. */
  get variacion(): number {
    const antes = this.ventas.total(this.periodoAnterior);
    if (!antes) return this.ventasPeriodo ? 100 : 0;
    return Math.round((this.ventasPeriodo - antes) / antes * 100);
  }

  get ventasHoy(): number { return this.ventas.total(this.entre(this.haceDias(0), this.manana)); }
  get ticketsHoy(): number { return this.todas.filter(v => this.ventas.isoDia(v.fechaEntrada) === this.ventas.hoyISO()).length; }
  get activos(): number { return this.todas.filter(v => !v.cerrado).length; }
  get cobrados(): number { return this.delPeriodo.length; }
  get promedio(): number { return this.cobrados ? this.ventasPeriodo / this.cobrados : 0; }

  /** Método de pago con más ventas en el periodo. */
  get metodoTop(): { clave: string; total: number } | null {
    return this.ventas.agrupar(this.delPeriodo, v => v.metodoPago).sort((a, b) => b.total - a.total)[0] ?? null;
  }

  // ---------- GRÁFICO ----------
  // Se calcula una sola vez por cambio de datos o de periodo (no en cada detección de cambios).

  puntos: PuntoGrafico[] = [];
  ejeX: PuntoGrafico[] = [];
  ejeY: { valor: number; y: number }[] = [];
  linea = '';
  area = '';
  hayVentas = false;

  cambiarPeriodo(dias: number): void {
    this.dias = +dias;
    this.calcularGrafico();
  }

  private calcularGrafico(): void {
    const n = this.dias;
    const porDia = new Map<string, number>();
    for (const v of this.delPeriodo) {
      const iso = this.ventas.isoDia(v.fecha);
      porDia.set(iso, (porDia.get(iso) ?? 0) + v.total);
    }
    const datos = Array.from({ length: n }, (_, i) => {
      const d = this.haceDias(n - 1 - i);
      return {
        etiqueta: d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }).replace('.', ''),
        total: porDia.get(this.ventas.isoDia(d)) ?? 0
      };
    });

    const max = this.topeEje(Math.max(0, ...datos.map(d => d.total)));
    this.hayVentas = datos.some(d => d.total > 0);
    this.puntos = datos.map((d, i) => ({
      ...d,
      x: n > 1 ? (i / (n - 1)) * ANCHO : ANCHO / 2,
      y: ALTO - (d.total / max) * ALTO
    }));
    this.ejeY = [max, max / 2, 0].map(valor => ({ valor, y: ALTO - (valor / max) * ALTO }));

    // ~5 fechas repartidas en el eje X
    const indices = new Set([0, 1, 2, 3, 4].map(k => Math.round(k * (n - 1) / 4)));
    this.ejeX = [...indices].map(i => this.puntos[i]);

    this.linea = this.puntos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    this.area = `${this.linea} L${ANCHO},${ALTO} L0,${ALTO} Z`;
  }

  /** Tope del eje Y redondeado hacia arriba (1, 2 o 5 × 10^k). */
  private topeEje(max: number): number {
    if (!max) return 100;
    const base = Math.pow(10, Math.floor(Math.log10(max)));
    return [1, 2, 5, 10].map(m => m * base).find(t => t >= max)!;
  }

  /** Con 90 días los puntos se omiten (la línea basta). */
  get mostrarPuntos(): boolean { return this.dias <= 30; }

  compacto(n: number): string {
    if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${+(n / 1_000).toFixed(1)}k`;
    return String(n);
  }

  // ---------- VISTA PREVIA ----------

  get recientes(): Venta[] {
    return [...this.delPeriodo].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 6);
  }

  /** Accesos rápidos: solo los que el usuario puede abrir. */
  get acciones() {
    return [
      { label: 'Generar reporte', icon: 'fas fa-chart-column', route: '/panel/reportes', tono: 'primary', permiso: Permisos.REPORTES_VER },
      { label: 'Ver tickets', icon: 'fas fa-ticket', route: '/panel/tickets', tono: 'info', permiso: Permisos.TICKETS_VER },
      { label: 'Gestionar personal', icon: 'fas fa-users', route: '/panel/personal', tono: 'success', permiso: Permisos.PERSONAL_VER },
      { label: 'Configurar sistema', icon: 'fas fa-gear', route: '/panel/configuracion', tono: 'warning', permiso: Permisos.CONFIGURACION_VER }
    ].filter(a => this.permisos.tiene(a.permiso));
  }
}
