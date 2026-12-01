import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AlertService } from '../../../core/services/alert.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { CatalogosService, EstadoFila, ResultadoImportacion } from '../../../services/catalogos.service';
import { descargarPlantillaExcel, leerColumnaExcel } from '../../../core/utils/excel';
import { CATALOGOS } from '../../../core/constants/navegacion';
import { crud } from '../../../core/constants/permisos';

interface Campo {
  clave: string;
  etiqueta: string;
  tipo: 'texto' | 'numero' | 'activo';
  min?: number;
  max?: number;
  /** Sufijo al mostrar el valor en la tabla (ej. " meses"). */
  sufijo?: string;
}

interface ConfigCatalogo {
  titulo: string;
  singular: string;
  /** Para la concordancia: "Nueva marca" / "Nuevo tipo..." */
  femenino?: boolean;
  descripcion: string;
  endpoint: string;
  campos: Campo[];
  /** Si se define, el catálogo permite cargue masivo por Excel (el backend expone POST {endpoint}/importar). */
  importacion?: {
    /** Encabezados aceptados para la columna (sin importar mayúsculas ni tildes). */
    encabezados: string[];
    plantilla: string;
    encabezadoPlantilla: string;
  };
}

const NOMBRE: Campo = { clave: 'name', etiqueta: 'Nombre', tipo: 'texto', min: 2, max: 60 };

/** Campos y endpoint de cada catálogo (la clave es la `seccion` de CATALOGOS en navegacion.ts). */
const CONFIG: Record<string, ConfigCatalogo> = {
  'marcas': {
    titulo: 'Marcas', singular: 'marca', femenino: true, endpoint: '/basics/brand',
    descripcion: 'Marcas de vehículos disponibles en la plataforma.',
    campos: [NOMBRE],
    importacion: { encabezados: ['Marca', 'Marcas', 'Nombre'], plantilla: 'plantilla-marcas.xlsx', encabezadoPlantilla: 'Marca' }
  },
  'tipos-vehiculo': {
    titulo: 'Tipos de vehículo', singular: 'tipo de vehículo', endpoint: '/basics/vehicleType',
    descripcion: 'Tipos de vehículo a los que se les asignan tarifas.',
    campos: [NOMBRE]
  },
  'tipos-licencia': {
    titulo: 'Tipos de licencia', singular: 'tipo de licencia', endpoint: '/basics/licensesType',
    descripcion: 'Planes de licencia que se pueden asignar a las empresas.',
    campos: [NOMBRE, { clave: 'monthDuration', etiqueta: 'Duración (meses)', tipo: 'numero', min: 1, max: 120, sufijo: ' meses' }]
  },
  'metodos-pago': {
    titulo: 'Métodos de pago', singular: 'método de pago', endpoint: '/basics/paymentsMethod',
    descripcion: 'Formas de pago aceptadas al cobrar un ticket.',
    campos: [NOMBRE, { clave: 'active', etiqueta: 'Estado', tipo: 'activo' }]
  }
};

/**
 * Pantalla genérica para los catálogos globales. Qué catálogo mostrar viene de `data.catalogo` de la ruta;
 * los botones dependen de los permisos <modulo>.crear / .editar / .eliminar (el backend también los valida).
 */
