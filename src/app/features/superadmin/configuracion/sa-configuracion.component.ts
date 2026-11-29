import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth.service';
import { ThemeSettingsComponent } from '../../../shared/components/theme-settings/theme-settings.component';

@Component({
  selector: 'app-sa-configuracion',
  standalone: true,
  imports: [CommonModule, ThemeSettingsComponent],
  templateUrl: './sa-configuracion.component.html',
  styleUrls: ['../../admin/shared/admin-page.css']
})
export class SaConfiguracionComponent {

  constructor(private auth: AuthService) {}

  get nombre(): string { return this.auth.getNombre() ?? '—'; }
  get correo(): string { return this.auth.getEmail() ?? '—'; }
  get rol(): string { return this.auth.getRol() ?? '—'; }

  /** Fecha de expiración de la sesión actual (claim exp del token). */
  get expira(): Date | null {
    const exp = this.auth.getPayload()?.exp;
    return exp ? new Date(exp * 1000) : null;
  }
}
