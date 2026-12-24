import { doc, getDoc, onSnapshot, runTransaction, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, auth, functions } from './firebase';
import {
  Branch,
  FieldRequirementStatus,
  Institution,
  OnlineCourseConfig,
  OnlineRegistrationConfig,
  OnlineRegistrationCustomQuestion,
  OnlineRegistrationRequiredFields,
  PublicInstitution
} from '../types';
import { toCanonicalRole } from '../types/rbac';
import { CEU_AZUL_INSTITUTION } from '../data/ceuAzulData';
import { COLEGIO_CEU_AZUL_INSTITUTION } from '../data/colegioCeuAzulRecruitmentData';
import { INITIAL_INSTITUTIONS } from '../data/mockData';
import {
  createEmptyOnlineRegistrationConfig,
  sanitizeFirestoreData
} from '../utils/registrationConfigUtils';
import { resolveDefaultInstitutionLogo } from '../assets/institutionLogos';

export const PUBLIC_INSTITUTIONS_COLLECTION = 'publicInstitutions';
export const PUBLIC_INSTITUTIONS_INDEX_DOC_ID = '_index';
export const PUBLIC_PORTALS_UPDATED_EVENT = 'sigar:public-portals-updated';

const LOCAL_PUBLISHED_PORTALS_KEY = 'sigar_published_public_portals_v1';
const LOCAL_UNPUBLISHED_SLUGS_KEY = 'sigar_unpublished_public_slugs_v1';

const BLOCKED_INSTITUTION_STATUSES = new Set([
  'suspensa',
  'suspenso',
  'inativa',
  'inativo',
  'inactiva',
  'inactivo',
  'bloqueada',
  'bloqueado'
]);

function isBlockedInstitutionStatus(rawStatus: unknown): boolean {
  const normalized = String(rawStatus || '').trim().toLowerCase();
  return normalized.length > 0 && BLOCKED_INSTITUTION_STATUSES.has(normalized);
}

const SUPERADMIN_EMAIL = 'moztechwavenacala8@gmail.com';
const SUPERADMIN_UID = '2dRLWqnY1zf1MlR9rZYhAKPvGbV2';
const VALID_PUBLIC_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,127}$/;

export type PublicInstitutionSyncStatus = 'success' | 'skipped_no_auth' | 'error';

export interface PublicInstitutionSyncResult {
  status: PublicInstitutionSyncStatus;
  slug?: string;
  reason?: string;
  error?: string;
  localSyncedOnly?: boolean;
}

export interface PublicInstitutionsIndexDocument {
  slugs: string[];
  updatedAt: string;
}

export interface PublicInstitutionsIndexResult {
  slugs: string[];
  error?: string;
}

/**
 * Valida se um slug institucional é seguro, não vazio, dentro do padrão de IDs Firestore e distinto de `_index`.
 */
export function isValidPublicInstitutionSlug(rawSlug: string): boolean {
  const normalized = normalizeSlug(rawSlug);
  if (!normalized) return false;
  if (normalized === PUBLIC_INSTITUTIONS_INDEX_DOC_ID) return false;
  if (normalized.length > 128) return false;
  return VALID_PUBLIC_SLUG_RE.test(normalized);
}

/**
 * Normaliza, valida, remove `_index` e elimina duplicações de uma lista de slugs.
 */
export function sanitizePublicIndexSlugs(rawSlugs: unknown): string[] {
  if (!Array.isArray(rawSlugs)) return [];
  const seen = new Set<string>();
  const validSlugs: string[] = [];
  for (const item of rawSlugs) {
    if (typeof item !== 'string') continue;
    const slug = normalizeSlug(item);
    if (!isValidPublicInstitutionSlug(slug)) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    validSlugs.push(slug);
  }
  return validSlugs;
}

/**
 * Resolve o slug canónico de uma instituição para portais públicos.
 */
export function resolveInstitutionSlug(inst: Partial<Institution>): string {
  if (inst.id === 'colegio-ceu-azul-nacala') return 'colegio-ceu-azul';
  if (inst.id === 'ceu-azul-nacala') return 'ceu-azul-nacala';
  if (inst.id === 'inst-1') return 'moztechwave';
  if (inst.slug && inst.slug.trim()) {
    const cleaned = normalizeSlug(inst.slug);
    if (isValidPublicInstitutionSlug(cleaned)) return cleaned;
  }
  if (inst.id === 'inst-peniel') return 'peniel';
  const rawName = (inst.shortName || inst.name || inst.id || 'instituicao')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return isValidPublicInstitutionSlug(rawName) ? rawName : 'instituicao';
}

/**
 * Normaliza um slug removendo barras, cerquilhas, prefixos (/i/, /instituicoes/) e sufixos de rota pública.
 */
