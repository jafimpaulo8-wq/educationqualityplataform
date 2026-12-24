import * as crypto from 'node:crypto';

export const ALLOWED_CV_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;
export const ALLOWED_CV_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
] as const;

export const MAX_CV_FILE_BYTES = 450 * 1024;
export const MAX_ATTACHMENTS_PER_APPLICATION = 3;
export const JOB_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const JOB_RATE_LIMIT_MAX_ATTEMPTS = 5;

export const FORBIDDEN_SUPER_ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'SUPERADMIN',
  'SUPER ADMIN',
  'SUPER ADMINISTRADOR',
  'VISITANTE'
]);

export const VALID_INVITE_TARGET_ROLES = new Set([
  'ADMIN_INSTITUICAO',
  'DIRETOR',
  'COORDENADOR',
  'CEO',
  'SECRETARIA',
  'FINANCEIRO',
  'PROFESSOR',
  'FORMADOR',
  'PORTEIRO',
  'ALUNO',
  'RESPONSAVEL',
  'EMPRESA'
]);

export interface ServerValidationError {
  code:
    | 'invalid-argument'
    | 'unauthenticated'
    | 'permission-denied'
    | 'not-found'
    | 'already-exists'
    | 'failed-precondition'
    | 'resource-exhausted';
  message: string;
}

export function isValidFirestoreId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function isValidInviteTokenFormat(token: unknown): token is string {
  return typeof token === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(token.trim());
}

export function normalizeRoleUpper(role: unknown): string {
  const underscored = String(role || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (underscored === 'SUPERADMIN' || underscored === 'SUPER_ADMIN') return 'SUPER_ADMIN';
  if (underscored === 'SUPER_ADMINISTRADOR') return 'SUPER_ADMINISTRADOR';
  if (underscored === 'ADMIN' || underscored === 'ADMINISTRADOR' || underscored === 'ADMIN_INSTITUCIONAL') {
    return 'ADMIN_INSTITUICAO';
  }
  if (
    underscored === 'DIRECTOR' ||
    underscored === 'DIRETOR_GERAL' ||
    underscored === 'DIRECTOR_GERAL' ||
    underscored === 'DIRETOR_EXECUTIVO' ||
    underscored === 'DIRECTOR_EXECUTIVO' ||
    underscored === 'DIRECAO'
  ) {
    return 'DIRETOR';
  }
  if (underscored === 'COORDENADOR' || underscored === 'COORDENADOR_GERAL') {
    return 'COORDENADOR';
  }
  if (underscored === 'SECRETARIO' || underscored === 'SECRETARIA_ACADEMICA' || underscored === 'SECRETARIO_ACADEMICO' || underscored === 'SECRETARIA_GERAL') {
    return 'SECRETARIA';
  }
  if (underscored === 'TESOURARIA' || underscored === 'TESOUREIRO') return 'FINANCEIRO';
  return underscored;
}

export function isForbiddenSuperAdminRole(role: unknown): boolean {
  const norm = String(role || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  const underscored = normalizeRoleUpper(role);
  return (
    FORBIDDEN_SUPER_ADMIN_ROLES.has(norm) ||
    FORBIDDEN_SUPER_ADMIN_ROLES.has(underscored) ||
    underscored === 'SUPER_ADMIN' ||
    underscored === 'SUPER_ADMINISTRADOR'
  );
}

export function evaluateInvitationForActivation(params: {
  invite: Record<string, any> | null;
  callerUid: string;
  callerEmail: string;
  emailVerified: boolean;
  nowMs?: number;
}): { ok: true; normalizedEmail: string; targetRole: string; institutionId: string } | { ok: false; error: ServerValidationError } {
  const { invite, callerUid, callerEmail, emailVerified, nowMs = Date.now() } = params;

  if (!callerUid || !callerUid.trim()) {
    return { ok: false, error: { code: 'unauthenticated', message: 'Autenticação obrigatória.' } };
  }

  if (!emailVerified) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message:
          'Confirmação de e-mail obrigatória (email_verified). Verifique o link enviado para a sua caixa de correio antes de concluir a activação.'
      }
    };
  }

  if (!invite) {
    return { ok: false, error: { code: 'not-found', message: 'Convite não encontrado ou inválido.' } };
  }

  if (invite.revoked === true || invite.status === 'revogado') {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este convite foi revogado pela instituição.' }
    };
  }

  if (invite.used === true || invite.status === 'ativado') {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: 'Este convite já foi utilizado. Utilize o login único com o seu e-mail e palavra-passe.'
      }
    };
  }

  const isoExpMs = typeof invite.expiresAt === 'string' ? Date.parse(invite.expiresAt) : NaN;
  const numExpMs = typeof invite.expiresAtMs === 'number' ? invite.expiresAtMs : NaN;
  const expMs =
    Number.isFinite(numExpMs) && Number.isFinite(isoExpMs)
      ? Math.min(numExpMs, isoExpMs)
      : Number.isFinite(numExpMs)
        ? numExpMs
        : isoExpMs;

  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: 'Este convite expirou. Solicite um novo link de activação à sua instituição.'
      }
    };
  }

  const rawInviteEmail = String(invite.email || invite.studentEmail || '').trim().toLowerCase();
  const cleanCallerEmail = String(callerEmail || '').trim().toLowerCase();

  if (!rawInviteEmail || !cleanCallerEmail || rawInviteEmail !== cleanCallerEmail) {
    return {
      ok: false,
      error: {
        code: 'permission-denied',
        message: 'O e-mail autenticado não corresponde ao endereço autorizado neste convite.'
      }
    };
  }

  const rawRole = invite.role || (invite.studentEmail ? 'ALUNO' : '');
  if (isForbiddenSuperAdminRole(rawRole) || invite.isSuperAdmin === true) {
    return {
      ok: false,
      error: {
        code: 'permission-denied',
        message: 'Atribuição de perfil SUPER_ADMIN ou papel inválido não é permitida por convite.'
      }
    };
  }

  const targetRole = normalizeRoleUpper(rawRole);
  if (!VALID_INVITE_TARGET_ROLES.has(targetRole)) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: `Perfil de destino inválido (${targetRole}).` }
    };
  }

  const institutionId = String(invite.institutionId || '').trim();
  if (!isValidFirestoreId(institutionId)) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Convite sem instituição válida associada.' }
    };
  }

  return {
    ok: true,
    normalizedEmail: rawInviteEmail,
    targetRole,
    institutionId
  };
}

export function getMaputoTodayIsoDate(nowMs = Date.now()): string {
  // Moçambique: UTC+2 (CAT)
  return new Date(nowMs + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function validateVacancyAcceptingApplications(
  vacancy: Record<string, any> | null,
  institutionId: string,
  nowMs = Date.now()
): { ok: true } | { ok: false; error: ServerValidationError } {
  if (!vacancy) {
    return { ok: false, error: { code: 'not-found', message: 'Vaga de emprego não encontrada.' } };
  }

  if (String(vacancy.institutionId || '') !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'Vaga não pertence à instituição informada.' }
    };
  }

  if (vacancy.status !== 'publicada') {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: 'Esta vaga não se encontra publicada para novas candidaturas.'
      }
    };
  }

  const deadline = String(vacancy.deadline || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Vaga sem data limite válida configurada.' }
    };
  }

  const todayMaputo = getMaputoTodayIsoDate(nowMs);
  if (deadline < todayMaputo) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: `O prazo desta vaga expirou em ${deadline}.`
      }
    };
  }

  return { ok: true };
}

export interface RawAttachmentInput {
  id?: string;
  label?: string;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
  dataUrl?: string;
  uploadedAt?: string;
}

const STRICT_EXT_TO_ALLOWED_MIMES: Readonly<Record<string, readonly string[]>> = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg', 'image/jpg'],
  '.jpeg': ['image/jpeg', 'image/jpg'],
  '.webp': ['image/webp']
};

export function getFileExtensionLower(fileName: string): string {
  const clean = String(fileName || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

export function detectMagicBytesMimeType(bytes: Uint8Array):
  | 'application/pdf'
  | 'application/msword'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'unknown' {
  if (!bytes || bytes.length < 4) return 'unknown';

  // %PDF-
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && (bytes.length < 5 || bytes[4] === 0x2d)) {
    return 'application/pdf';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  // Legacy DOC (OLE2 CFBF): D0 CF 11 E0 A1 B1 1A E1
  if (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 && bytes[5] === 0xb1 && bytes[6] === 0x1a && bytes[7] === 0xe1
  ) {
    return 'application/msword';
  }
  // DOCX (ZIP container): 50 4B 03 04 (or empty/spanned ZIP markers)
  if (
    bytes[0] === 0x50 && bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  ) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }

  return 'unknown';
}

function normalizeComparableMime(mime: string): string {
  const m = mime.trim().toLowerCase();
  return m === 'image/jpg' ? 'image/jpeg' : m;
}

export function validateBase64AttachmentContent(params: {
  fileName: string;
  declaredMime: string;
  base64Payload: string;
  allowedExtensions: readonly string[];
  maxDecodedBytes: number;
}): { ok: true; decodedBytes: number; detectedMime: string } | { ok: false; message: string } {
  const { fileName, declaredMime, base64Payload, allowedExtensions, maxDecodedBytes } = params;
  const ext = getFileExtensionLower(fileName);
  if (!ext || !allowedExtensions.includes(ext)) {
    return {
      ok: false,
      message: `Extensão não permitida para "${fileName}".`
    };
  }
  const expectedMimes = STRICT_EXT_TO_ALLOWED_MIMES[ext] || [];
  const normDeclared = normalizeComparableMime(declaredMime);
  if (!expectedMimes.map(normalizeComparableMime).includes(normDeclared)) {
    return {
      ok: false,
      message: `Tipo MIME "${declaredMime}" incompatível com a extensão "${ext}" em "${fileName}".`
    };
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64Payload) || base64Payload.length % 4 === 1) {
    return {
      ok: false,
      message: `Conteúdo Base64 inválido para "${fileName}".`
    };
  }
  const buf = Buffer.from(base64Payload, 'base64');
  if (buf.length <= 0 || buf.length > maxDecodedBytes) {
    return {
      ok: false,
      message: `O conteúdo decodificado de "${fileName}" deve ter entre 1 byte e ${Math.floor(maxDecodedBytes / 1024)} KB.`
    };
  }
  const detectedMime = detectMagicBytesMimeType(buf);
  if (detectedMime === 'unknown') {
    return {
      ok: false,
      message: `Assinatura binária inválida ou não suportada para "${fileName}".`
    };
  }
  if (normalizeComparableMime(detectedMime) !== normDeclared) {
    return {
      ok: false,
      message: `Assinatura binária (${detectedMime}) não corresponde ao MIME declarado (${declaredMime}) em "${fileName}".`
    };
  }
  return { ok: true, decodedBytes: buf.length, detectedMime };
}

