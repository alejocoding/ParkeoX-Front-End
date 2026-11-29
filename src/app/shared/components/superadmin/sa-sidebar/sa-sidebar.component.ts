import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../../services/auth.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { AlertService } from '../../../../core/services/alert.service';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
}

/** Menú de la interfaz del SUPERADMIN: gestión global de la plataforma. */
const MENU: MenuItem[] = [
  { label: 'Resumen', icon: 'fas fa-gauge-high', route: '/superadmin/dashboard' },
  { label: 'Empresas', icon: 'fas fa-building', route: '/superadmin/empresas' },
  { label: 'Usuarios', icon: 'fas fa-users-gear', route: '/superadmin/usuarios' },
  { label: 'Licencias', icon: 'fas fa-id-badge', route: '/superadmin/licencias' },
  { label: 'Tarifas', icon: 'fas fa-tags', route: '/superadmin/tarifas' },
  { label: 'Reportes', icon: 'fas fa-file-pdf', route: '/superadmin/reportes' },
  { label: 'Actividad', icon: 'fas fa-clock-rotate-left', route: '/superadmin/actividad' }
];

@Component({
  selector: 'app-sa-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sa-sidebar.component.html',
  styleUrl: '../../admin/side-bar/side-bar.component.css'
})
export class SaSidebarComponent {

  @Input() abierto = false;
  @Output() cerrar = new EventEmitter<void>();

  readonly menu = MENU;

  constructor(
    private auth: AuthService,
    public tema: ThemeService,
    private alertas: AlertService
  ) {}

  get nombre(): string { return this.auth.getNombre() ?? 'SuperAdmin'; }
  get inicial(): string { return this.nombre.charAt(0).toUpperCase(); }

  async logout(): Promise<void> {
    const ok = await this.alertas.confirmar({
      titulo: '¿Cerrar sesión?',
      texto: 'Tendrás que iniciar sesión nuevamente para continuar.',
      confirmar: 'Cerrar sesión'
    });
    if (ok) this.auth.logout();
  }
}
