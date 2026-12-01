import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, RedirectFunction, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { AlertService } from '../core/services/alert.service';
import { PermisosService } from '../core/services/permisos.service';
import { Role } from '../core/constants/roles';
import { Alcance, RUTA_PANEL, dentroDeAlcance, inicioDe } from '../core/constants/navegacion';

/** Exige sesión válida y, si la ruta define `data.roles`, que el rol esté permitido. */
export const authGuard: CanActivateFn = (route) => {

  const authService = inject(AuthService);
  const router = inject(Router);
  const alertas = inject(AlertService);

  if (!authService.isAuthenticated()) {
    alertas.toast('warning', 'Inicia sesión para continuar');
    return router.createUrlTree(['/login']);
  }

  const allowedRoles: string[] | undefined = route.data?.['roles'];
  const userRole = authService.getRol();

  if (allowedRoles && (!userRole || !allowedRoles.includes(userRole))) {
    alertas.toast('error', 'No tienes permisos para acceder a esa sección');
    return router.createUrlTree([authService.homeRoute()]);
  }

  return true;
};

/**
 * La ruta solo "existe" para estos roles. Permite que una misma URL del panel
 * (p. ej. /panel/dashboard) cargue un componente distinto según el rol:
 * Angular usa la primera ruta cuyo canMatch devuelva true.
 */
export const conRol = (...roles: Role[]): CanMatchFn[] => [
  () => {
    const auth = inject(AuthService);
    const rol = auth.getRol();
    return auth.isAuthenticated() && !!rol && (roles as string[]).includes(rol);
  }
];

/**
 * La ruta solo "existe" para ese alcance y, si se indica, para quien tenga el permiso.
 *   'plataforma' → SUPERADMIN · 'empresa' → cualquier otro rol · 'todos' → cualquier rol.
 * Antes de evaluar, trae del backend los permisos vigentes (una vez por sesión).
 *   { path: 'tickets', component: ..., canMatch: acceso('empresa', Permisos.TICKETS_VER) }
 */
export const acceso = (alcance: Alcance, permiso?: string): CanMatchFn[] => [
  () => {
    const auth = inject(AuthService);
    const permisos = inject(PermisosService);
    if (!auth.isAuthenticated() || !dentroDeAlcance(auth.getRol(), alcance)) return false;
    return permisos.cargar().pipe(map(() => permisos.tiene(permiso)));
  }
];

/**
 * `/panel` a secas: lleva al inicio del usuario calculado con sus permisos vigentes.
 * Si no tiene ninguna sección permitida, cierra la sesión (evita redirecciones en bucle).
 */
export const irAlInicio: CanActivateFn = () => {
  const auth = inject(AuthService);
  const permisos = inject(PermisosService);
  const router = inject(Router);
  return permisos.cargar().pipe(map(() => {
    const inicio = inicioDe(auth.getRol(), permisos.evaluador);
    if (inicio) return router.parseUrl(inicio);
    auth.logout('Tu cuenta no tiene permisos asignados. Contacta al administrador.');
    return router.parseUrl('/login');
  }));
};

/**
 * Destino de cualquier URL del panel que el usuario no puede abrir.
 * Va a `/panel` (y de ahí a su inicio con los permisos vigentes) para no
 * depender de los permisos del token, que pueden estar desactualizados.
 */
export const sinPermiso: RedirectFunction = () => {
  const auth = inject(AuthService);
  const alertas = inject(AlertService);
  if (!auth.isAuthenticated()) {
    alertas.toast('warning', 'Inicia sesión para continuar');
    return '/login';
  }
  alertas.toast('error', 'No tienes permisos para acceder a esa sección');
  return RUTA_PANEL;
};

/** Si ya hay sesión, evita mostrar el login y manda al usuario a su interfaz. */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  return authService.isAuthenticated() ? router.createUrlTree([authService.homeRoute()]) : true;
};
