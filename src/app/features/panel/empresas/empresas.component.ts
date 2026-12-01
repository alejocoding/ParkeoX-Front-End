import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { CompanyService } from '../../../services/company.service';
import { UsuarioService } from '../../../services/usuario.service';
import { StatusService } from '../../../services/status.service';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';

@Component({
  selector: 'app-sa-empresas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './empresas.component.html',
  styleUrls: ['../../admin/shared/admin-page.css']
})
export class EmpresasComponent implements OnInit {

  empresas: any[] = [];
  usuarios: any[] = [];
  estados: any[] = [];
  cargando = true;
  errorCarga = '';
  busqueda = '';
  filtroEstado = '';
  /** ids/nit con una acción en curso: evita enviar la misma petición dos veces. */
  procesando = new Set<string>();

  constructor(
    private companyService: CompanyService,
    private usuarioService: UsuarioService,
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
      empresas: this.companyService.getCompanies(),
      usuarios: this.usuarioService.getUsuarios().pipe(catchError(() => of([]))),
      estados: this.statusService.getStatus().pipe(catchError(() => of([])))
    }).subscribe({
      next: (r: any) => {
        this.empresas = r.empresas ?? [];
        this.usuarios = r.usuarios ?? [];
        this.estados = r.estados ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  get filtradas(): any[] {
    const t = this.busqueda.trim().toLowerCase();
    return this.empresas.filter(e =>
      (!t || [e.name, e.nit, e.email].some(c => String(c ?? '').toLowerCase().includes(t))) &&
      (!this.filtroEstado || this.esActiva(e) === (this.filtroEstado === 'activa')));
  }

  esActiva(e: any): boolean {
    return !String(e.status ?? '').toLowerCase().includes('inactiv');
  }

  usuariosDe(e: any): number {
    return this.usuarios.filter(u => u.company === e.name).length;
  }

  private idEstado(activo: boolean): number | null {
    return this.estados.find(s => String(s.status).toLowerCase().includes('inactiv') === !activo)?.id ?? null;
  }

  private htmlForm(e?: any): string {
    return `
      <div class="swal-grid">
        ${this.alertas.campo('f-nit', 'NIT *', { valor: e?.nit, placeholder: '900123456-7', maxlength: 14, deshabilitado: !!e })}
        ${this.alertas.campo('f-name', 'Razón social *', { valor: e?.name, maxlength: 80 })}
        ${this.alertas.campo('f-email', 'Correo *', { valor: e?.email, tipo: 'email', maxlength: 120 })}
        ${this.alertas.campo('f-phone', 'Teléfono *', { valor: e?.phone, inputmode: 'numeric', maxlength: 12 })}
      </div>
      ${this.alertas.campo('f-address', 'Dirección', { valor: e?.address, maxlength: 120 })}`;
  }

  private leer(raiz: HTMLElement, editando: boolean) {
    const v = (id: string) => this.alertas.valor(raiz, id);
    const checks: [string, string | null][] = [
      ['f-nit', editando ? null : V.nit(v('f-nit'))],
      ['f-name', V.nombre(v('f-name'), 'La razón social')],
      ['f-email', V.email(v('f-email'))],
      ['f-phone', V.telefono(v('f-phone'))]
    ];
    const falla = checks.find(([, m]) => m);
    if (falla) return { error: falla[1]!, campo: falla[0] };
    if (!editando && this.empresas.some(e => String(e.nit).replace('-', '') === v('f-nit').replace('-', ''))) {
      return { error: 'Ya existe una empresa con ese NIT.', campo: 'f-nit' };
    }
    return {
      data: {
        nit: v('f-nit'), name: v('f-name'), email: v('f-email').toLowerCase(),
        phone: v('f-phone').replace(/\D/g, ''), address: v('f-address')
      }
    };
  }

  async crear(): Promise<void> {
    const idActivo = this.idEstado(true);
    if (!idActivo) {
      this.alertas.aviso('Estados no disponibles', 'No se pudo determinar el estado "Activo". Actualiza la página e intenta de nuevo.');
      return;
    }
    const r = await this.alertas.formulario({
      titulo: 'Nueva empresa',
      html: this.htmlForm(),
      confirmar: 'Crear empresa',
      leer: (raiz) => this.leer(raiz, false),
      peticion: (d: any) => this.companyService.createCompany({ ...d, status: idActivo }),
      exito: 'Empresa creada'
    });
    if (r) this.cargar();
  }

  async editar(e: any): Promise<void> {
    const r = await this.alertas.formulario({
      titulo: 'Editar empresa',
      html: this.htmlForm(e),
      leer: (raiz) => this.leer(raiz, true),
      peticion: (d: any) => this.companyService.updateCompany(e.nit, { ...e, ...d, nit: e.nit, status: this.idEstado(this.esActiva(e)) ?? undefined }),
      exito: 'Empresa actualizada'
    });
    if (r) this.cargar();
  }

  async cambiarEstado(e: any): Promise<void> {
    if (this.procesando.has(e.nit)) return;
    const activar = !this.esActiva(e);
    const nuevo = this.idEstado(activar);
    if (!nuevo) {
      this.alertas.aviso('Estados no disponibles', 'No se encontró el estado a aplicar. Actualiza la página e intenta de nuevo.');
      return;
    }
    const ok = await this.alertas.confirmar({
      titulo: activar ? '¿Activar empresa?' : '¿Desactivar empresa?',
      texto: activar
        ? `${e.name} volverá a operar en la plataforma.`
        : `${e.name} y todo su personal dejarán de poder operar mientras esté inactiva.`,
      confirmar: activar ? 'Activar' : 'Desactivar',
      peligro: !activar
    });
    if (!ok) return;

    this.procesando.add(e.nit);
    this.companyService.updateCompany(e.nit, { ...e, status: nuevo }).subscribe({
      next: () => {
        this.procesando.delete(e.nit);
        this.alertas.exito(activar ? 'Empresa activada' : 'Empresa desactivada');
        this.cargar();
      },
      error: (err) => {
        this.procesando.delete(e.nit);
        this.alertas.error(err, 'No se pudo cambiar el estado');
      }
    });
  }
}
