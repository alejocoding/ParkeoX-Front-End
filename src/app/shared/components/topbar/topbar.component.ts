import { Component, ElementRef, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { AlertService } from '../../../core/services/alert.service';
import { ConfigPanel, MenuItem, iniciales, panelPara } from '../../../core/constants/navegacion';

/** Barra superior de los paneles: buscador de secciones, actividad y menú del usuario. */
@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css'
})
export class TopbarComponent {

  @Input() config: ConfigPanel = panelPara(null);
  @Input() menuAbierto = false;
  @Output() alternarMenu = new EventEmitter<void>();

  busqueda = '';
  buscando = false;
  indice = 0;
  perfilAbierto = false;

  constructor(
    private auth: AuthService,
    public tema: ThemeService,
    private alertas: AlertService,
    private router: Router,
    private el: ElementRef<HTMLElement>
  ) {}

  get nombre(): string { return this.auth.getNombre() ?? 'Usuario'; }
  get primerNombre(): string { return this.nombre.split(/\s+/)[0]; }
  get iniciales(): string { return iniciales(this.nombre); }

  /** Secciones del panel que coinciden con lo escrito (sin tildes ni mayúsculas). */
  get resultados(): MenuItem[] {
    const q = this.normalizar(this.busqueda);
    if (!q) return [];
    return this.config.busqueda.filter(o => this.normalizar(o.label).includes(q));
  }

  ir(item: MenuItem): void {
    this.router.navigate([item.route], { queryParams: item.queryParams });
    this.busqueda = '';
    this.buscando = false;
  }

  teclaBusqueda(e: KeyboardEvent): void {
    const n = this.resultados.length;
    if (e.key === 'ArrowDown' && n) { this.indice = (this.indice + 1) % n; e.preventDefault(); }
    else if (e.key === 'ArrowUp' && n) { this.indice = (this.indice - 1 + n) % n; e.preventDefault(); }
    else if (e.key === 'Enter' && n) { this.ir(this.resultados[Math.min(this.indice, n - 1)]); }
    else if (e.key === 'Escape') { this.buscando = false; }
    else { this.indice = 0; }
  }

  async logout(): Promise<void> {
    this.perfilAbierto = false;
    const ok = await this.alertas.confirmar({
      titulo: '¿Cerrar sesión?',
      texto: 'Tendrás que iniciar sesión nuevamente para continuar.',
      confirmar: 'Cerrar sesión'
    });
    if (ok) this.auth.logout();
  }

  /** Cierra los desplegables al hacer clic fuera del topbar. */
  @HostListener('document:click', ['$event'])
  clicFuera(e: MouseEvent): void {
    if (!this.el.nativeElement.contains(e.target as Node)) {
      this.perfilAbierto = false;
      this.buscando = false;
    }
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    this.perfilAbierto = false;
    this.buscando = false;
  }

  private normalizar(t: string): string {
    return (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  }
}
