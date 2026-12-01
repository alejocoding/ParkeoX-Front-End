import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PermisosService } from '../../../core/services/permisos.service';
import { Permisos } from '../../../core/constants/permisos';
import { SiPermisoDirective } from '../../../shared/directives/si-permiso.directive';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';
import { Venta, VentasService } from '../../../services/ventas.service';
import { PdfService } from '../../../services/pdf.service';
import { AuthService } from '../../../services/auth.service';
import { CompanyService } from '../../../services/company.service';

type Vista = 'ventas' | 'arqueo';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, FormsModule, SiPermisoDirective],
  templateUrl: './accounts.component.html',
  styleUrls: ['../shared/admin-page.css']
})
export class AccountsComponent implements OnInit {

  vista: Vista = 'ventas';
  readonly P = Permisos;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permisos = inject(PermisosService);
  cargando = true;
  todas: Venta[] = [];
  empresa = '';

  // Ventas
  desde = '';
  hasta = '';
  busqueda = '';

  // Arqueo
  fechaArqueo = '';
  baseInicial: number | null = 0;
  efectivoContado: number | null = null;
  observaciones = '';
  historial: any[] = [];
  generando = false;

  constructor(
    public ventas: VentasService,
    private pdf: PdfService,
    private auth: AuthService,
    private companyService: CompanyService,
    private alertas: AlertService
  ) {}