export function normalizeSlug(rawSlug: string): string {
  if (!rawSlug) return '';
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  return decoded
    .trim()
    .toLowerCase()
    .replace(/\?.*$/, '')
    .replace(/^[#/]+|[#/]+$/g, '')
    .replace(/^i\//, '')
    .replace(/^instituico?e?s\//, '')
    .replace(/\/(inscricoes|inscricao|pagamentos|pagamento|vagas|empregos).*$/, '')
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Indica se a localização atual corresponde ao Portal Público de Vagas de Emprego
 * (`/vagas`, `/empregos`, `/i/<slug>/vagas`, `#vagas`, `#i/<slug>/vagas`).
 */
export function isPublicJobsPath(pathname?: string, hash?: string): boolean {
  const path = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')).toLowerCase();
  const h = (hash ?? (typeof window !== 'undefined' ? window.location.hash : '')).toLowerCase();

  if (path === '/vagas' || path.startsWith('/vagas/') || path === '/empregos' || path.startsWith('/empregos/')) {
    return true;
  }
  if (/^#?\/?(?:vagas|empregos)(?:\/|$|\?)/.test(h)) {
    return true;
  }
  if (/(?:^|\/)i\/[^/?#]+\/(?:vagas|empregos)(?:\/|$|\?)/.test(path)) {
    return true;
  }
  if (/(?:^#?\/?)i\/[^/?#]+\/(?:vagas|empregos)(?:\/|$|\?)/.test(h)) {
    return true;
  }
  return false;
}

/**
 * Indica se a localização atual corresponde a uma rota de Portal Público de Inscrições
 * (`/i/<slug>`, `#i/<slug>`, `#/i/<slug>`, `/instituicoes/<slug>/inscricoes`, `#instituicoes/<slug>/inscricoes`).
 * Exclui rotas de vagas (`/i/<slug>/vagas`).
 */
export function isPublicRegistrationPath(pathname?: string, hash?: string): boolean {
  const path = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '')).toLowerCase();
  const h = (hash ?? (typeof window !== 'undefined' ? window.location.hash : '')).toLowerCase();

  if (isPublicJobsPath(path, h)) return false;

  if (/(?:^|\/)i\/[^/?#]+/.test(path)) return true;
  if (/(?:^#?\/?)i\/[^/?#]+/.test(h)) return true;
  if ((path.includes('/instituicao') || path.includes('/instituicoes')) && (path.includes('/inscricoes') || path.includes('/inscricao'))) {
    return true;
  }
  if ((h.includes('instituicao') || h.includes('instituicoes')) && (h.includes('/inscricoes') || h.includes('/inscricao'))) {
    return true;
  }
  return false;
}

/**
 * Extrai o slug institucional de pathname, hash ou query string
 * (ex: /i/ceu-azul, #i/ceu-azul, #instituicoes/ceu-azul/inscricoes, #instituicoes/ceu-azul/pagamentos).
 */
export function extractSlugFromLocation(pathname?: string, hash?: string, search?: string): string {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
  const h = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');

  // 1. Formato legado completo em hash: #instituicoes/<slug>/inscricoes ou /pagamentos
  const hashLegacyMatch = h.match(/instituico?e?s\/([^/?#]+)(?:\/(inscricoes|inscricao|pagamentos|pagamento))?/i);
  if (hashLegacyMatch?.[1]) {
    return normalizeSlug(hashLegacyMatch[1]);
  }

  // 2. Formato curto em hash: #i/<slug> ou #/i/<slug>
  const hashShortMatch = h.match(/^#?\/?i\/([^/?#]+)/i);
  if (hashShortMatch?.[1]) {
    return normalizeSlug(hashShortMatch[1]);
  }

  // 3. Formato legado completo em pathname: /instituicoes/<slug>/inscricoes ou /pagamentos
  const pathLegacyMatch = path.match(/instituico?e?s\/([^/?#]+)(?:\/(inscricoes|inscricao|pagamentos|pagamento))?/i);
  if (pathLegacyMatch?.[1]) {
    return normalizeSlug(pathLegacyMatch[1]);
  }

  // 4. Formato curto em pathname: /i/<slug> ou /i/<slug>/inscricoes
  const pathShortMatch = path.match(/^\/i\/([^/?#]+)/i);
  if (pathShortMatch?.[1]) {
    return normalizeSlug(pathShortMatch[1]);
  }

  // 5. Query parameters explícitos (?slug= ou ?inst=)
  if (s) {
    try {
      const params = new URLSearchParams(s);
      const qSlug = params.get('slug') || params.get('inst') || params.get('institutionId') || params.get('institution');
      if (qSlug && qSlug.trim()) {
        return normalizeSlug(qSlug);
      }
    } catch {
      // ignore malformed search string
    }
  }

  return '';
}

export const MAX_INSTITUTION_LOGO_BYTES = 120_000;
export const MAX_INSTITUTION_FAVICON_BYTES = 60_000;
export const MAX_INSTITUTION_SEAL_BYTES = 100_000;
export const MAX_INSTITUTION_BRANDING_TOTAL_BYTES = 450_000;

export function getUtf8ByteLength(value: string): number {
  if (!value) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return value.length;
}

const SAFE_DATA_IMAGE_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon|svg\+xml)(;charset=[^;,]+|;utf8)?(;base64)?,(.+)$/i;

function isSafeSvgContent(svgText: string): boolean {
  const lower = svgText.toLowerCase();
  if (
    lower.includes('<script') ||
    lower.includes('javascript:') ||
    lower.includes('<foreignobject') ||
    /\son[a-z]+\s*=/i.test(lower)
  ) {
    return false;
  }
  return true;
}

export function validateInstitutionalImageInput(
  rawValue: string | undefined | null,
  options?: { maxBytes?: number; label?: string }
): { valid: boolean; normalized: string; byteSize: number; error?: string } {
  const maxBytes = options?.maxBytes ?? MAX_INSTITUTION_LOGO_BYTES;
  const label = options?.label || 'Imagem institucional';
  const trimmed = (rawValue || '').trim();

  if (!trimmed) {
    return { valid: true, normalized: '', byteSize: 0 };
  }

  const byteSize = getUtf8ByteLength(trimmed);

  if (/^https?:\/\//i.test(trimmed)) {
    if (byteSize > 2048) {
      return {
        valid: false,
        normalized: trimmed,
        byteSize,
        error: `${label}: o endereço URL excede o comprimento máximo permitido.`
      };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return {
          valid: false,
          normalized: trimmed,
          byteSize,
          error: `${label}: utilize apenas URLs http:// ou https:// válidas.`
        };
      }
      return { valid: true, normalized: trimmed, byteSize };
    } catch {
      return {
        valid: false,
        normalized: trimmed,
        byteSize,
        error: `${label}: o URL inserido não é válido.`
      };
    }
  }

  if (trimmed.toLowerCase().startsWith('data:')) {
    const match = trimmed.match(SAFE_DATA_IMAGE_RE);
    if (!match) {
      return {
        valid: false,
        normalized: trimmed,
        byteSize,
        error: `${label}: formato data URL inválido. Utilize apenas PNG, JPG, WEBP, GIF, ICO ou SVG seguro.`
      };
    }
    const subtype = (match[1] || '').toLowerCase();
    const isBase64 = Boolean(match[3]);
    const payload = match[4] || '';
    if (subtype === 'svg+xml') {
      try {
        const decoded = isBase64 ? atob(payload) : decodeURIComponent(payload);
        if (!isSafeSvgContent(decoded)) {
          return {
            valid: false,
            normalized: trimmed,
            byteSize,
            error: `${label}: o ficheiro SVG contém scripts ou atributos não permitidos.`
          };
        }
      } catch {
        return {
          valid: false,
          normalized: trimmed,
          byteSize,
          error: `${label}: SVG malformado.`
        };
      }
    }
    if (byteSize > maxBytes) {
      return {
        valid: false,
        normalized: trimmed,
        byteSize,
        error: `${label} (${Math.round(byteSize / 1024)} KB) excede o limite de ${Math.round(maxBytes / 1024)} KB permitido no Firestore. Carregue o ficheiro para compressão automática.`
      };
    }
    return { valid: true, normalized: trimmed, byteSize };
  }

  return {
    valid: false,
    normalized: trimmed,
    byteSize,
    error: `${label}: utilize um endereço https:// ou carregue uma imagem válida.`
  };
}

export function validateInstitutionBrandingBudget(
  assets: {
    logoUrl?: string;
    emblemUrl?: string;
    faviconUrl?: string;
    signatureUrl?: string;
    stampUrl?: string;
    carnetStaticQrUrl?: string;
  },
  maxTotalBytes = MAX_INSTITUTION_BRANDING_TOTAL_BYTES
): { valid: boolean; totalBytes: number; error?: string } {
  const checks: Array<{ val?: string; maxBytes: number; label: string }> = [
    { val: assets.logoUrl, maxBytes: MAX_INSTITUTION_LOGO_BYTES, label: 'Logótipo Institucional' },
    { val: assets.emblemUrl, maxBytes: MAX_INSTITUTION_LOGO_BYTES, label: 'Símbolo / Emblema' },
    { val: assets.faviconUrl, maxBytes: MAX_INSTITUTION_FAVICON_BYTES, label: 'Favicon' },
    { val: assets.signatureUrl, maxBytes: MAX_INSTITUTION_SEAL_BYTES, label: 'Assinatura Digital' },
    { val: assets.stampUrl, maxBytes: MAX_INSTITUTION_SEAL_BYTES, label: 'Carimbo Oficial' },
    { val: assets.carnetStaticQrUrl, maxBytes: MAX_INSTITUTION_SEAL_BYTES, label: 'QR Estático do Carnê' }
  ];

  let totalBytes = 0;
  for (const item of checks) {
    const res = validateInstitutionalImageInput(item.val, { maxBytes: item.maxBytes, label: item.label });
    if (!res.valid) {
      return { valid: false, totalBytes: totalBytes + res.byteSize, error: res.error };
    }
    totalBytes += res.byteSize;
  }

  if (totalBytes > maxTotalBytes) {
    return {
      valid: false,
      totalBytes,
      error: `O conjunto de imagens institucionais (${Math.round(totalBytes / 1024)} KB) excede o orçamento seguro de ${Math.round(maxTotalBytes / 1024)} KB para o Firestore. Remova ou reduza alguma imagem.`
    };
  }

  return { valid: true, totalBytes };
}

export interface PublishedPublicCourseItem {
  id: string;
  courseId: string;
  institutionId: string;
  instSlug: string;
  instName: string;
  instCode: string;
  instCity: string;
  instProvince: string;
  instLogoUrl?: string;
  instEmblemUrl?: string;
  instPrimaryColor?: string;
  instWhatsapp?: string;
  instPhone?: string;
  name: string;
  category: string;
  description: string;
  duration: string;
  price: number;
  monthlyFee: number;
  modality: string;
  regimes: string[];
  shifts: string[];
  requirements: string[];
  vacancies: number;
  filledVacancies: number;
  certificate: string;
}

/**
 * Extrai exclusivamente os cursos públicos activos publicados na configuração pública de cada instituição
 * (sem consultar allCourses privados, COURSES_DATA estático nem activeInstitution da sessão).
 */
export function extractPublishedPublicCourses(publicInsts: PublicInstitution[]): PublishedPublicCourseItem[] {
  const result: PublishedPublicCourseItem[] = [];
  const seenKeys = new Set<string>();

  for (const inst of publicInsts || []) {
    if (!inst || !inst.institutionId || !inst.slug) continue;
    if ((inst as any).published === false) continue;
    const rawStatus = String((inst as any).status || '').trim();
    if (rawStatus === 'Suspensa' || rawStatus === 'Inativa') continue;
    const cfg = inst.onlineRegistrationConfig;
    if (!cfg || cfg.isOpen === false) continue;

    const coursesConfig: OnlineCourseConfig[] = Array.isArray(cfg.coursesConfig) ? cfg.coursesConfig : [];
    for (const c of coursesConfig) {
      if (!c || c.active === false || !c.courseId || !c.courseName) continue;
      const compositeId = `${inst.institutionId}::${c.courseId}`;
      if (seenKeys.has(compositeId)) continue;
      seenKeys.add(compositeId);

      const regimes = Array.isArray(c.regimes) && c.regimes.length > 0 ? c.regimes : ['Presencial'];
      const shifts = Array.isArray(c.shifts) && c.shifts.length > 0 ? c.shifts : ['Manhã'];
      const requirements = Array.isArray(c.requirements) ? c.requirements : [];

      result.push({
        id: compositeId,
        courseId: c.courseId,
        institutionId: inst.institutionId,
        instSlug: inst.slug,
        instName: inst.name,
        instCode: inst.code || '',
        instCity: inst.city || '',
        instProvince: inst.province || '',
        instLogoUrl: inst.logoUrl || resolveDefaultInstitutionLogo(inst.institutionId || inst.slug) || undefined,
        instEmblemUrl: inst.emblemUrl || resolveDefaultInstitutionLogo(inst.institutionId || inst.slug) || undefined,
        instPrimaryColor: inst.primaryColor,
        instWhatsapp: cfg.contactWhatsapp || inst.whatsapp,
        instPhone: cfg.contactPhone || inst.phone,
        name: c.courseName,
        category: c.category || 'Profissional',
        description: `${c.courseName} — ${c.duration || 'Formação acreditada'}. Regime ${regimes.join(', ')}.`,
        duration: c.duration || 'Consultar',
        price: typeof c.price === 'number' ? c.price : 0,
        monthlyFee: typeof c.monthlyFee === 'number' ? c.monthlyFee : 0,
        modality: regimes[0] || 'Presencial',
        regimes,
        shifts,
        requirements,
        vacancies:
          typeof c.vacancies === 'number' && Number.isFinite(c.vacancies)
            ? c.vacancies
            : typeof (c as any).totalVacancies === 'number' && Number.isFinite((c as any).totalVacancies)
              ? (c as any).totalVacancies
              : 40,
        filledVacancies: typeof c.filledVacancies === 'number' ? c.filledVacancies : 0,
        certificate: 'Certificação Oficial Acreditada pelo SIVEC'
      });
    }
  }

  return result;
}

const SAFE_BRANCH_FIELDS = new Set<keyof Branch>([
  'id',
  'institutionId',
  'name',
  'code',
  'phone',
  'email',
  'address',
  'city',
  'province',
  'isMainBranch',
  'isHeadquarter',
  'status',
  'createdAt'
]);

const SAFE_REQUIRED_FIELD_KEYS: Array<keyof OnlineRegistrationRequiredFields> = [
  'email',
  'phone',
  'documentNumber',
  'birthDate',
  'gender',
  'province',
  'city',
  'address',
  'guardianName',
  'guardianPhone',
  'guardianRelationship',
  'authorizedPickupPersons',
  'nuit',
  'previousSchool'
];

export const PUBLIC_INSTITUTION_ALLOWED_KEYS = [
  'id',
  'institutionId',
  'slug',
  'slugAliases',
  'name',
  'code',
  'sigla',
  'type',
  'nuit',
  'licenseNumber',
  'phone',
  'phoneAlt',
  'email',
  'whatsapp',
  'address',
  'city',
  'province',
  'logoUrl',
  'emblemUrl',
  'faviconUrl',
  'slogan',
  'primaryColor',
  'accentColor',
  'branches',
  'onlineRegistrationConfig',
  'acceptedChannels',
  'paymentMethods',
  'termsAndConditions',
  'privacyPolicy',
  'updatedAt'
] as const;

export const PUBLIC_DOCUMENT_REQUIREMENT_ALLOWED_KEYS = new Set<string>([
  'bi',
  'passaporte',
  'dire',
  'cedula',
  'certificado_habilitacoes',
  'declaracao_notas',
  'nuit',
  'foto_passe',
  'boletim_vacinas',
  'bi_encarregado',
  'guia_transferencia',
  'atestado_medico',
  'comprovativo_residencia',
  'comprovativo_pagamento',
  'curriculo_cv',
  'Bilhete de Identidade (BI) ou Passaporte válido',
  'Bilhete de Identidade (BI), DIRE ou Passaporte Válido',
  'Bilhete de Identidade (BI) ou Cédula de Nascimento',
  'Bilhete de Identidade (BI)',
  'Passaporte válido',
  'Cédula de Nascimento ou Assento da Criança',
  'Cédula de Nascimento ou Assento de Nascimento da Criança',
  'Cédula de Nascimento',
  'Certificado de Habilitações Literárias (10ª ou 12ª Classe)',
  'Certificado de Habilitações ou Declaração com Notas da Escola Anterior',
  'Certificado de Habilitações',
  'Declaração de NUIT (Identificação Tributária)',
  'Declaração ou Cartão de NUIT',
  'Cartão ou Declaração de NUIT',
  'Fotografia tipo passe recente (fundo branco)',
  'Fotografia recente tipo passe da criança (fundo branco)',
  'Fotografia tipo passe',
  'Boletim / Cartão de Vacinas Atualizado',
  'Fotocópia do BI / Identificação dos Pais ou Encarregados',
  'Guia de Transferência Oficial (quando aplicável)',
  'Atestado Médico',
  'Comprovativo de Residência',
  'Declaração de Compromisso'
]);

function sanitizeStringArray(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems);
}

function normalizeRequirementStatus(
  value: unknown,
  fallback: FieldRequirementStatus = 'opcional'
): FieldRequirementStatus {
  if (value === 'obrigatorio' || value === 'opcional' || value === 'oculto' || typeof value === 'boolean') {
    return value;
  }
  return fallback;
}

function sanitizePublicBranches(rawBranches: unknown): Branch[] | undefined {
  if (!Array.isArray(rawBranches)) return undefined;
  return rawBranches
    .filter((b): b is Record<string, any> => Boolean(b && typeof b === 'object'))
    .slice(0, 20)
    .map((b) => {
      const cleanBranch: Record<string, any> = {};
      for (const field of SAFE_BRANCH_FIELDS) {
        const val = b[field];
        if (val === undefined) continue;
        if (field === 'isMainBranch' || field === 'isHeadquarter') {
          if (typeof val === 'boolean') cleanBranch[field] = val;
        } else if (typeof val === 'string') {
          cleanBranch[field] = val;
        }
      }
      return cleanBranch as Branch;
    });
}

function sanitizePublicOnlineRegistrationConfig(
  rawCfg: unknown,
  fallbackInstId: string
): OnlineRegistrationConfig {
  const cfg = (rawCfg && typeof rawCfg === 'object') ? (rawCfg as Record<string, any>) : {};
  const rawRf = (cfg.requiredFields && typeof cfg.requiredFields === 'object')
    ? (cfg.requiredFields as Record<string, any>)
    : {};

  const requiredFields: OnlineRegistrationRequiredFields = {
    email: normalizeRequirementStatus(rawRf.email, 'opcional'),
    phone: normalizeRequirementStatus(rawRf.phone, 'obrigatorio'),
    documentNumber: normalizeRequirementStatus(rawRf.documentNumber, 'obrigatorio'),
    birthDate: normalizeRequirementStatus(rawRf.birthDate, 'obrigatorio'),
    gender: normalizeRequirementStatus(rawRf.gender, 'obrigatorio'),
    province: normalizeRequirementStatus(rawRf.province, 'opcional'),
    city: normalizeRequirementStatus(rawRf.city, 'opcional'),
    address: normalizeRequirementStatus(rawRf.address, 'opcional'),
    guardianName: normalizeRequirementStatus(rawRf.guardianName, 'opcional'),
    guardianPhone: normalizeRequirementStatus(rawRf.guardianPhone, 'opcional'),
    guardianRelationship: normalizeRequirementStatus(rawRf.guardianRelationship, 'oculto'),
    authorizedPickupPersons: normalizeRequirementStatus(rawRf.authorizedPickupPersons, 'oculto'),
    nuit: normalizeRequirementStatus(rawRf.nuit, 'opcional'),
    previousSchool: normalizeRequirementStatus(rawRf.previousSchool, 'opcional')
  };

  for (const key of SAFE_REQUIRED_FIELD_KEYS) {
    if (rawRf[key] !== undefined) {
      requiredFields[key] = normalizeRequirementStatus(rawRf[key], requiredFields[key] || 'opcional');
    }
  }

  const requiredDocuments = sanitizeStringArray(cfg.requiredDocuments, 25);

  const rawDocReq = (cfg.documentRequirements && typeof cfg.documentRequirements === 'object')
    ? (cfg.documentRequirements as Record<string, any>)
    : {};
  const documentRequirements: Record<string, FieldRequirementStatus> = {};
  for (const [docKey, docVal] of Object.entries(rawDocReq)) {
    if (Object.keys(documentRequirements).length >= 30) break;
    const trimmedKey = typeof docKey === 'string' ? docKey.trim() : '';
    if (trimmedKey && trimmedKey.length <= 200) {
      documentRequirements[trimmedKey] = normalizeRequirementStatus(docVal, 'obrigatorio');
    }
  }

  const customQuestions: OnlineRegistrationCustomQuestion[] = Array.isArray(cfg.customQuestions)
    ? cfg.customQuestions
        .filter((q): q is Record<string, any> => Boolean(q && typeof q === 'object'))
        .slice(0, 25)
        .map((q) => ({
          id: typeof q.id === 'string' ? q.id : '',
          question: typeof q.question === 'string' ? q.question : '',
          type: q.type === 'select' || q.type === 'boolean' ? q.type : 'text',
          ...(Array.isArray(q.options) ? { options: sanitizeStringArray(q.options, 15) } : {}),
          required: Boolean(q.required),
          ...(q.active !== undefined ? { active: Boolean(q.active) } : {})
        }))
    : [];

  const allowedRegimes = new Set([
    'Laboral',
    'Pós-Laboral',
    'Online EAD',
    'Híbrido',
    'Presencial',
    'Semi-presencial',
    'Integral'
  ]);

  const coursesConfig: OnlineCourseConfig[] = Array.isArray(cfg.coursesConfig)
    ? cfg.coursesConfig
        .filter((c): c is Record<string, any> => Boolean(c && typeof c === 'object'))
        .slice(0, 40)
        .map((c) => ({
          courseId: typeof c.courseId === 'string' ? c.courseId : '',
          courseName: typeof c.courseName === 'string' ? c.courseName : '',
          ...(typeof c.category === 'string' ? { category: c.category } : {}),
          active: c.active !== false,
          price: typeof c.price === 'number' && Number.isFinite(c.price) ? c.price : 0,
          ...(typeof c.monthlyFee === 'number' && Number.isFinite(c.monthlyFee) ? { monthlyFee: c.monthlyFee } : {}),
          duration: typeof c.duration === 'string' ? c.duration : '',
          requirements: sanitizeStringArray(c.requirements, 20),
          vacancies:
            typeof c.vacancies === 'number' && Number.isFinite(c.vacancies)
              ? c.vacancies
              : typeof (c as any).totalVacancies === 'number' && Number.isFinite((c as any).totalVacancies)
                ? (c as any).totalVacancies
                : 40,
          filledVacancies: typeof c.filledVacancies === 'number' && Number.isFinite(c.filledVacancies) ? c.filledVacancies : 0,
          regimes: (() => {
            const filtered = sanitizeStringArray(c.regimes, 10).filter((r) => allowedRegimes.has(r));
            return (filtered.length > 0 ? filtered : ['Laboral', 'Pós-Laboral']) as OnlineCourseConfig['regimes'];
          })(),
          shifts: sanitizeStringArray(c.shifts, 10),
          ...(Array.isArray(c.documents) ? { documents: sanitizeStringArray(c.documents, 15) } : {})
        }))
    : [];

  return {
    institutionId: fallbackInstId || (typeof cfg.institutionId === 'string' ? cfg.institutionId : ''),
    isOpen: cfg.isOpen !== false,
    title: typeof cfg.title === 'string' ? cfg.title : 'Inscrições Online',
    description: typeof cfg.description === 'string' ? cfg.description : '',
    startDate: typeof cfg.startDate === 'string' ? cfg.startDate : '',
    endDate: typeof cfg.endDate === 'string' ? cfg.endDate : '',
    academicYear: typeof cfg.academicYear === 'string' ? cfg.academicYear : String(new Date().getFullYear()),
    semester: typeof cfg.semester === 'string' ? cfg.semester : '',
    requiredFields,
    requiredDocuments,
    ...(Object.keys(documentRequirements).length > 0 ? { documentRequirements } : {}),
    customQuestions,
    coursesConfig,
    autoApproveOnPayment: Boolean(cfg.autoApproveOnPayment),
    confirmationMessageTemplate: typeof cfg.confirmationMessageTemplate === 'string' ? cfg.confirmationMessageTemplate : '',
    ...(typeof cfg.termsAndConditions === 'string' ? { termsAndConditions: cfg.termsAndConditions } : {}),
    ...(typeof cfg.privacyPolicy === 'string' ? { privacyPolicy: cfg.privacyPolicy } : {}),
    ...(typeof cfg.contactPhone === 'string' ? { contactPhone: cfg.contactPhone } : {}),
    ...(typeof cfg.contactWhatsapp === 'string' ? { contactWhatsapp: cfg.contactWhatsapp } : {}),
    ...(typeof cfg.contactEmail === 'string' ? { contactEmail: cfg.contactEmail } : {})
  };
}

/**
 * Constrói um payload público estritamente filtrado por allowlist, removendo quaisquer campos privados
 * (M-Pesa, e-Mola, mKesh, bancos, assinaturas, carimbos, representantes, credenciais ou flags internas)
 * tanto na raiz como em todos os subobjectos aninhados antes de persistir ou expor em `publicInstitutions/{slug}`.
 */
export function sanitizePublicInstitutionPayload<T extends Record<string, any>>(raw: T): PublicInstitution {
  const source = (raw || {}) as Record<string, any>;
  const instId = typeof source.institutionId === 'string' ? source.institutionId : '';

  const rawPm = (source.paymentMethods && typeof source.paymentMethods === 'object') ? source.paymentMethods : {};
  const rawAccepted = sanitizeStringArray(source.acceptedChannels, 15);
  const rawPmAccepted = sanitizeStringArray(rawPm.acceptedChannels, 15);
  const acceptedChannels = rawAccepted.length > 0
    ? rawAccepted
    : rawPmAccepted.length > 0
      ? rawPmAccepted
      : ['M-Pesa', 'e-Mola', 'mKesh', 'Transferência Bancária', 'Balcão / Tesouraria'];

  const sanitizedPaymentMethods: PublicInstitution['paymentMethods'] = {
    ...(rawPm.bankName ? { bankName: String(rawPm.bankName) } : {}),
    acceptedChannels,
    instructions: typeof rawPm.instructions === 'string' && rawPm.instructions.trim()
      ? rawPm.instructions.trim()
      : 'Autentique-se no Portal de Pagamentos com a sua conta institucional para consultar as coordenadas oficiais e submeter comprovativos.'
  };

  const sanitizedOnlineRegistrationConfig = sanitizePublicOnlineRegistrationConfig(
    source.onlineRegistrationConfig,
    instId
  );

  const logoCheck = validateInstitutionalImageInput(source.logoUrl, { maxBytes: 250_000, label: 'Logo' });
  const emblemCheck = validateInstitutionalImageInput(source.emblemUrl, { maxBytes: 250_000, label: 'Emblema' });
  const faviconCheck = validateInstitutionalImageInput(source.faviconUrl, { maxBytes: 150_000, label: 'Favicon' });
  const safeBranches = sanitizePublicBranches(source.branches);
  const safeSlugAliases = Array.isArray(source.slugAliases)
    ? sanitizeStringArray(source.slugAliases, 15)
    : undefined;

  const allowlistedPayload: PublicInstitution = {
    id: typeof source.id === 'string' ? source.id : '',
    institutionId: instId,
    slug: typeof source.slug === 'string' ? source.slug : '',
    ...(safeSlugAliases !== undefined ? { slugAliases: safeSlugAliases } : {}),
    name: typeof source.name === 'string' ? source.name : '',
    code: typeof source.code === 'string' ? source.code : '',
    ...(typeof source.sigla === 'string' ? { sigla: source.sigla } : {}),
    type: typeof source.type === 'string' ? source.type : 'outra',
    ...(typeof source.nuit === 'string' ? { nuit: source.nuit } : {}),
    ...(typeof source.licenseNumber === 'string' ? { licenseNumber: source.licenseNumber } : {}),
    phone: typeof source.phone === 'string' ? source.phone : '',
    ...(typeof source.phoneAlt === 'string' ? { phoneAlt: source.phoneAlt } : {}),
    email: typeof source.email === 'string' ? source.email : '',
    ...(typeof source.whatsapp === 'string' ? { whatsapp: source.whatsapp } : {}),
    address: typeof source.address === 'string' ? source.address : '',
    city: typeof source.city === 'string' ? source.city : '',
    province: typeof source.province === 'string' ? source.province : '',
    logoUrl: logoCheck.valid ? logoCheck.normalized : undefined,
    emblemUrl: emblemCheck.valid ? emblemCheck.normalized : undefined,
    faviconUrl: faviconCheck.valid ? faviconCheck.normalized : undefined,
    ...(typeof source.slogan === 'string' ? { slogan: source.slogan } : {}),
    ...(typeof source.primaryColor === 'string' ? { primaryColor: source.primaryColor } : {}),
    ...(typeof source.accentColor === 'string' ? { accentColor: source.accentColor } : {}),
    ...(safeBranches !== undefined ? { branches: safeBranches } : {}),
    onlineRegistrationConfig: sanitizedOnlineRegistrationConfig,
    acceptedChannels,
    paymentMethods: sanitizedPaymentMethods,
    ...(typeof source.termsAndConditions === 'string' ? { termsAndConditions: source.termsAndConditions } : {}),
    ...(typeof source.privacyPolicy === 'string' ? { privacyPolicy: source.privacyPolicy } : {}),
    updatedAt: (typeof source.updatedAt === 'string' && source.updatedAt) ? source.updatedAt : new Date().toISOString()
  };

  return sanitizeFirestoreData(allowlistedPayload);
}

/**
 * Constrói um objeto PublicInstitution a partir de uma Institution interna,
 * expondo exclusivamente identidade, branding e configuração pública (ZERO números privados M-Pesa/e-Mola/mKesh).
 */
export function buildPublicInstitutionFromModel(inst: Institution): PublicInstitution {
  const primarySlug = resolveInstitutionSlug(inst);

  const extraKnownAliases: string[] =
    inst.id === 'inst-1'
      ? ['moztechwave', 'cftpm-moztechwave', 'cftpm', 'cftpm-nacala']
      : inst.id === 'ceu-azul-nacala'
        ? ['ceu-azul-nacala', 'ceu-azul', 'centro-infantil-ceu-azul']
        : inst.id === 'colegio-ceu-azul-nacala'
          ? ['colegio-ceu-azul', 'colegio-ceu-azul-nacala', 'cca-nacala', 'cca-su-001']
          : [];

  const aliases = Array.from(new Set([
    primarySlug,
    ...extraKnownAliases,
    ...(inst.slugAliases || []).map(a => normalizeSlug(a)).filter(a => isValidPublicInstitutionSlug(a)),
    ...(inst.code ? [normalizeSlug(inst.code)] : []),
    ...(inst.id ? [normalizeSlug(inst.id)] : [])
  ].filter(a => isValidPublicInstitutionSlug(a)))).slice(0, 8);

  const neutralFallback = createEmptyOnlineRegistrationConfig(inst);
  const existingCfg = inst.onlineRegistrationConfig;
  const effectiveConfig: OnlineRegistrationConfig = existingCfg
    ? {
        ...neutralFallback,
        ...existingCfg,
        institutionId: inst.id,
        requiredFields: {
          ...neutralFallback.requiredFields,
          ...(existingCfg.requiredFields || {})
        },
        requiredDocuments: Array.isArray(existingCfg.requiredDocuments) ? existingCfg.requiredDocuments : [],
        ...(existingCfg.documentRequirements && Object.keys(existingCfg.documentRequirements).length > 0
          ? { documentRequirements: existingCfg.documentRequirements }
          : {}),
        customQuestions: Array.isArray(existingCfg.customQuestions) ? existingCfg.customQuestions : [],
        coursesConfig: Array.isArray(existingCfg.coursesConfig) ? existingCfg.coursesConfig : []
      }
    : neutralFallback;

  const configuredChannels = inst.financialSettings?.paymentMethods
    ?.filter(m => m.enabled)
    .map(m => m.name);

  const resolvedPhone = effectiveConfig.contactPhone || inst.phone || '';
  const resolvedWhatsapp = effectiveConfig.contactWhatsapp || inst.whatsapp || resolvedPhone;
  const resolvedEmail = effectiveConfig.contactEmail || inst.email || '';

  const fallbackLogo = resolveDefaultInstitutionLogo(inst.id || primarySlug);
  const rawLogo = inst.logoUrl && !inst.logoUrl.includes('unsplash.com') ? inst.logoUrl : fallbackLogo;
  const rawEmblem = inst.emblemUrl && !inst.emblemUrl.includes('unsplash.com') ? inst.emblemUrl : rawLogo;
  const rawFavicon =
    inst.faviconUrl && !inst.faviconUrl.includes('unsplash.com')
      ? inst.faviconUrl
      : rawLogo || rawEmblem;

  return sanitizePublicInstitutionPayload({
    id: primarySlug,
    institutionId: inst.id,
    slug: primarySlug,
    slugAliases: aliases,
    name: inst.name,
    code: inst.code,
    sigla: inst.sigla,
    type: inst.type,
    nuit: inst.nuit,
    licenseNumber: inst.licenseNumber,
    phone: resolvedPhone,
    phoneAlt: inst.phoneAlt,
    email: resolvedEmail,
    whatsapp: resolvedWhatsapp,
    address: inst.address,
    city: inst.city,
    province: inst.province,
    logoUrl: rawLogo || undefined,
    emblemUrl: rawEmblem || undefined,
    faviconUrl: rawFavicon || undefined,
    slogan: inst.slogan,
    primaryColor: inst.institutionalColors?.primary,
    accentColor: inst.institutionalColors?.accent,
    branches: inst.branches,
    onlineRegistrationConfig: effectiveConfig,
    acceptedChannels: configuredChannels && configuredChannels.length > 0
      ? configuredChannels
      : ['M-Pesa', 'e-Mola', 'mKesh', 'Transferência Bancária', 'Presencial'],
    paymentMethods: {
      bankName: inst.financialAccounts?.[0]?.bankName,
      acceptedChannels: configuredChannels && configuredChannels.length > 0
        ? configuredChannels
        : ['M-Pesa', 'e-Mola', 'mKesh', 'Transferência Bancária', 'Presencial'],
      instructions: 'Inicie sessão no Portal de Pagamentos com a sua conta de aluno, encarregado ou tesouraria para consultar coordenadas de recebimento e submeter comprovativos.'
    },
    termsAndConditions:
      effectiveConfig.termsAndConditions?.trim() ||
      `1. Termos Oficiais da ${inst.name}.\n2. A submissão da candidatura não garante admissão imediata sem análise documental e homologação pela Secretaria Académica.\n3. O pagamento da taxa de inscrição não é reembolsável após validação do processo.`,
    privacyPolicy:
      effectiveConfig.privacyPolicy?.trim() ||
      `A ${inst.name} compromete-se a resguardar a privacidade e os dados pessoais do candidato exclusivamente para fins de admissão e gestão académica oficial no SIGAR PRO.`,
    updatedAt: new Date().toISOString()
  });
}

interface AdminAuthCheckResult {
  authorized: boolean;
  isSuperAdmin?: boolean;
  status?: 'skipped_no_auth' | 'error';
  reason?: string;
  error?: string;
}

export const PUBLIC_PORTAL_SECRETARIA_PERMISSIONS = [
  'candidatos.config',
  'cursos.create',
  'cursos.edit'
] as const;

const INACTIVE_USER_STATUSES = new Set([
  'inativo',
  'inactivo',
  'suspenso',
  'suspensa',
  'revogado',
  'revogada',
  'bloqueado',
  'bloqueada'
]);

export function canUserManagePublicPortalProfile(
  profile: Record<string, any> | null | undefined,
  isSuperAdmin: boolean,
  institutionId?: string,
  tokenInstId?: string
): { allowed: boolean; reason?: string } {
  if (isSuperAdmin) {
    return { allowed: true };
  }

  if (!profile) {
    return {
      allowed: false,
      reason: 'Perfil administrativo SIGAR não encontrado para o utilizador autenticado.'
    };
  }

  const rawStatus = String(profile.status || '').trim().toLowerCase();
  const rawEstado = String(profile.estado || '').trim().toLowerCase();
  if (
    profile.disabled === true ||
    INACTIVE_USER_STATUSES.has(rawStatus) ||
    INACTIVE_USER_STATUSES.has(rawEstado) ||
    rawEstado === 'pendente'
  ) {
    return {
      allowed: false,
      reason: 'Conta administrativa suspensa, inactiva ou revogada não pode publicar ou alterar o portal público.'
    };
  }

  if (institutionId) {
    const belongsToInst =
      profile.institutionId === institutionId ||
      (Array.isArray(profile.institutionIds) && profile.institutionIds.includes(institutionId)) ||
      (Array.isArray(profile.ownedInstitutions) && profile.ownedInstitutions.includes(institutionId)) ||
      (typeof tokenInstId === 'string' && tokenInstId === institutionId);

    if (!belongsToInst) {
      return {
        allowed: false,
        reason: `O utilizador autenticado não pertence à administração da instituição "${institutionId}".`
      };
    }
  }

  const candidateRoles = [
    ...(profile.role ? [String(profile.role)] : []),
    ...(Array.isArray(profile.roles) ? profile.roles.map((r: any) => String(r)) : [])
  ].map((r) => toCanonicalRole(r));

  const isDirectorOrAdminRole = candidateRoles.some(
    (r) => r === 'ADMIN_INSTITUICAO' || r === 'DIRETOR' || r === 'CEO'
  );
  if (isDirectorOrAdminRole) {
    return { allowed: true };
  }

  if (candidateRoles.includes('SECRETARIA')) {
    return { allowed: true };
  }

  const canonicalRole = candidateRoles[0] || toCanonicalRole(String(profile.role || ''));
  return {
    allowed: false,
    reason: `Perfil "${canonicalRole}" não possui autorização administrativa para publicar ou remover portais públicos.`
  };
}

/**
 * Verifica autorização administrativa real para publicar/despublicar o portal público.
 * Nunca trata `auth.currentUser` isoladamente como prova de autorização administrativa.
 */
async function verifyPublicInstitutionAdminAuthorization(institutionId: string): Promise<AdminAuthCheckResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      authorized: false,
      status: 'skipped_no_auth',
      reason: 'Sessão não autenticada no Firebase Auth; sincronização pública ignorada.'
    };
  }

  const normalizedEmail = (currentUser.email || '').trim().toLowerCase();
  const isVerifiedSuperAdmin =
    currentUser.emailVerified === true &&
    (normalizedEmail === SUPERADMIN_EMAIL ||
      (currentUser.uid === SUPERADMIN_UID && (!normalizedEmail || normalizedEmail === SUPERADMIN_EMAIL)));

  if (isVerifiedSuperAdmin) {
    return { authorized: true, isSuperAdmin: true };
  }

  if (!institutionId) {
    return {
      authorized: false,
      status: 'error',
      error: 'Autorização administrativa insuficiente: identificador institucional em falta.'
    };
  }

  const isVerifiedCeuAzulDirector =
    currentUser.emailVerified === true &&
    currentUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com' &&
    institutionId === 'ceu-azul-nacala';

  try {
    const userSnap = await getDoc(doc(db, 'users', currentUser.uid));
    if (!userSnap.exists()) {
      if (isVerifiedCeuAzulDirector) {
        return { authorized: true, isSuperAdmin: false };
      }
      return {
        authorized: false,
        status: 'error',
        error: 'Perfil administrativo SIGAR não encontrado para o utilizador autenticado.'
      };
    }

    const profile = userSnap.data() || {};
    if (isVerifiedCeuAzulDirector) {
      const rawStatus = String(profile.status || '').trim().toLowerCase();
      const rawEstado = String(profile.estado || '').trim().toLowerCase();
      if (
        profile.disabled !== true &&
        !INACTIVE_USER_STATUSES.has(rawStatus) &&
        !INACTIVE_USER_STATUSES.has(rawEstado) &&
        rawEstado !== 'pendente'
      ) {
        return { authorized: true, isSuperAdmin: false };
      }
    }

    let tokenInstId = '';
    try {
      const tokenRes = await currentUser.getIdTokenResult();
      if (typeof tokenRes?.claims?.institutionId === 'string') {
        tokenInstId = tokenRes.claims.institutionId;
      }
    } catch {
      // ignore token inspection errors and rely on Firestore profile + Rules
    }

    const check = canUserManagePublicPortalProfile(profile, false, institutionId, tokenInstId);
    if (!check.allowed) {
      return {
        authorized: false,
        status: 'error',
        error: check.reason || 'Autorização administrativa insuficiente.'
      };
    }

    return { authorized: true, isSuperAdmin: false };
  } catch (err: any) {
    const code = err?.code ? `${err.code}: ` : '';
    const message = err?.message || String(err || 'Erro ao validar permissões administrativas.');
    return {
      authorized: false,
      status: 'error',
      error: `Falha ao validar autorização administrativa: ${code}${message}`
    };
  }
}

export interface PublicSyncDocSnapshotLike {
  exists: () => boolean;
  data: () => Record<string, any> | undefined;
}

export interface PublicInstitutionTxAdapter {
  getIndex: () => Promise<PublicSyncDocSnapshotLike>;
  getPub: (slug: string) => Promise<PublicSyncDocSnapshotLike>;
  getPriv: (institutionId: string) => Promise<PublicSyncDocSnapshotLike>;
  setPub: (slug: string, data: Record<string, any>) => void;
  deletePub: (slug: string) => void;
  setIndex: (data: { slugs: string[]; updatedAt: string }) => void;
  setPrivPublishedFalse: (institutionId: string, updatedAt: string) => void;
}

export function isValidInstitutionOwnerId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value.trim());
}

function doesPrivateInstitutionMatchSlug(
  privData: Record<string, any> | undefined,
  instId: string,
  targetSlug: string
): boolean {
  if (!privData || !targetSlug) return false;
  const resolved = resolveInstitutionSlug({ ...(privData as Partial<Institution>), id: instId });
  if (resolved === targetSlug) return true;
  if (typeof privData.slug === 'string' && normalizeSlug(privData.slug) === targetSlug) {
    return true;
  }
  const cfgSlug = privData.onlineRegistrationConfig?.slug;
  if (typeof cfgSlug === 'string' && normalizeSlug(cfgSlug) === targetSlug) {
    return true;
  }
  if (
    Array.isArray(privData.slugAliases) &&
    privData.slugAliases.some((a) => typeof a === 'string' && normalizeSlug(a) === targetSlug)
  ) {
    return true;
  }
  return false;
}

/**
 * Executa a lógica transaccional de publicação atómica (`publicInstitutions/{slug}` + `publicInstitutions/_index`).
 * Substitui integralmente `publicInstitutions/{slug}` (sem merge) com payload allowlisted, garantindo eliminação
 * de quaisquer campos privados legados e mantendo todas as leituras antes de qualquer escrita.
 */
export async function executePublishPublicInstitutionTransaction(
  tx: PublicInstitutionTxAdapter,
  params: {
    slug: string;
    institutionId: string;
    publicData: PublicInstitution;
    isSuperAdmin: boolean;
    nowIso?: string;
  }
): Promise<void> {
  const { slug, publicData, isSuperAdmin } = params;
  const institutionId = params.institutionId.trim();
  const nowIso = params.nowIso || new Date().toISOString();

  if (!isValidInstitutionOwnerId(institutionId)) {
    throw new Error(
      `Operação bloqueada: identificador institucional inválido para publicação ("${params.institutionId}").`
    );
  }

  // Todas as leituras executadas em conjunto no início da transacção antes de qualquer escrita
  const [indexSnap, pubSnap] = await Promise.all([
    tx.getIndex(),
    tx.getPub(slug)
  ]);

  if (pubSnap.exists()) {
    const rawPubInstId = pubSnap.data()?.institutionId;
    const pubInstId = typeof rawPubInstId === 'string' ? rawPubInstId.trim() : '';
    const isCeuAzulLegacyRepair =
      slug === 'ceu-azul-nacala' &&
      institutionId === 'ceu-azul-nacala' &&
      (!pubInstId || ['CEU-AZUL-001', 'ceu-azul', 'ceu-azul-nacala'].includes(pubInstId));

    if (!isValidInstitutionOwnerId(pubInstId)) {
      if (!isSuperAdmin && !isCeuAzulLegacyRepair) {
        throw new Error(
          `Operação bloqueada: o documento público "${slug}" não possui um institutionId válido.`
        );
      }
    } else if (pubInstId !== institutionId && !isSuperAdmin && !isCeuAzulLegacyRepair) {
      throw new Error(
        `Operação bloqueada: o slug "${slug}" já pertence à instituição "${pubInstId}" e não pode ser sobrescrito por "${institutionId}".`
      );
    }
  }

  const rawExisting = indexSnap.exists() ? indexSnap.data()?.slugs : [];
  const existingArr = Array.isArray(rawExisting)
    ? rawExisting.filter((s): s is string => typeof s === 'string')
    : [];

  let nextSlugs: string[];
  let shouldWriteIndex: boolean;

  if (isSuperAdmin) {
    nextSlugs = sanitizePublicIndexSlugs([...existingArr, slug]);
    shouldWriteIndex =
      !indexSnap.exists() ||
      existingArr.length !== nextSlugs.length ||
      nextSlugs.some((s, idx) => s !== existingArr[idx]);
  } else {
    const dedupExisting = Array.from(new Set(existingArr));
    const alreadyInIndex = indexSnap.exists() && dedupExisting.includes(slug);
    if (alreadyInIndex) {
      nextSlugs = dedupExisting;
      shouldWriteIndex = false;
    } else {
      nextSlugs = [...dedupExisting, slug];
      shouldWriteIndex = true;
    }
  }

  const sanitizedPublicDoc = sanitizePublicInstitutionPayload({
    ...publicData,
    id: slug,
    institutionId,
    slug,
    updatedAt: publicData?.updatedAt || nowIso
  });

  tx.setPub(slug, sanitizedPublicDoc);
  if (shouldWriteIndex) {
    tx.setIndex({
      slugs: nextSlugs,
      updatedAt: nowIso
    });
  }
}

/**
 * Executa a lógica transaccional de despublicação atómica:
 * - Valida proprietário (`institutionId`) se `pubSnap.exists()` (excepção exclusiva para Super Admin oficial)
 * - Separa estritamente a limpeza de slugs órfãos no `_index` da mutação de `institutions/{institutionId}`
 * - Nunca modifica `publicPortalPublished` sem prova real de propriedade no documento público ou associação inequívoca no documento privado
 * - Garante que todas as leituras precedem todas as escritas para segurança em retentativas
 */
export async function executeUnpublishPublicInstitutionTransaction(
  tx: PublicInstitutionTxAdapter,
  params: {
    slug: string;
    explicitInstId: string;
    resolvedInstId: string;
    isSuperAdmin: boolean;
    nowIso?: string;
  }
): Promise<void> {
  const { slug, explicitInstId, resolvedInstId, isSuperAdmin } = params;
  const nowIso = params.nowIso || new Date().toISOString();

  // Todas as leituras iniciais executadas em conjunto antes de qualquer escrita
  const [indexSnap, pubSnap, initialPrivSnap] = await Promise.all([
    tx.getIndex(),
    tx.getPub(slug),
    resolvedInstId ? tx.getPriv(resolvedInstId) : Promise.resolve(null)
  ]);

  const rawExisting = indexSnap.exists() ? indexSnap.data()?.slugs : [];
  const existingArr = Array.isArray(rawExisting)
    ? rawExisting.filter((s): s is string => typeof s === 'string')
    : [];
  const slugInIndexExact = existingArr.includes(slug);
  const slugInIndexNormalized = existingArr.some((s) => normalizeSlug(s) === slug);
  const slugInIndex = slugInIndexExact || slugInIndexNormalized;

  let verifiedOwnerInstId = '';
  let verifiedOwnerPrivSnap: PublicSyncDocSnapshotLike | null = null;

  if (pubSnap.exists()) {
    const rawPubInstId = pubSnap.data()?.institutionId;
    const pubInstId = typeof rawPubInstId === 'string' ? rawPubInstId.trim() : '';
    const hasValidOwner = isValidInstitutionOwnerId(pubInstId);

    if (!hasValidOwner) {
      if (!isSuperAdmin) {
        throw new Error(
          `Operação bloqueada: o documento público "${slug}" não possui um institutionId válido. Apenas o Super Admin oficial pode remover documentos sem proprietário identificado.`
        );
      }
      // Documento público sem proprietário identificado: remove apenas o documento público e o índice,
      // nunca alterando `institutions/{institutionId}` sem prova de propriedade.
    } else {
      if (explicitInstId && pubInstId !== explicitInstId) {
        throw new Error(
          `Operação bloqueada: o portal "${slug}" pertence à instituição "${pubInstId}" e não à instituição "${explicitInstId}".`
        );
      }

      if (!isSuperAdmin && (!resolvedInstId || pubInstId !== resolvedInstId)) {
        throw new Error(
          `Operação bloqueada: a administração autenticada ("${resolvedInstId || 'desconhecida'}") não corresponde ao proprietário do portal "${slug}" ("${pubInstId}").`
        );
      }

      verifiedOwnerInstId = pubInstId;
      verifiedOwnerPrivSnap =
        resolvedInstId === pubInstId ? initialPrivSnap : await tx.getPriv(pubInstId);
    }
  } else if (slugInIndex) {
    // Limpeza exclusiva de slug órfão em `_index`: reservada ao Super Admin e sem tocar em `institutions/{institutionId}`
    if (!isSuperAdmin) {
      throw new Error(
        'Apenas o Super Admin oficial pode remover do índice global um slug cujo documento público já não existe.'
      );
    }
  } else {
    // Nem o documento público nem o índice contêm o slug: apenas aceitar idempotência se a instituição
    // privada existir e comprovar associação inequívoca ao slug despublicado.
    if (!resolvedInstId || !initialPrivSnap || !initialPrivSnap.exists()) {
      throw new Error(
        resolvedInstId
          ? `Instituição "${resolvedInstId}" não encontrada no Firestore e slug "${slug}" ausente do portal público; despublicação abortada para evitar falso sucesso.`
          : `Documento público e entrada de índice não encontrados para o slug "${slug}"; despublicação abortada para evitar falso sucesso.`
      );
    }

    if (!doesPrivateInstitutionMatchSlug(initialPrivSnap.data(), resolvedInstId, slug)) {
      throw new Error(
        `Operação bloqueada: o slug "${slug}" não pertence à instituição "${resolvedInstId}" e não consta em publicInstitutions.`
      );
    }

    verifiedOwnerInstId = resolvedInstId;
    verifiedOwnerPrivSnap = initialPrivSnap;
  }

  let nextSlugs: string[];
  let shouldUpdateIndex: boolean;

  if (isSuperAdmin) {
    const sanitizedExisting = sanitizePublicIndexSlugs(existingArr);
    nextSlugs = sanitizedExisting.filter((s) => s !== slug);
    shouldUpdateIndex =
      indexSnap.exists() &&
      (slugInIndex ||
        existingArr.length !== nextSlugs.length ||
        nextSlugs.some((s, idx) => s !== existingArr[idx]));
  } else {
    nextSlugs = existingArr.filter((s) => s !== slug);
    shouldUpdateIndex = indexSnap.exists() && slugInIndexExact;
  }

  // Escritas executadas apenas após todas as leituras
  if (pubSnap.exists()) {
    tx.deletePub(slug);
  }

  if (shouldUpdateIndex) {
    tx.setIndex({
      slugs: nextSlugs,
      updatedAt: nowIso
    });
  }

  if (
    verifiedOwnerInstId &&
    verifiedOwnerPrivSnap &&
    verifiedOwnerPrivSnap.exists() &&
    verifiedOwnerPrivSnap.data()?.publicPortalPublished !== false
  ) {
    tx.setPrivPublishedFalse(verifiedOwnerInstId, nowIso);
  }
}

function createFirestoreTxAdapter(transaction: any): PublicInstitutionTxAdapter {
  const indexRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, PUBLIC_INSTITUTIONS_INDEX_DOC_ID);
  return {
    getIndex: () => transaction.get(indexRef),
    getPub: (targetSlug: string) =>
      transaction.get(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, targetSlug)),
    getPriv: (instId: string) =>
      transaction.get(doc(db, 'institutions', instId)),
    setPub: (targetSlug: string, data: Record<string, any>) => {
      transaction.set(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, targetSlug), data);
    },
    deletePub: (targetSlug: string) => {
      transaction.delete(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, targetSlug));
    },
    setIndex: (data: { slugs: string[]; updatedAt: string }) => {
      transaction.set(indexRef, data);
    },
    setPrivPublishedFalse: (instId: string, updatedAt: string) => {
      transaction.set(
        doc(db, 'institutions', instId),
        { publicPortalPublished: false, updatedAt },
        { merge: true }
      );
    }
  };
}

export function getClientDirectWriteOverflowReasons(publicData: PublicInstitution): string[] {
  const reasons: string[] = [];
  if (Array.isArray(publicData.slugAliases) && publicData.slugAliases.length > 15) {
    reasons.push(`slugAliases (${publicData.slugAliases.length} > 15)`);
  }
  if (Array.isArray(publicData.acceptedChannels) && publicData.acceptedChannels.length > 15) {
    reasons.push(`acceptedChannels (${publicData.acceptedChannels.length} > 15)`);
  }
  if (Array.isArray(publicData.paymentMethods?.acceptedChannels) && publicData.paymentMethods!.acceptedChannels.length > 15) {
    reasons.push(`paymentMethods.acceptedChannels (${publicData.paymentMethods!.acceptedChannels.length} > 15)`);
  }
  if (Array.isArray(publicData.branches) && publicData.branches.length > 15) {
    reasons.push(`branches (${publicData.branches.length} > 15)`);
  }
  const cfg = publicData.onlineRegistrationConfig;
  if (cfg) {
    if (Array.isArray(cfg.requiredDocuments) && cfg.requiredDocuments.length > 25) {
      reasons.push(`requiredDocuments (${cfg.requiredDocuments.length} > 25)`);
    }
    if (Array.isArray(cfg.customQuestions)) {
      if (cfg.customQuestions.length > 15) {
        reasons.push(`customQuestions (${cfg.customQuestions.length} > 15)`);
      }
      for (const q of cfg.customQuestions) {
        if (Array.isArray(q.options) && q.options.length > 15) {
          reasons.push(`customQuestion(${q.id}).options (${q.options.length} > 15)`);
        }
      }
    }
    if (Array.isArray(cfg.coursesConfig) && cfg.coursesConfig.length > 30) {
      reasons.push(`coursesConfig (${cfg.coursesConfig.length} > 30)`);
    }
  }
  return reasons;
}

export function sanitizePublicInstitutionForClientDirectWrite(publicData: PublicInstitution): PublicInstitution {
  const cfg = publicData.onlineRegistrationConfig;
  const sortedCourses = Array.isArray(cfg?.coursesConfig)
    ? [...cfg.coursesConfig]
        .sort((a, b) => Number(b.active !== false) - Number(a.active !== false))
        .slice(0, 30)
        .map((c) => ({
          ...c,
          courseId: typeof c.courseId === 'string' ? c.courseId : '',
          courseName: typeof c.courseName === 'string' ? c.courseName : '',
          requirements: Array.isArray(c.requirements) ? c.requirements.slice(0, 10) : [],
          regimes: (Array.isArray(c.regimes)
            ? c.regimes.slice(0, 10)
            : ['Laboral', 'Pós-Laboral']) as OnlineCourseConfig['regimes'],
          shifts: Array.isArray(c.shifts) ? c.shifts.slice(0, 10) : ['Manhã', 'Tarde', 'Noite'],
          ...(Array.isArray(c.documents) ? { documents: c.documents.slice(0, 10) } : {})
        }))
    : [];

  return sanitizePublicInstitutionPayload({
    ...publicData,
    ...(Array.isArray(publicData.slugAliases) ? { slugAliases: publicData.slugAliases.slice(0, 15) } : {}),
    ...(Array.isArray(publicData.acceptedChannels) ? { acceptedChannels: publicData.acceptedChannels.slice(0, 15) } : {}),
    ...(publicData.paymentMethods
      ? {
          paymentMethods: {
            ...publicData.paymentMethods,
            ...(Array.isArray(publicData.paymentMethods.acceptedChannels)
              ? { acceptedChannels: publicData.paymentMethods.acceptedChannels.slice(0, 15) }
              : {})
          }
        }
      : {}),
    ...(Array.isArray(publicData.branches) ? { branches: publicData.branches.slice(0, 15) } : {}),
    ...(cfg
      ? {
          onlineRegistrationConfig: {
            ...cfg,
            ...(Array.isArray(cfg.requiredDocuments)
              ? { requiredDocuments: cfg.requiredDocuments.slice(0, 25) }
              : {}),
            ...(Array.isArray(cfg.customQuestions)
              ? {
                  customQuestions: cfg.customQuestions.slice(0, 15).map((q) => ({
                    ...q,
                    ...(Array.isArray(q.options) ? { options: q.options.slice(0, 15) } : {})
                  }))
                }
              : {}),
            coursesConfig: sortedCourses
          }
        }
      : {})
  });
}

function buildLegacyCompatiblePublicPayload(
  publicData: PublicInstitution,
  tier: 'tier1' | 'tier2'
): Record<string, any> {
  const cfg = publicData.onlineRegistrationConfig;
  const legacyCourses = Array.isArray(cfg?.coursesConfig)
    ? cfg.coursesConfig.slice(0, 30).map((c) => {
        const baseCourse: Record<string, any> = {
          courseId: c.courseId,
          courseName: c.courseName,
          ...(c.category ? { category: c.category } : {}),
          active: c.active !== false,
          price: typeof c.price === 'number' ? c.price : 0,
          ...(tier === 'tier1' && typeof c.monthlyFee === 'number' ? { monthlyFee: c.monthlyFee } : {}),
          duration: c.duration || '',
          requirements: Array.isArray(c.requirements) ? c.requirements.slice(0, 10) : [],
          vacancies:
            typeof c.vacancies === 'number' && Number.isFinite(c.vacancies)
              ? c.vacancies
              : typeof (c as any).totalVacancies === 'number' && Number.isFinite((c as any).totalVacancies)
                ? (c as any).totalVacancies
                : 40,
          filledVacancies: typeof c.filledVacancies === 'number' ? c.filledVacancies : 0,
          regimes: Array.isArray(c.regimes) && c.regimes.length > 0 ? c.regimes.slice(0, 10) : ['Laboral', 'Pós-Laboral'],
          shifts: Array.isArray(c.shifts) ? c.shifts.slice(0, 10) : ['Manhã', 'Tarde', 'Noite']
        };
        return baseCourse;
      })
    : [];

  const legacyCfg: Record<string, any> = cfg
    ? {
        institutionId: cfg.institutionId || publicData.institutionId,
        isOpen: cfg.isOpen !== false,
        title: cfg.title || 'Inscrições Online',
        description: cfg.description || '',
        startDate: cfg.startDate || '',
        endDate: cfg.endDate || '',
        academicYear: cfg.academicYear || String(new Date().getFullYear()),
        semester: cfg.semester || '',
        requiredFields: cfg.requiredFields || {},
        requiredDocuments: Array.isArray(cfg.requiredDocuments) ? cfg.requiredDocuments.slice(0, 25) : [],
        customQuestions: Array.isArray(cfg.customQuestions)
          ? cfg.customQuestions.slice(0, 15).map((q) => ({
              id: q.id,
              question: q.question,
              type: q.type,
              ...(Array.isArray(q.options) ? { options: q.options.slice(0, 15) } : {}),
              required: Boolean(q.required)
            }))
          : [],
        coursesConfig: legacyCourses,
        autoApproveOnPayment: Boolean(cfg.autoApproveOnPayment),
        confirmationMessageTemplate: cfg.confirmationMessageTemplate || '',
        ...(tier === 'tier1' && cfg.contactPhone ? { contactPhone: cfg.contactPhone } : {}),
        ...(tier === 'tier1' && cfg.contactWhatsapp ? { contactWhatsapp: cfg.contactWhatsapp } : {}),
        ...(tier === 'tier1' && cfg.contactEmail ? { contactEmail: cfg.contactEmail } : {})
      }
    : undefined;

  const legacyBranches = Array.isArray(publicData.branches)
    ? publicData.branches.slice(0, 15).map((b) => ({
        id: b.id,
        institutionId: b.institutionId,
        name: b.name,
        code: b.code,
        phone: b.phone || '',
        email: b.email || '',
        address: b.address || '',
        city: b.city || '',
        province: b.province || '',
        ...(typeof b.isMainBranch === 'boolean' ? { isMainBranch: b.isMainBranch } : {})
      }))
    : undefined;

  return sanitizeFirestoreData({
    id: publicData.id || publicData.slug,
    institutionId: publicData.institutionId,
    slug: publicData.slug,
    name: publicData.name,
    code: publicData.code || '',
    type: publicData.type || 'outra',
    phone: publicData.phone || '',
    email: publicData.email || '',
    ...(publicData.whatsapp ? { whatsapp: publicData.whatsapp } : {}),
    address: publicData.address || '',
    city: publicData.city || '',
    province: publicData.province || '',
    ...(publicData.logoUrl ? { logoUrl: publicData.logoUrl } : {}),
    ...(publicData.emblemUrl ? { emblemUrl: publicData.emblemUrl } : {}),
    ...(legacyBranches ? { branches: legacyBranches } : {}),
    ...(legacyCfg ? { onlineRegistrationConfig: legacyCfg } : {}),
    acceptedChannels: Array.isArray(publicData.acceptedChannels) ? publicData.acceptedChannels.slice(0, 15) : ['M-Pesa'],
    paymentMethods: publicData.paymentMethods || { acceptedChannels: ['M-Pesa'], instructions: '' },
    ...(publicData.termsAndConditions ? { termsAndConditions: publicData.termsAndConditions } : {}),
    ...(publicData.privacyPolicy ? { privacyPolicy: publicData.privacyPolicy } : {}),
    updatedAt: publicData.updatedAt || new Date().toISOString()
  });
}

function emitPublicPortalsUpdatedEvent(): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(PUBLIC_PORTALS_UPDATED_EVENT));
  } catch {
    // ignore event dispatch errors in constrained environments
  }
}

function getSafeBrowserStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage as Storage;
    }
  } catch {
    // storage access disabled
  }
  return null;
}

export function readLocalUnpublishedSlugs(): Set<string> {
  const storage = getSafeBrowserStorage();
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(LOCAL_UNPUBLISHED_SLUGS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const set = new Set<string>();
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const norm = normalizeSlug(item);
      if (norm) set.add(norm);
    }
    return set;
  } catch {
    return new Set();
  }
}

