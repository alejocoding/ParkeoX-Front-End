import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { RouterModule } from '@angular/router';

interface Servicio {
  titulo: string;
  descripcion: string;
  icon: string;
}

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './services.component.html',
  styleUrl: './services.component.css'
})
export class ServicesComponent implements AfterViewInit, OnDestroy {
  @ViewChild('raiz') raiz!: ElementRef<HTMLElement>;

  readonly servicios: Servicio[] = [
    { titulo: 'Control de Accesos', descripcion: 'Gestiona el ingreso y salida de vehículos de forma segura.', icon: 'fas fa-car' },
    { titulo: 'Pagos Flexibles', descripcion: 'Acepta múltiples métodos de pago (efectivo, tarjeta, Nequi).', icon: 'far fa-credit-card' },
    { titulo: 'Reportes en Tiempo Real', descripcion: 'Obtén estadísticas y reportes detallados de tu parqueadero.', icon: 'fas fa-chart-column' },
    { titulo: 'Seguridad Avanzada', descripcion: 'Monitoreo y control para mayor tranquilidad.', icon: 'fas fa-shield-halved' },
    { titulo: 'Gestión Personalizada', descripcion: 'Administra usuarios, vehículos y tarifas fácilmente.', icon: 'fas fa-gear' },
    { titulo: 'Acceso desde Cualquier Lugar', descripcion: 'Gestiona tu parqueadero desde cualquier dispositivo.', icon: 'fas fa-cloud' }
  ];

  readonly pasos = [
    { titulo: 'Registra tu empresa', descripcion: 'Crea tu cuenta y configura las tarifas de tu parqueadero.', icon: 'fas fa-building' },
    { titulo: 'Gestiona tus tickets', descripcion: 'Registra ingresos y salidas de vehículos en segundos.', icon: 'fas fa-ticket' },
    { titulo: 'Analiza resultados', descripcion: 'Consulta reportes y toma mejores decisiones para tu negocio.', icon: 'fas fa-chart-line' }
  ];

  private observer?: IntersectionObserver;
  private readonly sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  ngAfterViewInit(): void {
    const elementos = this.raiz.nativeElement.querySelectorAll<HTMLElement>('.reveal');
    if (this.sinMovimiento || !('IntersectionObserver' in window)) {
      elementos.forEach(el => el.classList.add('is-visible'));
      return;
    }
    this.observer = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          this.observer?.unobserve(e.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    elementos.forEach(el => this.observer?.observe(el));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  irA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: this.sinMovimiento ? 'auto' : 'smooth', block: 'start' });
  }
}
