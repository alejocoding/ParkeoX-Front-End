import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SideBarComponent } from '../../shared/components/admin/side-bar/side-bar.component';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, SideBarComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.css'
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  menuAbierto = false;

  constructor(private tema: ThemeService) {}

  ngOnInit(): void { this.tema.activar(); }
  ngOnDestroy(): void { this.tema.desactivar(); }
}