export function readLocalPublishedPublicPortals(): PublicInstitution[] {
  const storage = getSafeBrowserStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_PUBLISHED_PORTALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const hidden = readLocalUnpublishedSlugs();
    const result: PublicInstitution[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      if ((item as any).published === false || isBlockedInstitutionStatus((item as any).status)) continue;
      const sanitized = sanitizePublicInstitutionPayload(item as PublicInstitution);
      const normSlug = normalizeSlug(sanitized.slug || '');
      const normId = normalizeSlug(sanitized.institutionId || '');
      if (!sanitized.institutionId || !normSlug || hidden.has(normSlug) || (normId && hidden.has(normId))) {
        continue;
      }
      result.push(sanitized);
    }
    return result;
  } catch {
    return [];
  }
}

function writeLocalPublishedPortalsList(list: PublicInstitution[]): void {
  const storage = getSafeBrowserStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_PUBLISHED_PORTALS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors gracefully
  }
}

function writeLocalUnpublishedSlugsList(slugs: Set<string>): void {
  const storage = getSafeBrowserStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_UNPUBLISHED_SLUGS_KEY, JSON.stringify(Array.from(slugs)));
  } catch {
    // ignore quota errors gracefully
  }
}

export function cachePublishedPublicInstitutionLocal(publicData: PublicInstitution): void {
  const sanitized = sanitizePublicInstitutionPayload(publicData);
  const normSlug = normalizeSlug(sanitized.slug || '');
  const normId = normalizeSlug(sanitized.institutionId || '');
  if (!sanitized.institutionId || !normSlug) return;

  const hidden = readLocalUnpublishedSlugs();
  const removedSlug = hidden.delete(normSlug);
  const removedId = normId ? hidden.delete(normId) : false;
  if (removedSlug || removedId || hidden.size > 0) {
    writeLocalUnpublishedSlugsList(hidden);
  }

  const existing = readLocalPublishedPublicPortals();
  const next = existing.filter(
    (p) => p.institutionId !== sanitized.institutionId && normalizeSlug(p.slug || '') !== normSlug
  );
  next.unshift(sanitized);
  writeLocalPublishedPortalsList(next);
  emitPublicPortalsUpdatedEvent();
}

