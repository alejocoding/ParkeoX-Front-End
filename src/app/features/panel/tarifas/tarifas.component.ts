import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { CompanyService } from '../../../services/company.service';
import { TariffsService } from '../../../services/tariffs.service';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';

@Component({
  selector: 'app-sa-tarifas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tarifas.component.html',
  styleUrls: ['../../admin/shared/admin-page.css']
})
export class TarifasComponent implements OnInit {

  tarifas: any[] = [];
  empresas: any[] = [];
  tipos: any[] = [];
  cargando = true;
  errorCarga = '';
  filtroEmpresa = '';
  procesando = new Set<number>();

  constructor(
    private tariffsService: TariffsService,
    private companyService: CompanyService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({
      tarifas: this.tariffsService.getTariffs(),
      empresas: this.companyService.getCompanies().pipe(catchError(() => of([]))),
      tipos: this.tariffsService.getVehicleTypes().pipe(catchError(() => of([])))
    }).subscribe({
      next: (r: any) => {
        this.tarifas = r.tarifas ?? [];
        this.empresas = r.empresas ?? [];
        this.tipos = r.tipos ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  nombreEmpresa(t: any): string {
    return t.companyName ?? (typeof t.company === 'string' ? t.company : this.empresas.find(e => e.id === t.company)?.name) ?? '—';
  }

  get filtradas(): any[] {
    return this.tarifas.filter(t => !this.filtroEmpresa || this.nombreEmpresa(t) === this.filtroEmpresa);
  }

  private formulario(t?: any): string {
    const empresaId = this.empresas.find(e => e.name === this.nombreEmpresa(t))?.id;
    const tipoId = this.tipos.find(x => x.name === t?.vehicleType)?.id;
    return `
      ${this.alertas.campo("f-nombre", "Nombre de la tarifa *", { valor: t?.name, placeholder: "Ej: Tarifa carro por hora", maxlength: 60 })}
      ${this.alertas.selector("f-empresa", "Empresa *", this.empresas.map(e => ({ valor: e.id, texto: e.name })), empresaId)}
      <div class="swal-grid">
        ${this.alertas.selector("f-tipo", "Tipo de vehículo *", this.tipos.map(x => ({ valor: x.id, texto: x.name })), tipoId)}
        ${this.alertas.selector("f-activa", "Estado *", [{ valor: "true", texto: "Activa" }, { valor: "false", texto: "Inactiva" }], String(t?.active ?? true))}
      </div>
      <div class="swal-grid">
        ${this.alertas.campo("f-precio", "Precio hora (COP) *", { tipo: "number", valor: t?.price, min: 0, paso: "100", inputmode: "numeric" })}
        ${this.alertas.campo("f-minuto", "Precio minuto (COP)", { tipo: "number", valor: t?.minutePrice, min: 0, paso: "10", inputmode: "numeric" })}
      </div>`;
  }

  private leer(raiz: HTMLElement, actual?: any) {
    const v = (id: string) => this.alertas.valor(raiz, id);
    if (v("f-nombre").length < 3) return { error: "El nombre debe tener al menos 3 caracteres.", campo: "f-nombre" };
    if (!v("f-empresa")) return { error: "Selecciona la empresa.", campo: "f-empresa" };
    if (!v("f-tipo")) return { error: "Selecciona el tipo de vehículo.", campo: "f-tipo" };
    const errPrecio = V.monto(v("f-precio"), "El precio", { min: 100, max: 10000000 });
    if (errPrecio) return { error: errPrecio, campo: "f-precio" };
    let minuto: number | null = null;
    if (v("f-minuto")) {
      const errMin = V.monto(v("f-minuto"), "El precio por minuto", { min: 0, max: 1000000 });
      if (errMin) return { error: errMin, campo: "f-minuto" };
      minuto = Number(v("f-minuto"));
    }

    const empresa = this.empresas.find(e => String(e.id) === v("f-empresa"))?.name;
    const tipo = this.tipos.find(x => String(x.id) === v("f-tipo"))?.name;
    const activa = v("f-activa") === "true";
    const duplicada = activa && this.tarifas.some(t => t.id !== actual?.id && t.active !== false && this.nombreEmpresa(t) === empresa && t.vehicleType === tipo);
    if (duplicada) return { error: `${empresa} ya tiene una tarifa activa para ${tipo}. Edítala o desactívala primero.`, campo: "f-tipo" };

    return { data: { name: v("f-nombre"), company: Number(v("f-empresa")), vehicleType: Number(v("f-tipo")), price: Number(v("f-precio")), minutePrice: minuto, active: activa } };
  }

  async crear(): Promise<void> {
    if (!this.empresas.length || !this.tipos.length) {
      this.alertas.aviso("Faltan datos", !this.empresas.length ? "Primero crea una empresa para poder configurarle tarifas." : "No se pudieron cargar los tipos de vehículo. Actualiza e intenta de nuevo.");
      return;
    }
    const r = await this.alertas.formulario({
      titulo: "Nueva tarifa",
      html: this.formulario(),
      confirmar: "Crear tarifa",
      leer: (raiz) => this.leer(raiz),
      peticion: (d: any) => this.tariffsService.createTariff(d),
      exito: "Tarifa creada"
    });
    if (r) this.cargar();
  }

  async editar(t: any): Promise<void> {
    const r = await this.alertas.formulario({
      titulo: 'Editar tarifa',
      html: this.formulario(t),
      leer: (raiz) => this.leer(raiz, t),
      peticion: (d: any) => this.tariffsService.updateTariff(t.id, d),
      exito: 'Tarifa actualizada'
    });
    if (r) this.cargar();
  }

  async eliminar(t: any): Promise<void> {
    if (this.procesando.has(t.id)) return;
    const ok = await this.alertas.confirmar({
      titulo: '¿Eliminar tarifa?',
      texto: `Se eliminará la tarifa de ${t.vehicleType} de ${this.nombreEmpresa(t)}.`,
      confirmar: 'Eliminar',
      peligro: true
    });
    if (!ok) return;

    this.procesando.add(t.id);
    this.tariffsService.deleteTariff(t.id).subscribe({
      next: () => {
        this.procesando.delete(t.id);
        this.alertas.exito('Tarifa eliminada');
        this.cargar();
      },
      error: (err) => {
        this.procesando.delete(t.id);
        this.alertas.error(err, 'No se pudo eliminar la tarifa');
      }
    });
  }
}
