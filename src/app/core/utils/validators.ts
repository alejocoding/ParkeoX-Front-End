/**
 * Validadores reutilizables. Cada función devuelve un mensaje de error en español
 * o `null` si el valor es válido.
 */

export const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function requerido(valor: unknown, etiqueta: string): string | null {
  return String(valor ?? '').trim() ? null : `${etiqueta} es obligatorio.`;
}

export function email(valor: string, etiqueta = 'El correo'): string | null {
  const v = (valor ?? '').trim();
  if (!v) return `${etiqueta} es obligatorio.`;
  if (v.length > 120) return `${etiqueta} es demasiado largo.`;
  return REGEX_EMAIL.test(v) ? null : `${etiqueta} no tiene un formato válido (ej. nombre@dominio.com).`;
}

export function longitud(valor: string, etiqueta: string, min: number, max: number): string | null {
  const l = (valor ?? '').trim().length;
  if (l < min) return `${etiqueta} debe tener al menos ${min} caracteres.`;
  if (l > max) return `${etiqueta} no puede superar los ${max} caracteres.`;
  return null;
}

export function nombre(valor: string, etiqueta = 'El nombre'): string | null {
  return requerido(valor, etiqueta)
    ?? longitud(valor, etiqueta, 3, 80)
    ?? (/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9 .,'&-]+$/.test(valor.trim()) ? null : `${etiqueta} contiene caracteres no permitidos.`);
}

export function cedula(valor: string): string | null {
  const v = (valor ?? '').trim();
  if (!v) return 'La cédula es obligatoria.';
  if (!/^\d+$/.test(v)) return 'La cédula solo debe contener números.';
  if (v.length < 6 || v.length > 12) return 'La cédula debe tener entre 6 y 12 dígitos.';
  return null;
}

export function nit(valor: string): string | null {
  const v = (valor ?? '').trim();
  if (!v) return 'El NIT es obligatorio.';
  if (!/^\d{6,12}(-?\d)?$/.test(v)) return 'El NIT debe tener entre 6 y 12 dígitos (opcionalmente con dígito de verificación).';
  return null;
}

/** Teléfono colombiano: celular de 10 dígitos que inicia en 3, o fijo de 7-10 dígitos. */
export function telefono(valor: string, obligatorio = true): string | null {
  const v = (valor ?? '').replace(/[\s()-]/g, '');
  if (!v) return obligatorio ? 'El teléfono es obligatorio.' : null;
  if (!/^\d+$/.test(v)) return 'El teléfono solo debe contener números.';
  if (v.length < 7 || v.length > 10) return 'El teléfono debe tener entre 7 y 10 dígitos.';
  if (v.length === 10 && !v.startsWith('3') && !v.startsWith('60')) return 'El celular debe iniciar con 3 (10 dígitos).';
  return null;
}

export function password(valor: string, etiqueta = 'La contraseña'): string | null {
  const v = valor ?? '';
  if (!v) return `${etiqueta} es obligatoria.`;
  if (v.length < 8) return `${etiqueta} debe tener al menos 8 caracteres.`;
  if (v.length > 64) return `${etiqueta} no puede superar los 64 caracteres.`;
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return `${etiqueta} debe combinar letras y números.`;
  if (/\s/.test(v)) return `${etiqueta} no puede contener espacios.`;
  return null;
}

export function rangoFechas(desde: string, hasta: string): string | null {
  if (!desde || !hasta) return 'Selecciona la fecha inicial y la final.';
  if (desde > hasta) return 'La fecha inicial no puede ser posterior a la final.';
  return null;
}

export function monto(valor: unknown, etiqueta: string, opciones: { min?: number; max?: number } = {}): string | null {
  if (valor === null || valor === undefined || valor === '') return `${etiqueta} es obligatorio.`;
  const n = Number(valor);
  if (!Number.isFinite(n)) return `${etiqueta} debe ser un número.`;
  if (n < (opciones.min ?? 0)) return `${etiqueta} no puede ser menor a ${(opciones.min ?? 0).toLocaleString('es-CO')}.`;
  if (opciones.max !== undefined && n > opciones.max) return `${etiqueta} no puede superar ${opciones.max.toLocaleString('es-CO')}.`;
  return null;
}

/** Devuelve el primer error de una lista de resultados de validación. */
export function primero(...resultados: (string | null)[]): string | null {
  return resultados.find(r => !!r) ?? null;
}

/** Devuelve todos los errores no nulos. */
export function todos(...resultados: (string | null)[]): string[] {
  return resultados.filter((r): r is string => !!r);
}
