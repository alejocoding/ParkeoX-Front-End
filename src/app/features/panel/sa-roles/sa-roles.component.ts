import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { AlertService } from '../../../core/services/alert.service';
import { DefPermiso, PermisosService, RolPermisos } from '../../../core/services/permisos.service';
import { RolesService } from '../../../services/roles.service';

/** Roles base: no se pueden renombrar ni eliminar (el backend también lo impide). */
const ROLES_SISTEMA = ['SUPERADMIN', 'ADMIN', 'USER'];
const REGEX_ROL = /^[A-Z][A-Z0-9_]{2,29}$/;

interface Modulo {
  nombre: string;
  permisos: DefPermiso[];
}

/**
 * SUPERADMIN: asigna los permisos de cada rol (aplican a todas las empresas).
 * Tabla de permisos (filas, agrupadas por módulo) × roles (columnas).
 * Los cambios se aplican en el backend de inmediato; los usuarios conectados los ven al recargar.
 */
@Component({
  selector: 'app-sa-roles',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sa-roles.component.html',
  styleUrls: ['../shared/admin-page.css', './sa-roles.component.css']
})
export class RolesPermisosComponent implements OnInit {

  modulos: Modulo[] = [];
  roles: RolPermisos[] = [];
  /** Estado editable: rol id -> permisos marcados. */
  seleccion = new Map<number, Set<string>>();
  cargando = true;
  errorCarga = '';
  guardando = false;

