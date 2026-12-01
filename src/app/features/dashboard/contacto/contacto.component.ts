import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertService } from '../../../core/services/alert.service';
import * as V from '../../../core/utils/validators';

interface DatoContacto {
  titulo: string;
  valor: string;
  icon: string;
  /** Acción al pulsar la tarjeta (null = solo informativa) */
  enlace: string | null;
  externo?: boolean;
}

/** Correo al que llegan los mensajes del formulario. */
const CORREO_CONTACTO = 'alejoreyvm@gmail.com';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './contacto.component.html',
  styleUrl: './contacto.component.css'
})
export class ContactComponent implements AfterViewInit, OnDestroy {
  @ViewChild('raiz') raiz!: ElementRef<HTMLElement>;

  readonly datos: DatoContacto[] = [
    { titulo: 'Ubicación', valor: 'Bogotá D.C., Colombia', icon: 'fas fa-building', enlace: 'https://www.google.com/maps/search/?api=1&query=Bogot%C3%A1%2C%20Colombia', externo: true },
    { titulo: 'Correo electrónico', valor: CORREO_CONTACTO, icon: 'fas fa-envelope', enlace: `mailto:${CORREO_CONTACTO}` },
    { titulo: 'Teléfono', valor: '+57 314 282 2521', icon: 'fas fa-phone', enlace: 'tel:+573142822521' },
    { titulo: 'Horario de atención', valor: 'Lun - Vie: 8:00 am - 6:00 pm', icon: 'far fa-clock', enlace: null }
  ];

  // TODO: reemplazar '#' por las URLs reales de las redes de ParkeoX
  readonly redes = [
    { nombre: 'YouTube', icon: 'fab fa-youtube', url: '#', clase: 'yt' },
    { nombre: 'LinkedIn', icon: 'fab fa-linkedin-in', url: '#', clase: 'in' },
    { nombre: 'GitHub', icon: 'fab fa-github', url: '#', clase: 'gh' },
    { nombre: 'X', icon: 'fab fa-x-twitter', url: '#', clase: 'x' }
  ];

  readonly servicios = [
    'Sistema de gestión de parqueadero',
    'Licencias y planes',
    'Soporte técnico',
    'Desarrollo a medida',
    'Otro'
  ];

  nombre = '';
  correo = '';
  servicio = '';
  mensaje = '';
  error = '';
  enviando = false;

  private observer?: IntersectionObserver;

  constructor(private alertas: AlertService) {}

  ngAfterViewInit(): void {
    const elementos = this.raiz.nativeElement.querySelectorAll<HTMLElement>('.reveal');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
    }, { threshold: 0.15 });
    elementos.forEach(el => this.observer?.observe(el));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  /**
   * No hay endpoint de contacto en el backend: se abre el cliente de correo
   * del usuario con el mensaje ya redactado.
   */
  enviar(): void {
    if (this.enviando) return;

    this.error = V.primero(
      V.nombre(this.nombre, 'Tu nombre'),
      V.email(this.correo, 'Tu correo'),
      this.servicio ? null : 'Selecciona el servicio que te interesa.',
      V.longitud(this.mensaje, 'El mensaje', 10, 2000)
    ) ?? '';
    if (this.error) return;

    this.enviando = true;
    const asunto = `[ParkeoX] ${this.servicio} — ${this.nombre.trim()}`;
    const cuerpo = `${this.mensaje.trim()}\n\n—\nNombre: ${this.nombre.trim()}\nCorreo: ${this.correo.trim()}\nServicio: ${this.servicio}`;
    window.location.href = `mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;

    setTimeout(() => {
      this.enviando = false;
      this.alertas.exito('¡Listo!', 'Abrimos tu aplicación de correo con el mensaje preparado. Solo tienes que enviarlo.');
      this.nombre = this.correo = this.servicio = this.mensaje = '';
    }, 700);
  }
}
