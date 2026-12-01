import { estaCerrado } from '../core/utils/tickets';
import { Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, catchError } from 'rxjs';
import { TicketService } from './ticket.service';
import { UsuarioService } from './usuario.service';
import { AuthService } from './auth.service';
import { detectVehicleType, vehicleLabel } from '../features/panel/tickets/utils/plate.util';

export interface Venta {
  id: number;
  placa: string;
  tipoVehiculo: string;
  fechaEntrada: Date;
  fechaSalida: Date | null;
  /** Fecha en la que se contabiliza la venta (salida, o entrada si no hay salida). */
  fecha: Date;
  total: number;
  metodoPago: string;
  cobradoPor: string;
  cerrado: boolean;
}

export interface Agrupado {
  clave: string;
  cantidad: number;
  total: number;
}

export const METODOS_PAGO = ['Efectivo', 'Tarjeta', 'Nequi'];

@Injectable({ providedIn: 'root' })
export class VentasService {

  constructor(
    private ticketService: TicketService,
    private usuarioService: UsuarioService,
    private authService: AuthService
  ) {}

  /** Carga todos los tickets y los normaliza (resolviendo el nombre de quien cobró). */
  cargarTickets(): Observable<Venta[]> {
    const nit = this.authService.getcompany();
    const usuarios$ = nit
      ? this.usuarioService.getUsuariosByCompany(nit).pipe(catchError(() => of([] as any[])))
      : of([] as any[]);

    return forkJoin({
      tickets: this.ticketService.getTickets().pipe(catchError(() => of([] as any[]))),
      usuarios: usuarios$
    }).pipe(
      map(({ tickets, usuarios }) => {
        const nombres = new Map<string, string>();
        (usuarios ?? []).forEach((u: any) => {
          if (u?.email) nombres.set(String(u.email).toLowerCase(), u.name);
        });
        return (tickets ?? []).map((t: any) => this.normalizar(t, nombres));
      })
    );
  }

  private normalizar(t: any, nombres: Map<string, string>): Venta {
    const entrada = new Date(t.checkInAt);
    const salida = t.checkOutAt ? new Date(t.checkOutAt) : null;
    const email = String(t.email ?? t.user ?? t.createdBy ?? '').toLowerCase();
    return {
      id: t.id,
      placa: t.vehicle ?? '',
      tipoVehiculo: vehicleLabel(detectVehicleType(t.vehicle)),
      fechaEntrada: entrada,
      fechaSalida: salida,
      fecha: salida ?? entrada,
      total: Number(t.total) || 0,
      metodoPago: t.paymentMethod || 'Sin especificar',
      cobradoPor: nombres.get(email) ?? (email || 'Sin asignar'),
      cerrado: estaCerrado(t.status)
    };
  }

  // ---------- utilidades de filtrado / agrupación ----------

  filtrar(ventas: Venta[], desde: string, hasta: string): Venta[] {
    const ini = desde ? new Date(`${desde}T00:00:00`) : new Date(0);
    const fin = hasta ? new Date(`${hasta}T23:59:59.999`) : new Date(8.64e15);
    return ventas.filter(v => v.fecha >= ini && v.fecha <= fin);
  }

  soloCerradas(ventas: Venta[]): Venta[] {
    return ventas.filter(v => v.cerrado);
  }

  agrupar(ventas: Venta[], clave: (v: Venta) => string): Agrupado[] {
    const mapa = new Map<string, Agrupado>();
    ventas.forEach(v => {
      const k = clave(v);
      const g = mapa.get(k) ?? { clave: k, cantidad: 0, total: 0 };
      g.cantidad++;
      g.total += v.total;
      mapa.set(k, g);
    });
    return [...mapa.values()].sort((a, b) => b.total - a.total);
  }

  total(ventas: Venta[]): number {
    return ventas.reduce((s, v) => s + v.total, 0);
  }

  isoDia(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  hoyISO(): string {
    return this.isoDia(new Date());
  }

  moneda(n: number): string {
    return '$' + (n ?? 0).toLocaleString('es-CO');
  }

  // ---------- arqueos (persistidos localmente: el backend aún no expone un endpoint) ----------

  private readonly CLAVE_ARQUEOS = 'parkeox_arqueos';

  listarArqueos(): any[] {
    try {
      return JSON.parse(localStorage.getItem(this.CLAVE_ARQUEOS) ?? '[]');
    } catch {
      return [];
    }
  }

  guardarArqueo(arqueo: any): void {
    const lista = this.listarArqueos();
    lista.unshift(arqueo);
    localStorage.setItem(this.CLAVE_ARQUEOS, JSON.stringify(lista.slice(0, 200)));
  }
}