export function validateServerAttachment(att: RawAttachmentInput): { ok: true } | { ok: false; message: string } {
  if (!att || typeof att !== 'object') {
    return { ok: false, message: 'Anexo inválido.' };
  }
  const fileName = String(att.fileName || '').trim();
  const ext = getFileExtensionLower(fileName);
  if (!fileName || fileName.length > 200) {
    return { ok: false, message: 'Nome do ficheiro inválido.' };
  }
  if (!ALLOWED_CV_EXTENSIONS.includes(ext as any)) {
    return {
      ok: false,
      message: `Formato não permitido para "${fileName}". Aceitamos apenas PDF, DOC ou DOCX.`
    };
  }

  const mime = String(att.mimeType || '').trim().toLowerCase();
  if (!mime || mime === 'application/octet-stream' || !ALLOWED_CV_MIME_TYPES.includes(mime as any)) {
    return {
      ok: false,
      message: `Tipo MIME inválido ou genérico (${mime || 'ausente'}). Envie apenas PDF, DOC ou DOCX válido.`
    };
  }

  const expectedMimes = STRICT_EXT_TO_ALLOWED_MIMES[ext] || [];
  if (!expectedMimes.includes(mime)) {
    return {
      ok: false,
      message: `Tipo MIME "${mime}" incompatível com a extensão "${ext}" em "${fileName}".`
    };
  }

  const sizeBytes = Number(att.sizeBytes);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_CV_FILE_BYTES) {
    return {
      ok: false,
      message: `O ficheiro "${fileName}" deve ter entre 1 byte e 450 KB.`
    };
  }

  if (att.dataUrl !== undefined && att.dataUrl !== '') {
    if (typeof att.dataUrl !== 'string') {
      return { ok: false, message: 'Conteúdo do anexo inválido.' };
    }
    const match = att.dataUrl.match(
      /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,([A-Za-z0-9+/=]+)$/
    );
    if (!match) {
      return {
        ok: false,
        message: `Conteúdo Base64 inválido para "${fileName}".`
      };
    }
    const declaredInUrl = match[1].toLowerCase();
    if (declaredInUrl !== mime) {
      return {
        ok: false,
        message: `MIME do dataUrl (${declaredInUrl}) diverge do mimeType declarado (${mime}).`
      };
    }
    const check = validateBase64AttachmentContent({
      fileName,
      declaredMime: declaredInUrl,
      base64Payload: match[2],
      allowedExtensions: ALLOWED_CV_EXTENSIONS,
      maxDecodedBytes: MAX_CV_FILE_BYTES + 4096
    });
    if (!check.ok) {
      return check;
    }
  }

  return { ok: true };
}

export interface RawJobApplicationPayload {
  institutionId: string;
  vacancyId: string;
  fullName: string;
  email: string;
  phone: string;
  academicLevel: string;
  experienceSummary: string;
  coverLetter?: string;
  attachments: RawAttachmentInput[];
}

export function validateJobApplicationServerPayload(
  input: RawJobApplicationPayload
):
  | {
      ok: true;
      clean: {
        institutionId: string;
        vacancyId: string;
        fullName: string;
        email: string;
        phone: string;
        academicLevel: string;
        experienceSummary: string;
        coverLetter: string;
        attachments: RawAttachmentInput[];
      };
    }
  | { ok: false; error: ServerValidationError } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: { code: 'invalid-argument', message: 'Dados de candidatura ausentes.' } };
  }
  if (!isValidFirestoreId(input.institutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição inválida.' } };
  }
  if (!isValidFirestoreId(input.vacancyId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Vaga inválida.' } };
  }

  const fullName = String(input.fullName || '').trim();
  if (fullName.length < 3 || fullName.length > 200) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'O nome completo deve ter entre 3 e 200 caracteres.' }
    };
  }

  const email = String(input.email || '').trim().toLowerCase();
  if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'Informe um endereço de e-mail válido.' }
    };
  }

  const phone = String(input.phone || '').trim();
  if (phone.length < 6 || phone.length > 40) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'Informe um número de telefone válido.' }
    };
  }

  const academicLevel = String(input.academicLevel || '').trim();
  if (academicLevel.length < 2 || academicLevel.length > 150) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'Informe as habilitações académicas.' }
    };
  }

  const experienceSummary = String(input.experienceSummary || '').trim();
  if (experienceSummary.length < 10 || experienceSummary.length > 4000) {
    return {
      ok: false,
      error: {
        code: 'invalid-argument',
        message: 'Descreva a sua experiência profissional ou académica (mínimo 10 caracteres).'
      }
    };
  }

  const coverLetter = String(input.coverLetter || '').trim().slice(0, 4000);

  if (!Array.isArray(input.attachments) || input.attachments.length === 0) {
    return {
      ok: false,
      error: {
        code: 'invalid-argument',
        message: 'É obrigatório anexar o Currículo (CV em PDF, DOC ou DOCX).'
      }
    };
  }

  if (input.attachments.length > MAX_ATTACHMENTS_PER_APPLICATION) {
    return {
      ok: false,
      error: {
        code: 'invalid-argument',
        message: `Máximo de ${MAX_ATTACHMENTS_PER_APPLICATION} anexos permitidos.`
      }
    };
  }

  for (const att of input.attachments) {
    const check = validateServerAttachment(att);
    if ('message' in check) {
      return { ok: false, error: { code: 'invalid-argument', message: check.message } };
    }
  }

  return {
    ok: true,
    clean: {
      institutionId: input.institutionId,
      vacancyId: input.vacancyId,
      fullName,
      email,
      phone,
      academicLevel,
      experienceSummary,
      coverLetter,
      attachments: input.attachments.map((att, idx) => ({
        id: String(att.id || `att-${Date.now()}-${idx}`),
        label: String(att.label || (idx === 0 ? 'Currículo (CV)' : 'Documento Adicional')).slice(0, 100),
        fileName: String(att.fileName).trim(),
        mimeType: String(att.mimeType || 'application/pdf').trim(),
        sizeBytes: Number(att.sizeBytes),
        dataUrl: att.dataUrl || '',
        uploadedAt: att.uploadedAt || new Date().toISOString()
      }))
    }
  };
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function buildJobDedupKey(vacancyId: string, normalizedEmail: string): string {
  return `${vacancyId}__${sha256Hex(normalizedEmail.trim().toLowerCase())}`;
}

export function maskCandidateNameServer(fullName: string): string {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2) + '••••••';
  }
  return `${parts[0].slice(0, 2)}•••••• ${parts[parts.length - 1]}`;
}

export function evaluateRateLimitWindow(
  existingTimestamps: number[],
  nowMs = Date.now(),
  windowMs = JOB_RATE_LIMIT_WINDOW_MS,
  maxAttempts = JOB_RATE_LIMIT_MAX_ATTEMPTS
): { allowed: boolean; nextTimestamps: number[] } {
  const cutoff = nowMs - windowMs;
  const recent = (Array.isArray(existingTimestamps) ? existingTimestamps : []).filter(
    (ts) => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff
  );
  if (recent.length >= maxAttempts) {
    return { allowed: false, nextTimestamps: recent };
  }
  return { allowed: true, nextTimestamps: [...recent, nowMs] };
}

export const PUBLIC_DOCUMENT_REQUIREMENT_ALLOWED_KEYS_SERVER = new Set<string>([
  'bi', 'passaporte', 'dire', 'cedula', 'certificado_habilitacoes',
  'declaracao_notas', 'nuit', 'foto_passe', 'boletim_vacinas',
  'bi_encarregado', 'guia_transferencia', 'atestado_medico',
  'comprovativo_residencia', 'comprovativo_pagamento', 'curriculo_cv',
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

export function validateCourseVacancyAvailable(
  courseCfg: Record<string, any> | null | undefined
): { ok: true; remaining: number | null } | { ok: false; error: ServerValidationError } {
  if (!courseCfg) {
    return { ok: false, error: { code: 'not-found', message: 'Curso ou sala não encontrado na oferta pública.' } };
  }
  if (courseCfg.active === false) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este curso encontra-se inactivo para novas inscrições.' }
    };
  }
  const rawMax =
    typeof courseCfg.vacancies === 'number' && Number.isFinite(courseCfg.vacancies)
      ? courseCfg.vacancies
      : typeof courseCfg.totalVacancies === 'number' && Number.isFinite(courseCfg.totalVacancies)
        ? courseCfg.totalVacancies
        : null;
  if (rawMax === null) {
    return { ok: true, remaining: null };
  }
  const filled =
    typeof courseCfg.filledVacancies === 'number' && Number.isFinite(courseCfg.filledVacancies) && courseCfg.filledVacancies > 0
      ? courseCfg.filledVacancies
      : 0;
  const remaining = Math.max(0, rawMax - filled);
  if (rawMax <= 0 || remaining <= 0) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'As vagas para este curso encontram-se esgotadas.' }
    };
  }
  return { ok: true, remaining };
}

