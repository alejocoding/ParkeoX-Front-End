import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class LicenseService {

  private api = 'http://localhost:8080/advanced/licenses';

  constructor(private http: HttpClient) { }

  getLicensesByCompany(nit: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/company/${nit}`);
  }

  requestRenewal(idLicense: string): Observable<any> {
    return this.http.post(`${this.api}/${idLicense}/renewal-request`, {});
  }

  // --- SuperAdmin ---
  getAllLicenses(): Observable<any[]> {
    return this.http.get<any[]>(this.api);
  }

  getLicenseTypes(): Observable<any[]> {
    return this.http.get<any[]>('http://localhost:8080/basics/licensesType');
  }

  createLicense(license: any): Observable<any> {
    return this.http.post(this.api, license);
  }

  updateLicense(id: string | number, license: any): Observable<any> {
    return this.http.put(`${this.api}/${id}`, license);
  }
}
