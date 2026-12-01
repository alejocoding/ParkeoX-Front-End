import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

/**
 * CRUD genérico de los catálogos globales (marcas, tipos de vehículo, tipos de licencia, métodos de pago).
 * Todos siguen el mismo patrón REST: GET /, POST /, PUT /{id}, DELETE /{id}.
 */
@Injectable({ providedIn: 'root' })
export class CatalogosService {

  private base = 'http://localhost:8080';

  listar(endpoint: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}${endpoint}`);
  }

  crear(endpoint: string, datos: any): Observable<any> {
    return this.http.post(`${this.base}${endpoint}`, datos);
  }

  actualizar(endpoint: string, id: number, datos: any): Observable<any> {
    return this.http.put(`${this.base}${endpoint}/${id}`, datos);
  }

  eliminar(endpoint: string, id: number): Observable<any> {
    return this.http.delete(`${this.base}${endpoint}/${id}`);
  }

  /** Cargue masivo. simular=true solo valida y devuelve el estado de cada fila. */
  importar(endpoint: string, filas: { fila: number; nombre: string }[], simular: boolean): Observable<ResultadoImportacion> {
    return this.http.post<ResultadoImportacion>(`${this.base}${endpoint}/importar`, { filas }, { params: { simular } });
  }

  constructor(private http: HttpClient) {}
}

export type EstadoFila = 'VALIDA' | 'CREADA' | 'YA_EXISTE' | 'REPETIDA_ARCHIVO' | 'INVALIDA';

export interface ResultadoImportacion {
  simulacion: boolean;
  total: number;
  creadas: number;
  filas: { fila: number; nombre: string; estado: EstadoFila; motivo: string | null }[];
}
