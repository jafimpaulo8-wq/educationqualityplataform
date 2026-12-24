import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { StudioTemplate, StudioElement, DocumentBackground, DocumentFormat } from '../types/studio';
import { DocumentVariableContext, replaceDynamicVariables } from './documentVariables';

export function getPageDimensionsMm(format: DocumentFormat): { widthMm: number; heightMm: number; orientation: 'p' | 'l' } {
  if (format === 'A4_Vertical') {
    return { widthMm: 210, heightMm: 297, orientation: 'p' };
  }
  if (format === 'Carteirinha') {
    // Matches StudioCanvas vertical CR-80 ID card layout (54mm x 85mm)
    return { widthMm: 54, heightMm: 85, orientation: 'p' };
  }
  return { widthMm: 297, heightMm: 210, orientation: 'l' };
}

/**
 * Pure helper to deduplicate elements rendered on a given page side,
 * preventing duplicate rendering when `side === 'ambos'` appears in both lists.
 */
export function selectUniquePageElements(
  side: 'frente' | 'verso',
  frenteElements: StudioElement[],
  versoElements: StudioElement[]
): StudioElement[] {
  const seenIds = new Set<string>();
  const combined =
    side === 'frente'
      ? (frenteElements || []).filter(el => el.side === 'frente' || el.side === 'ambos')
      : [
          ...(versoElements || []).filter(el => el.side === 'verso' || el.side === 'ambos'),
          ...(frenteElements || []).filter(el => el.side === 'ambos')
        ];

  const unique: StudioElement[] = [];
  for (const el of combined) {
    if (el.hidden) continue;
    if (el.id && seenIds.has(el.id)) continue;
    if (el.id) seenIds.add(el.id);
    unique.push(el);
  }
  return unique.sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
}

