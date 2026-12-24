import { Branch, RegistrationApplication } from '../types';

export interface ApplicationsReadError extends Error {
  code?: string;
  originalError?: unknown;
}

/**
 * Identifica se uma candidatura teve origem no portal público,
 * garantindo compatibilidade com registos históricos que ainda não possuem `origin`.
 */
export function isPublicPortalApplication(
  app: Pick<RegistrationApplication, 'origin' | 'slug' | 'trackingToken' | 'termsAccepted'>
): boolean {
  if (!app) return false;
  if (app.origin === 'online_portal') return true;
  if (typeof app.slug === 'string' && app.slug.trim().length > 0) return true;
  if (typeof app.trackingToken === 'string' && app.trackingToken.trim().length > 0) return true;
  if (app.termsAccepted === true) return true;
  return false;
}

/**
 * Filtra candidaturas respeitando isolamento multi-institucional estrito (`institutionId`)
 * e preservando `app.branchId` como metadado independente da visibilidade da origem pública.
 */
export function filterScopedApplications(params: {
  applications: RegistrationApplication[];
  institutionId?: string | null;
  activeBranchId?: string | null;
  institutionBranches?: Branch[] | null;
}): RegistrationApplication[] {
  const { applications, institutionId, activeBranchId, institutionBranches } = params;
  const scopedInstId = String(institutionId || '').trim();
  if (!scopedInstId || !Array.isArray(applications)) return [];

  const branchFilter = String(activeBranchId || 'todas').trim() || 'todas';
  const branches = Array.isArray(institutionBranches) ? institutionBranches : [];
  const knownBranchIds = new Set(branches.map(b => b?.id).filter((id): id is string => Boolean(id)));
  const mainBranchIds = new Set(
    branches
      .filter((b, idx) => Boolean(b?.id) && (idx === 0 || b.isMainBranch === true || b.isHeadquarter === true))
      .map(b => b.id)
  );

  return applications.filter(app => {
    if (!app || app.institutionId !== scopedInstId) return false;

    if (branchFilter === 'todas' || !app.branchId || app.branchId === branchFilter) {
      return true;
    }

    // Candidaturas originadas do portal público aparecem em qualquer polo e na Secretaria central da mesma instituição
    if (isPublicPortalApplication(app)) {
      return true;
    }

    // Compatibilidade com registos existentes sem `origin`/`slug` atribuídos ao polo principal ou padrão de portal
    const isLegacyPortalDefaultBranch =
      app.branchId === 'branch-main' ||
      app.branchId === 'todas' ||
      !knownBranchIds.has(app.branchId) ||
      (app.origin !== 'secretaria_balcao' && mainBranchIds.has(app.branchId));

    return isLegacyPortalDefaultBranch;
  });
}

function extractRawErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const raw = (error as any).code;
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function extractRawErrorMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && typeof (error as any).message === 'string') {
    return (error as any).message;
  }
  return String(error);
}

/**
 * Converte erros técnicos de leitura do Firestore em mensagens claras de autorização ou conexão.
 */
export function formatApplicationsReadError(error: unknown): string {
  const code = extractRawErrorCode(error);
  const msg = extractRawErrorMessage(error);
  const combined = `${code} ${msg}`.toLowerCase();

  if (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    /permission[-_ ]?denied|missing or insufficient permissions|insufficient permissions/.test(combined)
  ) {
    return 'Sem autorização para ler as candidaturas desta instituição (permission-denied). Confirme se a conta pertence à instituição e possui perfil de Secretaria ou Direção ativo.';
  }

  if (
    code === 'unauthenticated' ||
    code.endsWith('/unauthenticated') ||
    /unauthenticated|not authenticated|auth\/user-token-expired/.test(combined)
  ) {
    return 'Sessão não autenticada ou expirada. Inicie sessão novamente para consultar as candidaturas.';
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'network-request-failed' ||
    /unavailable|offline|network|failed to fetch|client is offline|deadline[-_ ]exceeded|timeout/.test(combined)
  ) {
    return 'Falha de conexão ao servidor ao carregar as candidaturas. Verifique a ligação à internet e tente novamente.';
  }

  return msg
    ? `Erro ao carregar candidaturas no servidor: ${msg}`
    : 'Não foi possível carregar as candidaturas no servidor.';
}

export function createApplicationsReadError(error: unknown): ApplicationsReadError {
  const code = extractRawErrorCode(error) || undefined;
  const formatted = formatApplicationsReadError(error);
  const err = new Error(formatted) as ApplicationsReadError;
  err.name = 'ApplicationsReadError';
  if (code) err.code = code;
  err.originalError = error;
  return err;
}

/**
 * Resolve o campo de data da candidatura dando prioridade a `submittedAt` com fallback para `createdAt`.
 */
export function resolveApplicationDateSource(
  app?: Pick<RegistrationApplication, 'submittedAt' | 'createdAt'> | null
): any {
  if (!app) return '';
  return app.submittedAt || app.createdAt || '';
}

/**
 * Formata datas de candidaturas (string ISO, string local, Timestamp do Firestore ou Date).
 */
export function formatApplicationDateValue(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (/^\d{4}-\d{2}-\d{2}(T|\s)/.test(trimmed)) {
      const parsed = Date.parse(trimmed);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toLocaleString('pt-MZ');
      }
    }
    return trimmed;
  }
  if (typeof val.toDate === 'function') {
    return val.toDate().toLocaleString('pt-MZ');
  }
  if (val.seconds !== undefined) {
    return new Date(val.seconds * 1000).toLocaleString('pt-MZ');
  }
  if (val instanceof Date) {
    return val.toLocaleString('pt-MZ');
  }
  return String(val);
}