export function buildCourseApplicationDedupKeys(params: {
  institutionId: string;
  courseId: string;
  documentNumber?: string;
  email?: string;
  phone?: string;
}): Array<{ id: string; hash: string }> {
  const keys: Array<{ id: string; hash: string }> = [];
  const safeCourse = String(params.courseId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const normDoc = String(params.documentNumber || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const normEmail = String(params.email || '').trim().toLowerCase();
  const normPhone = String(params.phone || '').replace(/\D/g, '');

  if (normDoc.length >= 4) {
    const hash = sha256Hex(`${params.institutionId}|${params.courseId}|doc:${normDoc}`);
    keys.push({ id: `doc_${safeCourse}_${hash.slice(0, 32)}`, hash });
  }
  if (normEmail.length >= 5 && normEmail.includes('@')) {
    const hash = sha256Hex(`${params.institutionId}|${params.courseId}|email:${normEmail}`);
    keys.push({ id: `eml_${safeCourse}_${hash.slice(0, 32)}`, hash });
  }
  if (normPhone.length >= 6) {
    const hash = sha256Hex(`${params.institutionId}|${params.courseId}|phone:${normPhone}`);
    keys.push({ id: `phn_${safeCourse}_${hash.slice(0, 32)}`, hash });
  }
  return keys;
}

export function validateCourseApplicationServerPayload(
  input: Record<string, any>
): { ok: true; clean: Record<string, any> } | { ok: false; error: ServerValidationError } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Dados de candidatura ausentes.' } };
  }

  const forbiddenKeys = [
    'studentId',
    'matricula',
    'approved',
    'convertedStudentId',
    'convertedStudentCode',
    'convertedAt',
    'convertedClassId',
    'convertedClassName',
    'analyzedBy',
    'analyzedAt',
    'analysisNotes',
    'rejectionReason',
    'role',
    'roles',
    'permissions',
    'institutionIds',
    'isSuperAdmin',
    'emailVerified'
  ];
  for (const fk of forbiddenKeys) {
    if (fk in input && input[fk] !== undefined) {
      return {
        ok: false,
        error: { code: 'permission-denied', message: `Campo administrativo não permitido na submissão pública: ${fk}` }
      };
    }
  }

  const optStr = (v: unknown, max = 300): string | undefined => {
    if (typeof v !== 'string') return undefined;
    const t = v.trim();
    return t ? t.slice(0, max) : undefined;
  };

  const institutionId = String(input.institutionId || '').trim();
  const slug = String(input.slug || '').trim().toLowerCase();
  const courseId = String(input.courseId || '').trim();
  const courseName = String(input.courseName || '').trim();
  const fullName = String(input.fullName || '').trim();

  if (!isValidFirestoreId(institutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição inválida.' } };
  }
  if (!isValidFirestoreId(slug) || slug === '_index') {
    return { ok: false, error: { code: 'invalid-argument', message: 'Slug institucional inválido.' } };
  }
  if (!courseId || courseId.length > 128 || !isValidFirestoreId(courseId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Curso selecionado inválido.' } };
  }
  if (!courseName || courseName.length > 200) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Nome do curso inválido.' } };
  }
  if (fullName.length < 2 || fullName.length > 200) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Nome completo inválido.' } };
  }
  if (input.termsAccepted !== true || input.privacyAccepted !== true) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'É obrigatório aceitar o regulamento e a política de privacidade.' }
    };
  }

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase().slice(0, 180) : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim().slice(0, 40) : '';
  const guardianPhone = typeof input.guardianPhone === 'string' ? input.guardianPhone.trim().slice(0, 40) : '';
  const documentNumber = typeof input.documentNumber === 'string' ? input.documentNumber.trim().slice(0, 60) : '';

  const hasValidDoc = documentNumber.replace(/[^A-Za-z0-9]/g, '').length >= 4;
  const hasValidEmail = email.length >= 5 && email.includes('@');
  const hasValidPhone = phone.replace(/\D/g, '').length >= 6;
  const hasValidGuardianPhone = guardianPhone.replace(/\D/g, '').length >= 6;
  if (!hasValidDoc && !hasValidEmail && !hasValidPhone && !hasValidGuardianPhone) {
    return {
      ok: false,
      error: {
        code: 'invalid-argument',
        message: 'Informe pelo menos um contacto ou documento válido (telefone, encarregado, e-mail ou BI/Passaporte).'
      }
    };
  }

  const allowedCourseAttachmentExt = ['.pdf', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.webp'];
  const allowedCourseAttachmentMimeRe =
    /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|image\/png|image\/jpeg|image\/jpg|image\/webp);base64,([A-Za-z0-9+/=]+)$/i;

  const rawDocs = Array.isArray(input.documents) ? input.documents.slice(0, 15) : [];
  const documents: Array<Record<string, any>> = [];
  for (let idx = 0; idx < rawDocs.length; idx++) {
    const d = rawDocs[idx];
    if (!d || typeof d !== 'object' || Array.isArray(d)) continue;
    const fileName = typeof d.fileName === 'string' && d.fileName.trim() ? d.fileName.trim().slice(0, 180) : 'anexo';
    const url = typeof d.url === 'string' ? d.url.trim() : '';
    if (url) {
      if (url.length > 600_000) {
        return {
          ok: false,
          error: { code: 'invalid-argument', message: `O anexo "${fileName}" excede o limite de tamanho permitido.` }
        };
      }
      const isHttps = /^https:\/\/[^\s]+$/i.test(url);
      if (!isHttps) {
        const match = allowedCourseAttachmentMimeRe.exec(url);
        if (!match) {
          return {
            ok: false,
            error: {
              code: 'invalid-argument',
              message: `Formato de anexo inválido para "${fileName}". Envie apenas PDF, DOC, DOCX, PNG, JPG ou WEBP.`
            }
          };
        }
        const check = validateBase64AttachmentContent({
          fileName,
          declaredMime: match[1].toLowerCase(),
          base64Payload: match[2],
          allowedExtensions: allowedCourseAttachmentExt,
          maxDecodedBytes: 450 * 1024
        });
        if (!check.ok) {
          return {
            ok: false,
            error: {
              code: 'invalid-argument',
              message: 'message' in check ? check.message : `Anexo inválido: "${fileName}".`
            }
          };
        }
      }
    }
    documents.push({
      id: typeof d.id === 'string' && d.id.trim() ? d.id.trim().slice(0, 80) : `cand-doc-${idx}`,
      name: typeof d.name === 'string' ? d.name.trim().slice(0, 120) : 'Documento',
      type: typeof d.type === 'string' ? d.type.trim().slice(0, 80) : 'Outro',
      fileName,
      fileSize: typeof d.fileSize === 'string' ? d.fileSize.trim().slice(0, 40) : '',
      url,
      verified: false,
      uploadedAt: typeof d.uploadedAt === 'string' ? d.uploadedAt.trim().slice(0, 40) : new Date().toISOString()
    });
  }

  const customAnswers = Array.isArray(input.customAnswers)
    ? input.customAnswers
        .filter((a: unknown): a is Record<string, any> => Boolean(a && typeof a === 'object' && !Array.isArray(a)))
        .slice(0, 25)
        .map((a) => ({
          questionId: typeof a.questionId === 'string' ? a.questionId.trim().slice(0, 80) : '',
          question: typeof a.question === 'string' ? a.question.trim().slice(0, 300) : '',
          answer: typeof a.answer === 'string' ? a.answer.trim().slice(0, 1000) : ''
        }))
        .filter((a) => a.questionId.length > 0)
    : [];

  const clean: Record<string, any> = {
    institutionId,
    slug,
    branchId: optStr(input.branchId, 80) || 'branch-main',
    courseId,
    courseName,
    fullName,
    documentType: optStr(input.documentType, 40) || 'BI',
    documentNumber,
    birthDate: typeof input.birthDate === 'string' ? input.birthDate.trim().slice(0, 30) : '',
    gender: optStr(input.gender, 30) || 'Outro',
    phone,
    email,
    province: typeof input.province === 'string' ? input.province.trim().slice(0, 80) : '',
    city: typeof input.city === 'string' ? input.city.trim().slice(0, 80) : '',
    regime: optStr(input.regime, 40) || 'Pós-Laboral',
    shift: optStr(input.shift, 40) || '',
    photoUrl: typeof input.photoUrl === 'string' ? input.photoUrl.slice(0, 250_000) : '',
    paymentMethod: optStr(input.paymentMethod, 60) || 'M-Pesa',
    paymentReference: optStr(input.paymentReference, 100) || '',
    documents,
    customAnswers,
    termsAccepted: true,
    termsAcceptedAt: optStr(input.termsAcceptedAt, 40) || new Date().toISOString(),
    privacyAccepted: true,
    isPrivateApplication: input.isPrivateApplication === true,
    status: 'submetida',
    paymentStatus: 'Pendente'
  };

  const optionalFields: Array<[string, string | undefined]> = [
    ['address', optStr(input.address, 250)],
    ['guardianName', optStr(input.guardianName, 180)],
    ['guardianPhone', optStr(input.guardianPhone, 40)],
    ['guardianRelationship', optStr(input.guardianRelationship, 60)],
    ['authorizedPickupPersons', optStr(input.authorizedPickupPersons, 300)],
    ['nuit', optStr(input.nuit, 40)],
    ['previousSchool', optStr(input.previousSchool, 180)],
    ['payerPhone', optStr(input.payerPhone, 40)],
    ['privateInviteToken', optStr(input.privateInviteToken, 128)]
  ];
  for (const [k, v] of optionalFields) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }

  if (Buffer.byteLength(JSON.stringify(clean), 'utf8') > 950_000) {
    return {
      ok: false,
      error: {
        code: 'invalid-argument',
        message: 'O tamanho total dos anexos da candidatura excede o limite permitido (950 KB).'
      }
    };
  }

  return { ok: true, clean };
}

export function normalizeSlugServer(rawSlug: unknown): string {
  if (typeof rawSlug !== 'string') return '';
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
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const SAFE_DATA_IMAGE_SERVER_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon|svg\+xml)(;charset=[^;,]+)?(;base64)?,(.+)$/i;

export function sanitizePublicImageUrlServer(
  rawValue: unknown,
  maxBytes: number
): string | undefined {
  if (typeof rawValue !== 'string') return undefined;
  const trimmed = rawValue.trim();
  if (!trimmed) return undefined;
  const byteSize = Buffer.byteLength(trimmed, 'utf8');
  if (/^https?:\/\//i.test(trimmed)) {
    return byteSize <= 2048 ? trimmed : undefined;
  }
  const match = SAFE_DATA_IMAGE_SERVER_RE.exec(trimmed);
  if (!match) return undefined;
  if (match[1].toLowerCase() === 'svg+xml') {
    let svgText = match[4] || '';
    if (match[3]) {
      try {
        svgText = Buffer.from(svgText, 'base64').toString('utf8');
      } catch {
        return undefined;
      }
    } else {
      try {
        svgText = decodeURIComponent(svgText);
      } catch {
        // keep raw
      }
    }
    const lower = svgText.toLowerCase();
    if (
      lower.includes('<script') ||
      lower.includes('javascript:') ||
      lower.includes('<foreignobject') ||
      /\son[a-z]+\s*=/i.test(lower)
    ) {
      return undefined;
    }
  }
  return byteSize <= maxBytes ? trimmed : undefined;
}

