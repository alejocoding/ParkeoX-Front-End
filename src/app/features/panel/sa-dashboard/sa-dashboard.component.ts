import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { CompanyService } from '../../../services/company.service';
import { UsuarioService } from '../../../services/usuario.service';
import { LicenseService } from '../../../services/license.service';
import { AuthService } from '../../../services/auth.service';
import { Venta, VentasService } from '../../../services/ventas.service';
import { AlertService } from '../../../core/services/alert.service';

@Component({
  selector: 'app-sa-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './sa-dashboard.component.html',
  styleUrls: ['../../admin/shared/admin-page.css', './sa-dashboard.component.css']
})
export class SaDashboardComponent implements OnInit {

  nombre: string | null = '';
  cargando = true;
  errorCarga = '';

  empresas: any[] = [];
  usuarios: any[] = [];
  licencias: any[] = [];
  ventas: Venta[] = [];

  constructor(
    private companyService: CompanyService,
    private usuarioService: UsuarioService,
    private licenseService: LicenseService,
    private ventasService: VentasService,
    private auth: AuthService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.nombre = this.auth.getNombre();
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({
      empresas: this.companyService.getCompanies(),
      usuarios: this.usuarioService.getUsuarios().pipe(catchError(() => of([]))),
      licencias: this.licenseService.getAllLicenses().pipe(catchError(() => of([]))),
      ventas: this.ventasService.cargarTickets()
    }).subscribe({
      next: (r: any) => {
        this.empresas = r.empresas ?? [];
        this.usuarios = r.usuarios ?? [];
        this.licencias = r.licencias ?? [];
        this.ventas = r.ventas ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  money(n: number): string { return this.ventasService.moneda(n); }

  get empresasActivas(): number {
    return this.empresas.filter(e => !String(e.status ?? '').toLowerCase().includes('inactiv')).length;
  }

  get administradores(): number { return this.usuarios.filter(u => u.role === 'ADMIN').length; }

  private diasPara(l: any): number {
    return Math.ceil((new Date(l.endAt).getTime() - Date.now()) / 86400000);
  }

  nombreEmpresa(l: any): string {
    return l.companyName ?? (typeof l.company === 'string' ? l.company : this.empresas.find(e => e.id === l.company)?.name) ?? '—';
  }

  get vencidas(): number { return this.licencias.filter(l => this.diasPara(l) < 0).length; }

  /** Licencias vencidas o que vencen en 30 días, las más urgentes primero. */
  get alertasLicencias(): { l: any; dias: number }[] {
    return this.licencias
      .map(l => ({ l, dias: this.diasPara(l) }))
      .filter(x => x.dias <= 30)
      .sort((a, b) => a.dias - b.dias)
      .slice(0, 6);
  }

  /** Empresas sin ninguna licencia vigente. */
  get sinLicencia(): any[] {
    return this.empresas.filter(e => !this.licencias.some(l => this.nombreEmpresa(l) === e.name && this.diasPara(l) >= 0));
  }

  get nombresSinLicencia(): string {
    const nombres = this.sinLicencia.slice(0, 3).map(e => e.name).join(', ');
    return this.sinLicencia.length > 3 ? nombres + '…' : nombres;
  }

  private get cerradas(): Venta[] { return this.ventasService.soloCerradas(this.ventas); }

  get ventasHoy(): number {
    const hoy = this.ventasService.hoyISO();
    return this.ventasService.total(this.cerradas.filter(v => this.ventasService.isoDia(v.fecha) === hoy));
  }

  get ventasMes(): number {
    const h = new Date();
    return this.ventasService.total(this.cerradas.filter(v => v.fecha.getMonth() === h.getMonth() && v.fecha.getFullYear() === h.getFullYear()));
  }

  get usuariosPorEmpresa(): { nombre: string; cantidad: number; pct: number }[] {
    const lista = this.empresas.map(e => ({ nombre: e.name, cantidad: this.usuarios.filter(u => u.company === e.name).length, pct: 0 }))
      .sort((a, b) => b.cantidad - a.cantidad).slice(0, 6);
    const max = Math.max(...lista.map(x => x.cantidad), 1);
    lista.forEach(x => x.pct = (x.cantidad / max) * 100);
    return lista;
  }
}