  constructor(private permisos: PermisosService, private alertas: AlertService, private rolesApi: RolesService) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({ catalogo: this.permisos.catalogo(), roles: this.permisos.roles() }).subscribe({
      next: ({ catalogo, roles }) => {
        const porModulo = new Map<string, DefPermiso[]>();
        catalogo.forEach(p => porModulo.set(p.module, [...(porModulo.get(p.module) ?? []), p]));
        this.modulos = [...porModulo].map(([nombre, permisos]) => ({ nombre, permisos }));
        // los roles editables primero; SUPERADMIN al final como referencia
        this.roles = [...roles].sort((a, b) => Number(b.editable) - Number(a.editable));
        this.descartar();
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  // ---------- Gestión de roles ----------

  esSistema(rol: RolPermisos): boolean { return ROLES_SISTEMA.includes(rol.rol); }

  /** Crear/renombrar/eliminar recarga la tabla: se pide guardar antes para no perder cambios. */
  private sinCambiosPendientes(): boolean {
    if (!this.rolesModificados.length) return true;
    this.alertas.aviso('Cambios sin guardar', 'Guarda o descarta los cambios de permisos antes de modificar los roles.');
    return false;
  }

  private formularioRol(actual = ''): string {
    return this.alertas.campo('f-rol', 'Nombre del rol *', { valor: actual, placeholder: 'Ej: SUPERVISOR', maxlength: 30 })
      + '<p class="swal-ayuda">Mayúsculas, números o guion bajo. Ej: SUPERVISOR, CAJERO_NOCHE.</p>';
  }

  private leerRol(raiz: HTMLElement, id?: number) {
    const nombre = this.alertas.valor(raiz, 'f-rol').toUpperCase().replace(/\s+/g, '_');
    if (!REGEX_ROL.test(nombre)) return { error: 'Usa entre 3 y 30 caracteres: letras, números o guion bajo, empezando por una letra.', campo: 'f-rol' };
    if (this.roles.some(r => r.rol === nombre && r.id !== id)) return { error: 'Ya existe un rol con ese nombre.', campo: 'f-rol' };
    return { data: nombre };
  }

  async nuevoRol(): Promise<void> {
    if (!this.sinCambiosPendientes()) return;
    const r = await this.alertas.formulario<string>({
      titulo: 'Nuevo rol',
      html: this.formularioRol(),
      confirmar: 'Crear rol',
      leer: (raiz) => this.leerRol(raiz),
      peticion: (nombre) => this.rolesApi.crearRol(nombre),
      exito: 'Rol creado: asígnale sus permisos y guarda'
    });
    if (r) this.cargar();
  }

  async renombrar(rol: RolPermisos): Promise<void> {
    if (this.esSistema(rol) || !this.sinCambiosPendientes()) return;
    const r = await this.alertas.formulario<string>({
      titulo: 'Renombrar rol',
      html: this.formularioRol(rol.rol),
      leer: (raiz) => this.leerRol(raiz, rol.id),
      peticion: (nombre) => this.rolesApi.renombrarRol(rol.id, nombre),
      exito: 'Rol renombrado'
    });
    if (r) this.cargar();
  }

  async eliminarRol(rol: RolPermisos): Promise<void> {
    if (this.esSistema(rol) || !this.sinCambiosPendientes()) return;
    const ok = await this.alertas.confirmar({
      titulo: '¿Eliminar rol?',
      html: `Se eliminará el rol <b>${this.alertas.escapar(rol.rol)}</b>. Si hay usuarios con este rol, primero debes cambiárselo.`,
      confirmar: 'Eliminar',
      peligro: true
    });
    if (!ok) return;
    this.rolesApi.eliminarRol(rol.id).subscribe({
      next: () => { this.alertas.exito('Rol eliminado'); this.cargar(); },
      error: (err) => this.alertas.error(err, 'No se pudo eliminar el rol')
    });
  }

  /** Vuelve al estado guardado. */
  descartar(): void {
    this.seleccion = new Map(this.roles.map(r => [r.id, new Set(r.permisos)]));
  }

  marcado(rol: RolPermisos, codigo: string): boolean {
    return !rol.editable || !!this.seleccion.get(rol.id)?.has(codigo);
  }

  alternar(rol: RolPermisos, codigo: string): void {
    if (!rol.editable) return;
    const s = this.seleccion.get(rol.id)!;
    if (s.has(codigo)) s.delete(codigo); else s.add(codigo);
  }

  /** Estado de la casilla del módulo: todos, ninguno o algunos (indeterminado). */
  estadoModulo(rol: RolPermisos, m: Modulo): 'todos' | 'ninguno' | 'algunos' {
    const n = m.permisos.filter(p => this.marcado(rol, p.code)).length;
    return n === m.permisos.length ? 'todos' : n === 0 ? 'ninguno' : 'algunos';
  }

  alternarModulo(rol: RolPermisos, m: Modulo): void {
    if (!rol.editable) return;
    const s = this.seleccion.get(rol.id)!;
    const marcar = this.estadoModulo(rol, m) !== 'todos';
    m.permisos.forEach(p => marcar ? s.add(p.code) : s.delete(p.code));
  }

  cantidad(rol: RolPermisos): number {
    return rol.editable ? this.seleccion.get(rol.id)?.size ?? 0 : this.totalPermisos;
  }

  get totalPermisos(): number {
    return this.modulos.reduce((n, m) => n + m.permisos.length, 0);
  }

  private cambio(rol: RolPermisos): boolean {
    const s = this.seleccion.get(rol.id);
    return !!s && rol.editable && (s.size !== rol.permisos.length || rol.permisos.some(p => !s.has(p)));
  }

  get rolesModificados(): RolPermisos[] {
    return this.roles.filter(r => this.cambio(r));
  }

  modificado(rol: RolPermisos): boolean { return this.cambio(rol); }

  async guardar(): Promise<void> {
    const cambios = this.rolesModificados;
    if (!cambios.length || this.guardando) return;

    const sinNada = cambios.filter(r => !this.seleccion.get(r.id)!.size).map(r => r.rol);
    const ok = await this.alertas.confirmar({
      titulo: '¿Guardar permisos?',
      html: `Se actualizarán los permisos de <b>${cambios.map(r => this.alertas.escapar(r.rol)).join(', ')}</b> en todas las empresas.`
        + (sinNada.length ? `<br><br>⚠️ <b>${sinNada.map(r => this.alertas.escapar(r)).join(', ')}</b> quedará sin permisos: esos usuarios no podrán entrar al panel.` : ''),
      confirmar: 'Guardar'
    });
    if (!ok) return;

    this.guardando = true;
    forkJoin(cambios.map(r => this.permisos.actualizarRol(r.id, [...this.seleccion.get(r.id)!]))).subscribe({
      next: (actualizados) => {
        actualizados.forEach(a => {
          const i = this.roles.findIndex(r => r.id === a.id);
          if (i >= 0) this.roles[i] = a;
        });
        this.descartar();
        this.guardando = false;
        this.alertas.exito('Permisos actualizados', 'Los usuarios conectados verán los cambios al recargar la página.');
      },
      error: (err) => {
        this.guardando = false;
        this.alertas.error(err, 'No se pudieron guardar los permisos');
      }
    });
  }
}
