import { Roles } from './roles';
import { Permisos, crud } from './permisos';

/**
 * Navegación del panel único (`/panel`).
 *
 * Todos los roles comparten el mismo layout, sidebar y topbar; lo que ve cada usuario lo deciden:
 *   - `alcance` del ítem:
 *       'plataforma' → solo SUPERADMIN (empresas, licencias de todas, usuarios globales, roles).
 *       'empresa'    → cualquier rol que NO sea SUPERADMIN (operación de un parqueadero).
 *       'todos'      → cualquier rol (p. ej. tarifas, catálogos, reportes).
 *   - `permiso` del ítem: el usuario debe tenerlo (el SUPERADMIN los tiene todos).
 * Los roles nuevos que cree el SuperAdmin funcionan solos: son de alcance 'empresa' y ven lo que permitan sus permisos.
 *
 * Para agregar una sección: la ruta en `app.routes.ts` (con el mismo alcance/permiso) + un ítem aquí.
 */

export const RUTA_PANEL = '/panel';

export type Alcance = 'plataforma' | 'empresa' | 'todos';

export interface MenuItem {
  label: string;
  icon: string;
  /** En un grupo (con `children`) no hay ruta: solo despliega el submenú. */
  route?: string;
  queryParams?: Record<string, string>;
  children?: MenuItem[];
}

interface ItemNavegacion {
  label: string;
  icon: string;
  route?: string;
  queryParams?: Record<string, string>;
  /** Quién ve el ítem (los hijos heredan el del padre si no definen el suyo). */
  alcance?: Alcance;
  /** Permiso requerido (los hijos heredan el del padre y pueden exigir uno adicional). */
  permiso?: string;
  /** false = no aparece en el sidebar (solo en el buscador / menú del perfil). */
  enSidebar?: boolean;
  children?: readonly ItemNavegacion[];
}

/** Recibe un código de permiso y dice si el usuario lo tiene. */
export type Evaluador = (permiso?: string) => boolean;

const p = (seccion: string) => `${RUTA_PANEL}/${seccion}`;

/** ¿El rol entra en ese alcance? */
export function dentroDeAlcance(rol: string | null | undefined, alcance: Alcance): boolean {
  if (!rol) return false;
  const esSuper = rol === Roles.SUPERADMIN;
  return alcance === 'todos' || (alcance === 'plataforma' ? esSuper : !esSuper);
}

/** Tipos de reporte (submenú de Reportes). */
const REPORTES: ItemNavegacion[] = [
  { label: 'Ventas generales', icon: 'fas fa-chart-line', route: p('reportes'), queryParams: { tipo: 'ventas' } },
  { label: 'Por usuario', icon: 'fas fa-user-tie', route: p('reportes'), queryParams: { tipo: 'usuario' } },
  { label: 'Por método de pago', icon: 'fas fa-credit-card', route: p('reportes'), queryParams: { tipo: 'metodo' } },
  { label: 'Por tipo de vehículo', icon: 'fas fa-car-side', route: p('reportes'), queryParams: { tipo: 'vehiculo' } },
  { label: 'Ventas por día', icon: 'fas fa-calendar-days', route: p('reportes'), queryParams: { tipo: 'dia' } },
  { label: 'Listado de tickets', icon: 'fas fa-ticket', route: p('reportes'), queryParams: { tipo: 'tickets' } }
];

/**
 * Catálogos globales: la misma definición alimenta el submenú y las rutas (app.routes.ts).
 * `modulo` es el prefijo de sus permisos (marcas.ver, marcas.crear, ...).
 */
export const CATALOGOS = [
  { seccion: 'marcas', modulo: 'marcas', label: 'Marcas', icon: 'fas fa-copyright' },
  { seccion: 'tipos-vehiculo', modulo: 'tipos_vehiculo', label: 'Tipos de vehículo', icon: 'fas fa-car-side' },
  { seccion: 'tipos-licencia', modulo: 'tipos_licencia', label: 'Tipos de licencia', icon: 'fas fa-id-card' },
  { seccion: 'metodos-pago', modulo: 'metodos_pago', label: 'Métodos de pago', icon: 'fas fa-money-bill-wave' }
] as const;

