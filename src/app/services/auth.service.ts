import { Injectable, Injector, NgZone } from '@angular/core';
import { HttpBackend, HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Roles } from '../core/constants/roles';
import { esRol, inicioDe, RUTA_PANEL } from '../core/constants/navegacion';
import { AlertService } from '../core/services/alert.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(
    private router: Router,
    private alertas: AlertService,
    private injector: Injector,
    private httpSinInterceptores: HttpBackend,
    private zona: NgZone
  ) {}

  private static readonly API_AUTH = 'http://localhost:8080/auth';
  /** Cada cuánto se confirma con el backend que la sesión no fue reemplazada por otro login. */
  private static readonly INTERVALO_SESION_MS = 30_000;

  /** Temporizador que cierra la sesión justo cuando vence el token. */
  private temporizador?: ReturnType<typeof setTimeout>;
  private latidoSesion?: ReturnType<typeof setInterval>;
  private escuchandoVisibilidad = false;

  saveToken(token: string): void {
    localStorage.setItem('token', token);
    this.vigilarExpiracion();
  }

  // ---------- SESIÓN ÚNICA ----------
  // El backend solo acepta el token del login más reciente de cada usuario. Si la cuenta
  // inicia sesión en otro lado, las peticiones de esta sesión reciben 401 (SESION_REEMPLAZADA)
  // y errorInterceptor cierra la sesión. Para enterarse aunque la persona no esté haciendo
  // nada, se consulta /auth/sesion cada 30 s y al volver a la pestaña.

  private vigilarSesionUnica(): void {
    clearInterval(this.latidoSesion);
    if (!this.getToken()) return;
    this.zona.runOutsideAngular(() => {
      this.latidoSesion = setInterval(() => this.comprobarSesion(), AuthService.INTERVALO_SESION_MS);
    });
    if (!this.escuchandoVisibilidad) {
      this.escuchandoVisibilidad = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.comprobarSesion();
      });
    }
  }

  /** Con interceptores: un 401 lo maneja errorInterceptor (cierra sesión y explica el motivo). */
  private comprobarSesion(): void {
    if (!this.getToken() || this.tokenVencido()) {
      clearInterval(this.latidoSesion);
      return;
    }
    this.injector.get(HttpClient).get(`${AuthService.API_AUTH}/sesion`).subscribe({ error: () => {} });
  }

  /** Libera la sesión en el backend sin pasar por los interceptores (no debe disparar otro logout). */
  private avisarCierreAlServidor(token: string): void {
    new HttpClient(this.httpSinInterceptores)
      .post(`${AuthService.API_AUTH}/logout`, null, { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) })
      .subscribe({ error: () => {} });
  }

  /** true si el token tiene `exp` y ya pasó. */
  tokenVencido(): boolean {
    const exp = this.getPayload()?.exp;
    return !!exp && exp * 1000 <= Date.now();
  }

  /**
   * Programa el cierre automático de la sesión al vencer el token.
   * Lo llaman saveToken() y los layouts de los paneles al montarse (p. ej. tras recargar la página).
   */
  vigilarExpiracion(): void {
    clearTimeout(this.temporizador);
    this.vigilarSesionUnica();
    const exp = this.getPayload()?.exp;
    if (!exp) return;
    // setTimeout no admite más de ~24,8 días; si falta más, se reprograma al cumplirse ese plazo
    const restante = Math.min(exp * 1000 - Date.now(), 2_147_000_000);
    this.temporizador = setTimeout(() => {
      if (this.tokenVencido()) this.logout('Tu sesión expiró. Inicia sesión nuevamente.');
      else this.vigilarExpiracion();
    }, Math.max(restante, 0));
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  // Obtener payload completo (null si el token no existe o está corrupto)
  getPayload(): any {

    const token = this.getToken();

    if (!token) return null;

    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
      );
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  // Obtener rol
  getRol(): string | null {

    const payload = this.getPayload();

    return payload?.rol ?? payload?.role ?? null;
  }

  // Obtener nombre
  getNombre(): string | null {

    const payload = this.getPayload();

    return payload?.nombre ?? null;
  }
   // Obtener compañia
  getcompany(): string | null {

    const payload = this.getPayload();

    return payload?.company ?? null;
  }

  // Obtener email
  getEmail(): string | null {

    const payload = this.getPayload();

    return payload?.email ?? payload?.sub ?? null;
  }

  esSuperAdmin(): boolean {
    return this.getRol() === Roles.SUPERADMIN;
  }

  /** Ruta de inicio dentro del panel según el rol ('/login' si el rol no es válido). */
  /**
   * Inicio del usuario según su rol y los permisos que trae el token.
   * El guard del panel lo recalcula con los permisos vigentes del backend.
   * '/login' solo si el rol no tiene panel.
   */
  homeRoute(): string {
    const rol = this.getRol();
    if (!esRol(rol)) return '/login';
    const permisos: unknown = this.getPayload()?.permisos;
    // token sin claim (emitido antes de existir permisos): el guard del panel lo resuelve con el backend
    const tiene = (p?: string) => !p || rol === Roles.SUPERADMIN || !Array.isArray(permisos) || permisos.includes(p);
    return inicioDe(rol, tiene) ?? RUTA_PANEL;
  }

  /**
   * Cierra la sesión limpiando el token (preserva la preferencia de tema).
   * @param motivo    aviso breve (toast) que explica el cierre
   * @param reemplazada true si el backend la invalidó porque la cuenta entró en otro lado:
   *                    se muestra un aviso que hay que confirmar y no se notifica al servidor
   */
  logout(motivo?: string, reemplazada = false): void {
    clearTimeout(this.temporizador);
    clearInterval(this.latidoSesion);
    const token = this.getToken();
    if (token && !reemplazada && !this.tokenVencido()) this.avisarCierreAlServidor(token);
    localStorage.removeItem('token');
    sessionStorage.clear();
    if (reemplazada) {
      this.alertas.aviso('Sesión cerrada', motivo ?? 'Tu cuenta inició sesión en otro dispositivo o navegador.');
    } else if (motivo) {
      this.alertas.toast('warning', motivo);
    } else {
      this.alertas.toast('success', 'Sesión cerrada');
    }
    this.router.navigate(['/login']);
  }

  /** Hay token y no ha expirado (claim `exp`, si existe). */
  isAuthenticated(): boolean {
    const payload = this.getPayload();
    if (!payload) return false;
    if (this.tokenVencido()) {
      localStorage.removeItem('token');
      return false;
    }
    return true;
  }
}
