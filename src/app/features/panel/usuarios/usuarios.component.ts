import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import { CompanyService } from '../../../services/company.service';
import { UsuarioService } from '../../../services/usuario.service';
import { StatusService } from '../../../services/status.service';
import { RolesService } from '../../../services/roles.service';
import { AuthService } from '../../../services/auth.service';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';

@Component({
  selector: 'app-sa-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.component.html',
  styleUrls: ['../../admin/shared/admin-page.css']
})
export class UsuariosComponent implements OnInit {

  usuarios: any[] = [];
  empresas: any[] = [];
  estados: any[] = [];
  roles: any[] = [];
  cargando = true;
  errorCarga = '';
  busqueda = '';
  filtroRol = '';
  filtroEmpresa = '';
  filtroEstado = '';
  procesando = new Set<string>();

  private emailActual: string | null;

  constructor(
    private usuarioService: UsuarioService,
    private companyService: CompanyService,
    private statusService: StatusService,
    private rolesService: RolesService,
    private auth: AuthService,
    private alertas: AlertService
  ) {
    this.emailActual = this.auth.getEmail();
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({
      usuarios: this.usuarioService.getUsuarios(),
      empresas: this.companyService.getCompanies().pipe(catchError(() => of([]))),
      estados: this.statusService.getStatus().pipe(catchError(() => of([]))),
      roles: this.rolesService.getRoles().pipe(catchError(() => of([])))
    }).subscribe({
      next: (r: any) => {
        this.usuarios = r.usuarios ?? [];
        this.empresas = r.empresas ?? [];
        this.estados = r.estados ?? [];
        this.roles = r.roles ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  get filtrados(): any[] {
    const t = this.busqueda.trim().toLowerCase();
    return this.usuarios.filter(u =>
      (!t || [u.name, u.email, u.cedula].some(c => String(c ?? '').toLowerCase().includes(t))) &&
      (!this.filtroRol || u.role === this.filtroRol) &&
      (!this.filtroEmpresa || u.company === this.filtroEmpresa) &&
      (!this.filtroEstado || this.activo(u) === (this.filtroEstado === 'activo')));
  }

  activo(u: any): boolean {
    return !String(u.status ?? '').toLowerCase().includes('inactiv');
  }

  esYo(u: any): boolean {
    return !!u.email && u.email === this.emailActual;
  }

  claseRol(rol: string): string {
    return rol === 'SUPERADMIN' ? 'bad' : rol === 'ADMIN' ? 'warn' : '';
  }

  private idEstado(activo: boolean): number | null {
    return this.estados.find(s => String(s.status).toLowerCase().includes('inactiv') === !activo)?.id ?? null;
  }

  private htmlForm(u?: any): string {
    const rolesOp = this.roles.map(r => ({ valor: r.id, texto: r.rol }));
    const empresasOp = this.empresas.map(e => ({ valor: e.id, texto: e.name }));
    const rolId = this.roles.find(r => r.rol === u?.role)?.id;
    const empId = this.empresas.find(e => e.name === u?.company)?.id;
    return `
      <div class="swal-grid">
        ${this.alertas.campo('f-cedula', 'Cédula *', { valor: u?.cedula, inputmode: 'numeric', maxlength: 12, deshabilitado: !!u })}
        ${this.alertas.campo('f-name', 'Nombre completo *', { valor: u?.name, maxlength: 80 })}
        ${this.alertas.campo('f-email', 'Correo *', { valor: u?.email, tipo: 'email', maxlength: 120 })}
        ${this.alertas.campo('f-tel', 'Teléfono *', { valor: u?.tel, inputmode: 'numeric', maxlength: 12 })}
        ${this.alertas.selector('f-rol', 'Rol *', rolesOp, rolId)}
        ${this.alertas.selector('f-empresa', 'Empresa *', empresasOp, empId)}
      </div>
      ${this.alertas.campo('f-pass', u ? 'Nueva contraseña (opcional)' : 'Contraseña *', { tipo: 'password', placeholder: 'Mínimo 8 caracteres, letras y números', maxlength: 64 })}`;
  }

  private leer(raiz: HTMLElement, editando: boolean, u?: any) {
    const v = (id: string) => this.alertas.valor(raiz, id);
    const rolNombre = this.roles.find(r => String(r.id) === v('f-rol'))?.rol;
    const passwordOpcional = editando && !v('f-pass');

    const checks: [string, string | null][] = [
      ['f-cedula', editando ? null : V.cedula(v('f-cedula'))],
      ['f-name', V.nombre(v('f-name'), 'El nombre')],
      ['f-email', V.email(v('f-email'))],
      ['f-tel', V.telefono(v('f-tel'))],
      ['f-rol', v('f-rol') ? null : 'Selecciona el rol del usuario.'],
      ['f-empresa', rolNombre === 'SUPERADMIN' || v('f-empresa') ? null : 'Selecciona la empresa a la que pertenece.'],
      ['f-pass', passwordOpcional ? null : V.password(v('f-pass'))]
    ];
    const falla = checks.find(([, m]) => m);
    if (falla) return { error: falla[1]!, campo: falla[0] };

    const email = v('f-email').toLowerCase();
    if (this.usuarios.some(x => x.email?.toLowerCase() === email && x.cedula !== u?.cedula)) {
      return { error: 'Ya existe un usuario con ese correo.', campo: 'f-email' };
    }
    if (!editando && this.usuarios.some(x => String(x.cedula) === v('f-cedula'))) {
      return { error: 'Ya existe un usuario con esa cédula.', campo: 'f-cedula' };
    }
    if (editando && this.esYo(u) && rolNombre !== 'SUPERADMIN') {
      return { error: 'No puedes quitarte a ti mismo el rol SuperAdmin.', campo: 'f-rol' };
    }

    const data: any = {
      cedula: v('f-cedula'),
      name: v('f-name'),
      email,
      tel: Number(v('f-tel').replace(/\D/g, '')),
      role: Number(v('f-rol')),
      company: v('f-empresa') ? Number(v('f-empresa')) : null
    };
    if (v('f-pass')) data.password = v('f-pass');
    return { data };
  }

  async crear(): Promise<void> {
    const idActivo = this.idEstado(true);
    if (!idActivo) {
      this.alertas.aviso('Estados no disponibles', 'No se pudo determinar el estado "Activo". Actualiza la página e intenta de nuevo.');
      return;
    }
    const r = await this.alertas.formulario({
      titulo: 'Nuevo usuario',
      html: this.htmlForm(),
      ancho: '38rem',
      confirmar: 'Crear usuario',
      leer: (raiz) => this.leer(raiz, false),
      peticion: (d: any) => this.usuarioService.createUsuario({ ...d, status: idActivo }),
      exito: 'Usuario creado'
    });
    if (r) this.cargar();
  }

  async editar(u: any): Promise<void> {
    const r = await this.alertas.formulario({
      titulo: 'Editar usuario',
      html: this.htmlForm(u),
      ancho: '38rem',
      leer: (raiz) => this.leer(raiz, true, u),
      peticion: (d: any) => this.usuarioService.updateUsuario(u.cedula, d),
      exito: 'Usuario actualizado'
    });
    if (r) this.cargar();
  }

  async cambiarEstado(u: any): Promise<void> {
    const key = String(u.cedula);
    if (this.procesando.has(key)) return;
    if (this.esYo(u)) {
      this.alertas.aviso('Acción no permitida', 'No puedes desactivar tu propia cuenta.');
      return;
    }
    const activar = !this.activo(u);
    const nuevo = this.idEstado(activar);
    if (!nuevo) {
      this.alertas.aviso('Estados no disponibles', 'No se encontró el estado a aplicar. Actualiza la página e intenta de nuevo.');
      return;
    }
    const ok = await this.alertas.confirmar({
      titulo: activar ? '¿Activar usuario?' : '¿Desactivar usuario?',
      texto: activar ? `${u.name} podrá iniciar sesión nuevamente.` : `${u.name} no podrá iniciar sesión mientras esté inactivo.`,
      confirmar: activar ? 'Activar' : 'Desactivar',
      peligro: !activar
    });
    if (!ok) return;

    this.procesando.add(key);
    this.usuarioService.updateUsuario(u.cedula, { status: nuevo }).subscribe({
      next: () => {
        this.procesando.delete(key);
        this.alertas.exito(activar ? 'Usuario activado' : 'Usuario desactivado');
        this.cargar();
      },
      error: (err) => {
        this.procesando.delete(key);
        this.alertas.error(err, 'No se pudo cambiar el estado');
      }
    });
  }
}
