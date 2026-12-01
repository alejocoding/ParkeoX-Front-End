import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsuarioService } from '../../../../services/usuario.service';
import { AuthService } from '../../../../services/auth.service';
import { RolesService } from '../../../../services/roles.service';
import { StatusService } from '../../../../services/status.service';
import { AlertService } from '../../../../core/services/alert.service';
import * as V from '../../../../core/utils/validators';

@Component({
  selector: 'app-personal-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './personal-detail.component.html',
  styleUrl: './personal-detail.component.css'
})
export class PersonalDetailComponent implements OnInit {

  @Input() usuario: any;
  /** Usuarios ya registrados, para detectar correos duplicados antes de enviar. */
  @Input() existentes: any[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() usuarioActualizado = new EventEmitter<void>();

  editedName: string = '';
  editedCedula: string = '';
  editedTelefono: string = '';
  editedEmail: string = '';
  editedRoleId: number | null = null;
  editedStatusId: number | null = null;
  guardando: boolean = false;

  roles: any[] = [];
  statusList: any[] = [];

  constructor(
    private usuarioService: UsuarioService,
    private authService: AuthService,
    private rolesService: RolesService,
    private statusService: StatusService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.editedName = this.usuario?.name ?? '';
    this.editedCedula = this.usuario?.cedula ?? '';
    this.editedTelefono = this.usuario?.tel != null ? String(this.usuario.tel) : '';
    this.editedEmail = this.usuario?.email ?? '';

    this.rolesService.getRoles().subscribe({
      // SUPERADMIN es un rol de plataforma sin módulo propio todavía:
      // un ADMIN de compañía no puede asignarlo.
      next: (data) => {
        this.roles = (data ?? []).filter((r: any) => r.rol !== 'SUPERADMIN');
        this.editedRoleId = this.roles.find((r) => r.rol === this.usuario?.role)?.id ?? null;
      },
      error: (err) => this.alertas.error(err, 'No se pudieron cargar los roles')
    });

    this.statusService.getStatus().subscribe({
      next: (data) => {
        this.statusList = data ?? [];
        this.editedStatusId = this.statusList.find((s) => s.status === this.usuario?.status)?.id ?? null;
      },
      error: (err) => this.alertas.error(err, 'No se pudieron cargar los estados')
    });
  }

  get esUnoMismo(): boolean {
    return !!this.usuario?.email && this.usuario.email === this.authService.getEmail();
  }

  private validar(): boolean {
    const email = this.editedEmail.trim().toLowerCase();

    const problemas = V.todos(
      V.nombre(this.editedName),
      V.telefono(this.editedTelefono),
      V.email(this.editedEmail),
      this.esUnoMismo || this.editedRoleId ? null : 'Selecciona el rol del integrante.',
      this.existentes.some(u => u.email?.toLowerCase() === email && u.cedula !== this.usuario?.cedula) ? 'Otro integrante ya usa ese correo.' : null
    );

    if (problemas.length) {
      this.alertas.invalido(problemas);
      return false;
    }
    return true;
  }

  guardarCambios(): void {
    if (!this.validar() || this.guardando) return;

    const actualizado: any = {
      cedula: this.editedCedula.trim(),
      name: this.editedName.trim(),
      tel: Number(this.editedTelefono.replace(/\D/g, '')),
      email: this.editedEmail.trim().toLowerCase()
    };

    if (!this.esUnoMismo) {
      actualizado.role = this.editedRoleId;
      actualizado.status = this.editedStatusId;
    }

    this.guardando = true;

    this.usuarioService.updateUsuario(this.usuario.cedula, actualizado).subscribe({
      next: () => {
        this.guardando = false;
        this.alertas.exito('¡Actualizado!', 'Los datos del integrante se actualizaron correctamente');
        this.usuarioActualizado.emit();
        this.closeModal();
      },
      error: (err) => {
        this.guardando = false;
        this.alertas.error(err, 'No se pudo actualizar el usuario');
      }
    });
  }

  closeModal(): void {
    this.close.emit();
  }
}
