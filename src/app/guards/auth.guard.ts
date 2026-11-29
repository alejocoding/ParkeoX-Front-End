import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AlertService } from '../core/services/alert.service';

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
    // cada rol vuelve a su propia interfaz
    return router.createUrlTree([authService.homeRoute()]);
  }

  return true;
};

/** Si ya hay sesión, evita mostrar el login y manda al usuario a su interfaz. */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  return authService.isAuthenticated() ? router.createUrlTree([authService.homeRoute()]) : true;
};
