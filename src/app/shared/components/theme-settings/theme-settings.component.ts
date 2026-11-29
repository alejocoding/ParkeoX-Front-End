import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { COLORES_TEMA, ModoTema, ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-theme-settings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './theme-settings.component.html',
  styleUrl: './theme-settings.component.css'
})
export class ThemeSettingsComponent {

  readonly colores = COLORES_TEMA;
  readonly modos: { id: ModoTema; nombre: string; icono: string; descripcion: string }[] = [
    { id: 'claro', nombre: 'Claro', icono: 'fa-sun', descripcion: 'Fondo claro, ideal con mucha luz.' },
    { id: 'oscuro', nombre: 'Oscuro', icono: 'fa-moon', descripcion: 'Descansa la vista en ambientes oscuros.' },
    { id: 'sistema', nombre: 'Automático', icono: 'fa-circle-half-stroke', descripcion: 'Sigue la configuración de tu dispositivo.' }
  ];

  constructor(public tema: ThemeService) {}
}
