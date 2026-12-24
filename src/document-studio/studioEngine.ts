/**
 * Document Studio Engine
 *
 * Canonical Portuguese template interpolation, real SHA-256 integrity hashing
 * (Web Crypto API), and zero-fabrication variable binding.
 */

import { StudioTemplate } from '../types/studio';
import { DEFAULT_STUDIO_TEMPLATES } from '../data/defaultStudioTemplates';
import { normalizeLegacyVariables } from '../utils/documentVariables';

export interface DocumentInterpolationContext {
  studentName?: string;
  studentCode?: string;
  courseName?: string;
  completionDate?: string;
  finalGrade?: string;
  durationHours?: number | string;
  institutionName?: string;
  institutionNuit?: string;
  directorName?: string;
  branchName?: string;
  documentHash?: string;
}

export async function computeDocumentSha256(payload: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(digest));
    return bytes.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('Web Crypto SHA-256 indisponível neste ambiente. A selagem oficial requer servidor seguro.');
}

export class DocumentStudioEngine {
  private static instance: DocumentStudioEngine;

  private constructor() {}

  public static getInstance(): DocumentStudioEngine {
    if (!DocumentStudioEngine.instance) {
      DocumentStudioEngine.instance = new DocumentStudioEngine();
    }
    return DocumentStudioEngine.instance;
  }

  public getSystemTemplates(): StudioTemplate[] {
    return DEFAULT_STUDIO_TEMPLATES.filter(t => t.isSystemDefault || t.institutionId === null);
  }

  public getTemplatesForInstitution(institutionId: string | null | undefined, allTemplates: StudioTemplate[]): StudioTemplate[] {
    if (!institutionId) return [];
    return allTemplates.filter(tpl => tpl.institutionId === null || tpl.isSystemDefault || tpl.institutionId === institutionId);
  }

  public interpolateVariables(text: string, ctx: DocumentInterpolationContext): string {
    if (!text) return '';
    const normalized = normalizeLegacyVariables(text);
    const replacements: Array<[RegExp, string | undefined]> = [
      [/\{\{\s*nome_aluno\s*\}\}/gi, ctx.studentName],
      [/\{\{\s*numero_aluno\s*\}\}/gi, ctx.studentCode],
      [/\{\{\s*curso\s*\}\}/gi, ctx.courseName],
      [/\{\{\s*data_fim\s*\}\}/gi, ctx.completionDate],
      [/\{\{\s*nota_final\s*\}\}/gi, ctx.finalGrade],
      [/\{\{\s*carga_horaria\s*\}\}/gi, ctx.durationHours !== undefined ? String(ctx.durationHours) : undefined],
      [/\{\{\s*instituicao\s*\}\}/gi, ctx.institutionName],
      [/\{\{\s*nuit\s*\}\}/gi, ctx.institutionNuit],
      [/\{\{\s*diretor\s*\}\}/gi, ctx.directorName],
      [/\{\{\s*nome_diretor\s*\}\}/gi, ctx.directorName],
      [/\{\{\s*filial\s*\}\}/gi, ctx.branchName],
      [/\{\{\s*codigo_sivec\s*\}\}/gi, ctx.documentHash]
    ];

    return replacements.reduce((acc, [pattern, value]) => {
      if (value === undefined || value === null || String(value).trim() === '') {
        return acc;
      }
      return acc.replace(pattern, String(value));
    }, normalized);
  }

  public async generateIntegrityHash(params: {
    institutionId: string;
    studentId: string;
    templateId: string;
    templateVersion: string;
    issuedAt: string;
    payloadDigestInput: string;
  }): Promise<string> {
    const raw = [
      params.institutionId,
      params.studentId,
      params.templateId,
      params.templateVersion,
      params.issuedAt,
      params.payloadDigestInput
    ].join('|');
    return computeDocumentSha256(raw);
  }
}

export const documentStudioEngine = DocumentStudioEngine.getInstance();
