import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { Roles } from '../constants/roles';

/**
 * Permisos del usuario en sesión ("modulo.accion").
 * - Arrancan con el claim `permisos` del JWT.
 * - Antes de abrir la primera sección del panel, los guards llaman cargar(), que trae los
 *   permisos vigentes del backend (así aplican los cambios hechos por el SuperAdmin y
 *   funcionan tokens emitidos antes de existir el claim).
 * El SUPERADMIN siempre los tiene todos. Ocultar algo aquí es comodidad: quien valida es el backend.
 */
@Injectable({ providedIn: 'root' })
export class PermisosService {

  private api = 'http://localhost:8080/basics/permissions';

  private readonly codigos = signal<ReadonlySet<string>>(new Set());

  /**
   * Compatibilidad: token emitido antes de existir el claim `permisos` y backend sin
   * /permissions/me (p. ej. sin reiniciar tras actualizar). Para no dejar a nadie fuera
   * del panel, se muestran las opciones del rol; el backend sigue validando cada acción.
   */
  private readonly legado = signal(false);

  /** Cambia cada vez que cambian los permisos: úsalo como dependencia en computed/effect. */
  readonly lista = computed(() => this.legado() ? ['*'] : [...this.codigos()]);

  /** Token cuyos permisos ya se consultaron en el backend. */
  private tokenCargado: string | null = null;
  private tokenVisto: string | null = null;
  private enCurso$: Observable<boolean> | null = null;

  constructor(private http: HttpClient, private auth: AuthService) {
    this.desdeToken();
  }

  get esSuperAdmin(): boolean {
    return this.auth.getRol() === Roles.SUPERADMIN;
  }

  tiene(codigo: string | null | undefined): boolean {
    if (!codigo || this.esSuperAdmin || this.legado()) return true;
    return this.codigos().has(codigo);
  }

  tieneAlguno(codigos: readonly string[]): boolean {
    return !codigos.length || codigos.some(c => this.tiene(c));
  }

  /** Función lista para pasar a panelPara()/inicioDe(). */
  readonly evaluador = (codigo?: string) => this.tiene(codigo);

  /**
   * Garantiza que los permisos del token actual se consultaron en el backend (una vez por sesión).
   * Si el backend no responde, se usan los del token.
   */
  cargar(): Observable<boolean> {
    this.sincronizarConToken();
    const token = this.auth.getToken();
    if (!token) return of(false);
    if (this.esSuperAdmin || this.tokenCargado === token) return of(true);
    if (!this.enCurso$) {
      this.enCurso$ = this.http.get<string[]>(`${this.api}/me`).pipe(
        tap(lista => {
          this.tokenVisto = token;
          this.legado.set(false);
          this.codigos.set(new Set(lista ?? []));
        }),
        map(() => true),
        catchError(() => {
          this.desdeToken();
          this.legado.set(!Array.isArray(this.auth.getPayload()?.permisos));
          return of(true);
        }),
        tap(() => this.tokenCargado = token),
        finalize(() => this.enCurso$ = null),
        shareReplay(1)
      );
    }
    return this.enCurso$;
  }

  /** Vuelve a consultar el backend (p. ej. tras editar permisos). */
  refrescar(): Observable<boolean> {
    this.tokenCargado = null;
    return this.cargar();
  }

  /** Toma los permisos del token actual. */
  private desdeToken(): void {
    this.tokenVisto = this.auth.getToken();
    const p = this.auth.getPayload()?.permisos;
    this.codigos.set(new Set(Array.isArray(p) ? p : []));
  }

  /** Si cambió la sesión (otro login o logout), descarta los permisos anteriores. */
  private sincronizarConToken(): void {
    if (this.auth.getToken() !== this.tokenVisto) {
      this.tokenCargado = null;
      this.desdeToken();
    }
  }

  // ---------- Gestión (solo SUPERADMIN) ----------

  catalogo(): Observable<DefPermiso[]> {
    return this.http.get<DefPermiso[]>(this.api);
  }

  roles(): Observable<RolPermisos[]> {
    return this.http.get<RolPermisos[]>(`${this.api}/roles`);
  }

  actualizarRol(id: number, permisos: string[]): Observable<RolPermisos> {
    return this.http.put<RolPermisos>(`${this.api}/roles/${id}`, { permisos });
  }
}

export interface DefPermiso {
  code: string;
  module: string;
  description: string;
}

export interface RolPermisos {
  id: number;
  rol: string;
  editable: boolean;
  permisos: string[];
}
