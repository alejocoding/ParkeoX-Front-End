import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { AlertService } from '../../../core/services/alert.service';
import { ConfigPanel, MenuItem, iniciales, panelPara } from '../../../core/constants/navegacion';

/**
 * Barra lateral del panel (todos los roles). El contenido viene de `config`, ya filtrado
 * por rol y permisos. Los ítems con `children` se muestran como submenú desplegable.
 */
@Component({
  selector: 'app-side-bar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './side-bar.component.html',
  styleUrl: './side-bar.component.css'
})
export class SideBarComponent implements OnInit {

  @Input() config: ConfigPanel = panelPara(null);

  /** En pantallas pequeñas el menú se muestra/oculta desde el layout. */
  @Input() abierto = false;
  @Output() cerrar = new EventEmitter<void>();

  /** Submenús desplegados (por etiqueta del grupo). */
  readonly abiertos = signal<ReadonlySet<string>>(new Set());
  private readonly rutaActual = signal('');

  /** Un hijo está activo si coincide la ruta y sus queryParams (p. ej. ?tipo=ventas). */
  readonly opcionesActivo = { paths: 'exact', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' } as const;

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private authService: AuthService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.alNavegar(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => this.alNavegar(e.urlAfterRedirects));
  }

  /** Al entrar a una página de un submenú, ese grupo se despliega solo. */
  private alNavegar(url: string): void {
    const ruta = url.split(/[?#]/)[0];
    this.rutaActual.set(ruta);
    const grupo = this.config.menu.find(i => i.children?.some(h => h.route === ruta));
    if (grupo && !this.abiertos().has(grupo.label)) {
      this.abiertos.update(s => new Set(s).add(grupo.label));
    }
  }

  alternar(item: MenuItem): void {
    this.abiertos.update(s => {
      const n = new Set(s);
      if (n.has(item.label)) n.delete(item.label); else n.add(item.label);
      return n;
    });
  }

  estaAbierto(item: MenuItem): boolean { return this.abiertos().has(item.label); }

  /** El grupo se resalta si la página actual pertenece a uno de sus hijos. */
  grupoActivo(item: MenuItem): boolean {
    return !!item.children?.some(h => h.route === this.rutaActual());
  }

  trackLabel = (_: number, item: MenuItem) => item.label;

  get nombre(): string { return this.authService.getNombre() ?? 'Usuario'; }
  get iniciales(): string { return iniciales(this.nombre); }

  async logout(): Promise<void> {
    const ok = await this.alertas.confirmar({
      titulo: '¿Cerrar sesión?',
      texto: 'Tendrás que iniciar sesión nuevamente para continuar.',
      confirmar: 'Cerrar sesión'
    });
    if (ok) this.authService.logout();
  }
}