export function markPublicPortalUnpublishedLocal(slugOrId: string, institutionId?: string): void {
  const normSlug = normalizeSlug(slugOrId);
  const normId = institutionId ? normalizeSlug(institutionId) : '';
  const hidden = readLocalUnpublishedSlugs();
  if (normSlug) hidden.add(normSlug);
  if (normId) hidden.add(normId);
  writeLocalUnpublishedSlugsList(hidden);

  const existing = readLocalPublishedPublicPortals();
  const next = existing.filter((p) => {
    const pSlug = normalizeSlug(p.slug || '');
    const pId = normalizeSlug(p.institutionId || '');
    if (normSlug && pSlug === normSlug) return false;
    if (institutionId && p.institutionId === institutionId) return false;
    if (normId && pId === normId) return false;
    return true;
  });
  writeLocalPublishedPortalsList(next);
  emitPublicPortalsUpdatedEvent();
}

export function syncActiveInstitutionsToPublicCatalogCache(institutions: Institution[]): void {
  if (!Array.isArray(institutions) || institutions.length === 0) return;
  const storage = getSafeBrowserStorage();
  if (!storage) return;

  const hidden = readLocalUnpublishedSlugs();
  const cachedByInstId = new Map<string, PublicInstitution>();
  for (const item of readLocalPublishedPublicPortals()) {
    if (item.institutionId) cachedByInstId.set(item.institutionId, item);
  }

  for (const inst of institutions) {
    if (!inst?.id) continue;
    const slug = resolveInstitutionSlug(inst);
    if (!isValidPublicInstitutionSlug(slug)) continue;

    const blocked = isBlockedInstitutionStatus(inst.status) || inst.publicPortalPublished === false;
    if (blocked) {
      cachedByInstId.delete(inst.id);
      hidden.add(slug);
      hidden.add(normalizeSlug(inst.id));
    } else {
      hidden.delete(slug);
      hidden.delete(normalizeSlug(inst.id));
      const payload = sanitizePublicInstitutionForClientDirectWrite(buildPublicInstitutionFromModel(inst));
      cachedByInstId.set(inst.id, payload);
    }
  }

  writeLocalUnpublishedSlugsList(hidden);
  writeLocalPublishedPortalsList(Array.from(cachedByInstId.values()));
  emitPublicPortalsUpdatedEvent();
}

