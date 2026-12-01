import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FooterComponent } from '../../shared/components/footer/footer.component';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.css'
})
export class PublicLayoutComponent {
  private router = inject(Router);

  /** Páginas cuyo hero es oscuro: la navbar flota encima. En el resto va sólida y ocupa su espacio. */
  private static readonly CON_HERO_OSCURO = ['/', '/services', '/contact'];

  readonly heroOscuro = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(() => this.tieneHeroOscuro())
    ),
    { initialValue: this.tieneHeroOscuro() }
  );

  private tieneHeroOscuro(): boolean {
    return PublicLayoutComponent.CON_HERO_OSCURO.includes(this.router.url.split(/[?#]/)[0]);
  }
}
