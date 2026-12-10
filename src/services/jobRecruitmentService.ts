import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, handleFirestoreError, OperationType } from './firebase';
import {
  EvaluationRubric,
  Institution,
  JobApplication,
  JobApplicationAttachment,
  JobApplicationAuditEntry,
  JobApplicationEvaluation,
  JobApplicationStatus,
  JobApplicationTracking,
  JobConcursoNotice,
  JobContractType,
  JobInterviewSchedule,
  JobQuestionnaireAnswer,
  JobVacancy,
  JobVacancyStatus,
  toCanonicalRole
} from '../types';
import {
  fetchAllPublishedPublicInstitutions,
  generateSecureInvitationToken,
  resolveInstitutionSlug
} from './publicInstitutionService';
import {
  maskCandidateName,
  sanitizeFirestoreData,
  validateAndFormatInternationalPhone
} from '../utils/registrationConfigUtils';
import { resolveDefaultInstitutionLogo } from '../assets/institutionLogos';
import {
  buildColegioCeuAzulVacancies,
  COLEGIO_CEU_AZUL_CONCURSO_ID,
  COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE,
  COLEGIO_CEU_AZUL_INSTITUTION,
  COLEGIO_CEU_AZUL_INSTITUTION_ID,
  COLEGIO_CEU_AZUL_OFFICIAL_AVISO,
  COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS,
  computeConcursoDeadline,
  CONCURSO_APPLICATION_WINDOW_DAYS,
  createColegioCeuAzulConcursoDraft,
  createDefaultEvaluationRubric,
  createPublishedColegioCeuAzulOfficialConcurso,
  getRoleSpecificQuestionnaire,
  getTodayMaputoDate,
  isConcursoOpenForApplications,
  resolveRoleKeyForVacancy,
  validateConcursoTotalVacancies
} from '../data/colegioCeuAzulRecruitmentData';

export const ALLOWED_CV_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;
export const ALLOWED_DOC_WITH_IMAGES_EXTENSIONS = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp'] as const;

export const ALLOWED_CV_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
] as const;

export const ALLOWED_DOC_WITH_IMAGES_MIME_TYPES = [
  ...ALLOWED_CV_MIME_TYPES,
  'image/jpeg',
  'image/png',
  'image/webp'
] as const;

// Spark plan Firestore doc max is 1 MiB; cap single CV/doc encoding at 450 KB raw file size (~600 KB base64)
export const MAX_CV_FILE_BYTES = 450 * 1024;
export const MAX_TOTAL_ATTACHMENTS_BYTES = 720 * 1024;

export const JOB_APPLICATION_STATUS_ORDER: JobApplicationStatus[] = [
  'SUBMETIDA',
  'DOCUMENTAÇÃO INCOMPLETA',
  'EM ANÁLISE',
  'AGUARDANDO ENTREVISTA',
  'CONVOCADO PARA ENTREVISTA',
  'APROVADO',
  'NÃO SELECCIONADO',
  'DESCLASSIFICADO',
  'ARQUIVADA',
  // Compatibilidade legado
  'RECEBIDA',
  'PRÉ-SELECCIONADA',
  'ENTREVISTA',
  'APROVADA',
  'REJEITADA',
  'RETIRADA'
];

export const SENSITIVE_HUMAN_ONLY_STATUSES = new Set<JobApplicationStatus>([
  'CONVOCADO PARA ENTREVISTA',
  'ENTREVISTA',
  'APROVADO',
  'APROVADA',
  'NÃO SELECCIONADO',
  'DESCLASSIFICADO',
  'REJEITADA'
]);

export interface JobVacancyFormInput {
  title: string;
  department?: string;
  categoryGroup?: string;
  concursoId?: string;
  concursoTitle?: string;
  publicationDate?: string;
  roleKey?: string;
  description: string;
  responsibilities?: string[];
  requirements: string[];
  qualifications?: string;
  experienceRequired?: string;
  location: string;
  contractType: JobContractType;
  salaryRange?: string;
  vacanciesCount?: number;
  deadline: string;
  requiredAttachments: string[];
  status: JobVacancyStatus;
}

export interface JobApplicationFormInput {
  fullName: string;
  birthDate?: string;
  gender?: string;
  nationality?: string;
  biNumber?: string;
  nuitNumber?: string;
  province?: string;
  city?: string;
  address?: string;
  email: string;
  phone: string;
  whatsapp?: string;
  academicLevel: string;
  academicInstitution?: string;
  graduationYear?: string;
  academicClassification?: string;
  experienceYears?: number;
  experienceSummary: string;
  relevantPreviousExperience?: string;
  languagesAndSkills?: string;
  coverLetter?: string;
  writtenRequerimento?: string;
  notarizedConfirmation?: boolean;
  attachments: JobApplicationAttachment[];
  questionnaireAnswers?: JobQuestionnaireAnswer[];
  truthDeclarationAccepted?: boolean;
  privacyConsentAccepted?: boolean;
}

export interface RecruitmentActor {
  uid: string;
  name: string;
  role: string;
  roles?: string[];
  institutionId?: string;
  institutionIds?: string[];
  ownedInstitutions?: string[];
  permissions?: string[];
  email?: string;
  emailVerified?: boolean;
  isSuperAdmin?: boolean;
}

// ============================================================================
// AMBIENTE LOCAL AUTORIZADO (ISOLAMENTO MULTI-INSTITUIÇÃO SEM ESCRITA REMOTA)
// ============================================================================
const LOCAL_RECRUITMENT_STORAGE_KEY = 'sigar_local_recruitment_store_v1';
export const LOCAL_RECRUITMENT_EVENT = 'sigar-local-recruitment-changed';

export interface LocalRecruitmentStoreData {
  concursosByInst: Record<string, JobConcursoNotice[]>;
  vacanciesByInst: Record<string, JobVacancy[]>;
  applicationsByInst: Record<string, JobApplication[]>;
  trackingByToken: Record<string, JobApplicationTracking>;
  rubricsByInst: Record<string, EvaluationRubric[]>;
  dedupKeys: string[];
  colegioOfficialPublishedSeeded?: boolean;
}

function createEmptyLocalStore(): LocalRecruitmentStoreData {
  return {
    concursosByInst: {},
    vacanciesByInst: {},
    applicationsByInst: {},
    trackingByToken: {},
    rubricsByInst: {},
    dedupKeys: [],
    colegioOfficialPublishedSeeded: false
  };
}

let inMemoryLocalStore: LocalRecruitmentStoreData = createEmptyLocalStore();
let suppressAutoSeedAfterTestReset = false;

export function resetLocalRecruitmentStoreForTests(): void {
  suppressAutoSeedAfterTestReset = true;
  inMemoryLocalStore = createEmptyLocalStore();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(LOCAL_RECRUITMENT_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

function writeStoreWithoutEvent(next: LocalRecruitmentStoreData): void {
  inMemoryLocalStore = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_RECRUITMENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota/storage errors
    }
  }
}

function ensureColegioCeuAzulOfficialNoticeSeeded(store: LocalRecruitmentStoreData): LocalRecruitmentStoreData {
  if (suppressAutoSeedAfterTestReset || store.colegioOfficialPublishedSeeded) {
    return store;
  }

  const existingConcursos = store.concursosByInst[COLEGIO_CEU_AZUL_INSTITUTION_ID] || [];
  const existingVacancies = store.vacanciesByInst[COLEGIO_CEU_AZUL_INSTITUTION_ID] || [];
  const existingApps = store.applicationsByInst[COLEGIO_CEU_AZUL_INSTITUTION_ID] || [];

  const onlyEmptyUnpublishedDraft =
    existingConcursos.length <= 1 &&
    existingApps.length === 0 &&
    (existingConcursos.length === 0 ||
      (existingConcursos[0].status === 'rascunho' &&
        !existingConcursos[0].publicationDate &&
        !existingConcursos[0].validatedByInstitution));

  const hasPublishedOrCustomState =
    existingConcursos.some((c) => c.status !== 'rascunho' || Boolean(c.publicationDate) || c.validatedByInstitution) ||
    existingVacancies.some((v) => v.status !== 'rascunho') ||
    existingApps.length > 0;

  if (hasPublishedOrCustomState || (!onlyEmptyUnpublishedDraft && existingVacancies.length > 0)) {
    const marked = { ...store, colegioOfficialPublishedSeeded: true };
    writeStoreWithoutEvent(marked);
    return marked;
  }

  const officialConcurso = createPublishedColegioCeuAzulOfficialConcurso();
  const existingMap = new Map(existingVacancies.map((v) => [v.id, v]));
  const officialVacancies = buildColegioCeuAzulVacancies({
    publicationDate: officialConcurso.publicationDate,
    deadline: officialConcurso.deadline,
    status: 'publicada',
    actorUid: 'colegio-ceu-azul-coordenador-geral',
    actorName: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.coordinatorName,
    existingById: existingMap
  });

  const seededStore: LocalRecruitmentStoreData = {
    ...store,
    concursosByInst: {
      ...store.concursosByInst,
      [COLEGIO_CEU_AZUL_INSTITUTION_ID]: [officialConcurso]
    },
    vacanciesByInst: {
      ...store.vacanciesByInst,
      [COLEGIO_CEU_AZUL_INSTITUTION_ID]: officialVacancies
    },
    colegioOfficialPublishedSeeded: true
  };
  writeStoreWithoutEvent(seededStore);
  return seededStore;
}

export function seedPublishedColegioCeuAzulOfficialNotice(): {
  concurso: JobConcursoNotice;
  vacancies: JobVacancy[];
} {
  suppressAutoSeedAfterTestReset = false;
  const rawStore = readRawLocalRecruitmentStore();
  const resetFlagStore: LocalRecruitmentStoreData = {
    ...rawStore,
    concursosByInst: {
      ...rawStore.concursosByInst,
      [COLEGIO_CEU_AZUL_INSTITUTION_ID]: []
    },
    vacanciesByInst: {
      ...rawStore.vacanciesByInst,
      [COLEGIO_CEU_AZUL_INSTITUTION_ID]: []
    },
    colegioOfficialPublishedSeeded: false
  };
  const seeded = ensureColegioCeuAzulOfficialNoticeSeeded(resetFlagStore);
  persistLocalRecruitmentStore(seeded);
  return {
    concurso: seeded.concursosByInst[COLEGIO_CEU_AZUL_INSTITUTION_ID][0],
    vacancies: seeded.vacanciesByInst[COLEGIO_CEU_AZUL_INSTITUTION_ID]
  };
}

