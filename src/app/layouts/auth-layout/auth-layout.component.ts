import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

interface TextoPanel {
  titulo: string;
  destacado: string;
  descripcion: string;
}

/** Mensaje del panel izquierdo según la pantalla (login, registro, recuperación). */
const TEXTOS: Record<string, TextoPanel> = {
  login: {
    titulo: 'Gestiona tu parqueadero con tecnología',
    destacado: 'inteligente.',
    descripcion: 'Control total, seguridad y análisis en tiempo real.'
  },
  register: {
    titulo: 'Empieza a gestionar tu parqueadero',
    destacado: 'hoy mismo.',
    descripcion: 'Únete a quienes ya optimizan su operación con ParkeoX.'
  },
  'forgot-password': {
    titulo: 'No te preocupes, te ayudamos a',
    destacado: 'recuperar tu cuenta.',
    descripcion: 'Te enviaremos un código a tu correo para restablecer tu contraseña.'
  },
  'verify-code': {
    titulo: 'Revisa tu correo,',
    destacado: 'casi lo logras.',
    descripcion: 'Ingresa el código de verificación que te enviamos.'
  },
  'reset-password': {
    titulo: 'Ya casi terminas, crea tu',
    destacado: 'nueva contraseña.',
    descripcion: 'Elige una contraseña segura para proteger tu cuenta.'
  }
};

/**
 * Shell de las pantallas de acceso: fondo del parqueadero y tarjeta dividida.
 * La izquierda (marca + robot) es común; la derecha es la pantalla enrutada.
 */
@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.css'
})
export class AuthLayoutComponent {
  private router = inject(Router);

  readonly beneficios = [
    { icon: 'fas fa-shield-halved', texto: 'Seguridad Avanzada' },
    { icon: 'fas fa-chart-line', texto: 'Reportes en Tiempo Real' },
    { icon: 'fas fa-bolt', texto: 'Acceso Rápido' }
  ];

  /** Se usa como clave del @for para que el texto se vuelva a animar al cambiar de pantalla. */
  readonly texto = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(() => this.textoActual())
    ),
    { initialValue: this.textoActual() }
  );

  private textoActual(): TextoPanel {
    const seccion = this.router.url.split(/[?#]/)[0].split('/')[1] ?? '';
    return TEXTOS[seccion] ?? TEXTOS['login'];
  }
}
