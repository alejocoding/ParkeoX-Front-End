import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { UsuarioService } from '../../../services/usuario.service';
import { CompanyService } from '../../../services/company.service';
import { StatusService } from '../../../services/status.service';
import { AlertService } from '../../../core/services/alert.service';
import { ThemeSettingsComponent } from '../../../shared/components/theme-settings/theme-settings.component';
import * as V from '../../../core/utils/validators';

import { PermisosService } from '../../../core/services/permisos.service';
import { Permisos } from '../../../core/constants/permisos';
import { SiPermisoDirective } from '../../../shared/directives/si-permiso.directive';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ThemeSettingsComponent, SiPermisoDirective],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {

  readonly P = Permisos;
  private readonly permisos = inject(PermisosService);
  get permisoEmpresa(): boolean { return this.permisos.tiene(Permisos.CONFIGURACION_EMPRESA); }

  cargandoPerfil: boolean = true;
  cargandoCompania: boolean = true;
  guardandoPerfil: boolean = false;
  guardandoCompania: boolean = false;

  // Perfil
  userCedula: string = '';
  userName: string = '';
  userEmail: string = '';
  userRole: string = '';

  // Compañía
  companyName: string = '';
  companyNit: string = '';
  companyAddress: string = '';
  companyPhone: string = '';
  companyEmail: string = '';
  companyLogo: string = '';
  companyStatusName: string = '';

  private nit: string;
  private originalNit: string = '';
  private companyStatusId: number | null = null;

  constructor(
    private authService: AuthService,
    private usuarioService: UsuarioService,
    private companyService: CompanyService,
    private statusService: StatusService,
    private alertas: AlertService
  ) {
    this.nit = this.authService.getcompany() ?? '';
  }

  ngOnInit(): void {
    this.cargarPerfil();
    this.cargarCompania();
  }

  private cargarPerfil(): void {
    this.cargandoPerfil = true;
    const email = this.authService.getEmail();

    this.usuarioService.getUsuariosByCompany(this.nit).subscribe({
      next: (usuarios) => {
        const yo = (usuarios ?? []).find((u: any) => u.email === email);
        this.userCedula = yo?.cedula ?? '';
        this.userName = yo?.name ?? '';
        this.userEmail = yo?.email ?? email ?? '';
        this.userRole = yo?.role ?? this.authService.getRol() ?? '';
        this.cargandoPerfil = false;
      },
      error: () => {
        this.cargandoPerfil = false;
        this.alertas.error('No se pudo cargar tu perfil. Actualiza la página e intenta de nuevo.', 'Error al cargar');
      }
    });
  }

  private cargarCompania(): void {
    this.cargandoCompania = true;

    this.companyService.getCompany(this.nit).subscribe({
      next: (data) => {
        this.originalNit = data?.nit ?? this.nit;
        this.companyName = data?.name ?? '';
        this.companyNit = data?.nit ?? '';
        this.companyAddress = data?.address ?? '';
        this.companyPhone = data?.phone ?? '';
        this.companyEmail = data?.email ?? '';
        this.companyLogo = data?.logo ?? '';

        this.companyStatusName = data?.status ?? '';

        this.statusService.getStatus().subscribe({
          next: (statusData) => {
            this.companyStatusId = (statusData ?? []).find((s: any) => s.status === this.companyStatusName)?.id ?? null;
          }
        });

        this.cargandoCompania = false;
      },
      error: () => {
        this.cargandoCompania = false;
        this.alertas.error('No se pudo cargar la información de la compañía. Actualiza la página e intenta de nuevo.', 'Error al cargar');
      }
    });
  }

  onLogoSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.alertas.aviso('Archivo inválido', 'Selecciona un archivo de imagen (PNG, JPG o SVG).');
      return;
    }

    if (file.size > 1024 * 1024) {
      this.alertas.aviso('Imagen demasiado grande', 'El logo no puede pesar más de 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.companyLogo = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  guardarPerfil(): void {
    if (this.guardandoPerfil) return;

    const error = V.nombre(this.userName);
    if (error) {
      this.alertas.invalido(error);
      return;
    }

    if (!this.userCedula) {
      this.alertas.aviso('No se pudo identificar tu usuario', 'Vuelve a iniciar sesión e intenta de nuevo.');
      return;
    }

    this.guardandoPerfil = true;

    this.usuarioService.updateUsuario(this.userCedula, { name: this.userName.trim() }).subscribe({
      next: () => {
        this.guardandoPerfil = false;
        this.alertas.exito('¡Perfil actualizado!', 'Cierra sesión y vuelve a iniciar para ver tu nombre actualizado en todo el sistema.');
      },
      error: (err) => {
        this.guardandoPerfil = false;
        this.alertas.error(err, 'No se pudo actualizar tu perfil');
      }
    });
  }

  guardarCompania(): void {
    if (this.guardandoCompania) return;

    const problemas = V.todos(
      V.nombre(this.companyName, 'El nombre de la compañía'),
      V.nit(this.companyNit),
      V.telefono(this.companyPhone, false),
      this.companyEmail.trim() ? V.email(this.companyEmail, 'El correo de la compañía') : null,
      this.companyStatusId ? null : 'No se pudo determinar el estado actual de la compañía. Actualiza la página.'
    );
    if (problemas.length) {
      this.alertas.invalido(problemas);
      return;
    }

    const nitCambio = this.companyNit.trim() !== this.originalNit;

    const payload = {
      name: this.companyName.trim(),
      nit: this.companyNit.trim(),
      address: this.companyAddress.trim(),
      phone: this.companyPhone.trim(),
      email: this.companyEmail.trim().toLowerCase(),
      logo: this.companyLogo,
      status: this.companyStatusId
    };

    this.guardandoCompania = true;

    this.companyService.updateCompany(this.originalNit, payload).subscribe({
      next: () => {
        this.guardandoCompania = false;
        this.originalNit = payload.nit;
        this.alertas.exito(
          '¡Compañía actualizada!',
          nitCambio
            ? 'El NIT cambió: cierra sesión y vuelve a iniciar para que el cambio se refleje en todo el sistema.'
            : 'Los datos de la compañía se actualizaron correctamente.'
        );
      },
      error: (err) => {
        this.guardandoCompania = false;
        this.alertas.error(err, 'No se pudo actualizar la compañía');
      }
    });
  }
}