export function sanitizePublicInstitutionServerPayload(
  raw: Record<string, any>,
  slug: string,
  institutionId: string
): Record<string, any> {
  const safeStr = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
  const safeStrArr = (arr: unknown, maxItems: number, maxLen = 200) =>
    Array.isArray(arr)
      ? arr
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, maxLen))
          .slice(0, maxItems)
      : [];

  const allowedReqStatus = (v: unknown, fallback = 'opcional') =>
    v === 'obrigatorio' || v === 'opcional' || v === 'oculto' || typeof v === 'boolean' ? v : fallback;

  const rawCfg = raw.onlineRegistrationConfig && typeof raw.onlineRegistrationConfig === 'object' ? raw.onlineRegistrationConfig : {};
  const rawRf = rawCfg.requiredFields && typeof rawCfg.requiredFields === 'object' ? rawCfg.requiredFields : {};
  const requiredFieldsKeys = [
    'email', 'phone', 'documentNumber', 'birthDate', 'gender',
    'province', 'city', 'address', 'guardianName', 'guardianPhone',
    'guardianRelationship', 'authorizedPickupPersons', 'nuit', 'previousSchool'
  ];
  const requiredFields: Record<string, any> = {};
  for (const k of requiredFieldsKeys) {
    if (rawRf[k] !== undefined) requiredFields[k] = allowedReqStatus(rawRf[k], 'opcional');
  }

  const rawDr = rawCfg.documentRequirements && typeof rawCfg.documentRequirements === 'object' ? rawCfg.documentRequirements : {};
  const documentRequirements: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawDr)) {
    if (Object.keys(documentRequirements).length >= 30) break;
    if (PUBLIC_DOCUMENT_REQUIREMENT_ALLOWED_KEYS_SERVER.has(k)) {
      documentRequirements[k] = allowedReqStatus(v, 'obrigatorio');
    }
  }

  const customQuestions = Array.isArray(rawCfg.customQuestions)
    ? rawCfg.customQuestions
        .filter((q: any) => q && typeof q === 'object')
        .slice(0, 25)
        .map((q: any) => ({
          id: String(q.id || '').trim().slice(0, 80),
          question: String(q.question || '').trim().slice(0, 400),
          type: q.type === 'select' || q.type === 'boolean' ? q.type : 'text',
          ...(Array.isArray(q.options) ? { options: safeStrArr(q.options, 15, 160) } : {}),
          required: Boolean(q.required),
          ...(q.active !== undefined ? { active: Boolean(q.active) } : {})
        }))
        .filter((q: any) => q.id.length > 0 && q.question.length > 0)
    : [];

  const allowedRegimes = new Set([
    'Laboral', 'Pós-Laboral', 'Online EAD', 'Híbrido', 'Presencial', 'Semi-presencial', 'Integral'
  ]);
  const coursesConfig = Array.isArray(rawCfg.coursesConfig)
    ? [...rawCfg.coursesConfig]
        .filter((c: any) => c && typeof c === 'object')
        .sort((a: any, b: any) => Number(b?.active !== false) - Number(a?.active !== false))
        .slice(0, 40)
        .map((c: any) => ({
          courseId: String(c.courseId || '').trim().slice(0, 128),
          courseName: String(c.courseName || '').trim().slice(0, 200),
          ...(typeof c.category === 'string' ? { category: c.category.trim().slice(0, 100) } : {}),
          active: c.active !== false,
          price: typeof c.price === 'number' && Number.isFinite(c.price) && c.price >= 0 ? c.price : 0,
          ...(typeof c.monthlyFee === 'number' && Number.isFinite(c.monthlyFee) && c.monthlyFee >= 0 ? { monthlyFee: c.monthlyFee } : {}),
          duration: String(c.duration || '').trim().slice(0, 100),
          requirements: safeStrArr(c.requirements, 20, 200),
          vacancies:
            typeof c.vacancies === 'number' && Number.isFinite(c.vacancies) && c.vacancies >= 0
              ? c.vacancies
              : typeof c.totalVacancies === 'number' && Number.isFinite(c.totalVacancies) && c.totalVacancies >= 0
                ? c.totalVacancies
                : 40,
          filledVacancies: typeof c.filledVacancies === 'number' && Number.isFinite(c.filledVacancies) && c.filledVacancies >= 0 ? c.filledVacancies : 0,
          regimes: safeStrArr(c.regimes, 10, 40).filter((r) => allowedRegimes.has(r)),
          shifts: safeStrArr(c.shifts, 10, 40),
          ...(Array.isArray(c.documents) ? { documents: safeStrArr(c.documents, 15, 160) } : {})
        }))
        .filter((c: any) => c.courseId.length > 0 && c.courseName.length > 0)
    : [];

  const branches = Array.isArray(raw.branches)
    ? raw.branches
        .filter((b: any) => b && typeof b === 'object')
        .slice(0, 20)
        .map((b: any) => {
          const cleanB: Record<string, any> = {};
          const branchStringFields = [
            'id', 'institutionId', 'name', 'code', 'phone', 'email',
            'address', 'city', 'province', 'status', 'createdAt'
          ];
          for (const f of branchStringFields) {
            if (typeof b[f] === 'string') cleanB[f] = b[f].trim().slice(0, 250);
          }
          if (typeof b.isMainBranch === 'boolean') cleanB.isMainBranch = b.isMainBranch;
          if (typeof b.isHeadquarter === 'boolean') cleanB.isHeadquarter = b.isHeadquarter;
          return cleanB;
        })
    : undefined;

  const rawPm = raw.paymentMethods && typeof raw.paymentMethods === 'object' ? raw.paymentMethods : {};
  const acceptedChannels = safeStrArr(raw.acceptedChannels, 15, 80);
  const pmChannels = safeStrArr(rawPm.acceptedChannels, 15, 80);

  const rawAliases = Array.isArray(raw.slugAliases) ? raw.slugAliases : [];
  const normalizedAliases: string[] = [];
  const aliasSeen = new Set<string>();
  for (const item of rawAliases) {
    const norm = normalizeSlugServer(item);
    if (!norm || norm === '_index' || !isValidFirestoreId(norm) || aliasSeen.has(norm)) continue;
    aliasSeen.add(norm);
    normalizedAliases.push(norm);
    if (normalizedAliases.length >= 15) break;
  }

  const out: Record<string, any> = {
    id: slug,
    institutionId,
    slug,
    slugAliases: normalizedAliases,
    name: safeStr(raw.name, 250) || '',
    code: safeStr(raw.code, 60) || '',
    type: safeStr(raw.type, 100) || 'outra',
    phone: safeStr(raw.phone, 40) || '',
    email: safeStr(raw.email, 180) || '',
    address: safeStr(raw.address, 300) || '',
    city: safeStr(raw.city, 100) || '',
    province: safeStr(raw.province, 100) || '',
    acceptedChannels: acceptedChannels.length > 0 ? acceptedChannels : pmChannels,
    paymentMethods: {
      ...(typeof rawPm.bankName === 'string' && rawPm.bankName.trim() ? { bankName: rawPm.bankName.trim().slice(0, 120) } : {}),
      acceptedChannels: pmChannels.length > 0 ? pmChannels : acceptedChannels,
      instructions: typeof rawPm.instructions === 'string' ? rawPm.instructions.trim().slice(0, 1000) : ''
    },
    onlineRegistrationConfig: {
      institutionId,
      isOpen: rawCfg.isOpen !== false,
      title: safeStr(rawCfg.title, 200) || 'Inscrições Online',
      description: safeStr(rawCfg.description, 4000) || '',
      startDate: safeStr(rawCfg.startDate, 40) || '',
      endDate: safeStr(rawCfg.endDate, 40) || '',
      academicYear: safeStr(rawCfg.academicYear, 40) || String(new Date().getUTCFullYear()),
      semester: safeStr(rawCfg.semester, 60) || '',
      requiredFields,
      requiredDocuments: safeStrArr(rawCfg.requiredDocuments, 25, 160),
      documentRequirements,
      customQuestions,
      coursesConfig,
      autoApproveOnPayment: Boolean(rawCfg.autoApproveOnPayment),
      confirmationMessageTemplate: safeStr(rawCfg.confirmationMessageTemplate, 2000) || '',
      ...(typeof rawCfg.termsAndConditions === 'string' ? { termsAndConditions: rawCfg.termsAndConditions.trim().slice(0, 10000) } : {}),
      ...(typeof rawCfg.privacyPolicy === 'string' ? { privacyPolicy: rawCfg.privacyPolicy.trim().slice(0, 10000) } : {}),
      ...(typeof rawCfg.contactPhone === 'string' ? { contactPhone: rawCfg.contactPhone.trim().slice(0, 40) } : {}),
      ...(typeof rawCfg.contactWhatsapp === 'string' ? { contactWhatsapp: rawCfg.contactWhatsapp.trim().slice(0, 40) } : {}),
      ...(typeof rawCfg.contactEmail === 'string' ? { contactEmail: rawCfg.contactEmail.trim().slice(0, 180) } : {})
    },
    updatedAt: new Date().toISOString()
  };

  const optionalStrings: Array<[string, number]> = [
    ['sigla', 60],
    ['nuit', 40],
    ['licenseNumber', 120],
    ['phoneAlt', 40],
    ['whatsapp', 40],
    ['slogan', 250],
    ['primaryColor', 40],
    ['accentColor', 40],
    ['termsAndConditions', 10000],
    ['privacyPolicy', 10000]
  ];
  for (const [key, maxLen] of optionalStrings) {
    if (typeof raw[key] === 'string' && raw[key].trim().length > 0) {
      out[key] = raw[key].trim().slice(0, maxLen);
    }
  }

  const safeLogo = sanitizePublicImageUrlServer(raw.logoUrl, 250_000);
  if (safeLogo) out.logoUrl = safeLogo;
  const safeEmblem = sanitizePublicImageUrlServer(raw.emblemUrl, 250_000);
  if (safeEmblem) out.emblemUrl = safeEmblem;
  const safeFavicon = sanitizePublicImageUrlServer(raw.faviconUrl, 150_000);
  if (safeFavicon) out.faviconUrl = safeFavicon;

  if (branches !== undefined) {
    out.branches = branches;
  }

  return out;
}

// =============================================================================
// FASE 5A — Document Studio, Modelos Versionados, Contratos, Assinaturas
// & Verificação Pública SIVEC Sem PII (validadores puros testáveis sem Java)
// =============================================================================

export const CANONICAL_SUPER_ADMIN_EMAIL = 'moztechwavenacala8@gmail.com';
export const CANONICAL_SUPER_ADMIN_UID = '2dRLWqnY1zf1MlR9rZYhAKPvGbV2';
export const CANONICAL_CEU_AZUL_INSTITUTION_ID = 'ceu-azul-nacala';
export const CANONICAL_CEU_AZUL_DIRECTOR_EMAIL = 'jafimpaulo8@gmail.com';

const BLOCKED_ACTOR_STATES = new Set([
  'inativo',
  'inactivo',
  'suspenso',
  'suspensa',
  'revogado',
  'revogada',
  'bloqueado',
  'bloqueada',
  'desativado',
  'desactivado',
  'pendente'
]);

export const PHASE5A_ROLE_PERMISSIONS: Readonly<Record<string, ReadonlySet<string>>> = {
  SUPER_ADMIN: new Set([
    'studio.view',
    'studio.template_create',
    'studio.template_edit',
    'studio.template_publish',
    'studio.template_archive',
    'studio.import_letterhead',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'assinaturas.manage_own',
    'assinaturas.manage_institution',
    'carimbos.manage',
    'contratos.view',
    'contratos.create',
    'contratos.edit',
    'contratos.sign_director',
    'contratos.template_manage',
    'contratos.cancel',
    'contratos.renew',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.approve',
    'certificados.revoke',
    'certificados.export'
  ]),
  ADMIN_INSTITUICAO: new Set([
    'studio.view',
    'studio.template_create',
    'studio.template_edit',
    'studio.template_publish',
    'studio.template_archive',
    'studio.import_letterhead',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'assinaturas.manage_own',
    'assinaturas.manage_institution',
    'carimbos.manage',
    'contratos.view',
    'contratos.create',
    'contratos.edit',
    'contratos.sign_director',
    'contratos.template_manage',
    'contratos.cancel',
    'contratos.renew',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.approve',
    'certificados.revoke',
    'certificados.export'
  ]),
  DIRETOR: new Set([
    'studio.view',
    'studio.template_create',
    'studio.template_edit',
    'studio.template_publish',
    'studio.import_letterhead',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'assinaturas.manage_own',
    'assinaturas.manage_institution',
    'carimbos.manage',
    'contratos.view',
    'contratos.create',
    'contratos.sign_director',
    'contratos.template_manage',
    'contratos.cancel',
    'contratos.renew',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.approve',
    'certificados.revoke',
    'certificados.export'
  ]),
  COORDENADOR: new Set([
    'studio.view',
    'studio.template_create',
    'studio.template_edit',
    'studio.import_letterhead',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'contratos.view',
    'contratos.create',
    'contratos.edit',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.approve',
    'certificados.export'
  ]),
  CEO: new Set([
    'studio.view',
    'studio.template_create',
    'studio.template_edit',
    'studio.template_publish',
    'studio.import_letterhead',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'assinaturas.manage_own',
    'assinaturas.manage_institution',
    'carimbos.manage',
    'contratos.view',
    'contratos.create',
    'contratos.sign_director',
    'contratos.template_manage',
    'contratos.cancel',
    'contratos.renew',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.approve',
    'certificados.export'
  ]),
  SECRETARIA: new Set([
    'studio.view',
    'studio.issue_document',
    'studio.reprint_copy',
    'assinaturas.view',
    'contratos.view',
    'contratos.create',
    'contratos.edit',
    'contratos.export',
    'certificados.view',
    'certificados.create',
    'certificados.export'
  ]),
  FINANCEIRO: new Set([
    'contratos.view',
    'contratos.export'
  ]),
  ALUNO: new Set([
    'certificados.view'
  ]),
  RESPONSAVEL: new Set([
    'certificados.view'
  ])
};

const STAFF_ROLES_FOR_EXPLICIT_PERMS = new Set([
  'ADMIN_INSTITUICAO',
  'DIRETOR',
  'COORDENADOR',
  'CEO',
  'SECRETARIA',
  'FINANCEIRO'
]);

const FORBIDDEN_EXPLICIT_GRANT_PERMS = new Set([
  'contratos.sign_student',
  'instituicoes.delete',
  'auditoria.purge'
]);

export function hasServerRolePermission(
  roleUpper: string,
  permission: string,
  explicitPermissions?: unknown
): boolean {
  const normRole = normalizeRoleUpper(roleUpper);
  const roleSet = PHASE5A_ROLE_PERMISSIONS[normRole];
  if (roleSet && roleSet.has(permission)) {
    return true;
  }
  if (
    STAFF_ROLES_FOR_EXPLICIT_PERMS.has(normRole) &&
    !FORBIDDEN_EXPLICIT_GRANT_PERMS.has(permission) &&
    Array.isArray(explicitPermissions)
  ) {
    return explicitPermissions.some((p) => typeof p === 'string' && p.trim() === permission);
  }
  return false;
}

