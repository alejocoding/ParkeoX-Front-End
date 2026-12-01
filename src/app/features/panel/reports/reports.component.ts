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

type TipoReporte = 'ventas' | 'usuario' | 'metodo' | 'vehiculo' | 'dia' | 'tickets';

interface DefReporte {
  id: TipoReporte;
  titulo: string;
  descripcion: string;
  icono: string;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, SiPermisoDirective],
  templateUrl: './reports.component.html',
  styleUrls: ['../shared/admin-page.css', './reports.component.css']
})
export class ReportsComponent implements OnInit {

  readonly P = Permisos;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly reportes: DefReporte[] = [
    { id: 'ventas', titulo: 'Ventas generales', descripcion: 'Todo lo vendido en el periodo con totales por método de pago.', icono: 'fa-chart-line' },
    { id: 'usuario', titulo: 'Ventas por usuario', descripcion: 'Cuánto cobró cada miembro del personal.', icono: 'fa-user-tie' },
    { id: 'metodo', titulo: 'Por método de pago', descripcion: 'Efectivo, tarjeta y Nequi.', icono: 'fa-credit-card' },
    { id: 'vehiculo', titulo: 'Por tipo de vehículo', descripcion: 'Motocicletas frente a carros.', icono: 'fa-motorcycle' },
    { id: 'dia', titulo: 'Ventas por día', descripcion: 'Evolución diaria de ingresos.', icono: 'fa-calendar-days' },
    { id: 'tickets', titulo: 'Listado de tickets', descripcion: 'Todos los tickets: abiertos y cerrados.', icono: 'fa-ticket' }
  ];

  tipo: TipoReporte = 'ventas';
  desde = '';
  hasta = '';
  cargando = true;
  todas: Venta[] = [];
  empresa = '';
  generando = false;

  constructor(
    public ventas: VentasService,
    private pdf: PdfService,
    private auth: AuthService,
    private companyService: CompanyService,
    private alertas: AlertService
  ) {}

  /** Cambia el tipo de reporte reflejándolo en la URL (así el submenú del sidebar queda marcado). */
  cambiarTipo(tipo: TipoReporte): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { tipo }, replaceUrl: true });
  }

  ngOnInit(): void {
    // el tipo viene de ?tipo= (submenú del sidebar)
    this.route.queryParamMap.subscribe(q => {
      const t = q.get('tipo');
      this.tipo = this.reportes.some(r => r.id === t) ? t as TipoReporte : 'ventas';
    });

    const hoy = new Date();
    this.hasta = this.ventas.isoDia(hoy);
    this.desde = this.ventas.isoDia(new Date(hoy.getFullYear(), hoy.getMonth(), 1));

    const nit = this.auth.getcompany();
    if (nit) {
      this.companyService.getCompany(nit).subscribe({ next: c => this.empresa = c?.name ?? '', error: () => {} });
    }
    this.ventas.cargarTickets().subscribe({
      next: (v) => {
        this.todas = v;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.alertas.error(err, 'No se pudieron cargar los datos del reporte');
      }
    });
  }

  get def(): DefReporte { return this.reportes.find(r => r.id === this.tipo)!; }

  private get delPeriodo(): Venta[] {
    return this.ventas.filtrar(this.todas, this.desde, this.hasta);
  }

  private get cerradas(): Venta[] {
    return this.ventas.soloCerradas(this.delPeriodo);
  }

  /** Estructura común: columnas + filas + pie para vista previa y PDF. */
  get tabla(): { columnas: string[]; filas: (string | number)[][]; pie?: (string | number)[] } {
    const m = (n: number) => this.ventas.moneda(n);
    const c = this.cerradas;
    const totalGeneral = this.ventas.total(c);

    const agrupado = (clave: (v: Venta) => string, etiqueta: string) => ({
      columnas: [etiqueta, 'Tickets', 'Total', '% del total'],
      filas: this.ventas.agrupar(c, clave).map(g => [g.clave, g.cantidad, m(g.total), totalGeneral ? (g.total / totalGeneral * 100).toFixed(1) + '%' : '0%']),
      pie: ['TOTAL', c.length, m(totalGeneral), '100%']
    });

    switch (this.tipo) {
      case 'usuario': return agrupado(v => v.cobradoPor, 'Usuario');
      case 'metodo': return agrupado(v => v.metodoPago, 'Método de pago');
      case 'vehiculo': return agrupado(v => v.tipoVehiculo, 'Tipo de vehículo');
      case 'dia': {
        const t = agrupado(v => this.ventas.isoDia(v.fecha), 'Día');
        t.filas.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
        return t;
      }
      case 'tickets': {
        const l = [...this.delPeriodo].sort((a, b) => a.fechaEntrada.getTime() - b.fechaEntrada.getTime());
        return {
          columnas: ['#', 'Placa', 'Tipo', 'Entrada', 'Salida', 'Estado', 'Total'],
          filas: l.map(v => [v.id, v.placa, v.tipoVehiculo, v.fechaEntrada.toLocaleString('es-CO'), v.fechaSalida ? v.fechaSalida.toLocaleString('es-CO') : '—', v.cerrado ? 'Cerrado' : 'Abierto', m(v.total)]),
          pie: ['', '', '', '', '', `${l.length} tickets`, m(this.ventas.total(l.filter(x => x.cerrado)))]
        };
      }
      default:
        return {
          columnas: ['#', 'Placa', 'Fecha', 'Método', 'Cobró', 'Total'],
          filas: [...c].sort((a, b) => a.fecha.getTime() - b.fecha.getTime())
            .map(v => [v.id, v.placa, v.fecha.toLocaleString('es-CO'), v.metodoPago, v.cobradoPor, m(v.total)]),
          pie: ['', '', '', '', 'TOTAL', m(totalGeneral)]
        };
    }
  }

  get resumen() {
    const c = this.cerradas;
    const total = this.ventas.total(c);
    return [
      { etiqueta: 'Total vendido', valor: this.ventas.moneda(total) },
      { etiqueta: 'Tickets cobrados', valor: String(c.length) },
      { etiqueta: 'Tickets abiertos', valor: String(this.delPeriodo.length - c.length) },
      { etiqueta: 'Promedio / ticket', valor: this.ventas.moneda(c.length ? Math.round(total / c.length) : 0) }
    ];
  }

  async descargar(): Promise<void> {
    if (this.generando) return;

    const errRango = V.rangoFechas(this.desde, this.hasta);
    if (errRango) {
      this.alertas.aviso('Rango inválido', errRango);
      return;
    }
    const t = this.tabla;
    if (!t.filas.length) {
      this.alertas.aviso('Sin información', 'No hay registros en el periodo seleccionado para generar el reporte.');
      return;
    }

    this.generando = true;
    try {
      await this.pdf.generar({
        titulo: this.def.titulo,
        empresa: this.empresa || 'Todas las empresas',
        subtitulo: `Periodo: ${this.desde} a ${this.hasta}`,
        generadoPor: this.auth.getNombre() ?? '',
        resumen: this.resumen,
        secciones: [{ columnas: t.columnas, filas: t.filas, pie: t.pie }],
        archivo: `reporte_${this.tipo}_${this.desde}_${this.hasta}.pdf`
      });
      this.alertas.exito('Reporte generado');
    } catch (err) {
      this.alertas.error(err, 'No se pudo generar el PDF');
    } finally {
      this.generando = false;
    }
  }
}
