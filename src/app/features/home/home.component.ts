import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, signal } from '@angular/core';
import { RouterModule } from '@angular/router';

type EstadoAcceso = 'verificando' | 'permitido';

interface Acceso {
  id: number;
  placa: string;
  tipo: 'carro' | 'moto';
  hora: string;
  movimiento: 'Ingreso' | 'Salida';
}

interface Estadistica {
  meta: number;
  prefijo: string;
  sufijo: string;
  label: string;
  icon: string;
}

const PLACAS: ReadonlyArray<Pick<Acceso, 'placa' | 'tipo'>> = [
  { placa: 'KTM-482', tipo: 'carro' },
  { placa: 'HJD-77E', tipo: 'moto' },
  { placa: 'PRX-219', tipo: 'carro' },
  { placa: 'BOG-904', tipo: 'carro' },
  { placa: 'MZT-31C', tipo: 'moto' },
  { placa: 'XCV-655', tipo: 'carro' },
  { placa: 'LNP-108', tipo: 'carro' },
  { placa: 'RTA-52F', tipo: 'moto' }
];

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  @ViewChild('homeRoot') homeRoot!: ElementRef<HTMLElement>;
  @ViewChild('hero') hero!: ElementRef<HTMLElement>;

  // ---------- HERO: tarjeta de acceso que verifica placas en bucle ----------
  readonly estadoAcceso = signal<EstadoAcceso>('permitido');
  readonly placaActual = signal(PLACAS[0].placa);

  // ---------- CONTROL DE ACCESOS: feed "en vivo" ----------
  readonly accesos = signal<Acceso[]>([]);
  readonly ocupacion = signal(72);

  // ---------- ESTADÍSTICAS con conteo animado ----------
  readonly estadisticas: Estadistica[] = [
    { meta: 5000, prefijo: '+', sufijo: '', label: 'Vehículos diarios', icon: 'fas fa-car-side' },
    { meta: 98, prefijo: '', sufijo: '%', label: 'Disponibilidad', icon: 'fas fa-signal' },
    { meta: 1200, prefijo: '+', sufijo: '', label: 'Clientes', icon: 'fas fa-users' },
    { meta: 100, prefijo: '', sufijo: '%', label: 'Seguridad', icon: 'fas fa-shield-halved' }
  ];
  readonly conteos = signal<number[]>(this.estadisticas.map(() => 0));

  /** Partículas decorativas del hero (posición y ritmo fijos para no cambiar en cada render). */
  readonly particulas = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 53) % 100,
    retraso: (i * 0.7) % 9,
    duracion: 9 + (i % 5) * 2,
    tam: 2 + (i % 3)
  }));

  private observer?: IntersectionObserver;
  private temporizadores: ReturnType<typeof setInterval>[] = [];
  private esperas: ReturnType<typeof setTimeout>[] = [];
  private indicePlaca = 0;
  private siguienteId = 1;
  private quitarParallax?: () => void;
  private readonly sinMovimiento =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  constructor(private zone: NgZone) {
    // feed inicial
    this.accesos.set(Array.from({ length: 4 }, (_, i) => this.nuevoAcceso(i * 3 + 2)).reverse());
  }

  ngAfterViewInit(): void {
    this.observarReveal();
    if (this.sinMovimiento) return;

    this.temporizadores.push(setInterval(() => this.verificarSiguientePlaca(), 4200));
    this.temporizadores.push(setInterval(() => this.registrarAcceso(), 2600));
    this.activarParallax();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.temporizadores.forEach(clearInterval);
    this.esperas.forEach(clearTimeout);
    this.quitarParallax?.();
  }

  /** Desplazamiento suave a una sección de la página. */
  irA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: this.sinMovimiento ? 'auto' : 'smooth', block: 'start' });
  }

  formatear(valor: number): string {
    return valor.toLocaleString('es-CO');
  }

  // ---------------------------------------------------------------------------

  private verificarSiguientePlaca(): void {
    this.indicePlaca = (this.indicePlaca + 1) % PLACAS.length;
    this.placaActual.set(PLACAS[this.indicePlaca].placa);
    this.estadoAcceso.set('verificando');
    this.esperas.push(setTimeout(() => this.estadoAcceso.set('permitido'), 1500));
  }

  private registrarAcceso(): void {
    this.accesos.update(lista => [this.nuevoAcceso(0), ...lista].slice(0, 4));
    // la ocupación sube y baja un poco para que la barra se vea viva
    this.ocupacion.update(o => Math.min(94, Math.max(58, o + (Math.random() > .45 ? 3 : -4))));
  }

  private nuevoAcceso(minutosAtras: number): Acceso {
    const base = PLACAS[(this.siguienteId * 3) % PLACAS.length];
    const fecha = new Date(Date.now() - minutosAtras * 60_000);
    return {
      id: this.siguienteId++,
      ...base,
      hora: fecha.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      movimiento: this.siguienteId % 3 === 0 ? 'Salida' : 'Ingreso'
    };
  }

  private observarReveal(): void {
    const raiz = this.homeRoot.nativeElement;
    const elementos = raiz.querySelectorAll<HTMLElement>('.reveal');

    if (this.sinMovimiento || !('IntersectionObserver' in window)) {
      elementos.forEach(el => el.classList.add('is-visible'));
      this.conteos.set(this.estadisticas.map(e => e.meta));
      return;
    }

    this.observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        el.classList.add('is-visible');
        if (el.dataset['contador'] !== undefined) this.animarConteos();
        this.observer?.unobserve(el);
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -40px 0px' });

    elementos.forEach(el => this.observer?.observe(el));
  }

  /** Cuenta de 0 a la meta con desaceleración (easeOutCubic). */
  private animarConteos(): void {
    const duracion = 1800;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion);
      const f = 1 - Math.pow(1 - t, 3);
      this.conteos.set(this.estadisticas.map(e => Math.round(e.meta * f)));
      if (t < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  /** Mueve levemente las capas del hero siguiendo el mouse (fuera de Angular para no disparar detección de cambios). */
  private activarParallax(): void {
    const el = this.hero.nativeElement;
    let cuadro = 0;
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
        el.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
      });
    };
    this.zone.runOutsideAngular(() => el.addEventListener('pointermove', mover));
    this.quitarParallax = () => { el.removeEventListener('pointermove', mover); cancelAnimationFrame(cuadro); };
  }
}