export function isCanonicalVerifiedSuperAdmin(params: {
  actorUid: string;
  actorEmail?: string;
  emailVerified: boolean;
}): boolean {
  const cleanEmail = String(params.actorEmail || '').trim().toLowerCase();
  if (!params.emailVerified) return false;
  if (cleanEmail === CANONICAL_SUPER_ADMIN_EMAIL) return true;
  return (
    params.actorUid === CANONICAL_SUPER_ADMIN_UID &&
    (!cleanEmail || cleanEmail === CANONICAL_SUPER_ADMIN_EMAIL)
  );
}

export function validateActorInstitutionAccess(params: {
  actorProfile: Record<string, any> | null | undefined;
  actorUid: string;
  actorEmail?: string;
  emailVerified: boolean;
  targetInstitutionId: string;
  requiredPermission?: string;
}):
  | {
      ok: true;
      isSuperAdmin: boolean;
      role: string;
      roles: string[];
      explicitPermissions: string[];
      institutionId: string;
    }
  | { ok: false; error: ServerValidationError } {
  const { actorProfile, actorUid, actorEmail, emailVerified, targetInstitutionId, requiredPermission } = params;

  if (!actorUid || !actorUid.trim()) {
    return { ok: false, error: { code: 'unauthenticated', message: 'Sessão autenticada obrigatória.' } };
  }

  if (!isValidFirestoreId(targetInstitutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Identificador institucional inválido.' } };
  }

  if (isCanonicalVerifiedSuperAdmin({ actorUid, actorEmail, emailVerified })) {
    return {
      ok: true,
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
      roles: ['SUPER_ADMIN'],
      explicitPermissions: [],
      institutionId: targetInstitutionId
    };
  }

  if (!actorProfile || typeof actorProfile !== 'object') {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'Perfil activo não encontrado em /users/{uid}.' }
    };
  }

  const rawEstado = String(actorProfile.estado || '').trim().toLowerCase();
  const rawStatus = String(actorProfile.status || '').trim().toLowerCase();
  if (
    actorProfile.disabled === true ||
    BLOCKED_ACTOR_STATES.has(rawEstado) ||
    BLOCKED_ACTOR_STATES.has(rawStatus)
  ) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'Conta de utilizador inactiva, suspensa ou revogada.' }
    };
  }

  const cleanEmail = String(actorEmail || '').trim().toLowerCase();
  const isVerifiedCeuAzulDirector =
    targetInstitutionId === CANONICAL_CEU_AZUL_INSTITUTION_ID &&
    emailVerified &&
    cleanEmail === CANONICAL_CEU_AZUL_DIRECTOR_EMAIL;

  const belongsToInstitution =
    actorProfile.institutionId === targetInstitutionId ||
    (Array.isArray(actorProfile.institutionIds) && actorProfile.institutionIds.includes(targetInstitutionId)) ||
    (Array.isArray(actorProfile.ownedInstitutions) && actorProfile.ownedInstitutions.includes(targetInstitutionId)) ||
    isVerifiedCeuAzulDirector;

  if (!belongsToInstitution) {
    return {
      ok: false,
      error: {
        code: 'permission-denied',
        message: 'Acesso negado: utilizador não pertence à instituição alvo.'
      }
    };
  }

  const roles = Array.from(
    new Set(
      [
        ...(actorProfile.role ? [normalizeRoleUpper(actorProfile.role)] : []),
        ...(Array.isArray(actorProfile.roles)
          ? actorProfile.roles.map((r: unknown) => normalizeRoleUpper(r))
          : []),
        ...(isVerifiedCeuAzulDirector ? ['DIRETOR'] : [])
      ].filter(Boolean)
    )
  );

  // Nunca permitir que um perfil não verificado assuma SUPER_ADMIN a partir de campos do documento
  const safeRoles = roles.filter((r) => r !== 'SUPER_ADMIN' && r !== 'SUPER_ADMINISTRADOR');
  const primaryRole = safeRoles[0] || 'VISITANTE';
  const explicitPermissions = Array.isArray(actorProfile.permissions)
    ? actorProfile.permissions.filter((p: unknown): p is string => typeof p === 'string')
    : [];

  if (requiredPermission) {
    const allowed = safeRoles.some((r) =>
      hasServerRolePermission(r, requiredPermission, explicitPermissions)
    );
    if (!allowed) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: `Permissão obrigatória em falta: ${requiredPermission}.`
        }
      };
    }
  }

  return {
    ok: true,
    isSuperAdmin: false,
    role: primaryRole,
    roles: safeRoles,
    explicitPermissions,
    institutionId: targetInstitutionId
  };
}

export const ALLOWED_STUDIO_FORMATS = new Set(['A4_Vertical', 'A4_Horizontal', 'Carteirinha']);
export const TERMINAL_CONTRACT_STATUSES = new Set(['cancelado', 'encerrado', 'renovado']);
export const ALLOWED_CONTRACT_STATUSES = new Set(['ativo', 'renovado', 'encerrado', 'cancelado']);

export const RESERVED_INSTITUTION_IDS = new Set([
  'ceu-azul-nacala',
  'inst-1',
  'inst-peniel',
  '_index',
  'system',
  'global',
  'admin',
  'root',
  'sigar',
  'sivec'
]);

const STUDIO_TEMPLATE_ALLOWED_FIELDS = [
  'description',
  'elements',
  'backElements',
  'backgroundUrl',
  'backBackgroundUrl',
  'letterheadFrontUrl',
  'letterheadBackUrl',
  'pageWidth',
  'pageHeight',
  'orientation',
  'margins',
  'styles',
  'variables',
  'requiredVariables',
  'hasBackSide',
  'duplex',
  'tags',
  'defaultValues',
  'borders',
  'header',
  'footer',
  'watermark',
  'paperSize',
  'logoUrl',
  'stampUrl',
  'signatureUrl',
  'previewUrl',
  'isArchived',
  'archivedAt',
  'schemaVersion',
  'layout',
  'settings',
  'metadata',
  'subType',
  'documentType',
  'canvasConfig',
  'frontCanvas',
  'backCanvas',
  'colorPalette',
  'fonts'
] as const;

const CONTRACT_TEMPLATE_ALLOWED_FIELDS = [
  'description',
  'category',
  'clauses',
  'variables',
  'requiredVariables',
  'optionalVariables',
  'headerText',
  'footerText',
  'preamble',
  'language',
  'durationMonths',
  'defaultDurationDays',
  'tags',
  'formatting',
  'layout',
  'styles',
  'settings',
  'letterheadFrontUrl',
  'letterheadBackUrl',
  'isArchived',
  'archivedAt',
  'schemaVersion',
  'notes',
  'subType',
  'clausesHtml',
  'metadata'
] as const;

function pickAllowedFields(
  source: Record<string, any> | null | undefined,
  allowedKeys: readonly string[]
): Record<string, any> {
  const out: Record<string, any> = {};
  if (!source || typeof source !== 'object') return out;
  for (const key of allowedKeys) {
    if (key in source && source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

export function sanitizeSelfServiceInstitutionInput(
  rawInst: Record<string, any> | null | undefined
): Record<string, any> {
  const src = rawInst && typeof rawInst === 'object' && !Array.isArray(rawInst) ? rawInst : {};
  const str = (v: unknown, max = 250): string | undefined => {
    if (typeof v !== 'string') return undefined;
    const t = v.trim();
    return t ? t.slice(0, max) : undefined;
  };
  const out: Record<string, any> = {};
  const stringFields: Array<[string, number]> = [
    ['shortName', 120],
    ['sigla', 40],
    ['code', 60],
    ['type', 80],
    ['institutionType', 80],
    ['nuit', 40],
    ['licenseNumber', 120],
    ['phone', 40],
    ['phoneAlt', 40],
    ['whatsapp', 40],
    ['email', 180],
    ['website', 250],
    ['address', 300],
    ['city', 100],
    ['province', 100],
    ['district', 100],
    ['country', 80],
    ['slogan', 250],
    ['description', 2000],
    ['mission', 1500],
    ['vision', 1500],
    ['primaryColor', 40],
    ['accentColor', 40],
    ['secondaryColor', 40],
    ['representativeName', 180],
    ['representativeRole', 100],
    ['academicYear', 40],
    ['currency', 10],
    ['timezone', 60]
  ];
  for (const [k, max] of stringFields) {
    const val = str(src[k], max);
    if (val !== undefined) out[k] = val;
  }

  const safeLogo = sanitizePublicImageUrlServer(src.logoUrl, 250_000);
  if (safeLogo) out.logoUrl = safeLogo;
  const safeEmblem = sanitizePublicImageUrlServer(src.emblemUrl, 250_000);
  if (safeEmblem) out.emblemUrl = safeEmblem;
  const safeFavicon = sanitizePublicImageUrlServer(src.faviconUrl, 150_000);
  if (safeFavicon) out.faviconUrl = safeFavicon;

  return out;
}

export function sanitizeSelfServiceInitialCourse(
  rawCourse: Record<string, any> | null | undefined,
  institutionId: string
): Record<string, any> | null {
  if (!rawCourse || typeof rawCourse !== 'object' || Array.isArray(rawCourse)) return null;
  const name = typeof rawCourse.name === 'string' ? rawCourse.name.trim().slice(0, 200) : '';
  if (!name) return null;

  const numNonNeg = (v: unknown): number | undefined =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100_000_000 ? v : undefined;

  const out: Record<string, any> = {
    institutionId,
    name,
    active: true,
    status: 'Ativo'
  };

  const strFields: Array<[string, number]> = [
    ['code', 60],
    ['category', 100],
    ['level', 80],
    ['duration', 100],
    ['description', 2000],
    ['shift', 60],
    ['regime', 60]
  ];
  for (const [k, max] of strFields) {
    if (typeof rawCourse[k] === 'string' && rawCourse[k].trim()) {
      out[k] = rawCourse[k].trim().slice(0, max);
    }
  }

  const price = numNonNeg(rawCourse.price);
  if (price !== undefined) out.price = price;
  const monthlyFee = numNonNeg(rawCourse.monthlyFee);
  if (monthlyFee !== undefined) out.monthlyFee = monthlyFee;
  const vacancies = numNonNeg(rawCourse.vacancies ?? rawCourse.totalVacancies);
  if (vacancies !== undefined) out.vacancies = Math.floor(vacancies);
  out.filledVacancies = 0;

  if (Array.isArray(rawCourse.regimes)) {
    out.regimes = rawCourse.regimes
      .filter((r: unknown): r is string => typeof r === 'string' && r.trim().length > 0)
      .map((r: string) => r.trim().slice(0, 40))
      .slice(0, 10);
  }
  if (Array.isArray(rawCourse.shifts)) {
    out.shifts = rawCourse.shifts
      .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      .map((s: string) => s.trim().slice(0, 40))
      .slice(0, 10);
  }

  return out;
}

export function validateContractRenewalDates(params: {
  startDate?: unknown;
  endDate?: unknown;
}): { ok: true; startDate: string; endDate: string } | { ok: false; error: ServerValidationError } {
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;
  const startRaw = typeof params.startDate === 'string' ? params.startDate.trim() : '';
  const endRaw = typeof params.endDate === 'string' ? params.endDate.trim() : '';

  if (startRaw && (!isoRe.test(startRaw) || Number.isNaN(Date.parse(startRaw)))) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'Data de início inválida (formato esperado: YYYY-MM-DD).' }
    };
  }
  if (endRaw && (!isoRe.test(endRaw) || Number.isNaN(Date.parse(endRaw)))) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'Data de término inválida (formato esperado: YYYY-MM-DD).' }
    };
  }
  if (startRaw && endRaw && endRaw < startRaw) {
    return {
      ok: false,
      error: { code: 'invalid-argument', message: 'A data de término não pode ser anterior à data de início.' }
    };
  }
  return { ok: true, startDate: startRaw, endDate: endRaw };
}

