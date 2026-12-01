import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsuarioService } from '../../../../services/usuario.service';
import { RolesService } from '../../../../services/roles.service';
import { StatusService } from '../../../../services/status.service';
import { AlertService } from '../../../../core/services/alert.service';
import * as V from '../../../../core/utils/validators';

@Component({
  selector: 'app-personal-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './personal-modal.component.html',
  styleUrl: './personal-modal.component.css'
})
export class PersonalModalComponent implements OnInit {

  @Input() companyId: number | null = null;
  @Input() companyName: string = '';
  /** Usuarios ya registrados, para detectar cédulas/correos duplicados antes de enviar. */
  @Input() existentes: any[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() usuarioCreado = new EventEmitter<void>();

  cedula: string = '';
  name: string = '';
  telefono: string = '';
  email: string = '';
  password: string = '';
  roleId: number | null = null;
  guardando: boolean = false;

  roles: any[] = [];
  private activeStatusId: number | null = null;

  constructor(
    private usuarioService: UsuarioService,
    private rolesService: RolesService,
    private statusService: StatusService,
    private alertas: AlertService
  ) {}

  ngOnInit(): void {
    this.rolesService.getRoles().subscribe({
      // SUPERADMIN es un rol de plataforma sin módulo propio todavía:
      // un ADMIN de compañía no puede asignarlo.
      next: (data) => this.roles = (data ?? []).filter((r: any) => r.rol !== 'SUPERADMIN'),
      error: (err) => this.alertas.error(err, 'No se pudieron cargar los roles')
    });

    this.statusService.getStatus().subscribe({
      next: (data) => {
        const activo = (data ?? []).find((s: any) => !(s.status ?? '').toLowerCase().includes('inactiv'));
        this.activeStatusId = activo?.id ?? null;
      },
      error: (err) => this.alertas.error(err, 'No se pudieron cargar los estados')
    });
  }

  get roleLabel(): string {
    return this.roles.find((r) => r.id === this.roleId)?.rol ?? '---';
  }

  private validar(): boolean {
    const email = this.email.trim().toLowerCase();

    const problemas = V.todos(
      V.cedula(this.cedula),
      V.nombre(this.name),
      V.telefono(this.telefono),
      V.email(this.email),
      V.password(this.password),
      this.roleId ? null : 'Selecciona el rol del nuevo integrante.',
      this.existentes.some(u => String(u.cedula) === this.cedula.trim()) ? 'Ya existe un integrante con esa cédula.' : null,
      this.existentes.some(u => u.email?.toLowerCase() === email) ? 'Ya existe un integrante con ese correo.' : null,
      this.companyId ? null : 'No se pudo identificar tu compañía. Vuelve a iniciar sesión.',
      this.activeStatusId ? null : 'No se pudo determinar el estado inicial del usuario. Intenta nuevamente.'
    );

    if (problemas.length) {
      this.alertas.invalido(problemas);
      return false;
    }
    return true;
  }

  guardar(): void {
    if (!this.validar() || this.guardando) return;

    const usuario = {
      cedula: this.cedula.trim(),
      name: this.name.trim(),
      tel: Number(this.telefono.replace(/\D/g, '')),
      email: this.email.trim().toLowerCase(),
      password: this.password,
      role: this.roleId,
      company: this.companyId,
      status: this.activeStatusId
    };

    this.guardando = true;

    this.usuarioService.createUsuario(usuario).subscribe({
      next: () => {
        this.guardando = false;
        this.alertas.exito('¡Usuario creado!', `${usuario.name} fue registrado correctamente`);
        this.usuarioCreado.emit();
        this.closeModal();
      },
      error: (err) => {
        this.guardando = false;
        // el backend responde 500 cuando la cédula o el correo ya existen
        const duplicado = err.status === 500 || err.status === 409;
        this.alertas.error(
          duplicado ? 'No se pudo crear el usuario. Es posible que el correo o la cédula ya estén registrados.' : err,
          'No se pudo crear el usuario'
        );
      }
    });
  }

  closeModal(): void {
    this.close.emit();
  }
}
