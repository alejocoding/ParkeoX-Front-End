import { Injectable } from '@angular/core';

export interface SeccionPdf {
  titulo?: string;
  columnas: string[];
  filas: (string | number)[][];
  /** Fila de totales opcional al final de la tabla. */
  pie?: (string | number)[];
}

export interface ResumenPdf {
  etiqueta: string;
  valor: string;
}

export interface OpcionesPdf {
  titulo: string;
  empresa: string;
  subtitulo?: string;
  generadoPor?: string;
  resumen?: ResumenPdf[];
  secciones: SeccionPdf[];
  /** Líneas de firma al final (ej. arqueo de caja). */
  firmas?: string[];
  archivo: string;
}

@Injectable({ providedIn: 'root' })
export class PdfService {

  private readonly MORADO: [number, number, number] = [109, 40, 217];

  /** jsPDF se carga bajo demanda para no inflar el bundle inicial. */
  async generar(op: OpcionesPdf): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const ancho = doc.internal.pageSize.getWidth();

    // Encabezado
    doc.setFillColor(...this.MORADO);
    doc.rect(0, 0, ancho, 70, 'F');
    doc.setTextColor(255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('PARKEOX', 40, 32);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(op.titulo, 40, 52);
    doc.setFontSize(9);
    doc.text(op.empresa, ancho - 40, 32, { align: 'right' });
    doc.text(`Generado: ${new Date().toLocaleString('es-CO')}`, ancho - 40, 48, { align: 'right' });

    let y = 95;
    doc.setTextColor(60);
    doc.setFontSize(10);
    if (op.subtitulo) {
      doc.text(op.subtitulo, 40, y);
      y += 16;
    }
    if (op.generadoPor) {
      doc.text(`Responsable: ${op.generadoPor}`, 40, y);
      y += 16;
    }

    // Resumen en tarjetas
    if (op.resumen?.length) {
      y += 6;
      const porFila = Math.min(op.resumen.length, 4);
      const w = (ancho - 80 - (porFila - 1) * 10) / porFila;
      op.resumen.forEach((r, i) => {
        const col = i % porFila;
        const fila = Math.floor(i / porFila);
        const x = 40 + col * (w + 10);
        const yy = y + fila * 52;
        doc.setFillColor(245, 243, 255);
        doc.roundedRect(x, yy, w, 44, 6, 6, 'F');
        doc.setTextColor(110);
        doc.setFontSize(8);
        doc.text(r.etiqueta.toUpperCase(), x + 10, yy + 16);
        doc.setTextColor(40);
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text(r.valor, x + 10, yy + 34);
        doc.setFont('helvetica', 'normal');
      });
      y += Math.ceil(op.resumen.length / porFila) * 52 + 8;
    }

    // Tablas
    op.secciones.forEach(sec => {
      if (sec.titulo) {
        if (y > 740) { doc.addPage(); y = 50; }
        doc.setTextColor(...this.MORADO);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text(sec.titulo, 40, y + 8);
        doc.setFont('helvetica', 'normal');
        y += 14;
      }
      const vacio: any[] = [[{
        content: 'Sin registros en el periodo',
        colSpan: sec.columnas.length,
        styles: { halign: 'center', textColor: 130 }
      }]];
      autoTable(doc, {
        startY: y + 4,
        head: [sec.columnas],
        body: sec.filas.length ? sec.filas : vacio,
        foot: sec.pie ? [sec.pie] : undefined,
        theme: 'striped',
        headStyles: { fillColor: this.MORADO, fontSize: 9 },
        footStyles: { fillColor: [237, 233, 254], textColor: 40, fontStyle: 'bold', fontSize: 9 },
        styles: { fontSize: 8.5, cellPadding: 4 },
        margin: { left: 40, right: 40 }
      });
      y = ((doc as any).lastAutoTable?.finalY ?? y) + 22;
    });

    // Firmas
    if (op.firmas?.length) {
      if (y > 700) { doc.addPage(); y = 60; }
      y += 40;
      const w = (ancho - 80) / op.firmas.length;
      doc.setTextColor(60);
      doc.setFontSize(9);
      op.firmas.forEach((f, i) => {
        const x = 40 + i * w;
        doc.line(x + 10, y, x + w - 20, y);
        doc.text(f, x + 10, y + 14);
      });
    }

    // Pie de página con numeración
    const paginas = doc.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`Página ${i} de ${paginas}`, ancho / 2, doc.internal.pageSize.getHeight() - 20, { align: 'center' });
    }

    doc.save(op.archivo);
  }
}
