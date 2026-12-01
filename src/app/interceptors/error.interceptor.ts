import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const RUTAS_PUBLICAS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/verify-code', '/auth/reset-password'];

/**
 * Manejo global de sesión: si el backend responde 401 en una ruta protegida
 * el token ya no sirve, así que se cierra la sesión y se redirige al login.
 * El backend indica en `codigo` si fue porque la cuenta inició sesión en otro lado
 * (solo se permite una sesión por usuario).
 * El resto de errores los muestra cada componente con AlertService.mensaje().
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const publica = RUTAS_PUBLICAS.some(r => req.url.includes(r));
      if (err.status === 401 && !publica && auth.getToken()) {
        const codigo = err.error?.codigo;
        if (codigo === 'SESION_REEMPLAZADA') {
          auth.logout('Tu cuenta inició sesión en otro dispositivo o navegador. Solo se permite una sesión a la vez.', true);
        } else if (codigo === 'SESION_CERRADA') {
          auth.logout('Tu sesión fue cerrada. Inicia sesión nuevamente.', true);
        } else {
          auth.logout('Tu sesión expiró. Inicia sesión nuevamente.');
        }
      }
      return throwError(() => err);
    })
  );
};
