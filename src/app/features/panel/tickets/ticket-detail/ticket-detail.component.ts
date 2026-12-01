import { estaCerrado } from '../../../../core/utils/tickets';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TicketService } from '../../../../services/ticket.service';
import { StatusService } from '../../../../services/status.service';
import { detectVehicleType, vehicleLabel } from '../utils/plate.util';
import Swal from 'sweetalert2';
import { firstValueFrom } from 'rxjs';
import { AlertService } from '../../../../core/services/alert.service';

const PAYMENT_METHODS = ['Efectivo', 'Tarjeta', 'Nequi'];

import { Permisos } from '../../../../core/constants/permisos';
import { SiPermisoDirective } from '../../../../shared/directives/si-permiso.directive';

@Component({
  selector: 'app-ticket-detail',
  imports: [CommonModule, FormsModule, SiPermisoDirective],
  standalone: true,
  templateUrl: './ticket-detail.component.html',
  styleUrl: './ticket-detail.component.css'
})
export class TicketDetailComponent implements OnChanges {

  readonly P = Permisos;

  @Input() ticket: any = null;
  @Input() companyName: string = '';
  @Input() tariffs: any[] = [];
  @Output() ticketUpdated = new EventEmitter<void>();
  @Output() ticketClosed = new EventEmitter<void>();

  selectedTariffId: number | null = null;
  elapsedLabel: string = '';
  statusOptions: any[] = [];
  /** true mientras se procesa el cierre: evita cobrar/cerrar dos veces. */
  cerrando = false;

  constructor(
    private ticketService: TicketService,
    private statusService: StatusService,
    private alertas: AlertService
  ) {
    this.statusService.getStatus().subscribe({
      next: (data) => this.statusOptions = data ?? [],
      error: () => {}
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['ticket'] && this.ticket) {
      this.selectedTariffId = this.ticket.tariffId ?? null;
      this.elapsedLabel = this.computeElapsed();
    }
  }

  get vehicleType(): string {
    return detectVehicleType(this.ticket?.vehicle) ?? '';
  }

  get vehicleTypeLabel(): string {
    return vehicleLabel(detectVehicleType(this.ticket?.vehicle));
  }

  get isClosed(): boolean {
    return estaCerrado(this.ticket?.status);
  }

  get selectedTariff(): any {
    return this.tariffs.find((t) => t.id === this.selectedTariffId) ?? null;
  }

  get displayTotal(): number {
    return this.selectedTariff ? this.selectedTariff.price : (this.ticket?.total ?? 0);
  }

  private computeElapsed(): string {
    if (!this.ticket?.checkInAt) return '---';
    const start = new Date(this.ticket.checkInAt).getTime();
    const end = this.ticket.checkOutAt ? new Date(this.ticket.checkOutAt).getTime() : Date.now();
    const minutesTotal = Math.max(0, Math.floor((end - start) / 60000));
    const hours = Math.floor(minutesTotal / 60);
    const minutes = minutesTotal % 60;
    return `${hours}h ${minutes}m`;
  }

  onTariffChange(): void {
    // Solo actualiza la vista previa del total; se guarda al cerrar el ticket.
  }

  async closeTicket(): Promise<void> {
    if (!this.ticket || this.cerrando) return;

    if (this.isClosed) {
      this.alertas.aviso('Ticket ya cerrado', 'Este ticket ya fue cobrado y cerrado.');
      return;
    }

    if (!this.selectedTariff) {
      this.alertas.aviso('Selecciona una tarifa', 'Debes elegir una tarifa antes de cerrar el ticket.');
      return;
    }

    const closedStatus = this.statusOptions.find((s) => estaCerrado(s.status));
    if (!closedStatus) {
      this.alertas.aviso('Estado no disponible', 'No se encontró en el sistema el estado de ticket cerrado (Inactivo). Actualiza la página e intenta de nuevo.');
      return;
    }

    const confirmado = await this.alertas.confirmar({
      titulo: '¿Cerrar ticket?',
      html: `Placa <b>${this.alertas.escapar(this.ticket.vehicle)}</b><br>Se cobrará <b>$${this.selectedTariff.price.toLocaleString('es-CO')} COP</b> (${this.alertas.escapar(this.selectedTariff.vehicleType)})`,
      confirmar: 'Sí, continuar'
    });
    if (!confirmado) return;

    this.askPaymentMethod(closedStatus.id);
  }

  /** Pide la forma de pago y envía el cierre dentro de la misma alerta (con loader): no permite doble clic. */
  private askPaymentMethod(closedStatusId: number): void {
    this.cerrando = true;

    Swal.fire({
      icon: 'info',
      title: 'Forma de pago',
      input: 'radio',
      inputOptions: PAYMENT_METHODS.reduce((acc: any, method) => {
        acc[method] = method;
        return acc;
      }, {}),
      inputValidator: (value) => (!value ? 'Selecciona una forma de pago' : undefined),
      confirmButtonText: 'Confirmar cierre',
      showCancelButton: true,
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      allowEscapeKey: () => !Swal.isLoading(),
      preConfirm: async (paymentMethod: string) => {
        try {
          await firstValueFrom(this.ticketService.updateTicket(this.ticket.id, {
            vehicle: this.ticket.vehicle,
            checkInAt: this.ticket.checkInAt,
            checkOutAt: new Date().toISOString(),
            status: closedStatusId,
            total: this.selectedTariff.price,
            tariff: this.selectedTariff.id,
            paymentMethod
          }));
          return paymentMethod;
        } catch (err: any) {
          Swal.showValidationMessage(this.alertas.mensaje(err));
          return false;
        }
      }
    }).then((result) => {
      this.cerrando = false;
      if (!result.isConfirmed) return;
      this.alertas.exito('Ticket cerrado', `Pago registrado: ${result.value}`);
      this.ticketClosed.emit();
    });
  }

  printTicket(): void {
    window.print();
  }
}