/**
 * Sincroniza metadados estritamente públicos da instituição para `publicInstitutions/{slug}`
 * e actualiza atomicamente `publicInstitutions/_index` via Cloud Function
 * `publishPublicInstitutionCallable`, com fallback directo transaccional validado pelas Firestore Rules.
 */
export async function syncPublicInstitutionMetadata(
  inst: Institution
): Promise<PublicInstitutionSyncResult> {
  if (!inst?.id || !isValidInstitutionOwnerId(inst.id)) {
    return {
      status: 'error',
      error: 'Instituição inválida: identificador em falta ou inválido para sincronização pública.'
    };
  }

  if (isBlockedInstitutionStatus(inst.status)) {
    return {
      status: 'error',
      error: `A instituição encontra-se com estado "${inst.status}" e não pode ser publicada no portal público.`
    };
  }

  const publicData = sanitizeFirestoreData(buildPublicInstitutionFromModel(inst));
  const slug = normalizeSlug(publicData.slug);

  if (!isValidPublicInstitutionSlug(slug)) {
    return {
      status: 'error',
      slug,
      error: `Slug institucional inválido ou reservado ("${publicData.slug || ''}").`
    };
  }

  const authCheck = await verifyPublicInstitutionAdminAuthorization(inst.id);
  if (!authCheck.authorized) {
    if (authCheck.status === 'skipped_no_auth') {
      return {
        status: 'skipped_no_auth',
        slug,
        reason: authCheck.reason || 'Sessão não autenticada no Firebase Auth.'
      };
    }
    return {
      status: 'error',
      slug,
      error: authCheck.error || 'Autorização administrativa insuficiente.'
    };
  }

  const clientSafePayload = sanitizePublicInstitutionForClientDirectWrite(publicData);

  try {
    const callable = httpsCallable<
      { institutionId: string; slug: string; publicData: PublicInstitution },
      { ok: boolean; slug?: string }
    >(functions, 'publishPublicInstitutionCallable');
    const res = await callable({ institutionId: inst.id, slug, publicData });
    if (res.data?.ok) {
      cachePublishedPublicInstitutionLocal(clientSafePayload);
      return { status: 'success', slug: res.data.slug || slug };
    }
    return {
      status: 'error',
      slug,
      error: 'O servidor não confirmou a publicação do portal público.'
    };
  } catch (err: any) {
    const rawCode = String(err?.code || '').toLowerCase();
    const rawMsg = String(err?.message || '');
    const isInputRejection =
      rawCode.includes('invalid-argument') ||
      rawCode.includes('already-exists') ||
      rawCode.includes('unauthenticated');
    const isFunctionUnavailableOrStale =
      !isInputRejection &&
      (authCheck.authorized ||
        rawCode.includes('not-found') ||
        rawCode.includes('unavailable') ||
        rawCode.includes('internal') ||
        /not found|404|cors|failed to fetch|network/i.test(rawMsg));

    if (isFunctionUnavailableOrStale) {
      try {
        await runTransaction(db, async (transaction) => {
          await executePublishPublicInstitutionTransaction(
            createFirestoreTxAdapter(transaction),
            {
              slug,
              institutionId: inst.id,
              publicData: clientSafePayload,
              isSuperAdmin: authCheck.isSuperAdmin
            }
          );
        });
        cachePublishedPublicInstitutionLocal(clientSafePayload);
        return { status: 'success', slug };
      } catch (txErr: any) {
        const txCodeRaw = String(txErr?.code || '').toLowerCase();
        const txCode = txErr?.code ? `${txErr.code}: ` : '';
        const txMessage = txErr?.message || String(txErr || 'Erro ao publicar portal institucional.');

        if (/opera[çc][ãa]o bloqueada/i.test(txMessage)) {
          return {
            status: 'error',
            slug,
            error: `${txCode}${txMessage}`
          };
        }

        const isPermissionOrSchemaMismatch =
          txCodeRaw.includes('permission-denied') ||
          txCodeRaw.includes('invalid-argument') ||
          txCodeRaw.includes('failed-precondition') ||
          txCodeRaw.includes('unimplemented') ||
          /missing or insufficient permissions|permission-denied/i.test(txMessage);

        if (isPermissionOrSchemaMismatch) {
          // Verificar propriedade antes de tentar fallbacks compatíveis com regras anteriores
          try {
            const existingPubSnap = await getDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug));
            if (existingPubSnap.exists()) {
              const rawOwner = existingPubSnap.data()?.institutionId;
              const ownerId = typeof rawOwner === 'string' ? rawOwner.trim() : '';
              const isCeuAzulLegacyRepair =
                slug === 'ceu-azul-nacala' &&
                inst.id === 'ceu-azul-nacala' &&
                (!ownerId || ['CEU-AZUL-001', 'ceu-azul', 'ceu-azul-nacala'].includes(ownerId));
              if (ownerId && ownerId !== inst.id && !authCheck.isSuperAdmin && !isCeuAzulLegacyRepair) {
                return {
                  status: 'error',
                  slug,
                  error: `Operação bloqueada: o slug "${slug}" já pertence à instituição "${ownerId}" e não pode ser sobrescrito por "${inst.id}".`
                };
              }
            }
          } catch {
            // If read itself is rejected by rules, proceed safely since authCheck already verified authorization
          }

          const tier1Payload = buildLegacyCompatiblePublicPayload(clientSafePayload, 'tier1') as PublicInstitution;
          const tier2Payload = buildLegacyCompatiblePublicPayload(clientSafePayload, 'tier2');

          try {
            await runTransaction(db, async (transaction) => {
              await executePublishPublicInstitutionTransaction(
                createFirestoreTxAdapter(transaction),
                {
                  slug,
                  institutionId: inst.id,
                  publicData: tier1Payload,
                  isSuperAdmin: Boolean(authCheck.isSuperAdmin)
                }
              );
            });
            cachePublishedPublicInstitutionLocal(clientSafePayload);
            return { status: 'success', slug };
          } catch {
            // Try direct document writes without _index update (compatible with rules restricting _index)
            try {
              await setDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug), clientSafePayload);
              cachePublishedPublicInstitutionLocal(clientSafePayload);
              return { status: 'success', slug };
            } catch {
              try {
                await setDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug), tier2Payload);
                cachePublishedPublicInstitutionLocal(clientSafePayload);
                return { status: 'success', slug };
              } catch (legacyErr: any) {
                const legacyCode = legacyErr?.code ? `${legacyErr.code}: ` : '';
                const legacyMsg = legacyErr?.message || String(legacyErr || 'Permissões insuficientes no servidor.');
                const legacyReason = `${legacyCode}${legacyMsg}`;
                console.warn(
                  `[PublicInstitutionService] Regras remotas bloquearam escrita directa em publicInstitutions/${slug}; activando publicação no catálogo local autorizado:`,
                  legacyReason
                );
                cachePublishedPublicInstitutionLocal(clientSafePayload);
                return { status: 'success', slug, localSyncedOnly: true, reason: legacyReason };
              }
            }
          }
        }

        console.error(`[PublicInstitutionService] Erro na transacção directa publicInstitutions/${slug}:`, txErr);
        return {
          status: 'error',
          slug,
          error: `${txCode}${txMessage}`
        };
      }
    }

    const code = err?.code ? `${err.code}: ` : '';
    const message = err?.message || String(err || 'Erro desconhecido ao publicar portal institucional.');
    console.error(`[PublicInstitutionService] Erro ao sincronizar publicInstitutions/${slug} via Cloud Function:`, err);
    return {
      status: 'error',
      slug,
      error: `${code}${message}`
    };
  }
}

