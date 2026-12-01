import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ActivityLogService, FiltroActividad, PaginaActividad, RegistroActividad, ResumenActividad } from '../../../services/activity-log.service';
import { PdfService } from '../../../services/pdf.service';
import { CompanyService } from '../../../services/company.service';
import { AuthService } from '../../../services/auth.service';
import { AlertService } from '../../../core/services/alert.service';

/** Texto legible de cada acción que registra el backend. */
const ACCIONES: Record<string, string> = {
  LOGIN_SUCCESS: 'Inició sesión',
  LOGIN_FAILED: 'Intento de inicio fallido',
  LOGIN_BLOCKED: 'Inicio de sesión bloqueado',
  PASSWORD_RESET_REQUESTED: 'Solicitó recuperar contraseña',
  PASSWORD_RESET_COMPLETED: 'Restableció su contraseña',
  CREATE: 'Creó',
  UPDATE: 'Actualizó',
  DELETE: 'Eliminó',
  CLOSE: 'Cerró',
  RESOLVE: 'Resolvió',
  RENEWAL_REQUEST: 'Solicitó renovación de'
};

/** Recursos del backend (primer segmento de la ruta) en lenguaje de negocio. */
const RECURSOS: Record<string, string> = {
  auth: 'Autenticación',
  ticket: 'Ticket',
  users: 'Usuario',
  company: 'Compañía',
  licenses: 'Licencia',
  licensesType: 'Tipo de licencia',
  payment: 'Pago',
  paymentsMethod: 'Método de pago',
  roles: 'Rol',
  status: 'Estado',
  tariff: 'Tarifa',
  vehicle: 'Vehículo',
  vehicleType: 'Tipo de vehículo'
};

const TAMANO_PAGINA = 20;
/** Tope de filas al exportar, para no bloquear el navegador ni el servidor. */
const MAX_EXPORTACION = 1000;

@Component({
  selector: 'app-activity',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activity.component.html',
  styleUrls: ['../shared/admin-page.css', './activity.component.css']
})
export class ActivityComponent implements OnInit {

  readonly acciones = Object.entries(ACCIONES).map(([valor, texto]) => ({ valor, texto }));
  readonly recursos = Object.entries(RECURSOS).map(([valor, texto]) => ({ valor, texto }));

  // filtros
  email = '';
  accion = '';
  recurso = '';
  resultado: '' | 'ok' | 'error' = '';
  desde = '';
  hasta = '';
  companyNit = '';

  pagina: PaginaActividad | null = null;
  resumen: ResumenActividad | null = null;
  cargando = true;
  exportando = false;
  errorCarga = '';
  esSuperAdmin = false;
  empresa = '';

  private numeroPagina = 0;

  constructor(
    private actividad: ActivityLogService,
    private pdf: PdfService,
    private companyService: CompanyService,
    private auth: AuthService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.esSuperAdmin = this.auth.esSuperAdmin();

    // por defecto, los últimos 7 días
    const hoy = new Date();
    const semana = new Date();
    semana.setDate(hoy.getDate() - 6);
    this.hasta = this.isoDia(hoy);
    this.desde = this.isoDia(semana);

    const nit = this.auth.getcompany();
    if (nit) {
      this.companyService.getCompany(nit).subscribe({ next: c => this.empresa = c?.name ?? '', error: () => {} });
    }
    this.buscar();
  }

  get registros(): RegistroActividad[] { return this.pagina?.content ?? []; }
  get totalPaginas(): number { return this.pagina?.totalPages ?? 0; }
  get paginaActual(): number { return this.numeroPagina; }

  /** Tasa de éxito del periodo, para la tarjeta de resumen. */
  get tasaExito(): string {
    if (!this.resumen || !this.resumen.total) return '—';
    return ((1 - this.resumen.failed / this.resumen.total) * 100).toFixed(1) + '%';
  }

  buscar(): void {
    if (!this.rangoValido()) return;
    this.numeroPagina = 0;
    this.cargarPagina();
    this.cargarResumen();
  }

  limpiar(): void {
    this.email = this.accion = this.recurso = this.companyNit = '';
    this.resultado = '';
    this.ngOnInit();
  }

  irAPagina(n: number): void {
    if (n < 0 || n >= this.totalPaginas || n === this.numeroPagina) return;
    this.numeroPagina = n;
    this.cargarPagina();
  }

  private cargarPagina(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.actividad.listar(this.filtro(), this.numeroPagina, TAMANO_PAGINA).subscribe({
      next: p => {
        this.pagina = p;
        this.cargando = false;
      },
      error: err => {
        this.errorCarga = this.alertas.mensaje(err);
        this.pagina = null;
        this.cargando = false;
      }
    });
  }

