import { Component, OnDestroy, OnInit } from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';
import { RouterOutlet } from '@angular/router';
import { SaSidebarComponent } from '../../shared/components/superadmin/sa-sidebar/sa-sidebar.component';

/** Shell de la interfaz del SuperAdmin (separada de la del administrador). */
@Component({
  selector: 'app-superadmin-layout',
  standalone: true,
  imports: [RouterOutlet, SaSidebarComponent],
  template: `
    <div class="app-shell">
      <button class="burger" type="button" aria-label="Abrir menú" (click)="menuAbierto = !menuAbierto">
        <i class="fas" [class.fa-bars]="!menuAbierto" [class.fa-xmark]="menuAbierto"></i>
      </button>
      <app-sa-sidebar [abierto]="menuAbierto" (cerrar)="menuAbierto = false"></app-sa-sidebar>
      <div class="dashboard-content">
        <router-outlet></router-outlet>
      </div>
    </div>`,
  styleUrl: '../admin-layout/admin-layout.component.css'
})
export class SuperAdminLayoutComponent implements OnInit, OnDestroy {
  menuAbierto = false;

  constructor(private tema: ThemeService) {}

  ngOnInit(): void { this.tema.activar(); }
  ngOnDestroy(): void { this.tema.desactivar(); }
}