function hexToRgb(hex?: string): [number, number, number] {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return [15, 23, 42];
  let clean = hex.slice(1);
  if (clean.length === 3) {
    clean = clean.split('').map(c => c + c).join('');
  }
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

interface NormalizedPdfImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

/**
 * Converts data URLs (including image/webp) into PNG/JPEG compatible with jsPDF,
 * preserving natural pixel dimensions for contain/cover/fill placement.
 */
async function normalizeImageForPdf(dataUrl: string): Promise<NormalizedPdfImage | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;

  const isWebp = /^data:image\/webp/i.test(dataUrl);
  const isPng = /^data:image\/png/i.test(dataUrl);
  const targetFormat: 'PNG' | 'JPEG' = isWebp || isPng ? 'PNG' : 'JPEG';

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return isWebp ? null : { dataUrl, format: targetFormat, width: 1, height: 1 };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 1;
      const h = img.naturalHeight || 1;
      if (!isWebp) {
        resolve({ dataUrl, format: targetFormat, width: w, height: h });
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({ dataUrl: canvas.toDataURL('image/png'), format: 'PNG', width: w, height: h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function computeImagePlacementMm(
  imgWidth: number,
  imgHeight: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fit: 'contain' | 'cover' | 'fill' = 'fill'
): { x: number; y: number; w: number; h: number } {
  if (fit === 'fill' || imgWidth <= 0 || imgHeight <= 0) {
    return { x: boxX, y: boxY, w: boxW, h: boxH };
  }
  const imgRatio = imgWidth / imgHeight;
  const boxRatio = boxW / boxH;
  if (fit === 'contain') {
    if (imgRatio > boxRatio) {
      const h = boxW / imgRatio;
      return { x: boxX, y: boxY + (boxH - h) / 2, w: boxW, h };
    }
    const w = boxH * imgRatio;
    return { x: boxX + (boxW - w) / 2, y: boxY, w, h: boxH };
  }
  // cover
  if (imgRatio > boxRatio) {
    const w = boxH * imgRatio;
    return { x: boxX - (w - boxW) / 2, y: boxY, w, h: boxH };
  }
  const h = boxW / imgRatio;
  return { x: boxX, y: boxY - (h - boxH) / 2, w: boxW, h };
}

async function applyImageWithOpacity(
  pdf: jsPDF,
  img: NormalizedPdfImage,
  placement: { x: number; y: number; w: number; h: number },
  opacity: number
) {
  const clamped = Math.max(0, Math.min(1, opacity));
  const anyPdf = pdf as any;
  if (clamped < 1 && typeof anyPdf.GState === 'function' && typeof anyPdf.setGState === 'function') {
    anyPdf.saveGraphicsState();
    anyPdf.setGState(new anyPdf.GState({ opacity: clamped }));
    pdf.addImage(img.dataUrl, img.format, placement.x, placement.y, placement.w, placement.h, undefined, 'FAST');
    anyPdf.restoreGraphicsState();
  } else {
    pdf.addImage(img.dataUrl, img.format, placement.x, placement.y, placement.w, placement.h, undefined, 'FAST');
  }
}

async function renderPageElements(
  pdf: jsPDF,
  ordered: StudioElement[],
  background: DocumentBackground,
  format: DocumentFormat,
  context: DocumentVariableContext,
  integrityHash?: string,
  isDraftPreview?: boolean
) {
  const { widthMm, heightMm } = getPageDimensionsMm(format);

  // Base background color
  const [br, bg, bb] = hexToRgb(background?.color || '#ffffff');
  pdf.setFillColor(br, bg, bb);
  pdf.rect(0, 0, widthMm, heightMm, 'F');

  // Imported letterhead / background image with fit, opacity and WEBP conversion
  if (background?.imageUrl && background.imageUrl.startsWith('data:image/')) {
    const normalized = await normalizeImageForPdf(background.imageUrl);
    if (normalized) {
      try {
        const placement = computeImagePlacementMm(
          normalized.width,
          normalized.height,
          0,
          0,
          widthMm,
          heightMm,
          background.imageFit || 'fill'
        );
        await applyImageWithOpacity(pdf, normalized, placement, background.imageOpacity ?? 1);
      } catch (err) {
        console.warn('Falha ao incorporar papel timbrado no PDF:', err);
      }
    }
  }

  // Border
  if (background?.borderStyle && background.borderStyle !== 'nenhuma') {
    const [bdr, bdg, bdb] = hexToRgb(background.borderColor || '#b45309');
    pdf.setDrawColor(bdr, bdg, bdb);
    pdf.setLineWidth(Math.max(0.4, (background.borderWidth || 2) * 0.25));
    pdf.rect(3, 3, widthMm - 6, heightMm - 6);
    if (background.borderStyle === 'dupla_institucional' || background.borderStyle === 'classica_dourada') {
      pdf.setLineWidth(0.3);
      pdf.rect(5.5, 5.5, widthMm - 11, heightMm - 11);
    }
  }

  for (const el of ordered) {
    const xMm = (el.x / 100) * widthMm;
    const yMm = (el.y / 100) * heightMm;
    const wMm = (el.width / 100) * widthMm;
    const hMm = (el.height / 100) * heightMm;

    if (el.type === 'linha') {
      const [lr, lg, lb] = hexToRgb(el.borderColor || el.color || '#334155');
      pdf.setDrawColor(lr, lg, lb);
      pdf.setLineWidth(Math.max(0.2, (el.borderWidth || 1) * 0.25));
      if (el.lineOrientation === 'vertical') {
        pdf.line(xMm, yMm, xMm, yMm + hMm);
      } else {
        pdf.line(xMm, yMm, xMm + wMm, yMm);
      }
      continue;
    }

    if (el.type === 'forma') {
      if (el.backgroundColor) {
        const [fr, fg, fb] = hexToRgb(el.backgroundColor);
        pdf.setFillColor(fr, fg, fb);
      }
      if (el.borderColor && (el.borderWidth || 0) > 0) {
        const [sr, sg, sb] = hexToRgb(el.borderColor);
        pdf.setDrawColor(sr, sg, sb);
        pdf.setLineWidth(el.borderWidth! * 0.25);
        pdf.rect(xMm, yMm, wMm, hMm, el.backgroundColor ? 'FD' : 'S');
      } else if (el.backgroundColor) {
        pdf.rect(xMm, yMm, wMm, hMm, 'F');
      }
      continue;
    }

    if ((el.type === 'imagem' || el.type === 'logotipo' || el.type === 'fotografia') && el.imageUrl?.startsWith('data:image/')) {
      const normalized = await normalizeImageForPdf(el.imageUrl);
      if (normalized) {
        try {
          const placement = computeImagePlacementMm(
            normalized.width,
            normalized.height,
            xMm,
            yMm,
            wMm,
            hMm,
            el.imageFit || 'contain'
          );
          await applyImageWithOpacity(pdf, normalized, placement, el.opacity ?? 1);
        } catch (err) {
          console.warn('Erro ao incorporar imagem no PDF:', err);
        }
      }
      continue;
    }

    if (el.type === 'qrcode') {
      const qrText =
        replaceDynamicVariables(el.qrCodeUrl || '{{qr_code}}', { ...context, stripMissingTokens: true }) ||
        context.docNumber ||
        integrityHash ||
        '';
      if (qrText) {
        try {
          const qrDataUrl = await QRCode.toDataURL(qrText, { margin: 1, width: 256 });
          const size = Math.min(wMm, hMm);
          pdf.addImage(qrDataUrl, 'PNG', xMm, yMm, size, size);
        } catch (err) {
          console.warn('Erro ao gerar QR Code no PDF:', err);
        }
      }
      continue;
    }

    if (el.type === 'assinatura') {
      const [sr, sg, sb] = hexToRgb('#334155');
      pdf.setDrawColor(sr, sg, sb);
      pdf.setLineWidth(0.3);
      pdf.line(xMm, yMm + hMm * 0.65, xMm + wMm, yMm + hMm * 0.65);
      pdf.setFontSize(format === 'Carteirinha' ? 5.5 : 8);
      pdf.setTextColor(sr, sg, sb);
      const label = replaceDynamicVariables(el.signerName || el.signerRole || '', {
        ...context,
        stripMissingTokens: true
      });
      if (label) {
        pdf.text(label, xMm + wMm / 2, yMm + hMm * 0.85, { align: 'center', maxWidth: wMm });
      }
      continue;
    }

    if (el.type === 'carimbo') {
      const [cr, cg, cb] = hexToRgb(el.stampColor || '#059669');
      pdf.setDrawColor(cr, cg, cb);
      pdf.setLineWidth(0.5);
      const radius = Math.min(wMm, hMm) / 2;
      pdf.circle(xMm + radius, yMm + radius, radius, 'S');
      pdf.setTextColor(cr, cg, cb);
      pdf.setFontSize(format === 'Carteirinha' ? 4.5 : 6.5);
      pdf.text(el.stampCenterText || 'OFICIAL', xMm + radius, yMm + radius + 1, { align: 'center' });
      continue;
    }

    const rawText = el.variableKey
      ? `${el.prefix || ''}${el.variableKey}${el.suffix || ''}`
      : el.content || '';
    const resolved = replaceDynamicVariables(rawText, {
      ...context,
      stripMissingTokens: true
    });

    if (resolved) {
      const [tr, tg, tb] = hexToRgb(el.color || '#0f172a');
      pdf.setTextColor(tr, tg, tb);
      const scalePt = format === 'Carteirinha' ? 0.45 : 0.72;
      const ptSize = Math.max(4.5, Math.round((el.fontSize || 14) * scalePt));
      pdf.setFontSize(ptSize);
      const align = el.textAlign === 'justify' ? 'left' : (el.textAlign || 'left');
      const anchorX = align === 'center' ? xMm + wMm / 2 : align === 'right' ? xMm + wMm : xMm;
      pdf.text(resolved, anchorX, yMm + ptSize * 0.35, {
        align,
        maxWidth: Math.max(8, wMm)
      });
    }
  }

  if (isDraftPreview) {
    pdf.setFontSize(format === 'Carteirinha' ? 6 : 11);
    pdf.setTextColor(220, 38, 38);
    pdf.text('RASCUNHO — NÃO OFICIAL', widthMm / 2, format === 'Carteirinha' ? 6 : 10, { align: 'center' });
  }

  if (integrityHash) {
    pdf.setFontSize(format === 'Carteirinha' ? 3.8 : 5.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`SHA-256 (local): ${integrityHash}`, 4, heightMm - 2);
  }
}

export async function exportStudioTemplateToPdf(params: {
  template: StudioTemplate;
  context: DocumentVariableContext;
  fileName?: string;
  integrityHash?: string;
  isDraftPreview?: boolean;
}): Promise<void> {
  const { template, context, integrityHash, isDraftPreview } = params;
  const { widthMm, heightMm, orientation } = getPageDimensionsMm(template.format);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [widthMm, heightMm]
  });

  const frenteElements = selectUniquePageElements(
    'frente',
    template.frenteElements || [],
    template.versoElements || []
  );
  await renderPageElements(
    pdf,
    frenteElements,
    template.backgroundFrente,
    template.format,
    context,
    integrityHash,
    isDraftPreview
  );

  if (template.hasBackSide) {
    pdf.addPage([widthMm, heightMm], orientation);
    const versoElements = selectUniquePageElements(
      'verso',
      template.frenteElements || [],
      template.versoElements || []
    );
    await renderPageElements(
      pdf,
      versoElements,
      template.backgroundVerso,
      template.format,
      context,
      integrityHash,
      isDraftPreview
    );
  }

  const safeName = (params.fileName || template.name || 'documento_sigar')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .toLowerCase();
  pdf.save(`${safeName}.pdf`);
}
