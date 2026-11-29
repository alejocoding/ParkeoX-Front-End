import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class TariffsService {

  private api = 'http://localhost:8080/basics/tariff';

  constructor(private httpClient: HttpClient) { }

   getTariffs() {
    return this.httpClient.get<any[]>(this.api);
  }

  getTariffsByCompany(nit: string) {
    return this.httpClient.get<any[]>(`${this.api}/company/${nit}`);
  }

  getVehicleTypes() {
    return this.httpClient.get<any[]>('http://localhost:8080/basics/vehicleType');
  }

  createTariff(tariff: any) {
    return this.httpClient.post<any>(this.api, tariff);
  }

  updateTariff(id: number, tariff: any) {
    return this.httpClient.put<any>(`${this.api}/${id}`, tariff);
  }

  deleteTariff(id: number) {
    return this.httpClient.delete<any>(`${this.api}/${id}`);
  }
}
