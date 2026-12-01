import { Component, HostListener, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Barra de navegación de las páginas públicas: flotante, de vidrio y sólida al hacer scroll. */
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent {

  /** true = siempre con fondo (páginas sin hero oscuro detrás). */
  @Input() solida = false;

  conScroll = false;
  menuAbierto = false;

  readonly enlaces = [
    { label: 'Inicio', icon: 'fas fa-house', ruta: '/', exacta: true },
    { label: 'Servicios', icon: 'fas fa-gear', ruta: '/services', exacta: false },
    { label: 'Contacto', icon: 'far fa-envelope', ruta: '/contact', exacta: false }
  ];

  @HostListener('window:scroll')
  alHacerScroll(): void {
    this.conScroll = window.scrollY > 24;
  }

  @HostListener('document:keydown.escape')
  cerrarMenu(): void {
    this.menuAbierto = false;
  }
}
