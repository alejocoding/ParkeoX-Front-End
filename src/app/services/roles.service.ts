import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class RolesService {

  private api = 'http://localhost:8080/basics/roles';

  constructor(private httpClient: HttpClient) { }

  getRoles() {
    return this.httpClient.get<any[]>(this.api);
  }

  /** Solo SUPERADMIN. El backend normaliza el nombre (MAYÚSCULAS, sin espacios). */
  crearRol(rol: string) {
    return this.httpClient.post<any>(this.api, { rol });
  }

  /** Solo SUPERADMIN. Los roles del sistema (SUPERADMIN, ADMIN, USER) no se pueden renombrar. */
  renombrarRol(id: number, rol: string) {
    return this.httpClient.put<any>(`${this.api}/${id}`, { rol });
  }

  /** Solo SUPERADMIN. Falla si hay usuarios con ese rol. */
  eliminarRol(id: number) {
    return this.httpClient.delete<void>(`${this.api}/${id}`);
  }
}