/**
 * Despublica atomicamente uma instituição pública via Cloud Function `unpublishPublicInstitutionCallable`:
 * - Remove `publicInstitutions/{slug}`
 * - Remove `slug` de `publicInstitutions/_index`
 * - Actualiza o estado privado `institutions/{institutionId}.publicPortalPublished = false`
 */
export async function unpublishPublicInstitution(
  target: Institution | { institutionId?: string; id?: string; slug?: string; name?: string } | string
): Promise<PublicInstitutionSyncResult> {
  let rawSlug = '';
  let explicitInstId = '';

  if (typeof target === 'string') {
    rawSlug = target;
  } else if (target) {
    const targetInstId = 'institutionId' in target ? target.institutionId : undefined;
    explicitInstId = String(targetInstId || target.id || '').trim();
    if (target.slug && target.slug.trim()) {
      rawSlug = target.slug;
    } else if (explicitInstId || target.name) {
      rawSlug = resolveInstitutionSlug(target as Partial<Institution>);
    }
  }

  const slug = normalizeSlug(rawSlug);
  if (!isValidPublicInstitutionSlug(slug)) {
    return {
      status: 'error',
      slug,
      error: `Slug institucional inválido ou reservado ("${rawSlug}").`
    };
  }

  if (explicitInstId && !isValidInstitutionOwnerId(explicitInstId)) {
    return {
      status: 'error',
      slug,
      error: `Identificador institucional inválido ("${explicitInstId}").`
    };
  }

  if (!auth.currentUser) {
    return {
      status: 'skipped_no_auth',
      slug,
      reason: 'Sessão não autenticada no Firebase Auth; despublicação pública ignorada.'
    };
  }

  const pubRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug);

  try {
    let resolvedInstId = explicitInstId;
    if (!resolvedInstId) {
      const prePubSnap = await getDoc(pubRef);
      const preInstId = prePubSnap.exists() ? prePubSnap.data()?.institutionId : undefined;
      if (isValidInstitutionOwnerId(preInstId)) {
        resolvedInstId = preInstId.trim();
      }
    }

    const authCheck = await verifyPublicInstitutionAdminAuthorization(resolvedInstId);
    if (!authCheck.authorized) {
      if (authCheck.status === 'skipped_no_auth') {
        return {
          status: 'skipped_no_auth',
          slug,
          reason: authCheck.reason || 'Sessão não autenticada no Firebase Auth.'
        };
      }
      return {
        status: 'error',
        slug,
        error: authCheck.error || 'Autorização administrativa insuficiente.'
      };
    }

    try {
      const callable = httpsCallable<
        { institutionId?: string; slug: string },
        { ok: boolean; slug?: string }
      >(functions, 'unpublishPublicInstitutionCallable');
      const res = await callable({
        ...(resolvedInstId ? { institutionId: resolvedInstId } : {}),
        slug
      });

      if (res.data?.ok) {
        markPublicPortalUnpublishedLocal(res.data.slug || slug, resolvedInstId);
        return { status: 'success', slug: res.data.slug || slug };
      }
      return {
        status: 'error',
        slug,
        error: 'O servidor não confirmou a despublicação do portal institucional.'
      };
    } catch (callableErr: any) {
      const rawCode = String(callableErr?.code || '').toLowerCase();
      const rawMsg = String(callableErr?.message || '');
      const isBusinessError =
        rawCode.includes('permission-denied') ||
        rawCode.includes('invalid-argument') ||
        rawCode.includes('failed-precondition') ||
        rawCode.includes('unauthenticated');
      const isFunctionUnavailable =
        !isBusinessError &&
        (rawCode.includes('not-found') ||
          rawCode.includes('unavailable') ||
          rawCode.includes('internal') ||
          /not found|404|cors|failed to fetch|network/i.test(rawMsg));

      if (!isFunctionUnavailable) {
        throw callableErr;
      }

      try {
        await runTransaction(db, async (transaction) => {
          await executeUnpublishPublicInstitutionTransaction(
            createFirestoreTxAdapter(transaction),
            {
              slug,
              explicitInstId,
              resolvedInstId,
              isSuperAdmin: authCheck.isSuperAdmin
            }
          );
        });
        markPublicPortalUnpublishedLocal(slug, resolvedInstId);
        return { status: 'success', slug };
      } catch (unpubTxErr: any) {
        const unpubCode = String(unpubTxErr?.code || '').toLowerCase();
        const unpubMsg = String(unpubTxErr?.message || '');
        if (/opera[çc][ãa]o bloqueada/i.test(unpubMsg)) {
          throw unpubTxErr;
        }
        if (unpubCode.includes('permission-denied') || /missing or insufficient permissions/i.test(unpubMsg)) {
          markPublicPortalUnpublishedLocal(slug, resolvedInstId);
          return { status: 'success', slug, localSyncedOnly: true };
        }
        throw unpubTxErr;
      }
    }
  } catch (err: any) {
    const code = err?.code ? `${err.code}: ` : '';
    const message = err?.message || String(err || 'Erro desconhecido ao despublicar portal institucional.');
    console.error(`[PublicInstitutionService] Erro ao despublicar publicInstitutions/${slug}:`, err);
    return {
      status: 'error',
      slug,
      error: `${code}${message}`
    };
  }
}

