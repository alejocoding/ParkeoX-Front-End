import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { CompanyService } from '../../../services/company.service';
import { Venta, VentasService } from '../../../services/ventas.service';
import { AlertService } from '../../../core/services/alert.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {

  nombre: string | null = '';
  company: any = null;
  nit: any = null;
  cargando = true;
  errorCarga = '';
  todas: Venta[] = [];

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

    this.cargarVentas();
  }

  cargarVentas(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.ventas.cargarTickets().subscribe({
      next: (v) => {
        this.todas = v;
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  private get cerradas(): Venta[] { return this.ventas.soloCerradas(this.todas); }

  private delDia(iso: string, lista: Venta[]): Venta[] {
    return lista.filter(v => this.ventas.isoDia(v.fecha) === iso);
  }

  get ventasHoy(): number { return this.ventas.total(this.delDia(this.ventas.hoyISO(), this.cerradas)); }
  get ticketsHoy(): number { return this.todas.filter(v => this.ventas.isoDia(v.fechaEntrada) === this.ventas.hoyISO()).length; }
  get activos(): number { return this.todas.filter(v => !v.cerrado).length; }

  get ventasMes(): number {
    const h = new Date();
    return this.ventas.total(this.cerradas.filter(v => v.fecha.getMonth() === h.getMonth() && v.fecha.getFullYear() === h.getFullYear()));
  }

  /** Ventas de los últimos 7 días para el gráfico de barras. */
  get ultimosDias(): { etiqueta: string; total: number; alto: number }[] {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const datos = dias.map(d => ({
      etiqueta: d.toLocaleDateString('es-CO', { weekday: 'short' }),
      total: this.ventas.total(this.delDia(this.ventas.isoDia(d), this.cerradas)),
      alto: 0
    }));
    const max = Math.max(...datos.map(d => d.total), 1);
    datos.forEach(d => d.alto = Math.max(4, (d.total / max) * 100));
    return datos;
  }

  get porMetodo() {
    const g = this.ventas.agrupar(this.cerradas, v => v.metodoPago);
    const total = this.ventas.total(this.cerradas) || 1;
    return g.map(x => ({ ...x, pct: Math.round(x.total / total * 100) }));
  }

  get recientes(): Venta[] {
    return [...this.cerradas].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 6);
  }
}
