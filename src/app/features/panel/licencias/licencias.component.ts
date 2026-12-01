import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { CompanyService } from '../../../services/company.service';
import { LicenseService } from '../../../services/license.service';
import { StatusService } from '../../../services/status.service';
import { AlertService } from '../../../core/services/alert.service';

@Component({
  selector: 'app-sa-licencias',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './licencias.component.html',
  styleUrls: ['../../admin/shared/admin-page.css']
})
export class LicenciasComponent implements OnInit {

  licencias: any[] = [];
  empresas: any[] = [];
  estados: any[] = [];
  tipos: any[] = [];
  cargando = true;
  errorCarga = '';
  busqueda = '';
  filtro = '';
  procesando = new Set<string>();

  constructor(
    private licenseService: LicenseService,
    private companyService: CompanyService,
    private statusService: StatusService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({
      licencias: this.licenseService.getAllLicenses(),
      empresas: this.companyService.getCompanies().pipe(catchError(() => of([]))),
      estados: this.statusService.getStatus().pipe(catchError(() => of([]))),
      tipos: this.licenseService.getLicenseTypes().pipe(catchError(() => of([])))
    }).subscribe({
      next: (r: any) => {
        this.licencias = r.licencias ?? [];
        this.empresas = r.empresas ?? [];
        this.estados = r.estados ?? [];
        this.tipos = r.tipos ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  nombreEmpresa(l: any): string {
    return l.companyName ?? (typeof l.company === 'string' ? l.company : this.empresas.find(e => e.id === l.company)?.name) ?? '—';
  }

  estado(l: any): { texto: string; clase: string; dias: number } {
    const dias = Math.ceil((new Date(l.endAt).getTime() - Date.now()) / 86400000);
    if (dias < 0) return { texto: 'Vencida', clase: 'bad', dias };
    if (dias <= 15) return { texto: 'Por vencer', clase: 'warn', dias };
    return { texto: 'Vigente', clase: 'ok', dias };
  }

  progreso(l: any): number {
    const ini = new Date(l.beginAt).getTime();
    const fin = new Date(l.endAt).getTime();
    if (!fin || fin <= ini) return 0;
    return Math.min(100, Math.max(0, ((fin - Date.now()) / (fin - ini)) * 100));
  }

  get filtradas(): any[] {
    const t = this.busqueda.trim().toLowerCase();
    return this.licencias
      .filter(l => (!t || this.nombreEmpresa(l).toLowerCase().includes(t)) && (!this.filtro || this.estado(l).clase === this.filtro))
      .sort((a, b) => new Date(a.endAt).getTime() - new Date(b.endAt).getTime());
  }

  private hoy(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private idActivo(): number | null {
    return this.estados.find(s => !String(s.status).toLowerCase().includes('inactiv'))?.id ?? null;
  }

  private fechaHora(f: string, fin = false): string {
    return `${f}T${fin ? "23:59:59" : "00:00:00"}`;
  }

  async crear(): Promise<void> {
    if (!this.empresas.length) {
      this.alertas.aviso("Sin empresas", "Primero crea una empresa para poder asignarle una licencia.");
      return;
    }
    if (!this.tipos.length) {
      this.alertas.aviso("Sin tipos de licencia", "No hay tipos de licencia disponibles (o no se pudieron cargar). Actualiza e intenta de nuevo.");
      return;
    }
    const activo = this.idActivo();
    if (!activo) {
      this.alertas.aviso("Estados no disponibles", "No se pudo determinar el estado Activo. Actualiza la página e intenta de nuevo.");
      return;
    }
    const anio = new Date();
    anio.setFullYear(anio.getFullYear() + 1);

    const r = await this.alertas.formulario({
      titulo: "Nueva licencia",
      html: `
        ${this.alertas.selector("f-empresa", "Empresa *", this.empresas.map(e => ({ valor: e.id, texto: `${e.name} (${e.nit})` })))}
        ${this.alertas.selector("f-tipo", "Tipo de licencia *", this.tipos.map(t => ({ valor: t.id, texto: t.name })))}
        <div class="swal-grid">
          ${this.alertas.campo("f-ini", "Inicio *", { tipo: "date", valor: this.hoy() })}
          ${this.alertas.campo("f-fin", "Vencimiento *", { tipo: "date", valor: anio.toISOString().slice(0, 10) })}
        </div>
        <div class="swal-grid">
          ${this.alertas.campo("f-usuarios", "Máx. usuarios *", { tipo: "number", valor: 5, min: 1, paso: "1", inputmode: "numeric" })}
          ${this.alertas.campo("f-precio", "Precio (COP)", { tipo: "number", valor: "", min: 0, paso: "1000", inputmode: "numeric" })}
        </div>`,
      confirmar: "Crear licencia",
      leer: (raiz) => {
        const v = (id: string) => this.alertas.valor(raiz, id);
        if (!v("f-empresa")) return { error: "Selecciona la empresa.", campo: "f-empresa" };
        if (!v("f-tipo")) return { error: "Selecciona el tipo de licencia.", campo: "f-tipo" };
        if (!v("f-ini")) return { error: "Indica la fecha de inicio.", campo: "f-ini" };
        if (!v("f-fin")) return { error: "Indica la fecha de vencimiento.", campo: "f-fin" };
        if (v("f-fin") <= v("f-ini")) return { error: "El vencimiento debe ser posterior al inicio.", campo: "f-fin" };
        if (v("f-fin") < this.hoy()) return { error: "El vencimiento no puede estar en el pasado.", campo: "f-fin" };
        const usuarios = Number(v("f-usuarios"));
        if (!Number.isInteger(usuarios) || usuarios < 1 || usuarios > 10000) return { error: "Los usuarios máximos deben ser un número entero entre 1 y 10000.", campo: "f-usuarios" };
        const precio = v("f-precio") === "" ? 0 : Number(v("f-precio"));
        if (isNaN(precio) || precio < 0) return { error: "El precio no puede ser negativo.", campo: "f-precio" };
        return { data: {
          company: Number(v("f-empresa")), licenseType: Number(v("f-tipo")),
          beginAt: this.fechaHora(v("f-ini")), endAt: this.fechaHora(v("f-fin"), true),
          maxUsers: usuarios, price: precio, status: activo
        } };
      },
      peticion: (d: any) => this.licenseService.createLicense(d),
      exito: "Licencia creada"
    });
    if (r) this.cargar();
  }

  async renovar(l: any): Promise<void> {
    // la respuesta del backend trae nombres; el PUT necesita los ids
    const empresa = this.empresas.find(e => e.name === this.nombreEmpresa(l));
    const tipo = this.tipos.find(t => t.name === l.licenseType);
    const estado = this.estados.find(s => s.status === l.status) ?? this.estados.find(s => !String(s.status).toLowerCase().includes("inactiv"));
    if (!empresa || !tipo || !estado) {
      this.alertas.aviso("Datos incompletos", "No se pudo identificar la empresa, el tipo o el estado de esta licencia. Actualiza la página e intenta de nuevo.");
      return;
    }
    const base = new Date(l.endAt) > new Date() ? new Date(l.endAt) : new Date();
    base.setFullYear(base.getFullYear() + 1);

    const r = await this.alertas.formulario({
      titulo: "Renovar licencia",
      html: `<p style="margin:0 0 8px;color:var(--muted)">${this.alertas.escapar(this.nombreEmpresa(l))} · vence el ${new Date(l.endAt).toLocaleDateString("es-CO")}</p>
             ${this.alertas.campo("f-fin", "Nuevo vencimiento *", { tipo: "date", valor: base.toISOString().slice(0, 10) })}`,
      confirmar: "Renovar",
      leer: (raiz) => {
        const fin = this.alertas.valor(raiz, "f-fin");
        if (!fin) return { error: "Indica la nueva fecha de vencimiento.", campo: "f-fin" };
        if (fin <= this.hoy()) return { error: "La nueva fecha debe ser posterior a hoy.", campo: "f-fin" };
        if (new Date(fin) <= new Date(l.beginAt)) return { error: "La nueva fecha debe ser posterior al inicio de la licencia.", campo: "f-fin" };
        return { data: {
          company: empresa.id, licenseType: tipo.id, status: estado.id,
          price: l.price, maxUsers: l.maxUsers, beginAt: l.beginAt, endAt: this.fechaHora(fin, true)
        } };
      },
      peticion: (d: any) => this.licenseService.updateLicense(l.idLicense, d),
      exito: "Licencia renovada"
    });
    if (r) this.cargar();
  }
}
