import { Directive, Input, TemplateRef, ViewContainerRef, effect, signal } from '@angular/core';
import { PermisosService } from '../../core/services/permisos.service';

/**
 * Muestra el elemento solo si el usuario tiene el permiso (o alguno de la lista).
 *   <button *siPermiso="'tickets.crear'">Crear</button>
 *   <section *siPermiso="['personal.crear', 'personal.editar']">...</section>
 * Se actualiza sola si los permisos cambian (p. ej. tras refrescarlos del backend).
 * Ocultar un botón es solo comodidad: quien valida de verdad es el backend.
 */
@Directive({
  selector: '[siPermiso]',
  standalone: true
})
export class SiPermisoDirective {

  private readonly requeridos = signal<readonly string[]>([]);
  private visible = false;

  @Input() set siPermiso(valor: string | readonly string[] | null | undefined) {
    this.requeridos.set(valor == null ? [] : typeof valor === 'string' ? [valor] : valor);
  }

  constructor(
    private plantilla: TemplateRef<unknown>,
    private vista: ViewContainerRef,
    private permisos: PermisosService
  ) {
    effect(() => {
      this.permisos.lista(); // dependencia: re-evaluar cuando cambien los permisos
      const mostrar = this.permisos.tieneAlguno(this.requeridos());
      if (mostrar && !this.visible) this.vista.createEmbeddedView(this.plantilla);
      if (!mostrar && this.visible) this.vista.clear();
      this.visible = mostrar;
    });
  }
}