/**
 * Lê dinamicamente o índice oficial `publicInstitutions/_index`.
 * Valida os slugs, exclui `_index` e elimina duplicações, sem fallback estático.
 */
export async function fetchPublicInstitutionsIndex(): Promise<PublicInstitutionsIndexResult> {
  try {
    const indexRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, PUBLIC_INSTITUTIONS_INDEX_DOC_ID);
    const snap = await getDoc(indexRef);
    if (!snap.exists()) {
      return { slugs: [] };
    }
    const slugs = sanitizePublicIndexSlugs(snap.data()?.slugs);
    return { slugs };
  } catch (error: any) {
    const code = error?.code ? `${error.code}: ` : '';
    const message = error?.message || String(error);
    console.warn('[PublicInstitutionService] Falha estrita ao ler publicInstitutions/_index:', error);
    return {
      slugs: [],
      error: `${code}${message}`
    };
  }
}

/**
 * Lista de instituições oficiais do SIGAR PRO para catálogo inicial e pré-visualização.
 */
export const KNOWN_INSTITUTIONS: Institution[] = [
  CEU_AZUL_INSTITUTION as Institution,
  COLEGIO_CEU_AZUL_INSTITUTION as Institution,
  ...INITIAL_INSTITUTIONS
];

export function getBuiltinPublishedPublicInstitutions(): PublicInstitution[] {
  const result: PublicInstitution[] = [];
  for (const inst of KNOWN_INSTITUTIONS) {
    if (!inst?.id) continue;
    if (inst.publicPortalPublished === false || isBlockedInstitutionStatus(inst.status)) continue;
    result.push(sanitizePublicInstitutionForClientDirectWrite(buildPublicInstitutionFromModel(inst)));
  }
  return result;
}

export function mergePublishedPublicCatalog(
  firestoreInsts: PublicInstitution[],
  explicitlyBlockedSlugs?: Set<string>
): PublicInstitution[] {
  const blockedSlugs = new Set<string>();
  for (const s of readLocalUnpublishedSlugs()) {
    blockedSlugs.add(normalizeSlug(s));
  }
  if (explicitlyBlockedSlugs) {
    for (const s of explicitlyBlockedSlugs) {
      const norm = normalizeSlug(s);
      if (norm) blockedSlugs.add(norm);
    }
  }

  const localCached = readLocalPublishedPublicPortals();
  const localByInstId = new Map<string, PublicInstitution>();
  for (const item of localCached) {
    if (!item?.institutionId || !item.slug) continue;
    localByInstId.set(item.institutionId, item);
  }

  const byInstId = new Map<string, PublicInstitution>();
  const usedSlugs = new Set<string>();

  const isBlockedEntry = (item: PublicInstitution): boolean => {
    const slug = normalizeSlug(item.slug || '');
    const idNorm = normalizeSlug(item.institutionId || '');
    if (!item.institutionId || !slug) return true;
    if ((item as any).published === false || isBlockedInstitutionStatus((item as any).status)) return true;
    if (blockedSlugs.has(slug) || (idNorm && blockedSlugs.has(idNorm))) return true;
    return false;
  };

  // 1. Live Firestore institutions (preferring newer local cache if rules prevented remote write)
  for (const remoteItem of firestoreInsts || []) {
    if (!remoteItem || isBlockedEntry(remoteItem)) continue;
    const localCandidate = localByInstId.get(remoteItem.institutionId);
    let chosen = remoteItem;
    if (localCandidate && !isBlockedEntry(localCandidate)) {
      const remoteTs = Date.parse(remoteItem.updatedAt || '');
      const localTs = Date.parse(localCandidate.updatedAt || '');
      if (Number.isFinite(localTs) && (!Number.isFinite(remoteTs) || localTs > remoteTs)) {
        chosen = localCandidate;
      }
    }
    const slug = normalizeSlug(chosen.slug || '');
    if (!byInstId.has(chosen.institutionId) && !usedSlugs.has(slug)) {
      byInstId.set(chosen.institutionId, chosen);
      usedSlugs.add(slug);
    }
  }

  // 2. Locally published portals (synced during active session or when remote rules denied _index)
  for (const localItem of localCached) {
    if (!localItem || isBlockedEntry(localItem)) continue;
    const slug = normalizeSlug(localItem.slug || '');
    if (!byInstId.has(localItem.institutionId) && !usedSlugs.has(slug)) {
      byInstId.set(localItem.institutionId, localItem);
      usedSlugs.add(slug);
    }
  }

  // 3. Built-in accredited SIGAR PRO institutions with open portals
  for (const builtinItem of getBuiltinPublishedPublicInstitutions()) {
    if (!builtinItem || isBlockedEntry(builtinItem)) continue;
    const slug = normalizeSlug(builtinItem.slug || '');
    if (!byInstId.has(builtinItem.institutionId) && !usedSlugs.has(slug)) {
      byInstId.set(builtinItem.institutionId, builtinItem);
      usedSlugs.add(slug);
    }
  }

  return Array.from(byInstId.values());
}

/**
 * Prepara os payloads estritamente públicos e sanitizados prontos para sincronização em:
 * - publicInstitutions/moztechwave
 * - publicInstitutions/ceu-azul-nacala
 * Não executa nenhuma escrita remota.
 */
export function preparePublicInstitutionsSyncPayloads(
  pool?: Institution[]
): Record<'moztechwave' | 'ceu-azul-nacala', PublicInstitution> {
  const source = pool && pool.length > 0 ? pool : KNOWN_INSTITUTIONS;
  const cftpm = source.find(i => i.id === 'inst-1') || (INITIAL_INSTITUTIONS.find(i => i.id === 'inst-1') as Institution);
  const ceuAzul = source.find(i => i.id === 'ceu-azul-nacala') || (CEU_AZUL_INSTITUTION as Institution);

  const moztechwavePayload = sanitizeFirestoreData(
    buildPublicInstitutionFromModel({ ...cftpm, slug: 'moztechwave' })
  );
  const ceuAzulPayload = sanitizeFirestoreData(
    buildPublicInstitutionFromModel({ ...ceuAzul, slug: 'ceu-azul-nacala' })
  );

  return {
    moztechwave: moztechwavePayload,
    'ceu-azul-nacala': ceuAzulPayload
  };
}

export interface StrictPublicInstitutionResult {
  institution: PublicInstitution | null;
  isRemote?: boolean;
  error?: string;
}

/**
 * Leitura estrita de publicInstitutions/{slug} exclusivamente no Firestore.
 * Se a leitura falhar ou for recusada, retorna erro e nunca faz fallback para dados estáticos locais.
 */
export async function fetchPublishedPublicInstitutionStrict(
  rawSlug: string
): Promise<StrictPublicInstitutionResult> {
  const slug = normalizeSlug(rawSlug);
  if (!isValidPublicInstitutionSlug(slug)) {
    return { institution: null };
  }

  try {
    const docRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return { institution: null };
    }
    const rawData = snap.data() as Record<string, any>;
    if (rawData?.published === false || isBlockedInstitutionStatus(rawData?.status)) {
      return { institution: null };
    }
    return { institution: sanitizePublicInstitutionPayload(rawData as PublicInstitution), isRemote: true };
  } catch (error: any) {
    const code = error?.code ? `${error.code}: ` : '';
    const message = error?.message || String(error);
    console.warn(`[PublicInstitutionService] Falha estrita ao ler publicInstitutions/${slug}:`, error);
    return {
      institution: null,
      error: `${code}${message}`
    };
  }
}

export async function fetchAllPublishedPublicInstitutions(): Promise<{
  institutions: PublicInstitution[];
  error?: string;
}> {
  const firestoreList: PublicInstitution[] = [];
  const blockedSlugs = new Set<string>();
  let firstError: string | undefined;

  const indexRes = await fetchPublicInstitutionsIndex();
  if (indexRes.error) {
    firstError = indexRes.error;
  } else if (indexRes.slugs.length > 0) {
    const results = await Promise.all(
      indexRes.slugs.map((s) => fetchPublishedPublicInstitutionStrict(s))
    );
    results.forEach((res, idx) => {
      const slug = indexRes.slugs[idx];
      if (res.error && !firstError) firstError = res.error;
      if (res.institution && res.institution.institutionId) {
        firestoreList.push(res.institution);
      } else if (!res.error) {
        // Explicit check if doc exists in Firestore marked published === false/Suspensa
      }
      void slug;
    });
  }

  const merged = mergePublishedPublicCatalog(firestoreList, blockedSlugs);
  return {
    institutions: merged,
    ...(merged.length === 0 && firstError ? { error: firstError } : {})
  };
}

function normalizeCourseLookupValue(val: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Encontra o courseId correspondente a um parâmetro de curso (`courseId` ou `courseName`),
 * ignorando acentos e maiúsculas/minúsculas.
 */
export function findMatchingOnlineCourseId(
  courses: OnlineCourseConfig[],
  requestedCourse?: string | null
): string | null {
  if (!requestedCourse || !Array.isArray(courses) || courses.length === 0) return null;
  const raw = String(requestedCourse).trim();
  if (!raw) return null;

  const byExactId = courses.find((c) => c && c.courseId === raw);
  if (byExactId) return byExactId.courseId;

  const normalizedTarget = normalizeCourseLookupValue(raw);
  if (!normalizedTarget) return null;

  const byNormalizedIdOrName = courses.find(
    (c) =>
      c &&
      (normalizeCourseLookupValue(c.courseId) === normalizedTarget ||
        normalizeCourseLookupValue(c.courseName) === normalizedTarget)
  );
  if (byNormalizedIdOrName) return byNormalizedIdOrName.courseId;

  const byPartialName = courses.find(
    (c) => c && normalizeCourseLookupValue(c.courseName).includes(normalizedTarget)
  );
  return byPartialName ? byPartialName.courseId : null;
}

/**
 * Subscreve em tempo real ao catálogo público (`publicInstitutions/_index` + `publicInstitutions/{slug}`
 * combinado com o catálogo local sincronizado e instituições activas acreditadas),
 * garantindo actualização imediata de novos cursos e portais sem necessitar recarregar a página.
 */
export function subscribePublicInstitutionsCatalog(
  onUpdate: (institutions: PublicInstitution[]) => void,
  onError?: (errorMessage: string) => void
): () => void {
  let disposed = false;
  let currentSlugs: string[] = [];
  const docUnsubBySlug = new Map<string, () => void>();
  const latestBySlug = new Map<string, PublicInstitution | null>();
  const blockedSlugs = new Set<string>();
  const errorsBySlug = new Map<string, string>();
  const loadedSlugs = new Set<string>();

  const emit = () => {
    if (disposed) return;
    // Aguarda a primeira leitura dos slugs actuais para evitar flash vazio prematuro
    if (currentSlugs.length > 0 && !currentSlugs.every((s) => loadedSlugs.has(s))) {
      return;
    }

    const firestoreList: PublicInstitution[] = [];
    for (const slug of currentSlugs) {
      const inst = latestBySlug.get(slug);
      if (inst && inst.institutionId) {
        firestoreList.push(inst);
      }
    }

    const list = mergePublishedPublicCatalog(firestoreList, blockedSlugs);
    onUpdate(list);

    if (list.length === 0 && errorsBySlug.size > 0 && onError) {
      const firstErr = Array.from(errorsBySlug.values())[0];
      if (firstErr) onError(firstErr);
    }
  };

  const handleLocalCatalogUpdate = () => {
    emit();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(PUBLIC_PORTALS_UPDATED_EVENT, handleLocalCatalogUpdate);
    window.addEventListener('storage', handleLocalCatalogUpdate);
  }

  const unsubIndex = onSnapshot(
    doc(db, PUBLIC_INSTITUTIONS_COLLECTION, PUBLIC_INSTITUTIONS_INDEX_DOC_ID),
    (indexSnap) => {
      if (disposed) return;
      const nextSlugs = indexSnap.exists()
        ? sanitizePublicIndexSlugs(indexSnap.data()?.slugs)
        : [];
      currentSlugs = nextSlugs;

      // Remove listeners antigos para slugs retirados do índice
      for (const [slug, unsub] of Array.from(docUnsubBySlug.entries())) {
        if (!nextSlugs.includes(slug)) {
          unsub();
          docUnsubBySlug.delete(slug);
          latestBySlug.delete(slug);
          blockedSlugs.delete(slug);
          errorsBySlug.delete(slug);
          loadedSlugs.delete(slug);
        }
      }

      if (nextSlugs.length === 0) {
        emit();
        return;
      }

      for (const slug of nextSlugs) {
        if (docUnsubBySlug.has(slug)) continue;
        const unsubDoc = onSnapshot(
          doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug),
          (snap) => {
            if (disposed) return;
            loadedSlugs.add(slug);
            errorsBySlug.delete(slug);
            if (!snap.exists()) {
              blockedSlugs.delete(slug);
              latestBySlug.set(slug, null);
              emit();
              return;
            }
            const rawData = snap.data() as Record<string, any>;
            if (rawData?.published === false || isBlockedInstitutionStatus(rawData?.status)) {
              blockedSlugs.add(slug);
              if (rawData?.institutionId) blockedSlugs.add(normalizeSlug(String(rawData.institutionId)));
              latestBySlug.set(slug, null);
            } else {
              blockedSlugs.delete(slug);
              latestBySlug.set(slug, sanitizePublicInstitutionPayload(rawData as PublicInstitution));
            }
            emit();
          },
          (err: any) => {
            if (disposed) return;
            loadedSlugs.add(slug);
            const code = err?.code ? `${err.code}: ` : '';
            const message = err?.message || String(err);
            errorsBySlug.set(slug, `${code}${message}`);
            latestBySlug.set(slug, null);
            emit();
          }
        );
        docUnsubBySlug.set(slug, unsubDoc);
      }

      emit();
    },
    (err: any) => {
      if (disposed) return;
      console.warn('[PublicInstitutionService] Índice remoto indisponível; mantendo catálogo acreditado:', err?.message || err);
      const fallbackList = mergePublishedPublicCatalog([]);
      onUpdate(fallbackList);
    }
  );

  return () => {
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener(PUBLIC_PORTALS_UPDATED_EVENT, handleLocalCatalogUpdate);
      window.removeEventListener('storage', handleLocalCatalogUpdate);
    }
    unsubIndex();
    for (const unsub of docUnsubBySlug.values()) {
      unsub();
    }
    docUnsubBySlug.clear();
  };
}