@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './catalogo.component.html',
  styleUrls: ['../shared/admin-page.css', './catalogo.component.css']
})
export class CatalogoComponent implements OnInit {

  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CatalogosService);
  private readonly alertas = inject(AlertService);
  private readonly permisos = inject(PermisosService);

  config!: ConfigCatalogo;
  private modulo = '';
  icono = 'fas fa-layer-group';

  items: any[] = [];
  busqueda = '';
  cargando = true;
  errorCarga = '';
  procesando = new Set<number>();

  // ---------- Cargue masivo ----------

  /** Resultado de la simulación: se muestra para revisar antes de confirmar. */
  vistaPrevia: ResultadoImportacion | null = null;
  archivoNombre = '';
  leyendo = false;
  importando = false;
  filtroEstado: EstadoFila | '' = '';
  private filasArchivo: { fila: number; nombre: string }[] = [];

  readonly etiquetasEstado: Record<EstadoFila, string> = {
    VALIDA: 'Se cargará',
    CREADA: 'Cargada',
    YA_EXISTE: 'Ya existe',
    REPETIDA_ARCHIVO: 'Repetida en el archivo',
    INVALIDA: 'Inválida'
  };

  get permiteImportar(): boolean { return !!this.config.importacion && this.puedeCrear; }

  contar(estado: EstadoFila): number {
    return this.vistaPrevia?.filas.filter(f => f.estado === estado).length ?? 0;
  }

  get filasVistaPrevia() {
    const filas = this.vistaPrevia?.filas ?? [];
    return this.filtroEstado ? filas.filter(f => f.estado === this.filtroEstado) : filas;
  }

  async descargarPlantilla(): Promise<void> {
    const imp = this.config.importacion!;
    try {
      await descargarPlantillaExcel(imp.plantilla, imp.encabezadoPlantilla, [
        `1. Escribe una ${this.config.singular} por fila en la columna "${imp.encabezadoPlantilla}" de la hoja "Datos", desde la fila 2.`,
        '2. Entre 2 y 60 caracteres: letras, números, espacios y . & \' - /',
        '3. No repitas nombres: "Toyota", "TOYOTA" y " toyota " se consideran la misma.',
        '4. Las que ya existan en el sistema se omiten automáticamente.',
        '5. Máximo 2.000 filas por archivo (5 MB). Guarda el archivo como .xlsx.'
      ]);
    } catch {
      this.alertas.toast('error', 'No se pudo generar la plantilla');
    }
  }

  /** Lee el Excel y pide al backend que valide cada fila (sin guardar todavía). */
  async alElegirArchivo(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo || this.leyendo) return;

    this.leyendo = true;
    this.vistaPrevia = null;
    this.filtroEstado = '';
    try {
      const filas = await leerColumnaExcel(archivo, this.config.importacion!.encabezados);
      if (!filas.length) throw new Error(`No se encontraron ${this.config.titulo.toLowerCase()} en el archivo. Usa la plantilla para ver el formato.`);
      this.filasArchivo = filas.map(f => ({ fila: f.fila, nombre: f.valor }));
      this.archivoNombre = archivo.name;
      this.api.importar(this.config.endpoint, this.filasArchivo, true).subscribe({
        next: (r) => { this.vistaPrevia = r; this.leyendo = false; },
        error: (err) => { this.leyendo = false; this.alertas.error(err, 'No se pudo validar el archivo'); }
      });
    } catch (e: any) {
      this.leyendo = false;
      this.alertas.aviso('No se pudo leer el archivo', e?.message ?? 'Archivo no válido.');
    }
  }

  cancelarImportacion(): void {
    this.vistaPrevia = null;
    this.filasArchivo = [];
    this.archivoNombre = '';
  }

  /** Guarda las filas válidas. El backend vuelve a validar todo (por si algo cambió desde la vista previa). */
  async confirmarImportacion(): Promise<void> {
    const validas = this.contar('VALIDA');
    if (!validas || this.importando) return;
    const omitidas = (this.vistaPrevia?.total ?? 0) - validas;
    const ok = await this.alertas.confirmar({
      titulo: `¿Cargar ${validas} ${validas === 1 ? this.config.singular : this.config.titulo.toLowerCase()}?`,
      html: omitidas ? `Se omitirán <b>${omitidas}</b> fila(s) con problemas.` : 'Todas las filas son válidas.',
      confirmar: 'Cargar'
    });
    if (!ok) return;

    this.importando = true;
    this.api.importar(this.config.endpoint, this.filasArchivo, false).subscribe({
      next: (r) => {
        this.importando = false;
        this.vistaPrevia = null;
        this.filasArchivo = [];
        this.alertas.exito('Cargue completado', `Se cargaron ${r.creadas} de ${r.total} fila(s).`);
        this.cargar();
      },
      error: (err) => {
        this.importando = false;
        this.alertas.error(err, 'No se pudo completar el cargue');
      }
    });
  }

  ngOnInit(): void {
    const seccion = this.route.snapshot.data['catalogo'] as string;
    const def = CATALOGOS.find(c => c.seccion === seccion)!;
    this.config = CONFIG[seccion];
    this.modulo = def.modulo;
    this.icono = def.icon;
    this.cargar();
  }

  get puedeCrear(): boolean { return this.permisos.tiene(crud(this.modulo).crear); }
  get puedeEditar(): boolean { return this.permisos.tiene(crud(this.modulo).editar); }
  get puedeEliminar(): boolean { return this.permisos.tiene(crud(this.modulo).eliminar); }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.api.listar(this.config.endpoint).subscribe({
      next: (data) => {
        this.items = data ?? [];
        this.cargando = false;
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = this.alertas.mensaje(err);
      }
    });
  }

  get filtrados(): any[] {
    const q = this.busqueda.trim().toLowerCase();
    return q ? this.items.filter(i => String(i.name ?? '').toLowerCase().includes(q)) : this.items;
  }

  mostrar(item: any, c: Campo): string {
    const v = item?.[c.clave];
    if (c.tipo === 'activo') return v === false ? 'Inactivo' : 'Activo';
    return v == null || v === '' ? '—' : `${v}${c.sufijo ?? ''}`;
  }

  private formulario(item?: any): string {
    return this.config.campos.map(c => {
      const id = `f-${c.clave}`;
      if (c.tipo === 'activo') {
        return this.alertas.selector(id, `${c.etiqueta} *`, [{ valor: 'true', texto: 'Activo' }, { valor: 'false', texto: 'Inactivo' }], String(item?.[c.clave] ?? true));
      }
      return this.alertas.campo(id, `${c.etiqueta} *`, c.tipo === 'numero'
        ? { tipo: 'number', valor: item?.[c.clave], min: c.min, paso: '1', inputmode: 'numeric' }
        : { valor: item?.[c.clave], maxlength: c.max });
    }).join('');
  }

  private leer(raiz: HTMLElement, actual?: any) {
    const datos: any = {};
    for (const c of this.config.campos) {
      const id = `f-${c.clave}`;
      const v = this.alertas.valor(raiz, id);
      if (c.tipo === 'activo') { datos[c.clave] = v !== 'false'; continue; }
      if (c.tipo === 'numero') {
        const n = Number(v);
        if (!v || !Number.isInteger(n) || n < (c.min ?? 0) || n > (c.max ?? Infinity)) {
          return { error: `${c.etiqueta}: ingresa un número entero entre ${c.min} y ${c.max}.`, campo: id };
        }
        datos[c.clave] = n;
        continue;
      }
      if (v.length < (c.min ?? 1) || v.length > (c.max ?? 255)) {
        return { error: `${c.etiqueta}: debe tener entre ${c.min} y ${c.max} caracteres.`, campo: id };
      }
      datos[c.clave] = v;
    }
    // igual que el backend: sin distinguir mayúsculas, tildes ni espacios extra
    const clave = (t: unknown) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
    const repetido = this.items.some(i => i.id !== actual?.id && clave(i.name) === clave(datos.name));
    if (repetido) return { error: `Ya existe ${this.articulo} ${this.config.singular} con ese nombre.`, campo: 'f-name' };
    return { data: datos };
  }

  private get articulo(): string { return this.config.femenino ? 'una' : 'un'; }

  async crear(): Promise<void> {
    const r = await this.alertas.formulario({
      titulo: `${this.config.femenino ? 'Nueva' : 'Nuevo'} ${this.config.singular}`,
      html: this.formulario(),
      confirmar: 'Crear',
      leer: (raiz) => this.leer(raiz),
      peticion: (d: any) => this.api.crear(this.config.endpoint, d),
      exito: 'Registro creado'
    });
    if (r) this.cargar();
  }

  async editar(item: any): Promise<void> {
    const r = await this.alertas.formulario({
      titulo: `Editar ${this.config.singular}`,
      html: this.formulario(item),
      leer: (raiz) => this.leer(raiz, item),
      peticion: (d: any) => this.api.actualizar(this.config.endpoint, item.id, { ...item, ...d }),
      exito: 'Cambios guardados'
    });
    if (r) this.cargar();
  }

  async eliminar(item: any): Promise<void> {
    if (this.procesando.has(item.id)) return;
    const ok = await this.alertas.confirmar({
      titulo: `¿Eliminar ${this.config.singular}?`,
      html: `Se eliminará <b>${this.alertas.escapar(item.name)}</b>. Si está en uso, el sistema no permitirá eliminarlo.`,
      confirmar: 'Eliminar',
      peligro: true
    });
    if (!ok) return;

    this.procesando.add(item.id);
    this.api.eliminar(this.config.endpoint, item.id).subscribe({
      next: () => {
        this.procesando.delete(item.id);
        this.alertas.exito('Registro eliminado');
        this.cargar();
      },
      error: (err) => {
        this.procesando.delete(item.id);
        this.alertas.error(err, 'No se pudo eliminar');
      }
    });
  }
}
