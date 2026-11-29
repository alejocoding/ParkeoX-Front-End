/** Estados que el backend usa para un ticket ya cobrado y cerrado (hoy: "Inactivo"; antes: "Cerrado"). */
const ESTADOS_CERRADO = ['cerrado', 'inactivo'];

/** true si el estado (texto) corresponde a un ticket cerrado. */
export function estaCerrado(estado: unknown): boolean {
  return ESTADOS_CERRADO.includes(String(estado ?? '').trim().toLowerCase());
}