export function validateStudioTemplateMutation(params: {
  mode: 'create' | 'update' | 'archive' | 'fork' | 'version';
  existing?: Record<string, any> | null;
  incoming: Record<string, any>;
  actorInstitutionId: string;
  isSuperAdmin: boolean;
}): { ok: true; sanitized: Record<string, any> } | { ok: false; error: ServerValidationError } {
  const { mode, incoming, actorInstitutionId, isSuperAdmin } = params;
  const existing = mode === 'create' ? null : params.existing;

  if (!isValidFirestoreId(actorInstitutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição do actor inválida.' } };
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Dados do modelo inválidos.' } };
  }

  const isGlobalDoc = Boolean(
    existing && (existing.isSystemDefault === true || existing.origin === 'system' || !existing.institutionId)
  );

  if (mode === 'update' || mode === 'archive' || mode === 'version') {
    if (!existing) {
      return { ok: false, error: { code: 'not-found', message: 'Modelo não encontrado.' } };
    }
    if (isGlobalDoc && !isSuperAdmin) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Modelos globais do sistema não podem ser alterados ou arquivados. Crie um fork institucional.'
        }
      };
    }
    if (!isSuperAdmin && existing.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido modificar modelos pertencentes a outra instituição.'
        }
      };
    }
    if (incoming.institutionId && incoming.institutionId !== existing.institutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Transferência de institutionId entre instituições é proibida.'
        }
      };
    }
    if (!isSuperAdmin && (incoming.origin === 'system' || incoming.isSystemDefault === true)) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido converter um modelo institucional em modelo global do sistema.'
        }
      };
    }
  }

  if (mode === 'fork') {
    if (!existing) {
      return { ok: false, error: { code: 'not-found', message: 'Modelo de origem para fork não encontrado.' } };
    }
    if (!isGlobalDoc && !isSuperAdmin && existing.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido duplicar modelos privados de outra instituição.'
        }
      };
    }
  }

  if (mode === 'create' || mode === 'fork') {
    if (!isSuperAdmin && (incoming.isSystemDefault === true || incoming.origin === 'system')) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Apenas SUPER_ADMIN pode criar modelos globais do sistema.'
        }
      };
    }
    if (!isSuperAdmin && incoming.institutionId && incoming.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'O modelo criado deve pertencer à instituição autenticada.'
        }
      };
    }
  }

  const name = String(incoming.name ?? existing?.name ?? '').trim();
  const category = String(incoming.category ?? existing?.category ?? '').trim();
  const format = String(incoming.format ?? existing?.format ?? 'A4_Vertical').trim();
  const version = String(incoming.version ?? existing?.version ?? '1.0').trim();

  if (name.length < 2 || name.length > 200) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Nome do modelo deve ter entre 2 e 200 caracteres.' } };
  }
  if (category.length < 2 || category.length > 60) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Categoria do modelo inválida.' } };
  }
  if (!ALLOWED_STUDIO_FORMATS.has(format)) {
    return { ok: false, error: { code: 'invalid-argument', message: `Formato de documento inválido: ${format}.` } };
  }
  if (!version || version.length > 40) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Versão do modelo inválida.' } };
  }

  const targetInstId =
    mode === 'fork'
      ? actorInstitutionId
      : isSuperAdmin && typeof incoming.institutionId === 'string' && incoming.institutionId.trim()
        ? incoming.institutionId.trim()
        : existing?.institutionId || actorInstitutionId;

  const baseFields = pickAllowedFields(existing, STUDIO_TEMPLATE_ALLOWED_FIELDS);
  const incomingFields = pickAllowedFields(incoming, STUDIO_TEMPLATE_ALLOWED_FIELDS);

  const sanitized: Record<string, any> = {
    ...baseFields,
    ...incomingFields,
    institutionId: targetInstId,
    name,
    category,
    format,
    version,
    isSystemDefault:
      mode === 'fork'
        ? false
        : isSuperAdmin
          ? Boolean(incoming.isSystemDefault ?? existing?.isSystemDefault)
          : false,
    origin:
      mode === 'fork'
        ? 'institution_fork'
        : existing?.origin
          ? String(existing.origin)
          : isSuperAdmin && incoming.isSystemDefault === true
            ? 'system'
            : 'institution',
    isActive:
      mode === 'archive'
        ? false
        : typeof incoming.isActive === 'boolean'
          ? incoming.isActive
          : (existing?.isActive ?? true)
  };

  if (mode === 'fork' && existing?.id) {
    sanitized.sourceTemplateId = String(existing.id);
  } else if (existing?.sourceTemplateId) {
    sanitized.sourceTemplateId = String(existing.sourceTemplateId);
  }
  if (existing?.createdAt) sanitized.createdAt = existing.createdAt;
  if (existing?.createdByUid) sanitized.createdByUid = existing.createdByUid;

  return { ok: true, sanitized };
}

export function validateContractTemplateMutation(params: {
  mode: 'create' | 'update' | 'archive' | 'fork' | 'version';
  existing?: Record<string, any> | null;
  incoming: Record<string, any>;
  actorInstitutionId: string;
  isSuperAdmin: boolean;
}): { ok: true; sanitized: Record<string, any> } | { ok: false; error: ServerValidationError } {
  const { mode, incoming, actorInstitutionId, isSuperAdmin } = params;
  const existing = mode === 'create' ? null : params.existing;

  if (!isValidFirestoreId(actorInstitutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição do actor inválida.' } };
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Dados do modelo de contrato inválidos.' } };
  }

  const isGlobalDoc = Boolean(
    existing && (existing.isDefault === true || existing.origin === 'system' || !existing.institutionId)
  );

  if (mode === 'update' || mode === 'archive' || mode === 'version') {
    if (!existing) {
      return { ok: false, error: { code: 'not-found', message: 'Modelo de contrato não encontrado.' } };
    }
    if (isGlobalDoc && !isSuperAdmin) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Modelos globais de contrato não podem ser editados directamente. Crie um fork institucional.'
        }
      };
    }
    if (!isSuperAdmin && existing.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido alterar modelos de contrato de outra instituição.'
        }
      };
    }
    if (incoming.institutionId && incoming.institutionId !== existing.institutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Alteração de institutionId no modelo de contrato é proibida.'
        }
      };
    }
    if (!isSuperAdmin && (incoming.origin === 'system' || incoming.isDefault === true)) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido converter um modelo institucional em modelo global do sistema.'
        }
      };
    }
  }

  if (mode === 'fork') {
    if (!existing) {
      return { ok: false, error: { code: 'not-found', message: 'Modelo de contrato de origem não encontrado.' } };
    }
    if (!isGlobalDoc && !isSuperAdmin && existing.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Não é permitido duplicar modelos privados de contrato de outra instituição.'
        }
      };
    }
  }

  if (mode === 'create' || mode === 'fork') {
    if (!isSuperAdmin && (incoming.isDefault === true || incoming.origin === 'system')) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Apenas SUPER_ADMIN pode criar modelos globais de contrato.'
        }
      };
    }
    if (!isSuperAdmin && incoming.institutionId && incoming.institutionId !== actorInstitutionId) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'O modelo de contrato deve pertencer à instituição autenticada.'
        }
      };
    }
  }

  const name = String(incoming.name ?? existing?.name ?? '').trim();
  const title = String(incoming.title ?? existing?.title ?? name).trim();
  const content = String(incoming.content ?? existing?.content ?? '').trim();
  const version = String(incoming.version ?? existing?.version ?? '1.0').trim();

  if (name.length < 2 || name.length > 200) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Nome do modelo de contrato deve ter entre 2 e 200 caracteres.' } };
  }
  if (title.length < 2 || title.length > 250) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Título do contrato deve ter entre 2 e 250 caracteres.' } };
  }
  if (content.length < 10 || content.length > 100000) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Conteúdo do contrato deve ter entre 10 e 100000 caracteres.' } };
  }
  if (!version || version.length > 40) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Versão do modelo inválida.' } };
  }

  const targetInstId =
    mode === 'fork'
      ? actorInstitutionId
      : isSuperAdmin && typeof incoming.institutionId === 'string' && incoming.institutionId.trim()
        ? incoming.institutionId.trim()
        : existing?.institutionId || actorInstitutionId;

  const baseFields = pickAllowedFields(existing, CONTRACT_TEMPLATE_ALLOWED_FIELDS);
  const incomingFields = pickAllowedFields(incoming, CONTRACT_TEMPLATE_ALLOWED_FIELDS);

  const sanitized: Record<string, any> = {
    ...baseFields,
    ...incomingFields,
    institutionId: targetInstId,
    name,
    title,
    content,
    version,
    isDefault:
      mode === 'fork'
        ? false
        : isSuperAdmin
          ? Boolean(incoming.isDefault ?? existing?.isDefault)
          : false,
    origin:
      mode === 'fork'
        ? 'institution_fork'
        : existing?.origin
          ? String(existing.origin)
          : isSuperAdmin && incoming.isDefault === true
            ? 'system'
            : 'institution',
    isActive:
      mode === 'archive'
        ? false
        : typeof incoming.isActive === 'boolean'
          ? incoming.isActive
          : (existing?.isActive ?? true)
  };

  if (mode === 'fork' && existing?.id) {
    sanitized.sourceTemplateId = String(existing.id);
  } else if (existing?.sourceTemplateId) {
    sanitized.sourceTemplateId = String(existing.sourceTemplateId);
  }
  if (existing?.createdAt) sanitized.createdAt = existing.createdAt;
  if (existing?.createdByUid) sanitized.createdByUid = existing.createdByUid;

  return { ok: true, sanitized };
}

function stableCanonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableCanonicalStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableCanonicalStringify((value as Record<string, unknown>)[k])}`)
    .join(',')}}`;
}

export function computeIntegrityDigestSha256(payload: Record<string, unknown>): string {
  return sha256Hex(stableCanonicalStringify(payload));
}

export function validateStudioDocumentIssuance(params: {
  template: Record<string, any> | null | undefined;
  student: Record<string, any> | null | undefined;
  institutionId: string;
  actorUid: string;
  docNumber: string;
  resolvedVariables: Record<string, string>;
  requiredVariables?: string[];
  nowIso?: string;
}):
  | {
      ok: true;
      snapshot: Record<string, any>;
      integrityHashSha256: string;
    }
  | { ok: false; error: ServerValidationError } {
  const {
    template,
    student,
    institutionId,
    actorUid,
    docNumber,
    resolvedVariables,
    requiredVariables = [],
    nowIso = new Date().toISOString()
  } = params;

  if (!isValidFirestoreId(institutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição inválida.' } };
  }
  if (!actorUid || !actorUid.trim()) {
    return { ok: false, error: { code: 'unauthenticated', message: 'Actor autenticado obrigatório.' } };
  }
  if (!template) {
    return { ok: false, error: { code: 'not-found', message: 'Modelo de documento não encontrado.' } };
  }
  const isGlobalTemplate = template.isSystemDefault === true || !template.institutionId;
  if (!isGlobalTemplate && template.institutionId !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'O modelo seleccionado pertence a outra instituição.' }
    };
  }
  if (template.isActive === false) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Não é possível emitir documentos com um modelo arquivado ou inactivo.' }
    };
  }

  if (!student) {
    return { ok: false, error: { code: 'not-found', message: 'Registo do aluno/formando não encontrado.' } };
  }
  if (student.institutionId !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'O aluno/formando seleccionado não pertence à instituição alvo.' }
    };
  }

  const cleanDocNumber = String(docNumber || '').trim();
  if (cleanDocNumber.length < 3 || cleanDocNumber.length > 120) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Número do documento inválido.' } };
  }

  const vars: Record<string, string> = {};
  if (resolvedVariables && typeof resolvedVariables === 'object' && !Array.isArray(resolvedVariables)) {
    for (const [k, v] of Object.entries(resolvedVariables)) {
      if (typeof k === 'string' && typeof v === 'string') {
        vars[k] = v.trim();
      }
    }
  }

  for (const reqKey of requiredVariables) {
    if (!vars[reqKey]) {
      return {
        ok: false,
        error: {
          code: 'failed-precondition',
          message: `Variável obrigatória ausente ou vazia na emissão: ${reqKey}.`
        }
      };
    }
  }

  const snapshot = {
    institutionId,
    templateId: String(template.id || ''),
    templateName: String(template.name || ''),
    templateCategory: String(template.category || ''),
    templateFormat: String(template.format || 'A4_Vertical'),
    templateVersion: String(template.version || '1.0'),
    studentId: String(student.id || ''),
    docNumber: cleanDocNumber,
    resolvedVariables: vars,
    issuedAt: nowIso,
    issuedByUid: actorUid
  };

  const integrityHashSha256 = computeIntegrityDigestSha256(snapshot);

  return {
    ok: true,
    snapshot,
    integrityHashSha256
  };
}

