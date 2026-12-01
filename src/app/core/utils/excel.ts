/**
 * Lectura y generación de archivos Excel (.xlsx) con exceljs.
 * La librería se carga solo cuando se usa (import dinámico), así no pesa en el resto de la app.
 */

/** Tamaño máximo del archivo que se acepta para cargues masivos. */
export const MAX_BYTES_EXCEL = 5 * 1024 * 1024;

export interface FilaExcel {
  /** Número de fila en la hoja (como lo ve el usuario en Excel). */
  fila: number;
  valor: string;
}

async function exceljs() {
  const mod: any = await import('exceljs');
  return mod.default ?? mod;
}

/** Texto de una celda sin importar su tipo (texto enriquecido, número, fórmula, hipervínculo...). */
function textoCelda(cell: any): string {
  const v = cell?.value;
  if (v == null) return '';
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((r: any) => r.text).join('');
    if ('result' in v) return String(v.result ?? '');
    if ('text' in v) return String(v.text ?? '');
  }
  return String(cell.text ?? v);
}

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/**
 * Lee una columna de la primera hoja. Busca el encabezado (cualquiera de `encabezados`) en la fila 1;
 * si no lo encuentra, usa la columna A y trata la fila 1 como datos.
 * Omite filas vacías.
 */
export async function leerColumnaExcel(archivo: File, encabezados: string[]): Promise<FilaExcel[]> {
  if (!/\.xlsx$/i.test(archivo.name)) {
    throw new Error('El archivo debe ser de Excel (.xlsx). Si lo tienes en .xls o .csv, ábrelo en Excel y guárdalo como .xlsx.');
  }
  if (archivo.size > MAX_BYTES_EXCEL) {
    throw new Error('El archivo supera los 5 MB permitidos.');
  }

  const ExcelJS = await exceljs();
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(await archivo.arrayBuffer());
  } catch {
    throw new Error('No se pudo leer el archivo. Verifica que sea un Excel válido y que no esté protegido con contraseña.');
  }

  const hoja = libro.worksheets[0];
  if (!hoja) throw new Error('El archivo no tiene hojas.');

  const buscados = encabezados.map(normalizar);
  let columna = 1;
  let inicio = 1;
  hoja.getRow(1).eachCell((cell: any, col: number) => {
    if (inicio === 1 && buscados.includes(normalizar(textoCelda(cell)))) {
      columna = col;
      inicio = 2;
    }
  });

  const filas: FilaExcel[] = [];
  for (let n = inicio; n <= hoja.rowCount; n++) {
    const valor = textoCelda(hoja.getRow(n).getCell(columna)).trim();
    if (valor) filas.push({ fila: n, valor });
  }
  return filas;
}

/** Descarga una plantilla .xlsx con el encabezado y una hoja de instrucciones. */
export async function descargarPlantillaExcel(nombreArchivo: string, encabezado: string, instrucciones: string[]): Promise<void> {
  const ExcelJS = await exceljs();
  const libro = new ExcelJS.Workbook();

  const hoja = libro.addWorksheet('Datos');
  hoja.columns = [{ header: encabezado, key: 'valor', width: 40 }];
  const titulo = hoja.getRow(1);
  titulo.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6D28D9' } };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];

  const ayuda = libro.addWorksheet('Instrucciones');
  ayuda.getColumn(1).width = 90;
  ayuda.addRow(['Instrucciones']).font = { bold: true, size: 14 };
  instrucciones.forEach(t => ayuda.addRow([t]));

  const buffer = await libro.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