  private cargarResumen(): void {
    this.actividad.resumen(this.filtro()).subscribe({
      next: r => this.resumen = r,
      error: () => this.resumen = null
    });
  }

  // ---------- presentación ----------

  descripcion(r: RegistroActividad): string {
    const accion = ACCIONES[r.action] ?? r.action;
    if (r.resource === 'auth' || !r.resource) return accion;
    return `${accion} ${(RECURSOS[r.resource] ?? r.resource).toLowerCase()}`;
  }

  etiquetaAccion(codigo: string): string {
    return ACCIONES[codigo] ?? codigo;
  }

  claseBadge(r: RegistroActividad): string {
    if (r.action === 'LOGIN_BLOCKED') return 'warn';
    return r.success ? 'ok' : 'bad';
  }

  // ---------- exportación ----------

  async exportarCsv(): Promise<void> {
    const filas = await this.obtenerParaExportar();
    if (!filas) return;

    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lineas = [
      ['Fecha', 'Usuario', 'Rol', 'Actividad', 'Método', 'Ruta', 'Estado', 'IP'].map(celda).join(','),
      ...filas.map(r => [
        new Date(r.createdAt).toLocaleString('es-CO'), r.userEmail ?? 'Anónimo', r.role ?? '', this.descripcion(r),
        r.method, r.path, r.statusCode ?? '', r.ipAddress ?? ''
      ].map(celda).join(','))
    ];

    // BOM para que Excel respete las tildes
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `actividad_${this.desde}_${this.hasta}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  async exportarPdf(): Promise<void> {
    const filas = await this.obtenerParaExportar();
    if (!filas) return;

    await this.pdf.generar({
      titulo: 'Registro de actividad',
      empresa: this.empresa,
      subtitulo: `Periodo: ${this.desde || '—'} a ${this.hasta || '—'}`,
      generadoPor: this.auth.getNombre() ?? '',
      resumen: this.resumen ? [
        { etiqueta: 'Acciones', valor: String(this.resumen.total) },
        { etiqueta: 'Con error', valor: String(this.resumen.failed) },
        { etiqueta: 'Inicios de sesión', valor: String(this.resumen.logins) },
        { etiqueta: 'Inicios fallidos', valor: String(this.resumen.failedLogins) }
      ] : undefined,
      secciones: [{
        columnas: ['Fecha', 'Usuario', 'Actividad', 'Ruta', 'Estado'],
        filas: filas.map(r => [
          new Date(r.createdAt).toLocaleString('es-CO'), r.userEmail ?? 'Anónimo', this.descripcion(r), `${r.method} ${r.path}`, r.statusCode ?? ''
        ])
      }],
      archivo: `actividad_${this.desde}_${this.hasta}.pdf`
    });
  }

  /** Trae todas las páginas del filtro actual (hasta MAX_EXPORTACION filas). */
  private async obtenerParaExportar(): Promise<RegistroActividad[] | null> {
    if (!this.rangoValido()) return null;
    this.exportando = true;
    try {
      const filas: RegistroActividad[] = [];
      let n = 0;
      let total = 1;
      while (n < total && filas.length < MAX_EXPORTACION) {
        const p = await firstValueFrom(this.actividad.listar(this.filtro(), n, 100));
        filas.push(...p.content);
        total = p.totalPages;
        n++;
      }
      if (!filas.length) {
        this.alertas.aviso('Sin registros', 'No hay actividad para exportar con estos filtros.');
        return null;
      }
      if (this.pagina && this.pagina.totalElements > MAX_EXPORTACION) {
        this.alertas.toast('info', `Se exportaron las ${MAX_EXPORTACION} actividades más recientes`);
      }
      return filas.slice(0, MAX_EXPORTACION);
    } catch (err) {
      this.alertas.error(err, 'No se pudo exportar');
      return null;
    } finally {
      this.exportando = false;
    }
  }

  // ---------- utilidades ----------

  private rangoValido(): boolean {
    if (this.desde && this.hasta && this.desde > this.hasta) {
      this.alertas.invalido('La fecha inicial no puede ser mayor a la final', 'Rango inválido');
      return false;
    }
    return true;
  }

  private filtro(): FiltroActividad {
    return {
      email: this.email.trim(),
      action: this.accion,
      resource: this.recurso,
      success: this.resultado === '' ? null : this.resultado === 'ok',
      companyNit: this.esSuperAdmin ? this.companyNit.trim() : '',
      from: this.desde ? `${this.desde}T00:00:00` : '',
      to: this.hasta ? `${this.hasta}T23:59:59` : ''
    };
  }

  private isoDia(fecha: Date): string {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }
}
