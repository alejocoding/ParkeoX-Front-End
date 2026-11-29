import { Injectable } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import Swal, { SweetAlertIcon } from 'sweetalert2';

/** Resultado de leer/validar un formulario dentro de una alerta. */
export type LecturaForm<T> =
  | { data: T; error?: undefined }
  | { error: string; campo?: string; data?: undefined };

export interface OpcionesForm<T> {
  titulo: string;
  html: string;
  confirmar?: string;
  ancho?: string;
  /** Lee y valida los campos. Si hay error se muestra dentro del formulario sin cerrarlo. */
  leer: (raiz: HTMLElement) => LecturaForm<T>;
  /** Petición al backend; mientras corre, la alerta queda bloqueada (sin doble envío). */
  peticion: (data: T) => Observable<any>;
  exito?: string;
  /** Se ejecuta al abrir (ej. para enlazar eventos). */
  alAbrir?: (raiz: HTMLElement) => void;
}

/**
 * Punto único para toda la comunicación visual con el usuario:
 * confirmaciones, éxitos, errores legibles y formularios con petición bloqueante.
 */
@Injectable({ providedIn: 'root' })
export class AlertService {

  private toastMixin = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true
  });

  // ---------------- mensajes simples ----------------

  toast(icon: SweetAlertIcon, titulo: string): void {
    this.toastMixin.fire({ icon, title: titulo });
  }

  exito(titulo: string, texto?: string): void {
    if (texto) {
      Swal.fire({ icon: 'success', title: titulo, text: texto, timer: 2200, showConfirmButton: false });
    } else {
      this.toast('success', titulo);
    }
  }

  info(titulo: string, texto?: string): void {
    Swal.fire({ icon: 'info', title: titulo, text: texto });
  }

  aviso(titulo: string, texto?: string): void {
    Swal.fire({ icon: 'warning', title: titulo, text: texto });
  }

  /** Muestra un error HTTP (o texto) con un mensaje que explica qué falló. */
  error(err: unknown, titulo = 'No se pudo completar la acción'): void {
    Swal.fire({ icon: 'error', title: titulo, text: this.mensaje(err) });
  }

  /** Validación de formulario: lista los problemas encontrados. */
  invalido(problemas: string | string[], titulo = 'Revisa el formulario'): void {
    const lista = Array.isArray(problemas) ? problemas : [problemas];
    Swal.fire({
      icon: 'warning',
      title: titulo,
      html: lista.length === 1
        ? this.esc(lista[0])
        : `<ul style="text-align:left;margin:0;padding-left:20px">${lista.map(p => `<li>${this.esc(p)}</li>`).join('')}</ul>`
    });
  }

  async confirmar(opts: { titulo: string; texto?: string; html?: string; confirmar?: string; peligro?: boolean; icono?: SweetAlertIcon }): Promise<boolean> {
    const r = await Swal.fire({
      icon: opts.icono ?? (opts.peligro ? 'warning' : 'question'),
      title: opts.titulo,
      text: opts.texto,
      html: opts.html,
      showCancelButton: true,
      confirmButtonText: opts.confirmar ?? 'Confirmar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: !!opts.peligro,
      customClass: opts.peligro ? { confirmButton: 'swal-danger' } : undefined
    });
    return r.isConfirmed;
  }

  /** Muestra un indicador de carga que bloquea la pantalla. Devuelve una función para cerrarlo. */
  cargando(texto = 'Procesando...'): () => void {
    Swal.fire({
      title: texto,
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      didOpen: () => Swal.showLoading()
    });
    return () => Swal.close();
  }

  // ---------------- formulario con petición bloqueante ----------------

  /**
   * Abre un formulario en una alerta. Al confirmar:
   *  1) valida (errores inline, la alerta NO se cierra),
   *  2) envía la petición con loader (no se puede volver a pulsar ni cerrar),
   *  3) si el backend responde con error, lo muestra dentro del formulario para corregirlo.
   * Devuelve la respuesta del backend o null si se canceló.
   */
  async formulario<T>(o: OpcionesForm<T>): Promise<any | null> {
    const r = await Swal.fire({
      title: o.titulo,
      html: o.html,
      width: o.ancho ?? '34rem',
      showCancelButton: true,
      confirmButtonText: o.confirmar ?? 'Guardar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusConfirm: false,
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      allowEscapeKey: () => !Swal.isLoading(),
      didOpen: () => {
        const raiz = Swal.getHtmlContainer() as HTMLElement;
        // al escribir en un campo se le quita la marca de error
        raiz.addEventListener('input', (e) => (e.target as HTMLElement).classList?.remove('swal-invalid'));
        raiz.addEventListener('change', (e) => (e.target as HTMLElement).classList?.remove('swal-invalid'));
        o.alAbrir?.(raiz);
        (raiz.querySelector('input,select,textarea') as HTMLElement | null)?.focus();
      },
      preConfirm: async () => {
        const raiz = Swal.getHtmlContainer() as HTMLElement;
        raiz.querySelectorAll('.swal-invalid').forEach(el => el.classList.remove('swal-invalid'));

        const lectura = o.leer(raiz);
        if (lectura.error !== undefined) {
          if (lectura.campo) {
            const el = raiz.querySelector<HTMLElement>('#' + lectura.campo);
            el?.classList.add('swal-invalid');
            el?.focus();
          }
          Swal.showValidationMessage(lectura.error);
          return false;
        }

        try {
          const respuesta = await firstValueFrom(o.peticion(lectura.data as T));
          return { respuesta };
        } catch (err) {
          Swal.showValidationMessage(this.mensaje(err));
          return false;
        }
      }
    });

    if (!r.isConfirmed) return null;
    if (o.exito) this.exito(o.exito);
    return (r.value as any)?.respuesta ?? true;
  }

  // ---------------- traducción de errores ----------------

  /** Convierte cualquier error (HttpErrorResponse, string, Error) en un mensaje entendible. */
  mensaje(err: any): string {
    if (typeof err === 'string') return err;

    const status: number | undefined = err?.status;
    const detalle = this.detalleBackend(err?.error);

    switch (status) {
      case 0:
        return 'Sin conexión con el servidor. Verifica tu internet o que el servicio esté disponible.';
      case 400:
        return detalle || 'Los datos enviados no son válidos. Revisa el formulario.';
      case 401:
        return detalle || 'Tu sesión expiró o las credenciales son incorrectas.';
      case 403:
        return detalle || 'No tienes permisos para realizar esta acción.';
      case 404:
        return detalle || 'No se encontró el recurso solicitado (o el servicio aún no está disponible).';
      case 405:
        return 'Esta operación aún no está habilitada en el servidor.';
      case 409:
        return detalle || 'Ya existe un registro con esos datos (duplicado).';
      case 413:
        return 'El archivo o los datos enviados son demasiado grandes.';
      case 422:
        return detalle || 'Los datos no cumplen las reglas de validación.';
      case 429:
        return 'Demasiados intentos. Espera un momento antes de volver a intentar.';
    }
    if (status && status >= 500) {
      return detalle ? `Error del servidor: ${detalle}` : 'Error interno del servidor. Intenta de nuevo en unos minutos.';
    }
    return detalle || err?.message || 'Ocurrió un error inesperado.';
  }

  private detalleBackend(body: any): string {
    if (!body) return '';
    if (typeof body === 'string') return body.length < 300 && !body.trim().startsWith('<') ? body : '';
    if (Array.isArray(body.errors)) {
      return body.errors.map((e: any) => (typeof e === 'string' ? e : e.message ?? e.defaultMessage ?? JSON.stringify(e))).join('. ');
    }
    if (body.errors && typeof body.errors === 'object') {
      return Object.entries(body.errors).map(([campo, msg]) => `${campo}: ${msg}`).join('. ');
    }
    return body.message || body.detail || body.error_description || (typeof body.error === 'string' ? body.error : '') || '';
  }

  private esc(s: string): string {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  }

  // ---------------- helpers para construir formularios ----------------

  /** Campo de texto/numérico/fecha/contraseña con etiqueta. */
  campo(id: string, etiqueta: string, o: { tipo?: string; valor?: unknown; placeholder?: string; maxlength?: number; inputmode?: string; deshabilitado?: boolean; min?: string | number; paso?: string } = {}): string {
    const attrs = [
      `id="${id}"`,
      `class="swal2-input"`,
      `type="${o.tipo ?? 'text'}"`,
      `value="${this.esc(String(o.valor ?? ''))}"`,
      o.placeholder ? `placeholder="${this.esc(o.placeholder)}"` : '',
      o.maxlength ? `maxlength="${o.maxlength}"` : '',
      o.inputmode ? `inputmode="${o.inputmode}"` : '',
      o.min !== undefined ? `min="${o.min}"` : '',
      o.paso ? `step="${o.paso}"` : '',
      o.deshabilitado ? 'disabled' : '',
      'autocomplete="off"'
    ].filter(Boolean).join(' ');
    return `<div class="swal-field"><label for="${id}">${this.esc(etiqueta)}</label><input ${attrs}></div>`;
  }

  /** Lista desplegable con etiqueta. */
  selector(id: string, etiqueta: string, opciones: { valor: unknown; texto: string }[], seleccionado?: unknown, vacio = 'Selecciona...'): string {
    const items = opciones
      .map(op => `<option value="${this.esc(String(op.valor))}" ${String(op.valor) === String(seleccionado ?? '') ? 'selected' : ''}>${this.esc(op.texto)}</option>`)
      .join('');
    return `<div class="swal-field"><label for="${id}">${this.esc(etiqueta)}</label><select id="${id}" class="swal2-select" style="display:flex;width:100%;margin:0"><option value="">${this.esc(vacio)}</option>${items}</select></div>`;
  }

  /** Lee el valor (recortado) de un campo del formulario. */
  valor(raiz: HTMLElement, id: string): string {
    return ((raiz.querySelector('#' + id) as HTMLInputElement | null)?.value ?? '').trim();
  }

  /** Escapa texto para insertarlo en el `html` de una alerta. */
  escapar(s: unknown): string {
    return this.esc(String(s ?? ''));
  }
}