function readRawLocalRecruitmentStore(): LocalRecruitmentStoreData {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LOCAL_RECRUITMENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LocalRecruitmentStoreData>;
        return {
          concursosByInst: parsed.concursosByInst || {},
          vacanciesByInst: parsed.vacanciesByInst || {},
          applicationsByInst: parsed.applicationsByInst || {},
          trackingByToken: parsed.trackingByToken || {},
          rubricsByInst: parsed.rubricsByInst || {},
          dedupKeys: Array.isArray(parsed.dedupKeys) ? parsed.dedupKeys : [],
          colegioOfficialPublishedSeeded: parsed.colegioOfficialPublishedSeeded === true
        };
      }
    } catch {
      // ignore parse errors
    }
  }
  return inMemoryLocalStore;
}

export function loadLocalRecruitmentStore(): LocalRecruitmentStoreData {
  const raw = readRawLocalRecruitmentStore();
  const store = ensureColegioCeuAzulOfficialNoticeSeeded(raw);
  let upgraded = false;
  const patchedVacanciesByInst: Record<string, JobVacancy[]> = {};

  for (const [instId, list] of Object.entries(store.vacanciesByInst || {})) {
    patchedVacanciesByInst[instId] = (list || []).map((vac) => {
      const currentLogo = (vac.institutionLogoUrl || '').trim();
      const needsLogo = !currentLogo || currentLogo.includes('unsplash.com');
      if (!needsLogo) return vac;
      const defaultLogo = resolveDefaultInstitutionLogo(vac.institutionId || vac.institutionSlug || instId);
      if (!defaultLogo) return vac;
      upgraded = true;
      return { ...vac, institutionLogoUrl: defaultLogo };
    });
  }

  if (!upgraded) return store;
  const next = { ...store, vacanciesByInst: patchedVacanciesByInst };
  writeStoreWithoutEvent(next);
  return next;
}

export function persistLocalRecruitmentStore(next: LocalRecruitmentStoreData): void {
  inMemoryLocalStore = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_RECRUITMENT_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(LOCAL_RECRUITMENT_EVENT));
    } catch {
      // ignore quota/storage errors
    }
  }
}

export function normalizeVacancyStatus(
  status: JobVacancyStatus | 'draft' | 'published' | 'suspended' | 'closed' | string
): JobVacancyStatus {
  const norm = String(status || '').trim().toLowerCase();
  if (norm === 'draft' || norm === 'rascunho') return 'rascunho';
  if (norm === 'published' || norm === 'publicada') return 'publicada';
  if (norm === 'suspended' || norm === 'suspensa') return 'suspensa';
  if (norm === 'closed' || norm === 'encerrada') return 'encerrada';
  return 'rascunho';
}

export function isVacancyWithinDeadline(
  vacancy: Pick<JobVacancy, 'status' | 'deadline' | 'publicationDate'> | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!vacancy || vacancy.status !== 'publicada') return false;
  const deadline = String(vacancy.deadline || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return false;
  const todayMaputo = getTodayMaputoDate(nowMs);
  if (vacancy.publicationDate && /^\d{4}-\d{2}-\d{2}$/.test(vacancy.publicationDate)) {
    if (vacancy.publicationDate > todayMaputo) return false;
  }
  return deadline >= todayMaputo;
}

export function formatRecruitmentErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;
  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string | null };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        const ctx = [
          parsed.operationType ? `operação: ${parsed.operationType}` : '',
          parsed.path ? `caminho: ${parsed.path}` : ''
        ]
          .filter(Boolean)
          .join(', ');
        return ctx ? `${parsed.error} (${ctx})` : parsed.error;
      }
    } catch {
      // ignore invalid JSON
    }
  }
  return raw;
}

function isActorVerifiedSuperAdmin(actor: RecruitmentActor): boolean {
  if (actor.emailVerified === false) return false;
  const canonical = toCanonicalRole(actor.role);
  return (
    canonical === 'SUPER_ADMIN' ||
    actor.isSuperAdmin === true ||
    actor.uid === '2dRLWqnY1zf1MlR9rZYhAKPvGbV2' ||
    actor.email?.toLowerCase() === 'moztechwavenacala8@gmail.com'
  );
}

function isActorVerifiedCeuAzulDirector(actor: RecruitmentActor, targetInstitutionId: string): boolean {
  return (
    (targetInstitutionId === 'ceu-azul-nacala' || targetInstitutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) &&
    actor.emailVerified !== false &&
    actor.email?.toLowerCase() === 'jafimpaulo8@gmail.com'
  );
}

function actorBelongsToInstitution(actor: RecruitmentActor, targetInstitutionId: string): boolean {
  if (!targetInstitutionId) return false;
  if (actor.institutionId === targetInstitutionId) return true;
  if (Array.isArray(actor.institutionIds) && actor.institutionIds.includes(targetInstitutionId)) return true;
  if (Array.isArray(actor.ownedInstitutions) && actor.ownedInstitutions.includes(targetInstitutionId)) return true;
  return false;
}

function getActorCanonicalRoles(actor: RecruitmentActor): string[] {
  const raw = [
    ...(actor.role ? [String(actor.role)] : []),
    ...(Array.isArray(actor.roles) ? actor.roles.map((r) => String(r)) : [])
  ];
  return Array.from(new Set(raw.map((r) => toCanonicalRole(r))));
}

export function canActorManageJobVacancies(
  actor: RecruitmentActor | undefined,
  targetInstitutionId: string
): boolean {
  if (!actor || !targetInstitutionId) return false;
  if (isActorVerifiedSuperAdmin(actor) || isActorVerifiedCeuAzulDirector(actor, targetInstitutionId)) {
    return true;
  }
  if (!actorBelongsToInstitution(actor, targetInstitutionId)) {
    return false;
  }
  const roles = getActorCanonicalRoles(actor);
  return roles.some((r) =>
    r === 'ADMIN_INSTITUICAO' || r === 'DIRETOR' || r === 'CEO' || r === 'SECRETARIA'
  );
}

export function canActorReviewJobApplications(
  actor: RecruitmentActor | undefined,
  targetInstitutionId: string
): boolean {
  if (!actor || !targetInstitutionId) return false;
  if (isActorVerifiedSuperAdmin(actor) || isActorVerifiedCeuAzulDirector(actor, targetInstitutionId)) {
    return true;
  }
  if (!actorBelongsToInstitution(actor, targetInstitutionId)) {
    return false;
  }
  const roles = getActorCanonicalRoles(actor);
  return roles.some((r) =>
    r === 'ADMIN_INSTITUICAO' || r === 'DIRETOR' || r === 'CEO' || r === 'SECRETARIA'
  );
}

export function validateAttachmentFile(
  file: {
    name: string;
    type?: string;
    size: number;
  },
  options?: {
    allowImages?: boolean;
    maxFileBytes?: number;
  }
): { valid: boolean; error?: string } {
  const allowImages = options?.allowImages === true;
  const maxBytes = options?.maxFileBytes ?? MAX_CV_FILE_BYTES;
  const allowedExts = allowImages ? ALLOWED_DOC_WITH_IMAGES_EXTENSIONS : ALLOWED_CV_EXTENSIONS;
  const allowedMimes = allowImages ? ALLOWED_DOC_WITH_IMAGES_MIME_TYPES : ALLOWED_CV_MIME_TYPES;

  const name = (file.name || '').trim().toLowerCase();
  const hasValidExt = allowedExts.some((ext) => name.endsWith(ext));
  if (!hasValidExt) {
    return {
      valid: false,
      error: allowImages
        ? `Formato não permitido para "${file.name}". Aceitamos PDF, DOC, DOCX, JPG, PNG ou WEBP.`
        : `Formato não permitido para "${file.name}". Aceitamos apenas ficheiros PDF, DOC ou DOCX.`
    };
  }
  if (file.type && file.type.trim() !== '' && !(allowedMimes as readonly string[]).includes(file.type)) {
    const forbidden = [
      'text/html',
      'application/javascript',
      'text/javascript',
      'application/x-msdownload',
      ...(allowImages ? [] : ['image/'])
    ];
    if (forbidden.some((f) => file.type!.toLowerCase().startsWith(f))) {
      return {
        valid: false,
        error: allowImages
          ? `Tipo MIME inválido (${file.type}). Envie PDF, DOC, DOCX ou imagem válida.`
          : `Tipo MIME inválido (${file.type}). Envie apenas currículo em PDF, DOC ou DOCX.`
      };
    }
  }
  if (!file.size || file.size <= 0) {
    return { valid: false, error: 'O ficheiro seleccionado está vazio.' };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `O ficheiro "${file.name}" (${Math.round(file.size / 1024)} KB) excede o limite de ${Math.round(maxBytes / 1024)} KB.`
    };
  }
  return { valid: true };
}

async function compressImageDataUrlIfNeeded(file: File, maxBytes = 140 * 1024): Promise<{ dataUrl: string; sizeBytes: number; mimeType: string }> {
  const readRaw = (): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`Falha ao ler o ficheiro "${file.name}".`));
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(file);
    });

  const rawDataUrl = await readRaw();
  if (!file.type.startsWith('image/') || file.size <= maxBytes || typeof document === 'undefined') {
    return { dataUrl: rawDataUrl, sizeBytes: file.size, mimeType: file.type || 'application/octet-stream' };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve({ dataUrl: rawDataUrl, sizeBytes: file.size, mimeType: file.type || 'image/jpeg' });
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 1400;
        let w = img.naturalWidth || 1000;
        let h = img.naturalHeight || 1000;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, sizeBytes: file.size, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        const approxBytes = Math.round((compressed.length * 3) / 4);
        resolve({
          dataUrl: compressed,
          sizeBytes: Math.min(file.size, approxBytes),
          mimeType: 'image/jpeg'
        });
      } catch {
        resolve({ dataUrl: rawDataUrl, sizeBytes: file.size, mimeType: file.type || 'image/jpeg' });
      }
    };
    img.src = rawDataUrl;
  });
}