/** Una misma ruta puede aparecer dos veces con distinto texto según el alcance (p. ej. Dashboard / Resumen). */
const NAVEGACION: readonly ItemNavegacion[] = [
  { label: 'Dashboard', icon: 'fas fa-house', route: p('dashboard'), alcance: 'empresa', permiso: Permisos.DASHBOARD_VER },
  { label: 'Resumen', icon: 'fas fa-house', route: p('dashboard'), alcance: 'plataforma' },

  // ---- Operación del parqueadero ----
  { label: 'Tickets', icon: 'fas fa-ticket', route: p('tickets'), alcance: 'empresa', permiso: Permisos.TICKETS_VER },
  {
    label: 'Cuentas', icon: 'fas fa-wallet', alcance: 'empresa', permiso: Permisos.CUENTAS_VER,
    children: [
      { label: 'Ventas', icon: 'fas fa-receipt', route: p('cuentas'), queryParams: { vista: 'ventas' } },
      { label: 'Arqueo de caja', icon: 'fas fa-calculator', route: p('cuentas'), queryParams: { vista: 'arqueo' }, permiso: Permisos.CUENTAS_ARQUEO }
    ]
  },
  { label: 'Personal', icon: 'fas fa-users', route: p('personal'), alcance: 'empresa', permiso: Permisos.PERSONAL_VER },

  // ---- Plataforma (SuperAdmin) ----
  { label: 'Empresas', icon: 'fas fa-building', route: p('empresas'), alcance: 'plataforma' },
  {
    label: 'Usuarios', icon: 'fas fa-users-gear', alcance: 'plataforma',
    children: [
      { label: 'Lista de usuarios', icon: 'fas fa-users', route: p('usuarios') },
      { label: 'Roles y permisos', icon: 'fas fa-user-shield', route: p('roles') }
    ]
  },

  { label: 'Licencia', icon: 'fas fa-id-badge', route: p('licencias'), alcance: 'empresa', permiso: Permisos.LICENCIA_VER },
  { label: 'Licencias', icon: 'fas fa-id-badge', route: p('licencias'), alcance: 'plataforma' },

  { label: 'Tarifas', icon: 'fas fa-tags', route: p('tarifas'), alcance: 'todos', permiso: Permisos.TARIFAS_VER },
  {
    label: 'Catálogos', icon: 'fas fa-layer-group', alcance: 'todos',
    children: CATALOGOS.map(c => ({ label: c.label, icon: c.icon, route: p(`catalogos/${c.seccion}`), permiso: crud(c.modulo).ver }))
  },

  { label: 'Reportes', icon: 'fas fa-file-invoice', alcance: 'todos', permiso: Permisos.REPORTES_VER, children: REPORTES },
  { label: 'Actividad', icon: 'fas fa-clock-rotate-left', route: p('actividad'), alcance: 'todos', permiso: Permisos.ACTIVIDAD_VER },
  { label: 'Configuración', icon: 'fas fa-gear', route: p('configuracion'), alcance: 'todos', permiso: Permisos.CONFIGURACION_VER, enSidebar: false }
];

/** Textos e inicio preferido de los roles base. Los roles creados por el SuperAdmin usan PERFIL_EMPRESA. */
const PERFILES: Record<string, { subtitulo: string; rol: string; inicio: string }> = {
  [Roles.SUPERADMIN]: { subtitulo: 'Superadministración', rol: 'SuperAdministrador', inicio: p('dashboard') },
  [Roles.ADMIN]: { subtitulo: 'Sistema de parqueo', rol: 'Administrador', inicio: p('dashboard') },
  [Roles.USER]: { subtitulo: 'Sistema de parqueo', rol: 'Operador', inicio: p('tickets') }
};

/** "CAJERO_NOCHE" → "Cajero noche" */
const nombreVisible = (rol: string) => (rol.charAt(0) + rol.slice(1).toLowerCase()).replace(/_/g, ' ');

