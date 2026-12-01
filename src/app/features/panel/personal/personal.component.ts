import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsuarioService } from '../../../services/usuario.service';
import { AuthService } from '../../../services/auth.service';
import { StatusService } from '../../../services/status.service';
import { CompanyService } from '../../../services/company.service';
import { PersonalModalComponent } from './personal-modal/personal-modal.component';
import { PersonalDetailComponent } from './personal-detail/personal-detail.component';
import { AlertService } from '../../../core/services/alert.service';

import { Permisos } from '../../../core/constants/permisos';
import { SiPermisoDirective } from '../../../shared/directives/si-permiso.directive';

@Component({
  selector: 'app-personal',
  standalone: true,
  imports: [CommonModule, FormsModule, PersonalModalComponent, PersonalDetailComponent, SiPermisoDirective],
  templateUrl: './personal.component.html',
  styleUrl: './personal.component.css'
})
export class PersonalComponent implements OnInit {

  readonly P = Permisos;

  usuarios: any[] = [];
  statusList: any[] = [];
  cargando: boolean = false;
  /** cédulas con un cambio de estado en curso (evita doble petición). */
  procesando = new Set<string>();

  searchTerm: string = '';
  roleFilter: string = '';
  statusFilter: string = '';

  showCreateModal: boolean = false;
  showEditModal: boolean = false;
  selectedUsuario: any = null;

  companyId: number | null = null;
  companyName: string = '';

  private readonly nit: string;
  private readonly currentEmail: string | null;

  constructor(
    private usuarioService: UsuarioService,
    private authService: AuthService,
    private statusService: StatusService,
    private companyService: CompanyService,
    private alertas: AlertService
  ) {
    this.nit = this.authService.getcompany() ?? '';
    this.currentEmail = this.authService.getEmail();
  }

  ngOnInit(): void {
    this.companyService.getCompany(this.nit).subscribe({
      next: (data: any) => {
        this.companyId = data?.id ?? null;
        this.companyName = data?.name ?? '';
      },
      error: (err) => this.alertas.error(err, 'No se pudo identificar tu compañía')
    });

    this.statusService.getStatus().subscribe({
      next: (data) => this.statusList = data ?? [],
      error: (err) => this.alertas.error(err, 'No se pudieron cargar los estados')
    });

    this.loadUsuarios();
  }

  loadUsuarios(): void {
    this.cargando = true;
    this.usuarioService.getUsuariosByCompany(this.nit).subscribe({
      next: (data) => {
        this.usuarios = data ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.alertas.error(err, 'No se pudo cargar el personal');
      }
    });
  }

  get roleOptions(): string[] {
    return Array.from(new Set(this.usuarios.map((u) => u.role).filter(Boolean)));
  }

  get statusOptions(): string[] {
    return Array.from(new Set(this.usuarios.map((u) => u.status).filter(Boolean)));
  }

  get filteredUsuarios(): any[] {
    return this.usuarios.filter((usuario) => {
      const term = this.searchTerm.trim().toLowerCase();

      const matchesSearch = !term ||
        usuario.name?.toLowerCase().includes(term) ||
        usuario.email?.toLowerCase().includes(term) ||
        String(usuario.cedula ?? '').toLowerCase().includes(term);

      const matchesRole = !this.roleFilter || usuario.role === this.roleFilter;
      const matchesStatus = !this.statusFilter || usuario.status === this.statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }

  esInactivo(status: string): boolean {
    return (status ?? '').toLowerCase().includes('inactiv');
  }

  esAdmin(role: string): boolean {
    return (role ?? '').toLowerCase().includes('admin');
  }

  isCurrentUser(usuario: any): boolean {
    return !!usuario?.email && usuario.email === this.currentEmail;
  }

  openCreateModal(): void {
    this.showCreateModal = true;
  }

  closeCreateModal(): void {
    this.showCreateModal = false;
  }

  onUsuarioCreado(): void {
    this.closeCreateModal();
    this.loadUsuarios();
  }

  openEditModal(usuario: any): void {
    this.selectedUsuario = usuario;
    this.showEditModal = true;
  }

  closeEditModal(): void {
    this.showEditModal = false;
    this.selectedUsuario = null;
  }

  onUsuarioActualizado(): void {
    this.loadUsuarios();
  }

  async toggleEstado(usuario: any): Promise<void> {
    const key = String(usuario.cedula);
    if (this.procesando.has(key)) return;

    if (this.isCurrentUser(usuario)) {
      this.alertas.aviso('Acción no permitida', 'No puedes desactivar tu propia cuenta.');
      return;
    }

    const activar = this.esInactivo(usuario.status);

    const nuevoEstado = this.statusList.find((s) =>
      activar ? !this.esInactivo(s.status) : this.esInactivo(s.status)
    );

    if (!nuevoEstado) {
      this.alertas.aviso('Estado no disponible', 'No se encontró un estado válido para aplicar. Actualiza la página e intenta de nuevo.');
      return;
    }

    const ok = await this.alertas.confirmar({
      titulo: activar ? '¿Activar usuario?' : '¿Desactivar usuario?',
      texto: activar
        ? `${usuario.name} podrá volver a iniciar sesión en el sistema.`
        : `${usuario.name} no podrá iniciar sesión mientras esté inactivo.`,
      confirmar: activar ? 'Activar' : 'Desactivar',
      peligro: !activar
    });
    if (!ok) return;

    this.procesando.add(key);
    this.usuarioService.updateUsuario(usuario.cedula, { status: nuevoEstado.id }).subscribe({
      next: () => {
        this.procesando.delete(key);
        this.alertas.exito(activar ? 'Usuario activado' : 'Usuario desactivado');
        this.loadUsuarios();
      },
      error: (err) => {
        this.procesando.delete(key);
        this.alertas.error(err, 'No se pudo actualizar el estado del usuario');
      }
    });
  }
}