export async function readFileAsValidatedAttachment(
  file: File,
  label: string,
  options?: { docKey?: string; allowImages?: boolean; maxFileBytes?: number }
): Promise<JobApplicationAttachment> {
  const allowImages = options?.allowImages === true;
  const maxFileBytes = options?.maxFileBytes ?? (allowImages ? 1800 * 1024 : MAX_CV_FILE_BYTES);
  const preCheck = validateAttachmentFile(file, {
    allowImages,
    maxFileBytes: allowImages && file.type.startsWith('image/') ? 4 * 1024 * 1024 : maxFileBytes
  });
  if (!preCheck.valid) {
    throw new Error(preCheck.error);
  }

  const processed = await compressImageDataUrlIfNeeded(file, 140 * 1024);
  if (processed.sizeBytes > MAX_CV_FILE_BYTES) {
    throw new Error(
      `O ficheiro "${file.name}" (${Math.round(processed.sizeBytes / 1024)} KB) excede o limite de 450 KB mesmo após compressão.`
    );
  }

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ...(options?.docKey ? { docKey: options.docKey } : {}),
    label,
    fileName: file.name,
    mimeType: processed.mimeType || file.type || 'application/pdf',
    sizeBytes: processed.sizeBytes,
    dataUrl: processed.dataUrl,
    uploadedAt: new Date().toISOString(),
    verified: false
  };
}

export function validateJobVacancyInput(
  institutionId: string,
  input: JobVacancyFormInput
): { valid: boolean; error?: string } {
  if (!institutionId || !institutionId.trim()) {
    return { valid: false, error: 'Instituição inválida.' };
  }
  if (!input.title || input.title.trim().length < 3) {
    return { valid: false, error: 'O título da vaga deve ter pelo menos 3 caracteres.' };
  }
  if (!input.description || input.description.trim().length < 15) {
    return { valid: false, error: 'Forneça uma descrição clara das responsabilidades da vaga.' };
  }
  if (!input.location || input.location.trim().length < 2) {
    return { valid: false, error: 'Indique o local de trabalho.' };
  }
  if (!input.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(input.deadline)) {
    return { valid: false, error: 'Indique uma data limite válida (AAAA-MM-DD).' };
  }
  if (!['rascunho', 'publicada', 'suspensa', 'encerrada'].includes(input.status)) {
    return { valid: false, error: 'Estado de vaga inválido.' };
  }
  return { valid: true };
}

export function checkConcursoDocumentCompleteness(
  vacancy: Partial<JobVacancy>,
  attachments: JobApplicationAttachment[]
): { complete: boolean; missing: string[]; totalSizeBytes: number } {
  const isConcurso =
    vacancy.concursoId === COLEGIO_CEU_AZUL_CONCURSO_ID ||
    vacancy.institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID ||
    (Array.isArray(vacancy.requiredAttachments) && vacancy.requiredAttachments.length >= 5);

  const totalSizeBytes = attachments.reduce((sum, a) => sum + Math.max(0, Number(a.sizeBytes || 0)), 0);

  if (!isConcurso) {
    const missing = attachments.length === 0 ? ['Currículo (CV)'] : [];
    return { complete: missing.length === 0, missing, totalSizeBytes };
  }

  const missing: string[] = [];
  for (const reqDoc of COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS) {
    const found = attachments.some(
      (a) =>
        a.docKey === reqDoc.key ||
        a.label.toLowerCase().includes(reqDoc.shortLabel.toLowerCase()) ||
        a.label.toLowerCase() === reqDoc.label.toLowerCase()
    );
    if (!found) {
      missing.push(reqDoc.label);
    }
  }
  return { complete: missing.length === 0, missing, totalSizeBytes };
}

export function validateJobApplicationInput(
  vacancy: JobVacancy,
  input: JobApplicationFormInput,
  nowMs = Date.now()
): { valid: boolean; error?: string } {
  if (!vacancy || vacancy.status !== 'publicada') {
    return {
      valid: false,
      error: 'Esta vaga não se encontra publicada para novas candidaturas.'
    };
  }
  const todayMaputo = getTodayMaputoDate(nowMs);
  if (vacancy.publicationDate && /^\d{4}-\d{2}-\d{2}$/.test(vacancy.publicationDate) && vacancy.publicationDate > todayMaputo) {
    return {
      valid: false,
      error: `O concurso inicia apenas na data efectiva de publicação (${vacancy.publicationDate}).`
    };
  }
  if (vacancy.deadline && /^\d{4}-\d{2}-\d{2}$/.test(vacancy.deadline) && vacancy.deadline < todayMaputo) {
    return {
      valid: false,
      error: `O prazo desta vaga expirou em ${vacancy.deadline}.`
    };
  }
  if (!input.fullName || input.fullName.trim().length < 3) {
    return { valid: false, error: 'Informe o seu nome completo.' };
  }
  const email = (input.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Informe um e-mail de contacto válido.' };
  }
  if (!input.phone || input.phone.trim().length < 6) {
    return { valid: false, error: 'Informe um número de telefone válido.' };
  }
  if (!input.academicLevel || input.academicLevel.trim().length < 2) {
    return { valid: false, error: 'Informe as suas habilitações / formação académica.' };
  }
  if (!input.experienceSummary || input.experienceSummary.trim().length < 10) {
    return { valid: false, error: 'Descreva brevemente a sua experiência profissional ou académica.' };
  }
  if (!input.attachments || input.attachments.length === 0) {
    return { valid: false, error: 'É obrigatório anexar os documentos exigidos pela vaga.' };
  }

  const isConcurso =
    vacancy.concursoId === COLEGIO_CEU_AZUL_CONCURSO_ID ||
    vacancy.institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID;

  if (isConcurso) {
    if (!input.biNumber || input.biNumber.trim().length < 5) {
      return { valid: false, error: 'Informe o número do Bilhete de Identidade (BI).' };
    }
    if (!input.nuitNumber || input.nuitNumber.trim().length < 5) {
      return { valid: false, error: 'Informe o seu número de NUIT.' };
    }
    if (!input.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) {
      return { valid: false, error: 'Informe a sua data de nascimento.' };
    }
    const docCheck = checkConcursoDocumentCompleteness(vacancy, input.attachments);
    if (!docCheck.complete) {
      return {
        valid: false,
        error: `Documentação obrigatória em falta: ${docCheck.missing.join('; ')}.`
      };
    }
    if (docCheck.totalSizeBytes > MAX_TOTAL_ATTACHMENTS_BYTES) {
      return {
        valid: false,
        error: `O tamanho combinado dos anexos (${Math.round(docCheck.totalSizeBytes / 1024)} KB) excede o limite de ${Math.round(MAX_TOTAL_ATTACHMENTS_BYTES / 1024)} KB. Reduza os ficheiros antes de submeter.`
      };
    }

    const questions = getRoleSpecificQuestionnaire(vacancy);
    const ansMap = new Map((input.questionnaireAnswers || []).map((a) => [a.questionId, a.answer]));
    const unanswered = questions.filter((q) => q.required && !String(ansMap.get(q.id) || '').trim());
    if (unanswered.length > 0) {
      return {
        valid: false,
        error: `Responda a todas as perguntas específicas da função (${unanswered.length} em falta de ${questions.length}).`
      };
    }
    if (input.truthDeclarationAccepted === false) {
      return { valid: false, error: 'Confirme a declaração de veracidade das informações prestadas.' };
    }
  }

  for (const att of input.attachments) {
    const isImageAllowed = isConcurso && att.docKey !== 'cv';
    const check = validateAttachmentFile(
      {
        name: att.fileName,
        type: att.mimeType,
        size: att.sizeBytes
      },
      { allowImages: isImageAllowed }
    );
    if (!check.valid) {
      return check;
    }
  }
  return { valid: true };
}

