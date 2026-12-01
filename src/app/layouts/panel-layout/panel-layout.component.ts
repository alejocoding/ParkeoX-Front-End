import { Component, OnDestroy, OnInit, computed } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SideBarComponent } from '../../shared/components/side-bar/side-bar.component';
import { TopbarComponent } from '../../shared/components/topbar/topbar.component';
import { SessionTimerComponent } from '../../shared/components/session-timer/session-timer.component';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { panelPara } from '../../core/constants/navegacion';
import { PermisosService } from '../../core/services/permisos.service';

/**
 * Shell único del panel para todos los roles (USER, ADMIN, SUPERADMIN).
 * El sidebar y el topbar muestran solo lo que el rol y los permisos de la sesión permiten.
 */
@Component({
  selector: 'app-panel-layout',
  standalone: true,
  imports: [RouterOutlet, SideBarComponent, TopbarComponent, SessionTimerComponent],
  templateUrl: './panel-layout.component.html',
  styleUrl: './panel-layout.component.css'
})
export class PanelLayoutComponent implements OnInit, OnDestroy {
  menuAbierto = false;

  /** Se recalcula sola si cambian los permisos (p. ej. tras refrescarlos del backend). */
  readonly config = computed(() => {
    this.permisos.lista();
    return panelPara(this.auth.getRol(), this.permisos.evaluador);
  });

  constructor(private tema: ThemeService, private auth: AuthService, private permisos: PermisosService) {}

  ngOnInit(): void {
    this.tema.activar();
    this.auth.vigilarExpiracion();
  }
  ngOnDestroy(): void { this.tema.desactivar(); }
}
