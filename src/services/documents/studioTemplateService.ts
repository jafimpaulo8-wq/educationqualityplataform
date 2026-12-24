import { StudioTemplate, StudioTemplateVersion, StudioDocumentSnapshot } from '../../types/studio';
import { DEFAULT_STUDIO_TEMPLATES } from '../../data/defaultStudioTemplates';
import { computeDocumentSha256 } from '../../document-studio/studioEngine';

const STUDIO_STORAGE_KEY = 'siverc_studio_templates';
const ISSUED_DOCS_STORAGE_PREFIX = 'sigar_issued_documents_';

export interface IssuedDocumentRecord {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  templateId: string;
  templateName: string;
  templateVersion: string;
  category: StudioTemplate['category'];
  format: StudioTemplate['format'];
  docNumber: string;
  issuedAt: string;
  issuedBy: string;
  integrityHashSha256: string;
  /** Frozen rendered snapshot — immune to future template edits. */
  snapshot: StudioDocumentSnapshot;
  resolvedVariables: Record<string, string>;
  status: 'emitido' | 'revogado';
  persistenceMode: 'local_only' | 'firestore_synced';
}

function buildSnapshot(template: StudioTemplate): StudioDocumentSnapshot {
  return {
    version: template.version,
    name: template.name,
    format: template.format,
    elementsCount: (template.frenteElements?.length || 0) + (template.versoElements?.length || 0),
    frenteElements: JSON.parse(JSON.stringify(template.frenteElements || [])),
    versoElements: JSON.parse(JSON.stringify(template.versoElements || [])),
    backgroundFrente: JSON.parse(JSON.stringify(template.backgroundFrente)),
    backgroundVerso: JSON.parse(JSON.stringify(template.backgroundVerso))
  };
}

/**
 * Forks a read-only global SIGAR PRO template into an isolated institution-owned copy.
 */