export async function createOrUpdateJobVacancy(
  institution: Institution,
  input: JobVacancyFormInput,
  actor: RecruitmentActor,
  existingVacancy?: JobVacancy | null,
  customVacancyId?: string,
  options?: { localOnly?: boolean }
): Promise<JobVacancy> {
  if (!canActorManageJobVacancies(actor, institution.id)) {
    throw new Error(
      'Permissão insuficiente: apenas Super Admin, Admin/Diretor/CEO da instituição ou Secretaria com permissão explícita (vagas.manage) podem publicar ou editar vagas.'
    );
  }
  const normalizedStatus = normalizeVacancyStatus(input.status);
  const normalizedInput: JobVacancyFormInput = { ...input, status: normalizedStatus };
  const check = validateJobVacancyInput(institution.id, normalizedInput);
  if (!check.valid) {
    throw new Error(check.error || 'Dados da vaga inválidos.');
  }

  const isLocalOnly = options?.localOnly === true || institution.id === COLEGIO_CEU_AZUL_INSTITUTION_ID;
  const nowIso = new Date().toISOString();
  const vacancyId = existingVacancy?.id || customVacancyId || `vaga-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const slug = resolveInstitutionSlug(institution);

  let resolvedExisting = existingVacancy || null;
  if (!isLocalOnly && !resolvedExisting && customVacancyId) {
    try {
      const snap = await getDoc(doc(db, 'institutions', institution.id, 'jobVacancies', vacancyId));
      if (snap.exists()) {
        resolvedExisting = { ...(snap.data() as JobVacancy), id: snap.id };
      }
    } catch {
      // Ignore preflight lookup errors on new documents
    }
  }

  const vacancy: JobVacancy = sanitizeFirestoreData({
    id: vacancyId,
    institutionId: institution.id,
    institutionName: institution.name,
    institutionSlug: slug,
    institutionLogoUrl: institution.logoUrl || '',
    branchId: institution.branches?.[0]?.id || 'branch-main',
    ...(normalizedInput.concursoId ? { concursoId: normalizedInput.concursoId } : {}),
    ...(normalizedInput.concursoTitle ? { concursoTitle: normalizedInput.concursoTitle } : {}),
    ...(normalizedInput.publicationDate ? { publicationDate: normalizedInput.publicationDate } : {}),
    ...(normalizedInput.categoryGroup ? { categoryGroup: normalizedInput.categoryGroup } : {}),
    ...(normalizedInput.roleKey ? { roleKey: normalizedInput.roleKey } : {}),
    title: normalizedInput.title.trim(),
    department: normalizedInput.department?.trim() || '',
    description: normalizedInput.description.trim(),
    ...(Array.isArray(normalizedInput.responsibilities) ? { responsibilities: normalizedInput.responsibilities } : {}),
    requirements: normalizedInput.requirements.map((r) => r.trim()).filter(Boolean),
    qualifications: normalizedInput.qualifications?.trim() || '',
    experienceRequired: normalizedInput.experienceRequired?.trim() || '',
    location: normalizedInput.location.trim(),
    contractType: normalizedInput.contractType,
    salaryRange: normalizedInput.salaryRange?.trim() || '',
    vacanciesCount: Math.max(1, Number(normalizedInput.vacanciesCount || 1)),
    deadline: normalizedInput.deadline,
    requiredAttachments: normalizedInput.requiredAttachments.length > 0
      ? normalizedInput.requiredAttachments
      : ['Currículo (CV)'],
    status: normalizedStatus,
    ...(!resolvedExisting ? { applicationsCount: 0 } : {}),
    createdAt: resolvedExisting?.createdAt || nowIso,
    updatedAt: nowIso,
    publishedAt: normalizedStatus === 'publicada' ? (resolvedExisting?.publishedAt || nowIso) : resolvedExisting?.publishedAt,
    closedAt: normalizedStatus === 'encerrada' ? nowIso : undefined,
    createdByUid: resolvedExisting?.createdByUid || actor.uid,
    createdByName: resolvedExisting?.createdByName || actor.name
  });

  if (isLocalOnly) {
    const store = loadLocalRecruitmentStore();
    const list = store.vacanciesByInst[institution.id] || [];
    const idx = list.findIndex((v) => v.id === vacancy.id);
    const nextList = idx >= 0 ? list.map((v, i) => (i === idx ? { ...v, ...vacancy } : v)) : [vacancy, ...list];
    persistLocalRecruitmentStore({
      ...store,
      vacanciesByInst: {
        ...store.vacanciesByInst,
        [institution.id]: nextList
      }
    });
    return vacancy;
  }

  const path = `institutions/${institution.id}/jobVacancies/${vacancyId}`;
  try {
    await setDoc(doc(db, 'institutions', institution.id, 'jobVacancies', vacancyId), vacancy, { merge: true });
    return resolvedExisting
      ? { ...vacancy, applicationsCount: resolvedExisting.applicationsCount ?? 0 }
      : vacancy;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function changeJobVacancyStatus(
  institutionId: string,
  vacancyId: string,
  newStatus: JobVacancyStatus | 'draft' | 'published' | 'suspended' | 'closed',
  actor?: RecruitmentActor,
  options?: { localOnly?: boolean }
): Promise<void> {
  if (actor && !canActorManageJobVacancies(actor, institutionId)) {
    throw new Error(
      'Permissão insuficiente para alterar o estado desta vaga.'
    );
  }
  const isLocalOnly = options?.localOnly === true || institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID;
  const canonicalStatus = normalizeVacancyStatus(newStatus);
  const nowIso = new Date().toISOString();

  if (isLocalOnly) {
    const store = loadLocalRecruitmentStore();
    const list = store.vacanciesByInst[institutionId] || [];
    const nextList = list.map((v) =>
      v.id === vacancyId
        ? {
            ...v,
            status: canonicalStatus,
            updatedAt: nowIso,
            ...(canonicalStatus === 'publicada' ? { publishedAt: nowIso } : {}),
            ...(canonicalStatus === 'encerrada' ? { closedAt: nowIso } : {})
          }
        : v
    );
    persistLocalRecruitmentStore({
      ...store,
      vacanciesByInst: {
        ...store.vacanciesByInst,
        [institutionId]: nextList
      }
    });
    return;
  }

  const updates: Record<string, any> = {
    status: canonicalStatus,
    updatedAt: nowIso
  };
  if (canonicalStatus === 'publicada') updates.publishedAt = nowIso;
  if (canonicalStatus === 'encerrada') updates.closedAt = nowIso;

  const path = `institutions/${institutionId}/jobVacancies/${vacancyId}`;
  try {
    await updateDoc(doc(db, 'institutions', institutionId, 'jobVacancies', vacancyId), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

// ============================================================================
// CONCURSO DE INGRESSO — GESTÃO LOCAL SEGURA & MULTI-INSTITUIÇÃO
// ============================================================================
export function getLocalInstitutionConcursos(institutionId: string): JobConcursoNotice[] {
  if (!institutionId) return [];
  const store = loadLocalRecruitmentStore();
  return store.concursosByInst[institutionId] || [];
}

export function getPublishedLocalConcursos(institutionIdFilter?: string): JobConcursoNotice[] {
  const store = loadLocalRecruitmentStore();
  const entries = institutionIdFilter
    ? [[institutionIdFilter, store.concursosByInst[institutionIdFilter] || []] as const]
    : Object.entries(store.concursosByInst);

  const openList: JobConcursoNotice[] = [];
  for (const [, list] of entries) {
    for (const c of list) {
      if (isConcursoOpenForApplications(c).open) {
        openList.push(c);
      }
    }
  }
  return openList;
}

export function getLocalInstitutionVacancies(institutionId: string): JobVacancy[] {
  if (!institutionId) return [];
  const store = loadLocalRecruitmentStore();
  return [...(store.vacanciesByInst[institutionId] || [])].sort(
    (a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999)
  );
}

/**
 * Configura, valida (soma exacta = 40 vagas) e publica ou guarda em rascunho/suspenso
 * o Concurso de Ingresso – Colégio Céu Azul apenas no ambiente local autorizado (sem escrita em siverc-94da3).
 */
export function saveAndValidateColegioConcursoLocal(params: {
  actor: RecruitmentActor;
  institutionId?: string;
  publicationDate: string;
  status: JobVacancyStatus;
  validatedByInstitution: boolean;
  vacancyCountsOverride?: Record<string, number>;
  vacancyStatusesOverride?: Record<string, JobVacancyStatus>;
  nowMs?: number;
}): { concurso: JobConcursoNotice; vacancies: JobVacancy[] } {
  const institutionId = params.institutionId || COLEGIO_CEU_AZUL_INSTITUTION_ID;
  if (!canActorManageJobVacancies(params.actor, institutionId)) {
    throw new Error('Permissão insuficiente para configurar ou validar concursos desta instituição.');
  }

  const pubDate = String(params.publicationDate || '').trim();
  const deadline = pubDate ? computeConcursoDeadline(pubDate, CONCURSO_APPLICATION_WINDOW_DAYS) : '';

  if (params.status === 'publicada') {
    if (!params.validatedByInstitution) {
      throw new Error('O concurso só pode ser publicado depois de validado formalmente pela instituição.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pubDate) || !deadline) {
      throw new Error('Defina uma data efectiva de publicação válida antes de publicar o concurso.');
    }
    const today = getTodayMaputoDate(params.nowMs);
    if (deadline < today) {
      throw new Error(
        `A data de publicação (${pubDate}) resulta em encerramento em ${deadline}, que já expirou face à data actual (${today}).`
      );
    }
  }

  const store = loadLocalRecruitmentStore();
  const existingMap = new Map((store.vacanciesByInst[institutionId] || []).map((v) => [v.id, v]));
  const baseVacancies = buildColegioCeuAzulVacancies({
    publicationDate: pubDate,
    deadline,
    status: params.status,
    actorUid: params.actor.uid,
    actorName: params.actor.name,
    existingById: existingMap
  }).map((v) => ({
    ...v,
    ...(params.vacancyCountsOverride?.[v.id] !== undefined
      ? { vacanciesCount: Math.max(1, Number(params.vacancyCountsOverride[v.id])) }
      : {}),
    ...(params.vacancyStatusesOverride?.[v.id]
      ? { status: normalizeVacancyStatus(params.vacancyStatusesOverride[v.id]) }
      : {})
  }));

  const sumCheck = validateConcursoTotalVacancies(baseVacancies);
  if (!sumCheck.valid) {
    throw new Error(sumCheck.error || 'A soma das vagas do concurso deve ser exactamente 40.');
  }

  const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
  const draft = createColegioCeuAzulConcursoDraft();
  const concurso: JobConcursoNotice = {
    ...draft,
    institutionId,
    publicationDate: pubDate,
    deadline,
    status: params.status,
    validatedByInstitution: params.validatedByInstitution,
    validatedAt: params.validatedByInstitution ? nowIso : undefined,
    validatedByUid: params.validatedByInstitution ? params.actor.uid : undefined,
    validatedByName: params.validatedByInstitution ? params.actor.name : undefined,
    updatedAt: nowIso
  };

  const prevConcursos = store.concursosByInst[institutionId] || [];
  const nextConcursos = prevConcursos.some((c) => c.id === concurso.id)
    ? prevConcursos.map((c) => (c.id === concurso.id ? concurso : c))
    : [concurso, ...prevConcursos];

  persistLocalRecruitmentStore({
    ...store,
    concursosByInst: {
      ...store.concursosByInst,
      [institutionId]: nextConcursos
    },
    vacanciesByInst: {
      ...store.vacanciesByInst,
      [institutionId]: baseVacancies
    },
    ...(institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID
      ? { colegioOfficialPublishedSeeded: true }
      : {})
  });

  return { concurso, vacancies: baseVacancies };
}

export async function listInstitutionJobVacancies(institutionId: string): Promise<JobVacancy[]> {
  if (!institutionId) return [];
  const localItems = getLocalInstitutionVacancies(institutionId);
  if (institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return localItems;
  }
  const path = `institutions/${institutionId}/jobVacancies`;
  try {
    const snap = await getDocs(collection(db, 'institutions', institutionId, 'jobVacancies'));
    const remoteItems = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
    const merged = new Map<string, JobVacancy>();
    for (const item of remoteItems) merged.set(item.id, item);
    for (const item of localItems) merged.set(item.id, item);
    return Array.from(merged.values()).sort((a, b) =>
      (a.orderIndex ?? 999) !== (b.orderIndex ?? 999)
        ? (a.orderIndex ?? 999) - (b.orderIndex ?? 999)
        : (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
    );
  } catch (err) {
    if (localItems.length > 0) return localItems;
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

function isMissingCollectionGroupIndexError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('failed-precondition') ||
    msg.includes('failed-precondition') ||
    msg.includes('requires an index') ||
    msg.includes('requires a collection_group') ||
    msg.includes('index')
  );
}

async function resolvePublishedInstitutionIdsForJobsFallback(): Promise<string[]> {
  const ids = new Set<string>(['inst-1', 'ceu-azul-nacala', COLEGIO_CEU_AZUL_INSTITUTION_ID]);
  try {
    const pubsRes = await fetchAllPublishedPublicInstitutions();
    for (const pub of pubsRes.institutions || []) {
      if (pub?.institutionId && pub.institutionId.trim()) {
        ids.add(pub.institutionId.trim());
      }
    }
  } catch {
    // Keep core institution IDs even if public index fetch fails
  }
  return Array.from(ids);
}

function getLocalPublishedVacancies(institutionIdFilter?: string, nowMs = Date.now()): JobVacancy[] {
  const store = loadLocalRecruitmentStore();
  const instIds = institutionIdFilter ? [institutionIdFilter] : Object.keys(store.vacanciesByInst);
  const result: JobVacancy[] = [];

  for (const instId of instIds) {
    const concursos = store.concursosByInst[instId] || [];
    const vacs = store.vacanciesByInst[instId] || [];
    for (const vac of vacs) {
      if (vac.concursoId) {
        const parentConcurso = concursos.find((c) => c.id === vac.concursoId);
        if (parentConcurso && !isConcursoOpenForApplications(parentConcurso, nowMs).open) {
          continue;
        }
      }
      if (isVacancyWithinDeadline(vac, nowMs)) {
        result.push(vac);
      }
    }
  }
  return result;
}

function deduplicateAndSortPublishedVacancies(items: JobVacancy[], nowMs = Date.now()): JobVacancy[] {
  const byKey = new Map<string, JobVacancy>();
  for (const item of items) {
    if (!item?.id || !isVacancyWithinDeadline(item, nowMs)) continue;
    const key = `${item.institutionId || ''}::${item.id}`;
    byKey.set(key, item);
  }
  return Array.from(byKey.values()).sort((a, b) => {
    if (a.concursoId && b.concursoId && a.concursoId === b.concursoId) {
      return (a.orderIndex ?? 999) - (b.orderIndex ?? 999);
    }
    return (b.publishedAt || b.createdAt || '').localeCompare(a.publishedAt || a.createdAt || '');
  });
}

export async function listAllPublishedJobVacancies(institutionIdFilter?: string): Promise<JobVacancy[]> {
  const localPublished = getLocalPublishedVacancies(institutionIdFilter);
  if (institutionIdFilter === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return deduplicateAndSortPublishedVacancies(localPublished);
  }
  const path = institutionIdFilter
    ? `institutions/${institutionIdFilter}/jobVacancies`
    : 'collectionGroup(jobVacancies)';
  try {
    if (institutionIdFilter) {
      const q = query(
        collection(db, 'institutions', institutionIdFilter, 'jobVacancies'),
        where('status', '==', 'publicada')
      );
      const snap = await getDocs(q);
      const remote = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
      return deduplicateAndSortPublishedVacancies([...remote, ...localPublished]);
    }

    const q = query(collectionGroup(db, 'jobVacancies'), where('status', '==', 'publicada'));
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
    return deduplicateAndSortPublishedVacancies([...remote, ...localPublished]);
  } catch (err) {
    if (!institutionIdFilter && isMissingCollectionGroupIndexError(err)) {
      const instIds = await resolvePublishedInstitutionIdsForJobsFallback();
      const results = await Promise.allSettled(
        instIds.map(async (instId) => {
          const q = query(
            collection(db, 'institutions', instId, 'jobVacancies'),
            where('status', '==', 'publicada')
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
        })
      );
      const combined: JobVacancy[] = [...localPublished];
      for (const r of results) {
        if (r.status === 'fulfilled') {
          combined.push(...r.value);
        }
      }
      return deduplicateAndSortPublishedVacancies(combined);
    }
    if (localPublished.length > 0) {
      return deduplicateAndSortPublishedVacancies(localPublished);
    }
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

async function computeJobDedupHash(institutionId: string, vacancyId: string, email: string): Promise<string> {
  const normalized = `${institutionId.trim()}|${vacancyId.trim()}|${email.trim().toLowerCase()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(normalized);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 48);
    }
  } catch {
    // Fallback determinístico abaixo
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
  }
  return `dedup-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function isJobCallableUnavailableError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || '').toLowerCase();
  return (
    code.includes('not-found') ||
    code.includes('unavailable') ||
    code.includes('internal') ||
    code.includes('deadline-exceeded') ||
    code.includes('unimplemented') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('cors') ||
    msg.includes('not-found') ||
    msg.includes('unavailable')
  );
}

function buildNewJobApplicationAndTracking(params: {
  vacancy: JobVacancy;
  input: JobApplicationFormInput;
  nowIso: string;
}): { application: JobApplication; trackingDoc: JobApplicationTracking; trackingToken: string } {
  const { vacancy, input, nowIso } = params;
  const isConcurso =
    vacancy.concursoId === COLEGIO_CEU_AZUL_CONCURSO_ID ||
    vacancy.institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID;
  const trackingToken = generateSecureInvitationToken();
  const applicationId = `jobapp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const prefix = isConcurso ? 'CCA' : 'VAG';
  const applicationCode = `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanFullName = input.fullName.trim();
  const docCompleteness = checkConcursoDocumentCompleteness(vacancy, input.attachments);
  const initialStatus: JobApplicationStatus = isConcurso
    ? docCompleteness.complete
      ? 'SUBMETIDA'
      : 'DOCUMENTAÇÃO INCOMPLETA'
    : 'RECEBIDA';

  const application: JobApplication = sanitizeFirestoreData({
    id: applicationId,
    applicationCode,
    trackingToken,
    vacancyId: vacancy.id,
    vacancyTitle: vacancy.title,
    ...(vacancy.concursoId ? { concursoId: vacancy.concursoId } : {}),
    ...(vacancy.concursoTitle ? { concursoTitle: vacancy.concursoTitle } : {}),
    roleKey: resolveRoleKeyForVacancy(vacancy),
    institutionId: vacancy.institutionId,
    institutionName: vacancy.institutionName || COLEGIO_CEU_AZUL_INSTITUTION.name,
    institutionSlug:
      vacancy.institutionSlug ||
      resolveInstitutionSlug({ id: vacancy.institutionId, name: vacancy.institutionName || '' }),
    fullName: cleanFullName,
    ...(input.birthDate ? { birthDate: input.birthDate.trim() } : {}),
    ...(input.gender ? { gender: input.gender.trim() } : {}),
    ...(input.nationality ? { nationality: input.nationality.trim() } : {}),
    ...(input.biNumber ? { biNumber: input.biNumber.trim() } : {}),
    ...(input.nuitNumber ? { nuitNumber: input.nuitNumber.trim() } : {}),
    ...(input.province ? { province: input.province.trim() } : {}),
    ...(input.city ? { city: input.city.trim() } : {}),
    ...(input.address ? { address: input.address.trim() } : {}),
    email: cleanEmail,
    phone: input.phone.trim(),
    ...(input.whatsapp ? { whatsapp: input.whatsapp.trim() } : {}),
    academicLevel: input.academicLevel.trim(),
    ...(input.academicInstitution ? { academicInstitution: input.academicInstitution.trim() } : {}),
    ...(input.graduationYear ? { graduationYear: input.graduationYear.trim() } : {}),
    ...(input.academicClassification ? { academicClassification: input.academicClassification.trim() } : {}),
    ...(input.experienceYears !== undefined ? { experienceYears: Number(input.experienceYears) } : {}),
    experienceSummary: input.experienceSummary.trim(),
    ...(input.relevantPreviousExperience
      ? { relevantPreviousExperience: input.relevantPreviousExperience.trim() }
      : {}),
    ...(input.languagesAndSkills ? { languagesAndSkills: input.languagesAndSkills.trim() } : {}),
    coverLetter: input.coverLetter?.trim() || '',
    ...(input.writtenRequerimento ? { writtenRequerimento: input.writtenRequerimento.trim() } : {}),
    ...(input.notarizedConfirmation !== undefined ? { notarizedConfirmation: input.notarizedConfirmation } : {}),
    attachments: Array.isArray(input.attachments) ? input.attachments : [],
    documentsComplete: docCompleteness.complete,
    missingDocuments: docCompleteness.missing,
    ...(Array.isArray(input.questionnaireAnswers) ? { questionnaireAnswers: input.questionnaireAnswers } : {}),
    status: initialStatus,
    statusHistory: [
      {
        id: `aud-${Date.now()}`,
        action: 'SUBMITTED',
        toStatus: initialStatus,
        note: isConcurso
          ? 'Candidatura submetida no Portal Público de Vagas — Concurso de Ingresso.'
          : 'Candidatura submetida no Portal Público de Vagas.',
        actorUid: 'public_candidate',
        actorName: cleanFullName,
        actorRole: 'VISITANTE',
        timestamp: nowIso
      }
    ],
    submittedAt: nowIso,
    updatedAt: nowIso
  });

  // Remover campos administrativos proibidos pelas Rules de criação pública
  delete (application as any).internalNotes;
  delete (application as any).reviewedBy;
  delete (application as any).reviewedByUid;
  delete (application as any).reviewedAt;

  const trackingDoc: JobApplicationTracking = sanitizeFirestoreData({
    token: trackingToken,
    applicationCode,
    applicationId,
    vacancyId: vacancy.id,
    vacancyTitle: vacancy.title,
    institutionId: vacancy.institutionId,
    institutionName: vacancy.institutionName || 'Instituição',
    maskedCandidateName: maskCandidateName(cleanFullName),
    status: initialStatus,
    publicHistory: [
      {
        status: initialStatus,
        timestamp: nowIso,
        summary: isConcurso
          ? COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE
          : 'Candidatura recebida pelo sistema institucional.'
      }
    ],
    submittedAt: nowIso,
    updatedAt: nowIso
  });

  return { application, trackingDoc, trackingToken };
}

/**
 * Submete candidatura exclusivamente no Ambiente Local Autorizado (sem escrever em siverc-94da3).
 */
export async function submitPublicJobApplicationLocal(
  vacancy: JobVacancy,
  input: JobApplicationFormInput,
  nowMs = Date.now()
): Promise<{ application: JobApplication; trackingToken: string; confirmationMessage: string }> {
  const check = validateJobApplicationInput(vacancy, input, nowMs);
  if (!check.valid) {
    throw new Error(check.error || 'Candidatura inválida.');
  }

  const store = loadLocalRecruitmentStore();
  if (vacancy.concursoId) {
    const parent = (store.concursosByInst[vacancy.institutionId] || []).find((c) => c.id === vacancy.concursoId);
    if (parent) {
      const openCheck = isConcursoOpenForApplications(parent, nowMs);
      if (!openCheck.open) {
        throw new Error(openCheck.reason || 'Concurso encerrado ou não publicado.');
      }
    }
  }

  const cleanEmail = input.email.trim().toLowerCase();
  const dedupHash = await computeJobDedupHash(vacancy.institutionId, vacancy.id, cleanEmail);
  if (store.dedupKeys.includes(dedupHash)) {
    throw new Error('Já existe uma candidatura registada com este e-mail para esta vaga.');
  }

  const nowIso = new Date(nowMs).toISOString();
  const { application, trackingDoc, trackingToken } = buildNewJobApplicationAndTracking({
    vacancy,
    input,
    nowIso
  });

  const existingApps = store.applicationsByInst[vacancy.institutionId] || [];
  const nextVacancies = (store.vacanciesByInst[vacancy.institutionId] || []).map((v) =>
    v.id === vacancy.id ? { ...v, applicationsCount: (v.applicationsCount || 0) + 1 } : v
  );

  persistLocalRecruitmentStore({
    ...store,
    applicationsByInst: {
      ...store.applicationsByInst,
      [vacancy.institutionId]: [application, ...existingApps]
    },
    vacanciesByInst: {
      ...store.vacanciesByInst,
      [vacancy.institutionId]: nextVacancies
    },
    trackingByToken: {
      ...store.trackingByToken,
      [trackingToken]: trackingDoc
    },
    dedupKeys: [...store.dedupKeys, dedupHash]
  });

  return {
    application,
    trackingToken,
    confirmationMessage: COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE
  };
}

async function submitPublicJobApplicationDirectFirestore(
  vacancy: JobVacancy,
  input: JobApplicationFormInput
): Promise<{ application: JobApplication; trackingToken: string }> {
  const instId = (vacancy.institutionId || '').trim();
  const vacancyId = (vacancy.id || '').trim();
  if (!instId || !vacancyId) {
    throw new Error('Identificador de instituição ou vaga inválido.');
  }

  const vacRef = doc(db, 'institutions', instId, 'jobVacancies', vacancyId);
  const vacSnap = await getDoc(vacRef);
  if (!vacSnap.exists()) {
    throw new Error('A vaga seleccionada já não está disponível.');
  }
  const vacData = vacSnap.data() as JobVacancy;
  if (vacData.status !== 'publicada') {
    throw new Error('Esta vaga não está aberta para candidaturas públicas no momento.');
  }
  if (vacData.deadline) {
    const today = getTodayMaputoDate();
    if (vacData.deadline < today) {
      throw new Error('O prazo de candidatura para esta vaga já expirou.');
    }
  }

  const nowIso = new Date().toISOString();
  const cleanEmail = input.email.trim().toLowerCase();
  const dedupHash = await computeJobDedupHash(instId, vacancyId, cleanEmail);
  const { application, trackingDoc, trackingToken } = buildNewJobApplicationAndTracking({
    vacancy: { ...vacancy, ...vacData, id: vacancyId, institutionId: instId },
    input,
    nowIso
  });

  const dedupDoc = sanitizeFirestoreData({
    institutionId: instId,
    vacancyId,
    dedupHash,
    createdAt: nowIso
  });

  const batch = writeBatch(db);
  batch.set(doc(db, 'institutions', instId, 'jobApplications', application.id), application);
  batch.set(doc(db, 'institutions', instId, 'jobApplicationDedup', dedupHash), dedupDoc);
  batch.set(doc(db, 'jobApplicationTracking', trackingToken), trackingDoc);

  try {
    await batch.commit();
    return { application, trackingToken };
  } catch (err: any) {
    const code = String(err?.code || '').toLowerCase();
    if (code.includes('already-exists')) {
      throw new Error('Já existe uma candidatura registada com este e-mail para esta vaga.');
    }
    throw err;
  }
}

export async function submitPublicJobApplication(
  vacancy: JobVacancy,
  input: JobApplicationFormInput,
  options?: { localOnly?: boolean }
): Promise<{ application: JobApplication; trackingToken: string }> {
  const check = validateJobApplicationInput(vacancy, input);
  if (!check.valid) {
    throw new Error(check.error || 'Candidatura inválida.');
  }

  // Se a vaga existe no ambiente local autorizado ou modo local explicitamente pedido, gravar apenas localmente (sem siverc-94da3)
  const localVacancies = getLocalInstitutionVacancies(vacancy.institutionId);
  const existsInLocal = localVacancies.some((v) => v.id === vacancy.id);
  if (options?.localOnly || existsInLocal || vacancy.institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    const res = await submitPublicJobApplicationLocal(vacancy, input);
    return { application: res.application, trackingToken: res.trackingToken };
  }

  const callable = httpsCallable<
    {
      institutionId: string;
      vacancyId: string;
      fullName: string;
      email: string;
      phone: string;
      academicLevel: string;
      experienceSummary: string;
      coverLetter: string;
      attachments: JobApplicationAttachment[];
    },
    { application: JobApplication; trackingToken: string }
  >(functions, 'submitPublicJobApplicationCallable');

  try {
    const response = await callable({
      institutionId: vacancy.institutionId,
      vacancyId: vacancy.id,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      academicLevel: input.academicLevel.trim(),
      experienceSummary: input.experienceSummary.trim(),
      coverLetter: input.coverLetter?.trim() || '',
      attachments: input.attachments
    });
    return response.data;
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    const code = String(err?.code || '');
    if (code.includes('already-exists')) {
      throw new Error('Já existe uma candidatura registada com este e-mail para esta vaga.');
    }
    if (code.includes('resource-exhausted')) {
      throw new Error('Demasiadas submissões em pouco tempo. Aguarde alguns minutos e tente novamente.');
    }
    if (isJobCallableUnavailableError(err)) {
      console.warn('[JobRecruitment] Cloud Function indisponível — usando submissão atómica directa via Firestore:', err);
      try {
        return await submitPublicJobApplicationDirectFirestore(vacancy, input);
      } catch (fbErr: any) {
        const fbCode = String(fbErr?.code || '').toLowerCase();
        if (fbCode.includes('permission-denied')) {
          throw new Error(
            'Já existe uma candidatura com este e-mail para esta vaga ou a vaga deixou de estar publicada.'
          );
        }
        throw fbErr;
      }
    }
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `functions/submitPublicJobApplicationCallable/${vacancy.institutionId}/${vacancy.id}`
    );
    throw new Error(rawMsg || 'Não foi possível validar e submeter a candidatura no servidor.');
  }
}

export function listLocalInstitutionJobApplications(
  institutionId: string,
  vacancyId?: string,
  actor?: RecruitmentActor
): JobApplication[] {
  if (!institutionId) return [];
  if (actor && !canActorReviewJobApplications(actor, institutionId)) {
    throw new Error('Violação de isolamento institucional: acesso negado às candidaturas desta instituição.');
  }
  const store = loadLocalRecruitmentStore();
  const list = store.applicationsByInst[institutionId] || [];
  return (vacancyId ? list.filter((a) => a.vacancyId === vacancyId) : list).sort((a, b) =>
    (b.submittedAt || '').localeCompare(a.submittedAt || '')
  );
}

export async function listInstitutionJobApplications(
  institutionId: string,
  vacancyId?: string
): Promise<JobApplication[]> {
  if (!institutionId) return [];
  const localApps = listLocalInstitutionJobApplications(institutionId, vacancyId);
  if (institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return localApps;
  }
  const path = `institutions/${institutionId}/jobApplications`;
  try {
    const colRef = collection(db, 'institutions', institutionId, 'jobApplications');
    const q = vacancyId ? query(colRef, where('vacancyId', '==', vacancyId)) : query(colRef);
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => ({ ...(d.data() as JobApplication), id: d.id }));
    const merged = new Map<string, JobApplication>();
    for (const r of remote) merged.set(r.id, r);
    for (const l of localApps) merged.set(l.id, l);
    return Array.from(merged.values()).sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  } catch (err) {
    if (localApps.length > 0) return localApps;
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

export function subscribeInstitutionJobVacancies(
  institutionId: string,
  onUpdate: (vacancies: JobVacancy[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!institutionId) return () => {};
  let remoteItems: JobVacancy[] = [];
  const emitMerged = () => {
    const localItems = getLocalInstitutionVacancies(institutionId);
    const merged = new Map<string, JobVacancy>();
    for (const item of remoteItems) merged.set(item.id, item);
    for (const item of localItems) merged.set(item.id, item);
    onUpdate(
      Array.from(merged.values()).sort((a, b) =>
        (a.orderIndex ?? 999) !== (b.orderIndex ?? 999)
          ? (a.orderIndex ?? 999) - (b.orderIndex ?? 999)
          : (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
      )
    );
  };

  emitMerged();
  const localHandler = () => emitMerged();
  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
  }

  if (institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
      }
    };
  }

  const colRef = collection(db, 'institutions', institutionId, 'jobVacancies');
  const unsub = onSnapshot(
    query(colRef),
    (snap) => {
      remoteItems = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
      emitMerged();
    },
    (err) => {
      console.warn('[JobRecruitment] onSnapshot vagas note:', err);
      const localItems = getLocalInstitutionVacancies(institutionId);
      if (localItems.length > 0) {
        emitMerged();
      } else {
        onError?.(err);
      }
    }
  );

  return () => {
    unsub();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
    }
  };
}

export function subscribeInstitutionJobApplications(
  institutionId: string,
  onUpdate: (applications: JobApplication[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!institutionId) return () => {};
  let remoteItems: JobApplication[] = [];
  const emitMerged = () => {
    const localItems = listLocalInstitutionJobApplications(institutionId);
    const merged = new Map<string, JobApplication>();
    for (const item of remoteItems) merged.set(item.id, item);
    for (const item of localItems) merged.set(item.id, item);
    onUpdate(
      Array.from(merged.values()).sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''))
    );
  };

  emitMerged();
  const localHandler = () => emitMerged();
  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
  }

  if (institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
      }
    };
  }

  const colRef = collection(db, 'institutions', institutionId, 'jobApplications');
  const unsub = onSnapshot(
    query(colRef),
    (snap) => {
      remoteItems = snap.docs.map((d) => ({ ...(d.data() as JobApplication), id: d.id }));
      emitMerged();
    },
    (err) => {
      console.warn('[JobRecruitment] onSnapshot candidaturas de vagas note:', err);
      const localItems = listLocalInstitutionJobApplications(institutionId);
      if (localItems.length > 0) {
        emitMerged();
      } else {
        onError?.(err);
      }
    }
  );

  return () => {
    unsub();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
    }
  };
}

export function subscribePublishedJobVacancies(
  institutionId: string | undefined,
  onUpdate: (vacancies: JobVacancy[]) => void,
  onError?: (err: unknown) => void
): () => void {
  let remoteItems: JobVacancy[] = [];
  const emitMerged = () => {
    const localItems = getLocalPublishedVacancies(institutionId);
    onUpdate(deduplicateAndSortPublishedVacancies([...remoteItems, ...localItems]));
  };

  emitMerged();
  const localHandler = () => emitMerged();
  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
  }

  if (institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
      }
    };
  }

  if (institutionId) {
    const q = query(
      collection(db, 'institutions', institutionId, 'jobVacancies'),
      where('status', '==', 'publicada')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        remoteItems = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
        emitMerged();
      },
      (err) => {
        console.warn('[JobRecruitment] onSnapshot vagas publicadas note:', err);
        const localItems = getLocalPublishedVacancies(institutionId);
        if (localItems.length > 0) {
          emitMerged();
        } else {
          onError?.(err);
        }
      }
    );
    return () => {
      unsub();
      if (typeof window !== 'undefined') {
        window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
      }
    };
  }

  let disposed = false;
  const fallbackUnsubs: Array<() => void> = [];
  const vacanciesByInst = new Map<string, JobVacancy[]>();

  const emitCombined = () => {
    if (disposed) return;
    const all: JobVacancy[] = [];
    vacanciesByInst.forEach((list) => all.push(...list));
    remoteItems = all;
    emitMerged();
  };

  const q = query(collectionGroup(db, 'jobVacancies'), where('status', '==', 'publicada'));
  const mainUnsub = onSnapshot(
    q,
    (snap) => {
      remoteItems = snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }));
      emitMerged();
    },
    (err) => {
      if (!isMissingCollectionGroupIndexError(err)) {
        console.warn('[JobRecruitment] onSnapshot vagas publicadas note:', err);
        const localItems = getLocalPublishedVacancies(undefined);
        if (localItems.length > 0) {
          emitMerged();
        } else {
          onError?.(err);
        }
        return;
      }
      void (async () => {
        const instIds = await resolvePublishedInstitutionIdsForJobsFallback();
        if (disposed) return;
        for (const instId of instIds) {
          const instQuery = query(
            collection(db, 'institutions', instId, 'jobVacancies'),
            where('status', '==', 'publicada')
          );
          const unsub = onSnapshot(
            instQuery,
            (snap) => {
              vacanciesByInst.set(
                instId,
                snap.docs.map((d) => ({ ...(d.data() as JobVacancy), id: d.id }))
              );
              emitCombined();
            },
            () => {
              // Ignore per-institution snapshot errors during fallback
            }
          );
          fallbackUnsubs.push(unsub);
        }
      })();
    }
  );

  return () => {
    disposed = true;
    mainUnsub();
    fallbackUnsubs.forEach((u) => u());
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_RECRUITMENT_EVENT, localHandler);
    }
  };
}

// ============================================================================
// REVISÃO HUMANA, AVALIAÇÃO POR GRELHA, ENTREVISTAS, AUDITORIA & WHATSAPP
// ============================================================================
export function assertHumanAuthorizationForStatusChange(
  nextStatus: JobApplicationStatus,
  actor: RecruitmentActor,
  institutionId: string,
  humanConfirmed?: boolean
): void {
  if (!canActorReviewJobApplications(actor, institutionId)) {
    throw new Error('Permissão insuficiente para alterar o estado desta candidatura.');
  }
  if (!actor.uid || actor.uid === 'system_auto' || actor.role === 'VISITANTE') {
    throw new Error('Apenas utilizadores humanos autenticados e autorizados podem decidir sobre candidaturas.');
  }
  if (SENSITIVE_HUMAN_ONLY_STATUSES.has(nextStatus) && humanConfirmed === false) {
    throw new Error(
      `A transição para "${nextStatus}" exige confirmação humana explícita da Direcção/Administração.`
    );
  }
}

export function getInstitutionEvaluationRubric(institutionId: string): EvaluationRubric {
  const store = loadLocalRecruitmentStore();
  const existing = (store.rubricsByInst[institutionId] || [])[0];
  return existing || createDefaultEvaluationRubric(institutionId);
}

export function saveInstitutionEvaluationRubric(
  institutionId: string,
  rubric: EvaluationRubric,
  actor: RecruitmentActor
): EvaluationRubric {
  if (!canActorManageJobVacancies(actor, institutionId)) {
    throw new Error('Permissão insuficiente para configurar a grelha de avaliação desta instituição.');
  }
  const totalWeight = rubric.criteria.reduce((s, c) => s + Number(c.weightPercent || 0), 0);
  if (Math.round(totalWeight) !== 100) {
    throw new Error(`A soma dos pesos da grelha deve ser exactamente 100% (actual: ${totalWeight}%).`);
  }
  const updated: EvaluationRubric = {
    ...rubric,
    institutionId,
    updatedAt: new Date().toISOString(),
    updatedByUid: actor.uid,
    updatedByName: actor.name
  };
  const store = loadLocalRecruitmentStore();
  persistLocalRecruitmentStore({
    ...store,
    rubricsByInst: {
      ...store.rubricsByInst,
      [institutionId]: [updated]
    }
  });
  return updated;
}

export function calculateRubricEvaluation(params: {
  rubric: EvaluationRubric;
  scoresByCriterionId: Record<string, { score: number; comment?: string }>;
  recommendation: JobApplicationEvaluation['recommendation'];
  humanCommissionDecision: string;
  actor: RecruitmentActor;
}): JobApplicationEvaluation {
  const { rubric, scoresByCriterionId, recommendation, humanCommissionDecision, actor } = params;
  let weightedTotalPercent = 0;

  const criteriaScores = rubric.criteria.map((c) => {
    const raw = scoresByCriterionId[c.id]?.score ?? 0;
    const clampedScore = Math.max(0, Math.min(c.maxScore, Number(raw) || 0));
    const ratio = c.maxScore > 0 ? clampedScore / c.maxScore : 0;
    weightedTotalPercent += ratio * c.weightPercent;
    return {
      criterionId: c.id,
      criterionName: c.name,
      weightPercent: c.weightPercent,
      maxScore: c.maxScore,
      score: Number(clampedScore.toFixed(2)),
      ...(scoresByCriterionId[c.id]?.comment ? { comment: scoresByCriterionId[c.id]!.comment } : {})
    };
  });

  const normalizedPercent = Number(weightedTotalPercent.toFixed(1));
  const weightedScore20 = Number(((normalizedPercent / 100) * 20).toFixed(2));

  return {
    rubricId: rubric.id,
    rubricName: rubric.name,
    criteriaScores,
    weightedTotalPercent: normalizedPercent,
    weightedScore20,
    recommendation,
    humanCommissionDecision: humanCommissionDecision.trim(),
    evaluatedByUid: actor.uid,
    evaluatedByName: actor.name,
    evaluatedAt: new Date().toISOString()
  };
}

export function recordLocalApplicationAccessAudit(
  institutionId: string,
  applicationId: string,
  actor: RecruitmentActor,
  actionDescription = 'VIEWED'
): void {
  if (!canActorReviewJobApplications(actor, institutionId)) return;
  const store = loadLocalRecruitmentStore();
  const list = store.applicationsByInst[institutionId] || [];
  const target = list.find((a) => a.id === applicationId);
  if (!target) return;

  const nowIso = new Date().toISOString();
  const nextLog = [
    ...(target.accessAuditLog || []),
    {
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: toCanonicalRole(actor.role),
      action: actionDescription,
      timestamp: nowIso
    }
  ].slice(-50);

  const nextApps = list.map((a) => (a.id === applicationId ? { ...a, accessAuditLog: nextLog } : a));
  persistLocalRecruitmentStore({
    ...store,
    applicationsByInst: {
      ...store.applicationsByInst,
      [institutionId]: nextApps
    }
  });
}

export function saveLocalApplicationEvaluationAndSchedule(params: {
  institutionId: string;
  application: JobApplication;
  actor: RecruitmentActor;
  evaluation?: JobApplicationEvaluation;
  interviewSchedule?: JobInterviewSchedule;
  nextStatus?: JobApplicationStatus;
  internalNotes?: string;
  publicSummary?: string;
  attachments?: JobApplicationAttachment[];
  documentsComplete?: boolean;
  missingDocuments?: string[];
  humanConfirmed?: boolean;
}): JobApplication {
  const { institutionId, application, actor } = params;
  if (!canActorReviewJobApplications(actor, institutionId)) {
    throw new Error('Permissão insuficiente para avaliar candidaturas desta instituição.');
  }
  if (application.institutionId !== institutionId) {
    throw new Error('Violação de isolamento institucional.');
  }

  const targetStatus = params.nextStatus || application.status;
  if (params.nextStatus && params.nextStatus !== application.status) {
    assertHumanAuthorizationForStatusChange(targetStatus, actor, institutionId, params.humanConfirmed ?? true);
  }

  const nowIso = new Date().toISOString();
  const newAuditEntries: JobApplicationAuditEntry[] = [];

  if (params.evaluation) {
    newAuditEntries.push({
      id: `aud-eval-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      action: 'EVALUATED',
      fromStatus: application.status,
      toStatus: targetStatus,
      note: `Avaliação registada pela banca: ${params.evaluation.weightedScore20}/20 (${params.evaluation.weightedTotalPercent}%) — Recomendação: ${params.evaluation.recommendation}.`,
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: toCanonicalRole(actor.role),
      timestamp: nowIso
    });
  }

  if (params.interviewSchedule) {
    newAuditEntries.push({
      id: `aud-int-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      action: 'INTERVIEW_SCHEDULED',
      fromStatus: application.status,
      toStatus: targetStatus,
      note: `Entrevista agendada para ${params.interviewSchedule.scheduledDate} às ${params.interviewSchedule.scheduledTime} (${params.interviewSchedule.location}).`,
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: toCanonicalRole(actor.role),
      timestamp: nowIso
    });
  }

  if (params.nextStatus && params.nextStatus !== application.status) {
    newAuditEntries.push({
      id: `aud-st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      action: 'STATUS_CHANGED',
      fromStatus: application.status,
      toStatus: targetStatus,
      note: params.internalNotes?.trim() || `Estado actualizado por decisão humana para ${targetStatus}.`,
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: toCanonicalRole(actor.role),
      timestamp: nowIso
    });
  }

  const updatedApp: JobApplication = sanitizeFirestoreData({
    ...application,
    status: targetStatus,
    ...(params.internalNotes !== undefined ? { internalNotes: params.internalNotes.trim() } : {}),
    ...(params.evaluation ? { evaluation: params.evaluation } : {}),
    ...(params.interviewSchedule ? { interviewSchedule: params.interviewSchedule } : {}),
    ...(params.attachments ? { attachments: params.attachments } : {}),
    ...(params.documentsComplete !== undefined ? { documentsComplete: params.documentsComplete } : {}),
    ...(params.missingDocuments ? { missingDocuments: params.missingDocuments } : {}),
    ...(SENSITIVE_HUMAN_ONLY_STATUSES.has(targetStatus)
      ? { commissionAuthorizedBy: actor.name, commissionAuthorizedAt: nowIso }
      : {}),
    statusHistory: [...(application.statusHistory || []), ...newAuditEntries],
    updatedAt: nowIso,
    updatedByUid: actor.uid,
    updatedByName: actor.name
  });

  const store = loadLocalRecruitmentStore();
  const list = store.applicationsByInst[institutionId] || [];
  const nextList = list.some((a) => a.id === updatedApp.id)
    ? list.map((a) => (a.id === updatedApp.id ? updatedApp : a))
    : [updatedApp, ...list];

  const existingTracking = store.trackingByToken[application.trackingToken];
  const nextTracking: JobApplicationTracking | undefined = existingTracking
    ? {
        ...existingTracking,
        status: targetStatus,
        publicHistory:
          targetStatus !== application.status
            ? [
                ...existingTracking.publicHistory,
                {
                  status: targetStatus,
                  timestamp: nowIso,
                  summary: params.publicSummary?.trim() || `Estado da candidatura actualizado para ${targetStatus}.`
                }
              ]
            : existingTracking.publicHistory,
        updatedAt: nowIso
      }
    : undefined;

  persistLocalRecruitmentStore({
    ...store,
    applicationsByInst: {
      ...store.applicationsByInst,
      [institutionId]: nextList
    },
    ...(nextTracking
      ? {
          trackingByToken: {
            ...store.trackingByToken,
            [application.trackingToken]: nextTracking
          }
        }
      : {})
  });

  return updatedApp;
}

