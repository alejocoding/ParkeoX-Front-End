/**
 * Códigos de permiso "modulo.accion".
 * Deben coincidir con PermissionConstants.java del backend, que es quien los valida.
 * En el frontend solo deciden qué se muestra (menús, rutas y botones).
 */
export const Permisos = {
  DASHBOARD_VER: 'dashboard.ver',

  TICKETS_VER: 'tickets.ver',
  TICKETS_CREAR: 'tickets.crear',
  TICKETS_COBRAR: 'tickets.cobrar',
  TICKETS_ELIMINAR: 'tickets.eliminar',

  CUENTAS_VER: 'cuentas.ver',
  CUENTAS_ARQUEO: 'cuentas.arqueo',

  PERSONAL_VER: 'personal.ver',
  PERSONAL_CREAR: 'personal.crear',
  PERSONAL_EDITAR: 'personal.editar',
  PERSONAL_ELIMINAR: 'personal.eliminar',

  LICENCIA_VER: 'licencia.ver',
  LICENCIA_RENOVAR: 'licencia.renovar',

  REPORTES_VER: 'reportes.ver',
  REPORTES_EXPORTAR: 'reportes.exportar',

  ACTIVIDAD_VER: 'actividad.ver',

  CONFIGURACION_VER: 'configuracion.ver',
  CONFIGURACION_EMPRESA: 'configuracion.empresa',

  TARIFAS_VER: 'tarifas.ver',
  TARIFAS_CREAR: 'tarifas.crear',
  TARIFAS_EDITAR: 'tarifas.editar',
  TARIFAS_ELIMINAR: 'tarifas.eliminar',

  MARCAS_VER: 'marcas.ver',
  TIPOS_VEHICULO_VER: 'tipos_vehiculo.ver',
  TIPOS_LICENCIA_VER: 'tipos_licencia.ver',
  METODOS_PAGO_VER: 'metodos_pago.ver'
} as const;

export type Permiso = typeof Permisos[keyof typeof Permisos];

/** Permisos CRUD de un módulo de catálogo: crud('marcas') → { ver: 'marcas.ver', crear: ..., ... }. */
export const crud = (modulo: string) => ({
  ver: `${modulo}.ver`,
  crear: `${modulo}.crear`,
  editar: `${modulo}.editar`,
  eliminar: `${modulo}.eliminar`
});
