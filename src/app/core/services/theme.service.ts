import { Injectable } from '@angular/core';

export type ModoTema = 'claro' | 'oscuro' | 'sistema';

export interface ColorTema {
  id: string;
  nombre: string;
  hex: string;
}

export const COLORES_TEMA: ColorTema[] = [
  { id: 'violeta', nombre: 'Violeta', hex: '#7c3aed' },
  { id: 'azul', nombre: 'Azul', hex: '#2563eb' },
  { id: 'turquesa', nombre: 'Turquesa', hex: '#0d9488' },
  { id: 'esmeralda', nombre: 'Esmeralda', hex: '#059669' },
  { id: 'naranja', nombre: 'Naranja', hex: '#ea580c' },
  { id: 'rosa', nombre: 'Rosa', hex: '#e11d48' }
];

const CLAVE_MODO = 'parkeox_tema_modo';
const CLAVE_COLOR = 'parkeox_tema_color';

@Injectable({ providedIn: 'root' })
export class ThemeService {

  modo: ModoTema = 'claro';
  color: string = 'violeta';

  private consulta = window.matchMedia?.('(prefers-color-scheme: dark)');

  constructor() {
    this.modo = (this.leer(CLAVE_MODO) as ModoTema) || 'claro';
    this.color = this.leer(CLAVE_COLOR) || 'violeta';
    // si el modo es "sistema" reacciona a cambios del sistema operativo
    this.consulta?.addEventListener?.('change', () => this.modo === 'sistema' && this.aplicar());
  }

  get oscuro(): boolean {
    return this.modo === 'oscuro' || (this.modo === 'sistema' && !!this.consulta?.matches);
  }

  setModo(modo: ModoTema): void {
    this.modo = modo;
    this.guardar(CLAVE_MODO, modo);
    this.aplicar();
  }

  alternar(): void {
    this.setModo(this.oscuro ? 'claro' : 'oscuro');
  }

  setColor(id: string): void {
    if (!COLORES_TEMA.some(c => c.id === id)) return;
    this.color = id;
    this.guardar(CLAVE_COLOR, id);
    this.aplicar();
  }

  restablecer(): void {
    this.setModo('claro');
    this.setColor('violeta');
  }

  /** El tema solo existe dentro de los paneles (sesión iniciada). */
  private activo = false;

  /** Lo llaman los layouts de los paneles al montarse. */
  activar(): void {
    this.activo = true;
    this.aplicar();
  }

  /** Lo llaman los layouts al destruirse: login y páginas públicas vuelven a su estilo original. */
  desactivar(): void {
    this.activo = false;
    const raiz = document.documentElement;
    raiz.removeAttribute('data-theme');
    raiz.style.removeProperty('--primary');
  }

  private aplicar(): void {
    if (!this.activo) return;
    const raiz = document.documentElement;
    raiz.setAttribute('data-theme', this.oscuro ? 'dark' : 'light');
    const hex = COLORES_TEMA.find(c => c.id === this.color)?.hex ?? COLORES_TEMA[0].hex;
    raiz.style.setProperty('--primary', hex);
  }

  private leer(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return null; }
  }

  private guardar(k: string, v: string): void {
    try { localStorage.setItem(k, v); } catch { /* almacenamiento no disponible */ }
  }
}