export async function updateJobApplicationStatusAndNotes(
  institutionId: string,
  application: JobApplication,
  nextStatus: JobApplicationStatus,
  internalNote: string | undefined,
  actor: RecruitmentActor,
  publicSummary?: string,
  options?: { humanConfirmed?: boolean; localOnly?: boolean }
): Promise<JobApplication> {
  assertHumanAuthorizationForStatusChange(nextStatus, actor, institutionId, options?.humanConfirmed ?? true);
  if (application.institutionId !== institutionId) {
    throw new Error('Violação de isolamento institucional.');
  }

  const store = loadLocalRecruitmentStore();
  const existsInLocal = (store.applicationsByInst[institutionId] || []).some((a) => a.id === application.id);
  if (options?.localOnly || existsInLocal || institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
    return saveLocalApplicationEvaluationAndSchedule({
      institutionId,
      application,
      actor,
      nextStatus,
      internalNotes: internalNote,
      publicSummary,
      humanConfirmed: options?.humanConfirmed ?? true
    });
  }

  const nowIso = new Date().toISOString();
  const auditEntry: JobApplicationAuditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    action: nextStatus !== application.status ? 'STATUS_CHANGED' : 'NOTE_ADDED',
    fromStatus: application.status,
    toStatus: nextStatus,
    note: internalNote?.trim() || `Estado actualizado para ${nextStatus}`,
    actorUid: actor.uid,
    actorName: actor.name,
    actorRole: toCanonicalRole(actor.role),
    timestamp: nowIso
  };

  const nextHistory = [...(application.statusHistory || []), auditEntry];
  const updatedApp: JobApplication = sanitizeFirestoreData({
    ...application,
    status: nextStatus,
    ...(internalNote !== undefined ? { internalNotes: internalNote.trim() } : {}),
    statusHistory: nextHistory,
    updatedAt: nowIso,
    updatedByUid: actor.uid,
    updatedByName: actor.name
  });

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'institutions', institutionId, 'jobApplications', application.id),
    updatedApp,
    { merge: true }
  );

  if (application.trackingToken) {
    const trackingRef = doc(db, 'jobApplicationTracking', application.trackingToken);
    let existingPublicHistory: JobApplicationTracking['publicHistory'] = [];
    try {
      const existingSnap = await getDoc(trackingRef);
      if (existingSnap.exists()) {
        existingPublicHistory = (existingSnap.data() as JobApplicationTracking).publicHistory || [];
      }
    } catch {
      existingPublicHistory = [];
    }

    const updatedPublicHistory = nextStatus !== application.status
      ? [
          ...existingPublicHistory,
          {
            status: nextStatus,
            timestamp: nowIso,
            summary: publicSummary || `Estado da candidatura actualizado para ${nextStatus}.`
          }
        ]
      : existingPublicHistory;

    batch.set(
      trackingRef,
      sanitizeFirestoreData({
        token: application.trackingToken,
        applicationCode: application.applicationCode,
        applicationId: application.id,
        vacancyId: application.vacancyId,
        vacancyTitle: application.vacancyTitle,
        institutionId: application.institutionId,
        institutionName: application.institutionName,
        maskedCandidateName: maskCandidateName(application.fullName),
        status: nextStatus,
        publicHistory: updatedPublicHistory,
        submittedAt: application.submittedAt,
        updatedAt: nowIso
      }),
      { merge: true }
    );
  }

  try {
    await batch.commit();
    return updatedApp;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `institutions/${institutionId}/jobApplications/${application.id}`);
    throw err;
  }
}

