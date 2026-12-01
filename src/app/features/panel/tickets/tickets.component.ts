import { estaCerrado } from '../../../core/utils/tickets';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketService } from '../../../services/ticket.service';
import { FormsModule } from '@angular/forms';
import { TicketDetailComponent } from './ticket-detail/ticket-detail.component';
import { AuthService } from '../../../services/auth.service';
import { CompanyService } from '../../../services/company.service';
import { TariffsService } from '../../../services/tariffs.service';
import { detectVehicleType, formatPlate, isValidPlate, vehicleLabel } from './utils/plate.util';
import { AlertService } from '../../../core/services/alert.service';

type Tab = 'hoy' | 'detallado';

import { PermisosService } from '../../../core/services/permisos.service';
import { Permisos } from '../../../core/constants/permisos';

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule, TicketDetailComponent],
  templateUrl: './tickets.component.html',
  styleUrls: ['./tickets.component.css']
})
export class TicketsComponent implements OnInit {

  readonly P = Permisos;
  private readonly permisos = inject(PermisosService);
  /** Registrar ingresos exige tickets.crear (el backend también lo valida). */
  get puedeCrear(): boolean { return this.permisos.tiene(Permisos.TICKETS_CREAR); }

  tickets: any[] = [];
  tariffs: any[] = [];
  searchPlate: string = '';
  vehicleTypeFilter: string = '';
  selectedTicket: any = null;
  companyName: string = '';

  activeTab: Tab = 'hoy';
  detalladoDate: string = this.todayISODate();
  /** true mientras se crea un ticket: evita registrar el mismo vehículo dos veces. */
  creando = false;

  constructor(
    private ticketService: TicketService,
    private authService: AuthService,
    private companyService: CompanyService,
    private tariffsService: TariffsService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.loadTickets();

    const nit = this.authService.getcompany();
    if (nit) {
      this.companyService.getCompany(nit).subscribe({
        next: (data) => this.companyName = data?.name ?? '',
        error: () => this.alertas.toast('error', 'No se pudo cargar la compañía')
      });

      this.tariffsService.getTariffsByCompany(nit).subscribe({
        next: (data) => this.tariffs = data ?? [],
        error: (err) => this.alertas.error(err, 'No se pudieron cargar las tarifas')
      });
    }
  }

  private todayISODate(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  loadTickets(): void {
    this.ticketService.getTickets().subscribe({
      next: (data) => {
        this.tickets = data;
        if (this.selectedTicket) {
          this.selectedTicket = this.tickets.find((t) => t.id === this.selectedTicket.id) ?? null;
        }
      },
      error: (error) => {
        this.alertas.error(error, 'No se pudieron cargar los tickets');
      }
    });
  }

  switchTab(tab: Tab): void {
    this.activeTab = tab;
    this.vehicleTypeFilter = '';
  }

  onSearchPlateChange(value: string): void {
    this.searchPlate = formatPlate(value);
  }

  quickCreateFromSearch(): void {
    if (!this.puedeCrear) return;
    if (this.creando) return;

    const plate = this.searchPlate;

    if (!plate.trim()) {
      this.alertas.aviso('Campo requerido', 'Ingresa la placa del vehículo.');
      return;
    }

    if (!isValidPlate(plate)) {
      this.alertas.aviso(
        'Placa inválida',
        'Ingresa una placa con formato válido: ABC-123 para carro o ABC-12D para moto.'
      );
      return;
    }

    const placa = plate.toUpperCase().trim();

    // un vehículo no puede tener dos tickets abiertos a la vez
    const abierto = this.tickets.find((t) => t.vehicle === placa && !estaCerrado(t.status));
    if (abierto) {
      this.alertas.aviso('Vehículo ya registrado', `La placa ${placa} ya tiene un ticket abierto (#${abierto.id}). Ciérralo antes de crear uno nuevo.`);
      return;
    }

    const vehicleType = detectVehicleType(plate);
    const tariff = this.tariffs.find((t) => t.vehicleType === vehicleType);

    if (!tariff) {
      this.alertas.aviso(
        'Tarifa no encontrada',
        `Tu empresa no tiene una tarifa configurada para ${vehicleLabel(vehicleType).toLowerCase()}. Contacta al administrador de la plataforma.`
      );
      return;
    }

    const ticket = {
      vehicle: placa,
      tariff: tariff.id,
      status: 1,
      total: tariff.price,
      checkInAt: new Date(),
      email: this.authService.getEmail() ?? ''
    };

    this.creando = true;

    this.ticketService.createTicket(ticket).subscribe({
      next: () => {
        this.creando = false;
        this.alertas.exito('¡Ticket creado!', `Vehículo ${ticket.vehicle} registrado correctamente`);
        this.searchPlate = '';
        this.loadTickets();
      },
      error: (err) => {
        this.creando = false;
        this.alertas.error(err, 'No se pudo crear el ticket');
      }
    });
  }

  selectTicket(ticket: any): void {
    this.selectedTicket = this.selectedTicket?.id === ticket.id ? null : ticket;
  }

  onTicketClosed(): void {
    this.selectedTicket = null;
    this.loadTickets();
  }

  toggleVehicleFilter(type: string): void {
    this.vehicleTypeFilter = this.vehicleTypeFilter === type ? '' : type;
  }

  inferVehicleType(plate: string): string {
    return detectVehicleType(plate) ?? 'Desconocido';
  }

  vehicleLabelFor(plate: string): string {
    return vehicleLabel(detectVehicleType(plate));
  }

  plateNoDash(plate: string): string {
    return (plate ?? '').replace('-', '');
  }

  private isToday(dateStr: string): boolean {
    const d = new Date(dateStr);
    const today = new Date();
    return d.getFullYear() === today.getFullYear()
      && d.getMonth() === today.getMonth()
      && d.getDate() === today.getDate();
  }

  private isOnDate(dateStr: string, isoDate: string): boolean {
    const d = new Date(dateStr);
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return formatted === isoDate;
  }

  /** Tickets de hoy, sin cerrar. */
  get hoyTickets(): any[] {
    return this.tickets.filter((t) => this.isToday(t.checkInAt) && !estaCerrado(t.status));
  }

  /** Tickets del día seleccionado en el date picker (incluye cerrados). */
  get detalladoTickets(): any[] {
    return this.tickets.filter((t) => this.isOnDate(t.checkInAt, this.detalladoDate));
  }

  get baseTickets(): any[] {
    return this.activeTab === 'hoy' ? this.hoyTickets : this.detalladoTickets;
  }

  get motoCount(): number {
    return this.baseTickets.filter((t) => this.inferVehicleType(t.vehicle) === 'Motocicleta').length;
  }

  get carroCount(): number {
    return this.baseTickets.filter((t) => this.inferVehicleType(t.vehicle) === 'Particular').length;
  }

  get filteredTickets(): any[] {
    const term = this.searchPlate.trim().toLowerCase();

    return this.baseTickets.filter((ticket: any) => {
      const matchesSearch = !term || ticket.vehicle?.toLowerCase().includes(term);
      const matchesType = !this.vehicleTypeFilter || this.inferVehicleType(ticket.vehicle) === this.vehicleTypeFilter;
      return matchesSearch && matchesType;
    });
  }
}
