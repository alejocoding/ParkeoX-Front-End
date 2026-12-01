import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

// Rutas públicas: no llevan token
const RUTAS_PUBLICAS = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/verify-code',
  '/auth/reset-password'
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  if (RUTAS_PUBLICAS.some(r => req.url.includes(r))) {
    return next(req);
  }

  const token = auth.getToken();
  if (!token) {
    return next(req);
  }

  // Token vencido: se cierra la sesión sin enviar la petición (no depende de que el
  // backend responda 401, que en rutas permitAll nunca llega).
  if (auth.tokenVencido()) {
    auth.logout('Tu sesión expiró. Inicia sesión nuevamente.');
    return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Sesión expirada', url: req.url }));
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