export async function lookupJobApplicationByToken(rawToken: string): Promise<JobApplicationTracking | null> {
  const token = (rawToken || '').trim();
  if (!token || token.length < 24 || !/^[a-zA-Z0-9_-]+$/.test(token)) {
    return null;
  }

  const store = loadLocalRecruitmentStore();
  if (store.trackingByToken[token]) {
    return store.trackingByToken[token];
  }

  try {
    const snap = await getDoc(doc(db, 'jobApplicationTracking', token));
    if (!snap.exists()) return null;
    return snap.data() as JobApplicationTracking;
  } catch (err) {
    console.warn('[JobRecruitment] Nota ao consultar tracking:', err);
    return null;
  }
}

// ============================================================================
// WHATSAPP MANUAL TEMPLATES & EXPORTAÇÃO CSV/RELATÓRIOS
// ============================================================================
export function buildWhatsAppInterviewMessage(params: {
  candidateName: string;
  vacancyTitle: string;
  date: string;
  time: string;
  location: string;
}): string {
  return `Olá ${params.candidateName}, a Administração e Finanças do Colégio Céu Azul informa que a sua candidatura para a vaga de ${params.vacancyTitle} foi analisada. Está convidado(a) para uma entrevista no dia ${params.date}, às ${params.time}, em ${params.location}. Por favor confirme a sua presença.`;
}

