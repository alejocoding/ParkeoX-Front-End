import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RegistroActividad {
  id: number;
  userId: number | null;
  userEmail: string | null;
  userName: string | null;
  role: string | null;
  companyNit: string | null;
  action: string;
  resource: string | null;
  method: string;
  path: string;
  statusCode: number | null;
  success: boolean;
  ipAddress: string | null;
  userAgent: string | null;
  details: string | null;
  createdAt: string;
}

export interface PaginaActividad {
  content: RegistroActividad[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface ConteoActividad {
  label: string;
  count: number;
}

export interface ResumenActividad {
  total: number;
  failed: number;
  logins: number;
  failedLogins: number;
  byAction: ConteoActividad[];
  topUsers: ConteoActividad[];
}

/** Filtros del historial; los vacíos no se envían al backend. */
export interface FiltroActividad {
  email?: string;
  action?: string;
  resource?: string;
  success?: boolean | null;
  companyNit?: string;
  /** Fecha ISO completa (yyyy-MM-ddTHH:mm:ss). */
  from?: string;
  to?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ActivityLogService {

  private apiUrl = 'http://localhost:8080/basics/activity-logs';

  constructor(private http: HttpClient) {}

  listar(filtro: FiltroActividad, page = 0, size = 20): Observable<PaginaActividad> {
    const params = this.parametros(filtro).set('page', page).set('size', size);
    return this.http.get<PaginaActividad>(this.apiUrl, { params });
  }

  resumen(filtro: FiltroActividad): Observable<ResumenActividad> {
    // el resumen solo depende del rango de fechas y la compañía
    const params = this.parametros({ from: filtro.from, to: filtro.to, companyNit: filtro.companyNit });
    return this.http.get<ResumenActividad>(`${this.apiUrl}/summary`, { params });
  }

  private parametros(filtro: FiltroActividad): HttpParams {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(filtro)) {
      if (valor !== undefined && valor !== null && valor !== '') {
        params = params.set(clave, String(valor));
      }
    }
    return params;
  }
}