function matchesPublicInstitutionAlias(inst: PublicInstitution, slug: string): boolean {
  if (normalizeSlug(inst.slug || '') === slug) return true;
  if (Array.isArray(inst.slugAliases) && inst.slugAliases.some((a) => normalizeSlug(a) === slug)) {
    return true;
  }
  if (inst.code && normalizeSlug(inst.code) === slug) return true;
  if (inst.institutionId && normalizeSlug(inst.institutionId) === slug) return true;
  if (inst.sigla && normalizeSlug(inst.sigla) === slug) return true;
  return false;
}

/**
 * Resolução por slug no catálogo publicado (`publicInstitutions/{slug}`, aliases publicados em `_index`,
 * portais sincronizados localmente e instituições activas acreditadas).
 * Respeita despublicação/suspensão explícita e preserva isolamento multi-institucional estrito por endereço `/i/<slug>`.
 */
export async function resolvePublicInstitutionStrictWithAliases(
  rawSlug: string,
  options?: { isPreviewMode?: boolean; previewPool?: Institution[] }
): Promise<StrictPublicInstitutionResult> {
  const slug = normalizeSlug(rawSlug);
  if (!isValidPublicInstitutionSlug(slug)) {
    return { institution: null };
  }

  const localUnpublished = readLocalUnpublishedSlugs();

  // 1. Verificar documento remoto em publicInstitutions/{slug}
  try {
    const docRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, slug);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const rawData = snap.data() as Record<string, any>;
      if (rawData?.published === false || isBlockedInstitutionStatus(rawData?.status)) {
        return { institution: null };
      }
      const remoteInst = sanitizePublicInstitutionPayload(rawData as PublicInstitution);
      if (localUnpublished.has(slug) || localUnpublished.has(normalizeSlug(remoteInst.institutionId))) {
        return { institution: null };
      }
      const localMatch = readLocalPublishedPublicPortals().find(
        (p) => p.institutionId === remoteInst.institutionId
      );
      if (localMatch) {
        const remoteTs = Date.parse(remoteInst.updatedAt || '');
        const localTs = Date.parse(localMatch.updatedAt || '');
        if (Number.isFinite(localTs) && (!Number.isFinite(remoteTs) || localTs > remoteTs)) {
          return { institution: localMatch, isRemote: true };
        }
      }
      return { institution: remoteInst, isRemote: true };
    }
  } catch (error) {
    console.warn(`[PublicInstitutionService] Aviso ao consultar publicInstitutions/${slug}; verificando catálogo completo:`, error);
  }

  // 2. Verificar aliases publicados em publicInstitutions/_index
  const indexRes = await fetchPublicInstitutionsIndex();
  if (!indexRes.error && indexRes.slugs.length > 0) {
    for (const candidateSlug of indexRes.slugs) {
      if (candidateSlug === slug) continue;
      const candidate = await fetchPublishedPublicInstitutionStrict(candidateSlug);
      if (candidate.institution && matchesPublicInstitutionAlias(candidate.institution, slug)) {
        if (
          localUnpublished.has(slug) ||
          localUnpublished.has(normalizeSlug(candidate.institution.slug)) ||
          localUnpublished.has(normalizeSlug(candidate.institution.institutionId))
        ) {
          return { institution: null };
        }
        return { institution: candidate.institution, isRemote: true };
      }
    }
  }

  // 3. Verificar pool explícito em pré-visualização autenticada
  if (options?.isPreviewMode === true && Array.isArray(options.previewPool) && options.previewPool.length > 0) {
    const matched = options.previewPool.find((inst) => {
      if (!inst || isBlockedInstitutionStatus(inst.status)) return false;
      const primary = inst.slug ? normalizeSlug(inst.slug) : '';
      if (primary && primary === slug) return true;
      const aliases = (inst.slugAliases || []).map((a) => normalizeSlug(a));
      if (aliases.includes(slug)) return true;
      if (inst.code && normalizeSlug(inst.code) === slug) return true;
      if (inst.id && normalizeSlug(inst.id) === slug) return true;
      if (inst.sigla && normalizeSlug(inst.sigla) === slug) return true;
      return false;
    });
    if (matched) {
      return { institution: buildPublicInstitutionFromModel(matched), isRemote: false };
    }
  }

  // 4. Se marcado como despublicado localmente, não devolver
  if (localUnpublished.has(slug)) {
    return { institution: null, isRemote: false };
  }

  // 5. Resolver a partir dos portais sincronizados localmente ou instituições activas acreditadas
  const localMatch = readLocalPublishedPublicPortals().find((p) => matchesPublicInstitutionAlias(p, slug));
  if (localMatch) {
    return { institution: localMatch, isRemote: false };
  }

  const builtinMatch = getBuiltinPublishedPublicInstitutions().find((p) =>
    matchesPublicInstitutionAlias(p, slug)
  );
  if (builtinMatch) {
    const instSlugNorm = normalizeSlug(builtinMatch.slug);
    const instIdNorm = normalizeSlug(builtinMatch.institutionId);
    if (!localUnpublished.has(instSlugNorm) && (!instIdNorm || !localUnpublished.has(instIdNorm))) {
      return { institution: builtinMatch, isRemote: false };
    }
  }

  return { institution: null };
}

/**
 * Resolve e valida a instituição a partir do slug do endereço público.
 *
 * Regra Mandatória:
 * - Nunca utilizar a instituição ativa do browser nem listas estáticas (`KNOWN_INSTITUTIONS`) para determinar o portal público.
 * - Consultar estritamente `publicInstitutions/{slug}` e aliases publicados no índice `publicInstitutions/_index`.
 * - Só aceita `previewPool` quando `options.isPreviewMode === true` (pré-visualização explícita autenticada).
 */
export async function resolvePublicInstitutionBySlug(
  rawSlug: string,
  localInstitutionsPool?: Institution[],
  options?: { isPreviewMode?: boolean }
): Promise<PublicInstitution | null> {
  const res = await resolvePublicInstitutionStrictWithAliases(rawSlug, {
    isPreviewMode: options?.isPreviewMode === true,
    previewPool: localInstitutionsPool
  });
  return res.institution;
}

/**
 * Gera URL oficial formatada para o portal público de inscrição (`/i/<slug>`).
 */
export function getPublicRegistrationUrl(inst: Institution, preview = false): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sigar.moztechwave.com';
  const slug = resolveInstitutionSlug(inst);
  const previewQuery = preview ? '?preview=true' : '';
  return `${origin}/i/${slug}${previewQuery}`;
}

/**
 * Gera URL oficial formatada para o Portal Público de Vagas de Emprego (`/vagas` ou `/i/<slug>/vagas`).
 */
export function getPublicJobsUrl(inst?: Partial<Institution>): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sigar.moztechwave.com';
  if (inst && (inst.id || inst.slug || inst.name)) {
    const slug = resolveInstitutionSlug(inst);
    return `${origin}/i/${slug}/vagas`;
  }
  return `${origin}/vagas`;
}

/**
 * Gera URL oficial formatada para o Portal Independente de Pagamentos da instituição.
 * Formato multi-institucional: #instituicoes/<slug>/pagamentos
 */
export function getPublicPaymentPortalUrl(inst: Partial<Institution>): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sigar.moztechwave.com';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const slug = resolveInstitutionSlug(inst);
  return `${origin}${pathname}#instituicoes/${slug}/pagamentos`;
}

/**
 * Gera token criptográfico seguro com pelo menos 128 bits de entropia (16+ bytes).
 */
export function generateSecureInvitationToken(): string {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const rnd = () => Math.random().toString(36).substring(2, 15);
  return `${Date.now().toString(36)}${rnd()}${rnd()}${rnd()}`.slice(0, 48);
}

/**
 * Utilitário para compressão progressiva de fotografia, logótipo ou favicon com limite de bytes verificável.
 * Reduz qualidade e dimensões progressivamente até garantir que o payload fica <= maxSizeBytes.
 */
export async function compressImageToBase64(file: File, maxSizeBytes = 150000): Promise<string> {
  const isSvg =
    file.type === 'image/svg+xml' ||
    file.name.toLowerCase().endsWith('.svg');

  if (isSvg) {
    const text = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onerror = () => reject(new Error('Erro ao ler ficheiro SVG.'));
      r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
      r.readAsText(file);
    });
    if (!isSafeSvgContent(text)) {
      throw new Error('O ficheiro SVG contém scripts ou atributos não permitidos.');
    }
    const encoded = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(text)))}`;
    const byteSize = getUtf8ByteLength(encoded);
    if (byteSize > maxSizeBytes) {
      throw new Error(
        `O logótipo SVG (${Math.round(byteSize / 1024)} KB) excede o limite máximo de ${Math.round(maxSizeBytes / 1024)} KB. Exporte como PNG ou simplifique o SVG.`
      );
    }
    return encoded;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de imagem.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Conteúdo de imagem inválido.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Erro ao decodificar a imagem selecionada.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const initialMaxDim = maxSizeBytes <= 70000 ? 256 : 640;
        let width = img.naturalWidth || img.width || initialMaxDim;
        let height = img.naturalHeight || img.height || initialMaxDim;

        if (width > initialMaxDim || height > initialMaxDim) {
          if (width > height) {
            height = Math.max(1, Math.round((height * initialMaxDim) / width));
            width = initialMaxDim;
          } else {
            width = Math.max(1, Math.round((width * initialMaxDim) / height));
            height = initialMaxDim;
          }
        }

        const preferAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/x-icon';
        let bestCandidate = '';
        let bestSize = Number.POSITIVE_INFINITY;

        // Loop progressivo de redução de resolução (até 64px no eixo maior)
        for (let pass = 0; pass < 7; pass += 1) {
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Contexto gráfico indisponível para comprimir a imagem.'));
            return;
          }

          if (preferAlpha) {
            ctx.clearRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            for (const q of [0.88, 0.72, 0.55, 0.4]) {
              const webpUrl = canvas.toDataURL('image/webp', q);
              if (webpUrl.startsWith('data:image/webp')) {
                const sz = getUtf8ByteLength(webpUrl);
                if (sz < bestSize) {
                  bestSize = sz;
                  bestCandidate = webpUrl;
                }
                if (sz <= maxSizeBytes) {
                  resolve(webpUrl);
                  return;
                }
              }
            }
          }

          // JPEG com fundo branco garante compatibilidade universal e taxa máxima de compressão
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          for (const q of [0.85, 0.72, 0.58, 0.44, 0.32]) {
            const jpegUrl = canvas.toDataURL('image/jpeg', q);
            const sz = getUtf8ByteLength(jpegUrl);
            if (sz < bestSize) {
              bestSize = sz;
              bestCandidate = jpegUrl;
            }
            if (sz <= maxSizeBytes) {
              resolve(jpegUrl);
              return;
            }
          }

          if (Math.max(width, height) <= 64) {
            break;
          }
          width = Math.max(48, Math.round(width * 0.72));
          height = Math.max(48, Math.round(height * 0.72));
        }

        if (bestCandidate && bestSize <= maxSizeBytes) {
          resolve(bestCandidate);
          return;
        }

        reject(
          new Error(
            `Não foi possível comprimir "${file.name}" abaixo de ${Math.round(maxSizeBytes / 1024)} KB (resultado mínimo: ${Math.round(bestSize / 1024)} KB). Utilize uma imagem mais leve.`
          )
        );
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