export function validateContractIssuancePayload(params: {
  template: Record<string, any> | null | undefined;
  student: Record<string, any> | null | undefined;
  institutionId: string;
  customVariables?: Record<string, string>;
  inputFlags?: Record<string, unknown>;
  referenceNumber?: string;
  startDate?: string;
  endDate?: string;
  nowIso?: string;
}):
  | {
      ok: true;
      contractData: Record<string, any>;
      integrityHashSha256: string;
    }
  | { ok: false; error: ServerValidationError } {
  const {
    template,
    student,
    institutionId,
    customVariables = {},
    inputFlags = {},
    referenceNumber,
    startDate,
    endDate,
    nowIso = new Date().toISOString()
  } = params;

  // Bloqueio estrito contra auto-assinatura automática de aluno OU director na emissão
  // Rejeita qualquer valor diferente de undefined ou false (ex.: true, 'true', 1, objectos)
  if (
    (inputFlags.autoSignStudent !== undefined && inputFlags.autoSignStudent !== false) ||
    (inputFlags.studentSigned !== undefined && inputFlags.studentSigned !== false)
  ) {
    return {
      ok: false,
      error: {
        code: 'permission-denied',
        message: 'Auto-assinatura automática do aluno na emissão de contratos é estritamente proibida.'
      }
    };
  }
  if (
    (inputFlags.autoSignDirector !== undefined && inputFlags.autoSignDirector !== false) ||
    (inputFlags.directorSigned !== undefined && inputFlags.directorSigned !== false)
  ) {
    return {
      ok: false,
      error: {
        code: 'permission-denied',
        message: 'Auto-assinatura automática do director na emissão de contratos é estritamente proibida.'
      }
    };
  }
  const incomingSigs = inputFlags.signatures as Record<string, any> | undefined;
  if (incomingSigs !== undefined) {
    if (!incomingSigs || typeof incomingSigs !== 'object' || Array.isArray(incomingSigs)) {
      return {
        ok: false,
        error: {
          code: 'invalid-argument',
          message: 'Estrutura de assinaturas inválida na emissão do contrato.'
        }
      };
    }
    const stuSig = incomingSigs.student;
    const dirSig = incomingSigs.director;
    if (
      (stuSig?.signed !== undefined && stuSig.signed !== false) ||
      (dirSig?.signed !== undefined && dirSig.signed !== false) ||
      Boolean(stuSig?.signedAt || stuSig?.signedByUid || stuSig?.signatureDataUrl) ||
      Boolean(dirSig?.signedAt || dirSig?.signedByUid || dirSig?.signatureDataUrl)
    ) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Contratos devem ser emitidos sem assinaturas pré-preenchidas.'
        }
      };
    }
  }

  const datesCheck = validateContractRenewalDates({ startDate, endDate });
  if (datesCheck.ok === false) {
    return { ok: false, error: datesCheck.error };
  }

  if (!isValidFirestoreId(institutionId)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Instituição inválida.' } };
  }
  if (!template) {
    return { ok: false, error: { code: 'not-found', message: 'Modelo de contrato não encontrado.' } };
  }
  const isGlobalTemplate = template.isDefault === true || !template.institutionId;
  if (!isGlobalTemplate && template.institutionId !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'O modelo de contrato pertence a outra instituição.' }
    };
  }
  if (template.isActive === false) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Não é possível emitir contratos com um modelo arquivado.' }
    };
  }
  if (!student) {
    return { ok: false, error: { code: 'not-found', message: 'Aluno/formando não encontrado.' } };
  }
  if (student.institutionId !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'O aluno/formando não pertence à instituição alvo.' }
    };
  }

  const cleanVars: Record<string, string> = {};
  if (customVariables && typeof customVariables === 'object' && !Array.isArray(customVariables)) {
    for (const [k, v] of Object.entries(customVariables)) {
      if (typeof k === 'string' && typeof v === 'string') {
        cleanVars[k] = v.trim();
      }
    }
  }

  const cleanRef = String(referenceNumber || '').trim();
  const basePayload = {
    institutionId,
    templateId: String(template.id || ''),
    templateVersion: String(template.version || '1.0'),
    templateTitle: String(template.title || template.name || 'Contrato'),
    studentId: String(student.id || ''),
    ...(student.userId ? { studentUserId: String(student.userId) } : {}),
    ...(student.guardianUserId ? { guardianUserId: String(student.guardianUserId) } : {}),
    referenceNumber: cleanRef,
    resolvedVariables: cleanVars,
    contentSnapshot: String(template.content || ''),
    startDate: String(startDate || nowIso.slice(0, 10)),
    endDate: String(endDate || ''),
    status: 'ativo',
    signatures: {
      student: { signed: false },
      director: { signed: false }
    },
    issuedAt: nowIso
  };

  const integrityHashSha256 = computeIntegrityDigestSha256(basePayload);

  return {
    ok: true,
    contractData: {
      ...basePayload,
      integrityHashSha256
    },
    integrityHashSha256
  };
}

export function validateContractSignatureTransition(params: {
  contract: Record<string, any> | null | undefined;
  party: 'student' | 'director';
  actorUid: string;
  actorInstitutionId: string;
  actorRole: string;
  hasDirectorSignPerm: boolean;
  isSuperAdmin?: boolean;
  signatureDataUrl?: string;
  documentNumber?: string;
}): { ok: true } | { ok: false; error: ServerValidationError } {
  const {
    contract,
    party,
    actorUid,
    actorInstitutionId,
    hasDirectorSignPerm,
    isSuperAdmin = false,
    signatureDataUrl,
    documentNumber
  } = params;

  if (!actorUid || !actorUid.trim()) {
    return { ok: false, error: { code: 'unauthenticated', message: 'Autenticação obrigatória para assinar contratos.' } };
  }
  if (!contract) {
    return { ok: false, error: { code: 'not-found', message: 'Contrato não encontrado.' } };
  }
  if (!isSuperAdmin && contract.institutionId !== actorInstitutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'Contrato pertence a outra instituição.' }
    };
  }
  if (TERMINAL_CONTRACT_STATUSES.has(String(contract.status || '').toLowerCase())) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: `Não é possível assinar um contrato em estado terminal (${contract.status}).`
      }
    };
  }

  const currentSig = contract.signatures?.[party];
  if (currentSig?.signed === true) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: `A assinatura da parte "${party}" já foi registada e não pode ser sobrescrita.`
      }
    };
  }

  if (party === 'director') {
    if (!hasDirectorSignPerm && !isSuperAdmin) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Permissão contratos.sign_director obrigatória para assinatura institucional.'
        }
      };
    }
  } else if (party === 'student') {
    const isLinkedOwner =
      Boolean(contract.studentUserId && contract.studentUserId === actorUid) ||
      Boolean(contract.guardianUserId && contract.guardianUserId === actorUid);
    // Nenhum administrador (nem SUPER_ADMIN) pode assinar em nome do aluno/encarregado.
    if (!isLinkedOwner) {
      return {
        ok: false,
        error: {
          code: 'permission-denied',
          message: 'Apenas o próprio aluno ou encarregado vinculado pode registar a assinatura do formando.'
        }
      };
    }
  } else {
    return { ok: false, error: { code: 'invalid-argument', message: 'Parte de assinatura inválida.' } };
  }

  if (signatureDataUrl !== undefined && signatureDataUrl !== '') {
    if (
      typeof signatureDataUrl !== 'string' ||
      signatureDataUrl.length > 250_000 ||
      !/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(signatureDataUrl)
    ) {
      return {
        ok: false,
        error: {
          code: 'invalid-argument',
          message: 'Formato ou tamanho de assinatura digital inválido (permitido: PNG/JPEG/WEBP base64 até 250 KB).'
        }
      };
    }
  }

  if (documentNumber !== undefined && (typeof documentNumber !== 'string' || documentNumber.trim().length > 60)) {
    return { ok: false, error: { code: 'invalid-argument', message: 'Número de documento de identificação inválido.' } };
  }

  return { ok: true };
}

export function validateContractStatusTransition(params: {
  currentStatus: string;
  nextStatus: string;
  hasEditPerm: boolean;
  hasRenewPerm: boolean;
  hasCancelPerm: boolean;
  reason?: string;
}): { ok: true } | { ok: false; error: ServerValidationError } {
  const { currentStatus, nextStatus, hasEditPerm, hasRenewPerm, hasCancelPerm, reason } = params;
  const curr = String(currentStatus || '').trim().toLowerCase();
  const next = String(nextStatus || '').trim().toLowerCase();

  if (!ALLOWED_CONTRACT_STATUSES.has(next)) {
    return { ok: false, error: { code: 'invalid-argument', message: `Estado de contrato inválido: ${nextStatus}.` } };
  }
  if (TERMINAL_CONTRACT_STATUSES.has(curr)) {
    return {
      ok: false,
      error: {
        code: 'failed-precondition',
        message: `O contrato já está num estado terminal imutável (${curr}).`
      }
    };
  }
  if (curr === next) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: `O contrato já se encontra no estado "${curr}".` }
    };
  }

  if (next === 'cancelado') {
    if (!hasCancelPerm) {
      return {
        ok: false,
        error: { code: 'permission-denied', message: 'Permissão contratos.cancel obrigatória para cancelar contratos.' }
      };
    }
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 3 || cleanReason.length > 500) {
      return {
        ok: false,
        error: {
          code: 'invalid-argument',
          message: 'Justificação obrigatória (mínimo 3 caracteres) para cancelar um contrato.'
        }
      };
    }
    return { ok: true };
  }

  if (next === 'renovado') {
    if (!hasRenewPerm) {
      return {
        ok: false,
        error: { code: 'permission-denied', message: 'Permissão contratos.renew obrigatória para renovar contratos.' }
      };
    }
    return { ok: true };
  }

  if (next === 'encerrado') {
    if (!hasEditPerm) {
      return {
        ok: false,
        error: { code: 'permission-denied', message: 'Permissão contratos.edit obrigatória para encerrar contratos.' }
      };
    }
    return { ok: true };
  }

  return {
    ok: false,
    error: { code: 'failed-precondition', message: `Transição de "${curr}" para "${next}" não é permitida.` }
  };
}

export interface PublicVerificationProjection {
  code: string;
  valid: boolean;
  status: 'valid' | 'revoked' | 'not_found' | 'invalid';
  documentType?: string;
  institutionName?: string;
  courseName?: string;
  issuedDate?: string;
  templateVersion?: string;
  integrityHashSha256?: string;
  revokedAt?: string;
}