export function forkSystemTemplateForInstitution(
  template: StudioTemplate,
  institutionId: string,
  author: string
): StudioTemplate {
  if (!institutionId) {
    throw new Error('Identificação da instituição obrigatória para duplicar modelo.');
  }
  const nowStr = new Date().toISOString().split('T')[0];
  const snapshot = buildSnapshot(template);
  return {
    ...JSON.parse(JSON.stringify(template)),
    id: `tpl-studio-${institutionId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    institutionId,
    isSystemDefault: false,
    origin: 'institution',
    sourceTemplateId: template.id,
    version: 'v1.0',
    author,
    createdAt: nowStr,
    updatedAt: nowStr,
    versionHistory: [
      {
        version: 'v1.0',
        savedAt: nowStr,
        savedBy: author,
        changeNotes: `Cópia isolada criada a partir do modelo SIGAR PRO "${template.name}".`,
        format: template.format,
        frenteElements: snapshot.frenteElements,
        versoElements: snapshot.versoElements,
        backgroundFrente: snapshot.backgroundFrente,
        backgroundVerso: snapshot.backgroundVerso,
        documentoAtual: snapshot
      }
    ]
  };
}

/**
 * Appends an immutable version snapshot without ever deleting prior versions.
 */
export function appendTemplateVersion(
  existing: StudioTemplate,
  updated: StudioTemplate,
  savedBy: string,
  changeNotes: string,
  forcedVersion?: string
): StudioTemplate {
  const nowStr = new Date().toISOString().split('T')[0];
  const prevSnapshot = buildSnapshot(existing);
  const nextSnapshot = buildSnapshot(updated);

  let nextVersion = forcedVersion;
  if (!nextVersion) {
    const match = existing.version.match(/v?(\d+)(?:\.(\d+))?/);
    if (match) {
      const major = parseInt(match[1] || '1', 10);
      const minor = parseInt(match[2] || '0', 10) + 1;
      nextVersion = `v${major}.${minor}`;
    } else {
      nextVersion = `${existing.version}.1`;
    }
  }

  const versionEntry: StudioTemplateVersion = {
    version: existing.version,
    savedAt: existing.updatedAt || nowStr,
    savedBy: existing.author || savedBy,
    changeNotes: changeNotes || 'Atualização do modelo gráfico.',
    format: existing.format,
    frenteElements: prevSnapshot.frenteElements,
    versoElements: prevSnapshot.versoElements,
    backgroundFrente: prevSnapshot.backgroundFrente,
    backgroundVerso: prevSnapshot.backgroundVerso,
    documentoAnterior: prevSnapshot,
    documentoAtual: nextSnapshot
  };

  return {
    ...updated,
    version: nextVersion,
    updatedAt: nowStr,
    author: savedBy,
    versionHistory: [versionEntry, ...(existing.versionHistory || [])]
  };
}

const STUDIO_STORAGE_PREFIX = 'sigar_studio_templates_';
const STUDIO_LEGACY_BACKUP_KEY = 'siverc_studio_templates_legacy_backup_v1';

export function getSystemStudioTemplates(): StudioTemplate[] {
  return DEFAULT_STUDIO_TEMPLATES.map(t => ({
    ...t,
    institutionId: null,
    origin: 'system' as const,
    isSystemDefault: true
  }));
}

/**
 * Safely migrates any legacy institution-owned templates from `siverc_studio_templates`
 * without deleting or overwriting legitimate templates. Creates a one-time read-only backup.
 */
function readLegacyTemplatesForInstitution(institutionId: string): StudioTemplate[] {
  try {
    const rawLegacy = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!rawLegacy) return [];

    // Preserve one-time reversible backup of legacy cache before scoping
    if (!localStorage.getItem(STUDIO_LEGACY_BACKUP_KEY)) {
      localStorage.setItem(STUDIO_LEGACY_BACKUP_KEY, rawLegacy);
    }

    const parsed = JSON.parse(rawLegacy);
    if (!Array.isArray(parsed)) return [];
    const defaultIds = new Set(DEFAULT_STUDIO_TEMPLATES.map(d => d.id));

    return (parsed as StudioTemplate[]).filter(t => {
      if (!t || typeof t !== 'object') return false;
      // Ignore unmodified copies of built-in system defaults stored under legacy cache
      if (t.isSystemDefault && defaultIds.has(t.id)) return false;
      if (!t.institutionId) return false;
      return t.institutionId === institutionId;
    });
  } catch {
    return [];
  }
}

export function loadStudioTemplatesScoped(institutionId: string | null | undefined): StudioTemplate[] {
  const systemDefaults = getSystemStudioTemplates();
  if (!institutionId) return systemDefaults;

  try {
    const scopedKey = `${STUDIO_STORAGE_PREFIX}${institutionId}`;
    const rawScoped = localStorage.getItem(scopedKey);
    const scopedTemplates: StudioTemplate[] = rawScoped
      ? (JSON.parse(rawScoped) as StudioTemplate[]).filter(
          t => t && !t.isSystemDefault && t.origin !== 'system' && t.institutionId === institutionId
        )
      : [];

    // Merge any non-migrated legacy templates belonging strictly to this institution
    const legacyTemplates = readLegacyTemplatesForInstitution(institutionId);
    const existingIds = new Set(scopedTemplates.map(t => t.id));
    const mergedInstTemplates = [
      ...scopedTemplates,
      ...legacyTemplates.filter(lt => !existingIds.has(lt.id))
    ];

    if (legacyTemplates.length > 0 && !rawScoped && mergedInstTemplates.length > 0) {
      localStorage.setItem(scopedKey, JSON.stringify(mergedInstTemplates));
    }

    return [...mergedInstTemplates, ...systemDefaults];
  } catch {
    return systemDefaults;
  }
}

export function saveStudioTemplatesForInstitution(
  institutionId: string,
  templates: StudioTemplate[]
): void {
  if (!institutionId) return;
  try {
    const scopedOnly = templates.filter(
      t => !t.isSystemDefault && t.origin !== 'system' && t.institutionId === institutionId
    );
    localStorage.setItem(`${STUDIO_STORAGE_PREFIX}${institutionId}`, JSON.stringify(scopedOnly));
  } catch (err) {
    console.warn('Falha ao persistir modelos de Studio isolados por instituição:', err);
  }
}

export function loadIssuedDocumentsByInstitution(institutionId: string): IssuedDocumentRecord[] {
  if (!institutionId) return [];
  try {
    const raw = localStorage.getItem(`${ISSUED_DOCS_STORAGE_PREFIX}${institutionId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IssuedDocumentRecord[];
    return Array.isArray(parsed) ? parsed.filter(d => d.institutionId === institutionId) : [];
  } catch {
    return [];
  }
}

export async function recordIssuedDocumentSnapshot(params: {
  template: StudioTemplate;
  institutionId: string;
  studentId: string;
  studentName: string;
  docNumber: string;
  issuedBy: string;
  resolvedVariables: Record<string, string>;
}): Promise<IssuedDocumentRecord> {
  if (!params.institutionId || !params.studentId) {
    throw new Error('Instituição e formando são obrigatórios para registar emissão.');
  }

  const issuedAt = new Date().toISOString();
  const snapshot = buildSnapshot(params.template);
  const canonicalPayload = JSON.stringify({
    institutionId: params.institutionId,
    studentId: params.studentId,
    templateId: params.template.id,
    templateVersion: params.template.version,
    docNumber: params.docNumber,
    issuedAt,
    resolvedVariables: params.resolvedVariables
  });

  const integrityHashSha256 = await computeDocumentSha256(canonicalPayload);

  const record: IssuedDocumentRecord = {
    id: `idoc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    institutionId: params.institutionId,
    studentId: params.studentId,
    studentName: params.studentName,
    templateId: params.template.id,
    templateName: params.template.name,
    templateVersion: params.template.version,
    category: params.template.category,
    format: params.template.format,
    docNumber: params.docNumber,
    issuedAt,
    issuedBy: params.issuedBy,
    integrityHashSha256,
    snapshot,
    resolvedVariables: { ...params.resolvedVariables },
    status: 'emitido',
    persistenceMode: 'local_only'
  };

  const existing = loadIssuedDocumentsByInstitution(params.institutionId);
  localStorage.setItem(
    `${ISSUED_DOCS_STORAGE_PREFIX}${params.institutionId}`,
    JSON.stringify([record, ...existing])
  );

  return record;
}
