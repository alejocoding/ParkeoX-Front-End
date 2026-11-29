import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterModule } from '@angular/router';
import { AuthService } from '../../../../services/auth.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { AlertService } from '../../../../core/services/alert.service';
import { Role, Roles } from '../../../../core/constants/roles';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
  roles: Role[];
}

/** Menú de la interfaz del ADMINISTRADOR (cliente). El SuperAdmin tiene su propio panel. */
const MENU_ITEMS: MenuItem[] = [
  { label: 'Dashboard', icon: 'fas fa-th-large', route: '/admin/dashboard', roles: [Roles.ADMIN] },
  { label: 'Cuentas', icon: 'fas fa-wallet', route: '/admin/accounts', roles: [Roles.ADMIN] },
  { label: 'Tickets', icon: 'fas fa-credit-card', route: '/admin/tickets', roles: [Roles.ADMIN] },
  { label: 'Personal', icon: 'fas fa-users', route: '/admin/personal', roles: [Roles.ADMIN] },
  { label: 'Licencia', icon: 'fas fa-id-badge', route: '/admin/licenses', roles: [Roles.ADMIN] },
  { label: 'Reportes', icon: 'fas fa-file-pdf', route: '/admin/reports', roles: [Roles.ADMIN] },
  { label: 'Actividad', icon: 'fas fa-clock-rotate-left', route: '/admin/activity', roles: [Roles.ADMIN] }
];

@Component({
  selector: 'app-side-bar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterModule],
  templateUrl: './side-bar.component.html',
  styleUrl: './side-bar.component.css'
})
export class SideBarComponent {

  /** En pantallas pequeñas el menú se muestra/oculta desde el layout. */
  @Input() abierto = false;
  @Output() cerrar = new EventEmitter<void>();

  constructor(
    private authService: AuthService,
    public tema: ThemeService,
    private alertas: AlertService
  ) {}

  get menuItems(): MenuItem[] {
    const rol = this.authService.getRol();
    return MENU_ITEMS.filter(item => !!rol && item.roles.includes(rol as Role));
  }

  get nombre(): string { return this.authService.getNombre() ?? 'Usuario'; }
  get inicial(): string { return this.nombre.charAt(0).toUpperCase(); }

  async logout(): Promise<void> {
    const ok = await this.alertas.confirmar({
      titulo: '¿Cerrar sesión?',
      texto: 'Tendrás que iniciar sesión nuevamente para continuar.',
      confirmar: 'Cerrar sesión'
    });
    if (ok) this.authService.logout();
  }
}