export function buildWhatsAppDocumentRequestMessage(params: {
  candidateName: string;
  vacancyTitle: string;
  missingDocument: string;
}): string {
  return `Olá ${params.candidateName}, a sua candidatura para a vaga de ${params.vacancyTitle} no Colégio Céu Azul encontra-se em análise. Solicitamos o envio ou correcção do documento ${params.missingDocument} através dos contactos da instituição.`;
}

export function buildWhatsAppCandidateUrl(
  rawPhone: string | undefined,
  message: string
): { url: string; formattedPhone: string; message: string } | null {
  const formatted = validateAndFormatInternationalPhone(rawPhone);
  if (!formatted) return null;
  return {
    formattedPhone: formatted,
    message,
    url: `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`
  };
}

export function exportApplicationsToCsv(applications: JobApplication[]): string {
  const esc = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const header = [
    'Código',
    'Candidato',
    'Vaga / Função',
    'Estado',
    'Telefone / WhatsApp',
    'E-mail',
    'Habilitações',
    'Experiência (Anos)',
    'Documentação Completa',
    'Documentos em Falta',
    'Nota Grelha (0-20)',
    'Percentagem (%)',
    'Entrevista Data',
    'Entrevista Hora',
    'Entrevista Local',
    'Submetida Em'
  ];
  const rows = applications.map((app) => [
    app.applicationCode,
    app.fullName,
    app.vacancyTitle,
    app.status,
    app.whatsapp || app.phone,
    app.email,
    app.academicLevel,
    app.experienceYears ?? '',
    app.documentsComplete ? 'Sim' : 'Não',
    (app.missingDocuments || []).join(' | '),
    app.evaluation?.weightedScore20 ?? '',
    app.evaluation?.weightedTotalPercent ?? '',
    app.interviewSchedule?.scheduledDate ?? '',
    app.interviewSchedule?.scheduledTime ?? '',
    app.interviewSchedule?.location ?? '',
    app.submittedAt
  ]);
  return '\uFEFF' + [header.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n');
}