/**
 * Projeção pública estritamente SEM PII para verificação SIVEC / QR.
 * Nunca expõe nome completo, BI, email, telefone, morada, data de nascimento,
 * studentId, fotografias, assinaturas ou URLs privados.
 */
export function buildPublicVerificationProjection(
  record: Record<string, any> | null | undefined,
  requestedCode?: string
): PublicVerificationProjection {
  const cleanCode = String(
    requestedCode || record?.code || record?.sivecCode || record?.verificationCode || ''
  ).trim();

  if (!record || typeof record !== 'object') {
    return {
      code: cleanCode,
      valid: false,
      status: 'not_found'
    };
  }

  const rawStatus = String(record.status || record.estado || '').trim().toLowerCase();
  const isRevoked =
    rawStatus === 'revogado' ||
    rawStatus === 'revoked' ||
    rawStatus === 'cancelado' ||
    record.revoked === true ||
    Boolean(record.revokedAt);

  const hashCandidate = String(
    record.integrityHashSha256 || record.verificationHash || record.hash || ''
  ).trim();
  const validHash = /^[a-fA-F0-9]{64}$/.test(hashCandidate) ? hashCandidate : undefined;

  const issuedDateRaw = String(record.issuedDate || record.issuedAt || record.issueDate || '').trim();
  const issuedDate = issuedDateRaw ? issuedDateRaw.slice(0, 10) : undefined;

  const documentType = String(
    record.documentType || record.category || record.type || 'Certificado'
  )
    .trim()
    .slice(0, 80);

  const institutionName = String(record.institutionName || '').trim().slice(0, 200) || undefined;
  const courseName = String(record.courseName || record.course || '').trim().slice(0, 200) || undefined;
  const templateVersion = String(record.templateVersion || '').trim().slice(0, 40) || undefined;
  const revokedAt = typeof record.revokedAt === 'string' && record.revokedAt.trim()
    ? record.revokedAt.trim().slice(0, 40)
    : undefined;

  const out: PublicVerificationProjection = {
    code: cleanCode,
    valid: !isRevoked,
    status: isRevoked ? 'revoked' : 'valid',
    ...(documentType ? { documentType } : {}),
    ...(institutionName ? { institutionName } : {}),
    ...(courseName ? { courseName } : {}),
    ...(issuedDate ? { issuedDate } : {}),
    ...(templateVersion ? { templateVersion } : {}),
    ...(validHash ? { integrityHashSha256: validHash } : {}),
    ...(revokedAt ? { revokedAt } : {})
  };

  return out;
}

/**
 * Converte de forma segura Firestore Timestamp, { seconds }, { _seconds }, Date, epoch ms ou string ISO.
 */
export function parseFirestoreTimestampMs(val: unknown): number {
  if (val === null || val === undefined || val === '') return NaN;
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  if (val instanceof Date) return Number.isFinite(val.getTime()) ? val.getTime() : NaN;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, any>;
    if (typeof obj.toMillis === 'function') {
      const ms = Number(obj.toMillis());
      return Number.isFinite(ms) ? ms : NaN;
    }
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return d instanceof Date && Number.isFinite(d.getTime()) ? d.getTime() : NaN;
    }
    const sec = typeof obj.seconds === 'number' ? obj.seconds : typeof obj._seconds === 'number' ? obj._seconds : NaN;
    const nanos =
      typeof obj.nanoseconds === 'number'
        ? obj.nanoseconds
        : typeof obj._nanoseconds === 'number'
          ? obj._nanoseconds
          : 0;
    if (Number.isFinite(sec)) {
      return sec * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return NaN;
}

export interface PrivateInviteEvaluationResult {
  ok: true;
  usageMode: 'reusable' | 'single_use';
  currentUseCount: number;
  nextUseCount: number;
  shouldMarkUsed: boolean;
  maxUses?: number;
}

/**
 * Avalia convites privados de candidatura:
 * - Convites legados com purpose='inscricao_privada' (sem singleUse/maxUses=1) permanecem REUTILIZÁVEIS (30 dias).
 * - Convites com usageMode='single_use', singleUse=true ou maxUses=1 são de utilização única.
 * - Convites com maxUses > 1 são reutilizáveis até atingir maxUses.
 * - Suporta expiração em Firestore Timestamp, Date, number ou ISO string.
 */
export function evaluatePrivateInviteForApplication(params: {
  invite: Record<string, any> | null | undefined;
  institutionId: string;
  nowMs?: number;
}): PrivateInviteEvaluationResult | { ok: false; error: ServerValidationError } {
  const { invite, institutionId, nowMs = Date.now() } = params;
  if (!invite || typeof invite !== 'object') {
    return {
      ok: false,
      error: { code: 'not-found', message: 'Convite privado de candidatura não encontrado.' }
    };
  }
  if (String(invite.institutionId || '').trim() !== institutionId) {
    return {
      ok: false,
      error: { code: 'permission-denied', message: 'Convite privado não pertence à instituição informada.' }
    };
  }
  const statusLower = String(invite.status || '').trim().toLowerCase();
  if (invite.revoked === true || statusLower === 'revoked' || statusLower === 'revogado') {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este convite privado foi revogado pela instituição.' }
    };
  }
  if (statusLower === 'expired' || statusLower === 'expirado') {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este convite privado expirou.' }
    };
  }
  const expiresAtMs = parseFirestoreTimestampMs(invite.expiresAt);
  if (invite.expiresAt !== undefined && invite.expiresAt !== null && invite.expiresAt !== '') {
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) {
      return {
        ok: false,
        error: { code: 'failed-precondition', message: 'Este convite privado expirou ou possui data inválida.' }
      };
    }
  }

  const maxUsesRaw = Number(invite.maxUses);
  const maxUses = Number.isFinite(maxUsesRaw) && maxUsesRaw > 0 ? Math.floor(maxUsesRaw) : undefined;
  const isSingleUse =
    invite.usageMode === 'single_use' ||
    invite.singleUse === true ||
    maxUses === 1;
  const usageMode: 'reusable' | 'single_use' = isSingleUse ? 'single_use' : 'reusable';

  const currentUseCount =
    typeof invite.useCount === 'number' && Number.isFinite(invite.useCount) && invite.useCount >= 0
      ? Math.floor(invite.useCount)
      : 0;

  if (
    isSingleUse &&
    (invite.used === true || statusLower === 'used' || statusLower === 'ativado' || currentUseCount >= 1)
  ) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este convite privado de utilização única já foi utilizado.' }
    };
  }

  if (maxUses !== undefined && currentUseCount >= maxUses) {
    return {
      ok: false,
      error: { code: 'failed-precondition', message: 'Este convite privado atingiu o número máximo de utilizações.' }
    };
  }

  const nextUseCount = currentUseCount + 1;
  const shouldMarkUsed = isSingleUse || (maxUses !== undefined && nextUseCount >= maxUses);

  return {
    ok: true,
    usageMode,
    currentUseCount,
    nextUseCount,
    shouldMarkUsed,
    ...(maxUses !== undefined ? { maxUses } : {})
  };
}

function isValidIpLiteral(candidate: string): boolean {
  const ip = candidate.trim().replace(/^\[|\]$/g, '');
  if (!ip) return false;
  // IPv4
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    return ip.split('.').every((oct) => {
      const n = Number(oct);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
  }
  // IPv6 (basic safe structural check)
  return /^[0-9a-fA-F:]+$/.test(ip) && ip.includes(':');
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean) ||
    clean.startsWith('169.254.') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd')
  );
}

/**
 * Extrai o IP do cliente de forma resistente a spoofing de X-Forwarded-For:
 * - Nunca confia cegamente no primeiro hop (controlável pelo cliente).
 * - Prefere request.ip quando público (calculado pelo Express/proxy confiável).
 * - Caso contrário, lê o hop válido mais à direita (adicionado pela infraestrutura Google Front End).
 */
export function extractTrustedClientIp(rawRequest?: {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}): string {
  const directIp = typeof rawRequest?.ip === 'string' ? rawRequest.ip.trim().replace(/^::ffff:/, '') : '';
  const forwarded = rawRequest?.headers?.['x-forwarded-for'];
  const headerStr =
    typeof forwarded === 'string'
      ? forwarded
      : Array.isArray(forwarded)
        ? forwarded.join(',')
        : '';

  const hops = headerStr
    .split(',')
    .map((h) => h.trim().replace(/^::ffff:/, ''))
    .filter(isValidIpLiteral);

  // Caminhar da direita para a esquerda para ignorar hops forjados pelo cliente
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!isPrivateOrLoopbackIp(hops[i])) {
      return hops[i];
    }
  }
  if (isValidIpLiteral(directIp)) {
    return directIp;
  }
  if (hops.length > 0) {
    return hops[hops.length - 1];
  }
  const sock = typeof rawRequest?.socket?.remoteAddress === 'string'
    ? rawRequest.socket.remoteAddress.trim().replace(/^::ffff:/, '')
    : '';
  return isValidIpLiteral(sock) ? sock : 'unknown';
}

export interface RateLimitBucketConfig {
  docId: string;
  windowMs: number;
  maxAttempts: number;
  label: string;
}

/**
 * Constrói buckets compostos de rate limiting para mitigar bypass por rotação de e-mail/telefone/BI
 * e reduzir abuso distribuído num único endpoint ou instituição.
 */
export function buildCompositeRateLimitKeys(params: {
  prefix: string;
  institutionId?: string;
  actorUid?: string;
  trustedIp?: string;
  contactIdentifier?: string;
  ipMax: number;
  contactMax?: number;
  institutionMax?: number;
  windowMs: number;
}): RateLimitBucketConfig[] {
  const {
    prefix,
    institutionId,
    actorUid,
    trustedIp = 'unknown',
    contactIdentifier,
    ipMax,
    contactMax,
    institutionMax,
    windowMs
  } = params;

  const buckets: RateLimitBucketConfig[] = [];
  if (actorUid && actorUid.trim()) {
    buckets.push({
      docId: `${prefix}_uid_${sha256Hex(actorUid.trim()).slice(0, 32)}`,
      windowMs,
      maxAttempts: ipMax,
      label: 'uid'
    });
  } else {
    buckets.push({
      docId: `${prefix}_ip_${sha256Hex(trustedIp).slice(0, 32)}`,
      windowMs,
      maxAttempts: ipMax,
      label: 'ip'
    });
  }

  if (contactIdentifier && contactIdentifier.trim() && contactMax && contactMax > 0) {
    buckets.push({
      docId: `${prefix}_ct_${sha256Hex(contactIdentifier.trim().toLowerCase()).slice(0, 32)}`,
      windowMs,
      maxAttempts: contactMax,
      label: 'contact'
    });
  }

  if (institutionId && institutionId.trim() && institutionMax && institutionMax > 0) {
    buckets.push({
      docId: `${prefix}_inst_${sha256Hex(institutionId.trim()).slice(0, 32)}`,
      windowMs,
      maxAttempts: institutionMax,
      label: 'institution'
    });
  }

  return buckets;
}

/**
 * Constrói documento de projecção pública estritamente SEM PII para certificados antigos
 * (para inventário read-only nesta fase; escrita real adiada para fase própria).
 */
export function buildLegacyPublicVerificationDoc(
  record: Record<string, any> | null | undefined,
  code: string,
  nowIso: string
): PublicVerificationProjection & { updatedAt: string } {
  const projection = buildPublicVerificationProjection(record, code);
  return {
    ...projection,
    updatedAt: nowIso
  };
}