function perfil(rol: string) {
  return PERFILES[rol] ?? { subtitulo: 'Sistema de parqueo', rol: nombreVisible(rol), inicio: p('dashboard') };
}

/** Lo que reciben el sidebar y el topbar: ya filtrado para el rol y los permisos de la sesión. */
export interface ConfigPanel {
  /** Texto bajo el logo */
  subtitulo: string;
  /** Nombre del rol que se muestra en la tarjeta del usuario */
  rol: string;
  /** Opciones del sidebar (con submenús) */
  menu: MenuItem[];
  /** Opciones del buscador del topbar: todas las secciones navegables, aplanadas */
  busqueda: MenuItem[];
  /** null si el usuario no tiene acceso */
  rutaConfiguracion: string | null;
  rutaActividad: string | null;
}

/** Cualquier rol con nombre tiene panel (los permisos deciden qué ve). */
export function esRol(valor: string | null | undefined): valor is string {
  return !!valor && valor.trim().length > 0;
}

const todos: Evaluador = () => true;

/** Árbol filtrado: quita lo que el alcance/permisos no permiten y los grupos que quedan vacíos. */
function filtrar(items: readonly ItemNavegacion[], rol: string, tiene: Evaluador, alcance?: Alcance): ItemNavegacion[] {
  const out: ItemNavegacion[] = [];
  for (const item of items) {
    const a = item.alcance ?? alcance ?? 'todos';
    if (!dentroDeAlcance(rol, a) || !tiene(item.permiso)) continue;
    if (item.children) {
      const children = filtrar(item.children, rol, tiene, a);
      if (children.length) out.push({ ...item, children });
    } else {
      out.push(item);
    }
  }
  return out;
}

/** Secciones navegables (hojas), con el texto del grupo como prefijo para el buscador. */
function hojas(items: readonly ItemNavegacion[], prefijo = ''): MenuItem[] {
  return items.flatMap(i => i.children
    ? hojas(i.children, `${i.label} › `)
    : i.route ? [{ label: prefijo + i.label, icon: i.icon, route: i.route, queryParams: i.queryParams }] : []);
}

function aMenu(items: readonly ItemNavegacion[]): MenuItem[] {
  return items.filter(i => i.enSidebar !== false).map(({ label, icon, route, queryParams, children }) =>
    ({ label, icon, route, queryParams, children: children ? aMenu(children) : undefined }));
}

/** Construye la configuración del panel según el rol y sus permisos. */
export function panelPara(rol: string | null | undefined, tiene: Evaluador = todos): ConfigPanel {
  if (!esRol(rol)) {
    return { subtitulo: 'Sistema de parqueo', rol: 'Usuario', menu: [], busqueda: [], rutaConfiguracion: null, rutaActividad: null };
  }
  const permitidos = filtrar(NAVEGACION, rol, tiene);
  const busqueda = hojas(permitidos);
  const ruta = (seccion: string) => busqueda.some(i => i.route === p(seccion)) ? p(seccion) : null;
  const { subtitulo, rol: nombreRol } = perfil(rol);

  return {
    subtitulo,
    rol: nombreRol,
    menu: aMenu(permitidos),
    busqueda,
    rutaConfiguracion: ruta('configuracion'),
    rutaActividad: ruta('actividad')
  };
}

/**
 * Ruta de inicio: la preferida del rol si puede abrirla, si no la primera sección permitida.
 * null si no tiene ninguna sección permitida.
 */
export function inicioDe(rol: string | null | undefined, tiene: Evaluador = todos): string | null {
  if (!esRol(rol)) return null;
  const rutas = hojas(filtrar(NAVEGACION, rol, tiene)).map(h => h.route!);
  const preferida = perfil(rol).inicio;
  return rutas.includes(preferida) ? preferida : rutas[0] ?? null;
}

/** Iniciales para los avatares: "Alejandro Velandia" → "AV". */
export function iniciales(nombre: string | null | undefined): string {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return 'U';
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}
