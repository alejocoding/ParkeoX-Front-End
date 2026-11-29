import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Roles } from '../core/constants/roles';
import { AlertService } from '../core/services/alert.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(private router: Router, private alertas: AlertService) {}

  saveToken(token: string): void {
    localStorage.setItem('token', token);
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

  /** Ruta de inicio según el rol: cada rol entra a su propia interfaz. */
  homeRoute(): string {
    switch (this.getRol()) {
      case Roles.SUPERADMIN: return '/superadmin/dashboard';
      case Roles.ADMIN: return '/admin/dashboard';
      case Roles.USER: return '/home';
      default: return '/login';
    }
  }

  /** Cierra la sesión limpiando el token (preserva la preferencia de tema). */
  logout(motivo?: string): void {
    localStorage.removeItem('token');
    sessionStorage.clear();
    if (motivo) {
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
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem('token');
      return false;
    }
    return true;
  }
}