  /** Cambia de pestaña reflejándolo en la URL (así el submenú del sidebar queda marcado). */
  cambiarVista(vista: Vista): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { vista }, replaceUrl: true });
  }

  ngOnInit(): void {
    // la pestaña viene de ?vista= (submenú del sidebar); el arqueo exige su permiso
    this.route.queryParamMap.subscribe(q => {
      this.vista = q.get('vista') === 'arqueo' && this.permisos.tiene(Permisos.CUENTAS_ARQUEO) ? 'arqueo' : 'ventas';
    });

    this.desde = this.hasta = this.fechaArqueo = this.ventas.hoyISO();
    this.historial = this.ventas.listarArqueos();

    const nit = this.auth.getcompany();
    if (nit) {
      this.companyService.getCompany(nit).subscribe({
        next: (c) => this.empresa = c?.name ?? '',
        error: () => {}
      });
    }
    this.recargar();
  }

  recargar(): void {
    this.cargando = true;
    this.ventas.cargarTickets().subscribe({
      next: (v) => {
        this.todas = v;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.alertas.error(err, 'No se pudieron cargar las ventas');
      }
    });
  }

  // ---------- Ventas ----------
  get filtradas(): Venta[] {
    const term = this.busqueda.trim().toLowerCase();
    return this.ventas.soloCerradas(this.ventas.filtrar(this.todas, this.desde, this.hasta))
      .filter(v => !term || v.placa.toLowerCase().includes(term) || v.cobradoPor.toLowerCase().includes(term))
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }

  get totalVentas(): number { return this.ventas.total(this.filtradas); }
  get porMetodo() { return this.ventas.agrupar(this.filtradas, v => v.metodoPago); }
  get promedio(): number { return this.filtradas.length ? Math.round(this.totalVentas / this.filtradas.length) : 0; }

  metodoTotal(m: string): number {
    return this.porMetodo.find(g => g.clave === m)?.total ?? 0;
  }

  async exportarVentas(): Promise<void> {
    const errRango = V.rangoFechas(this.desde, this.hasta);
    if (errRango) {
      this.alertas.aviso('Rango inválido', errRango);
      return;
    }
    if (!this.filtradas.length) {
      this.alertas.aviso('Sin información', 'No hay ventas en el periodo seleccionado para exportar.');
      return;
    }
    try {
    await this.pdf.generar({
      titulo: 'Detalle de ventas',
      empresa: this.empresa,
      subtitulo: `Periodo: ${this.desde || '—'} a ${this.hasta || '—'}`,
      generadoPor: this.auth.getNombre() ?? '',
      resumen: [
        { etiqueta: 'Total vendido', valor: this.ventas.moneda(this.totalVentas) },
        { etiqueta: 'Tickets cobrados', valor: String(this.filtradas.length) },
        { etiqueta: 'Promedio / ticket', valor: this.ventas.moneda(this.promedio) }
      ],
      secciones: [
        {
          titulo: 'Por método de pago',
          columnas: ['Método', 'Tickets', 'Total'],
          filas: this.porMetodo.map(g => [g.clave, g.cantidad, this.ventas.moneda(g.total)])
        },
        {
          titulo: 'Detalle',
          columnas: ['#', 'Placa', 'Tipo', 'Fecha', 'Método', 'Cobró', 'Total'],
          filas: this.filtradas.map(v => [v.id, v.placa, v.tipoVehiculo, v.fecha.toLocaleString('es-CO'), v.metodoPago, v.cobradoPor, this.ventas.moneda(v.total)]),
          pie: ['', '', '', '', '', 'TOTAL', this.ventas.moneda(this.totalVentas)]
        }
      ],
      archivo: `ventas_${this.desde}_${this.hasta}.pdf`
    });
    } catch (err) {
      this.alertas.error(err, 'No se pudo generar el PDF');
    }
  }

  // ---------- Arqueo ----------
  get ventasArqueo(): Venta[] {
    return this.ventas.soloCerradas(this.ventas.filtrar(this.todas, this.fechaArqueo, this.fechaArqueo));
  }

  get efectivoSistema(): number {
    return this.ventas.total(this.ventasArqueo.filter(v => v.metodoPago === 'Efectivo'));
  }

  get otrosMedios(): number {
    return this.ventas.total(this.ventasArqueo) - this.efectivoSistema;
  }

  get esperadoEnCaja(): number { return (this.baseInicial ?? 0) + this.efectivoSistema; }

  get diferencia(): number { return (this.efectivoContado ?? 0) - this.esperadoEnCaja; }

  get estadoDiferencia(): 'ok' | 'warn' | 'bad' {
    if (this.efectivoContado === null) return 'warn';
    return this.diferencia === 0 ? 'ok' : this.diferencia > 0 ? 'warn' : 'bad';
  }

  get textoDiferencia(): string {
    if (this.efectivoContado === null) return 'Ingresa el efectivo contado';
    if (this.diferencia === 0) return 'Caja cuadrada';
    return this.diferencia > 0 ? 'Sobrante' : 'Faltante';
  }

  private armarArqueo() {
    return {
      fecha: this.fechaArqueo,
      creado: new Date().toISOString(),
      responsable: this.auth.getNombre() ?? '',
      base: this.baseInicial ?? 0,
      ventasEfectivo: this.efectivoSistema,
      otrosMedios: this.otrosMedios,
      esperado: this.esperadoEnCaja,
      contado: this.efectivoContado ?? 0,
      diferencia: this.diferencia,
      tickets: this.ventasArqueo.length,
      observaciones: this.observaciones
    };
  }

  async guardarArqueo(): Promise<void> {
    if (this.generando) return;

    const problemas = V.todos(
      V.monto(this.baseInicial, 'La base inicial', { min: 0, max: 100000000 }),
      V.monto(this.efectivoContado, 'El efectivo contado', { min: 0, max: 1000000000 }),
      this.fechaArqueo ? null : 'Selecciona la fecha del arqueo.',
      this.fechaArqueo > this.ventas.hoyISO() ? 'No puedes hacer un arqueo de una fecha futura.' : null,
      this.observaciones.length > 300 ? 'Las observaciones no pueden superar los 300 caracteres.' : null
    );
    if (problemas.length) {
      this.alertas.invalido(problemas);
      return;
    }

    // un solo arqueo por día: evita registrar el mismo cierre dos veces
    if (this.historial.some(h => h.fecha === this.fechaArqueo)) {
      const sobrescribir = await this.alertas.confirmar({
        titulo: 'Ya existe un arqueo de esta fecha',
        texto: 'Si continúas se registrará uno adicional. ¿Deseas hacerlo?',
        confirmar: 'Registrar de todas formas',
        peligro: true
      });
      if (!sobrescribir) return;
    }

    const a = this.armarArqueo();
    const ok = await this.alertas.confirmar({
      titulo: '¿Registrar arqueo?',
      html: `Esperado: <b>${this.ventas.moneda(a.esperado)}</b><br>Contado: <b>${this.ventas.moneda(a.contado)}</b><br>${this.textoDiferencia}: <b>${this.ventas.moneda(Math.abs(a.diferencia))}</b>`,
      confirmar: 'Registrar y generar PDF'
    });
    if (!ok) return;

    this.generando = true;
    try {
      this.ventas.guardarArqueo(a);
      this.historial = this.ventas.listarArqueos();
      await this.pdfArqueo(a);
      this.alertas.exito('Arqueo registrado');
      this.efectivoContado = null;
      this.observaciones = '';
    } catch (err) {
      this.alertas.error(err, 'No se pudo generar el PDF del arqueo');
    } finally {
      this.generando = false;
    }
  }

  async pdfArqueo(a: any): Promise<void> {
    await this.pdf.generar({
      titulo: 'Arqueo de caja',
      empresa: this.empresa,
      subtitulo: `Fecha del arqueo: ${a.fecha}`,
      generadoPor: a.responsable,
      resumen: [
        { etiqueta: 'Esperado en caja', valor: this.ventas.moneda(a.esperado) },
        { etiqueta: 'Efectivo contado', valor: this.ventas.moneda(a.contado) },
        { etiqueta: a.diferencia >= 0 ? (a.diferencia === 0 ? 'Diferencia' : 'Sobrante') : 'Faltante', valor: this.ventas.moneda(Math.abs(a.diferencia)) }
      ],
      secciones: [{
        titulo: 'Conciliación',
        columnas: ['Concepto', 'Valor'],
        filas: [
          ['Base inicial', this.ventas.moneda(a.base)],
          ['Ventas en efectivo', this.ventas.moneda(a.ventasEfectivo)],
          ['Esperado en caja', this.ventas.moneda(a.esperado)],
          ['Efectivo contado', this.ventas.moneda(a.contado)],
          ['Diferencia', this.ventas.moneda(a.diferencia)],
          ['Ventas tarjeta / Nequi (no van en caja)', this.ventas.moneda(a.otrosMedios)],
          ['Tickets cobrados', a.tickets],
          ['Observaciones', a.observaciones || '—']
        ]
      }],
      firmas: ['Cajero / Responsable', 'Administrador'],
      archivo: `arqueo_${a.fecha}.pdf`
    });
  }
}
