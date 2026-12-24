import * as crypto from 'node:crypto';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import {
  buildCompositeRateLimitKeys,
  buildCourseApplicationDedupKeys,
  buildJobDedupKey,
  buildLegacyPublicVerificationDoc,
  buildPublicVerificationProjection,
  computeIntegrityDigestSha256,
  evaluateInvitationForActivation,
  evaluatePrivateInviteForApplication,
  evaluateRateLimitWindow,
  extractTrustedClientIp,
  hasServerRolePermission,
  isValidFirestoreId,
  isValidInviteTokenFormat,
  maskCandidateNameServer,
  normalizeRoleUpper,
  normalizeSlugServer,
  RESERVED_INSTITUTION_IDS,
  sanitizePublicInstitutionServerPayload,
  sanitizeSelfServiceInitialCourse,
  sanitizeSelfServiceInstitutionInput,
  sha256Hex,
  validateActorInstitutionAccess,
  validateContractIssuancePayload,
  validateContractRenewalDates,
  validateContractSignatureTransition,
  validateContractStatusTransition,
  validateContractTemplateMutation,
  validateCourseApplicationServerPayload,
  validateCourseVacancyAvailable,
  validateJobApplicationServerPayload,
  validateStudioDocumentIssuance,
  validateStudioTemplateMutation,
  validateVacancyAcceptingApplications
} from './src/validation';

const app = getApps().length ? getApp() : initializeApp();
const db = getFirestore(app);
const adminAuth = getAuth(app);
const adminStorage = getStorage(app);

/**
 * 1. Validação e activação transaccional de convites de acesso único.
 * - Exige autenticação prévia no Firebase Auth + email_verified === true efectivo
 * - Valida token, correspondência exacta de e-mail, expiração e uso único
 * - Bloqueia qualquer elevação a SUPER_ADMIN
 * - Vincula UID ↔ institutionId ↔ role ↔ permissions atomicamente
 * - Emite Custom Claims no Firebase Auth e grava registo em /auditLogs
 */
export const validateAndConsumeUserInvitation = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sessão Firebase obrigatória para activar o convite.');
  }

  const uid = request.auth.uid;
  const token = String(request.data?.token || '').trim();
  if (!isValidInviteTokenFormat(token)) {
    throw new HttpsError('invalid-argument', 'Formato de token de convite inválido.');
  }

  // Confirmação dupla de email_verified: token JWT e registo directo no Firebase Auth
  const authRecord = await adminAuth.getUser(uid);
  const effectiveEmail = authRecord.email || request.auth.token.email || '';
  const effectiveEmailVerified = Boolean(authRecord.emailVerified && request.auth.token.email_verified === true);

  if (
    uid === '2dRLWqnY1zf1MlR9rZYhAKPvGbV2' ||
    effectiveEmail.trim().toLowerCase() === 'moztechwavenacala8@gmail.com'
  ) {
    throw new HttpsError(
      'permission-denied',
      'A conta SUPER_ADMIN global está protegida e não pode ser alterada por fluxo de convite.'
    );
  }

  if (!effectiveEmailVerified) {
    throw new HttpsError(
      'failed-precondition',
      'O seu endereço de e-mail ainda não foi confirmado. Clique no link enviado para o seu e-mail antes de concluir a activação.'
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const txResult = await db.runTransaction(async (tx) => {
    const userInvRef = db.collection('userInvitations').doc(token);
    const legacyInvRef = db.collection('studentInvitations').doc(token);

    let invRef = userInvRef;
    let sourceCollection: 'userInvitations' | 'studentInvitations' = 'userInvitations';
    let invSnap = await tx.get(userInvRef);

    if (!invSnap.exists) {
      const legacySnap = await tx.get(legacyInvRef);
      if (legacySnap.exists) {
        invSnap = legacySnap;
        invRef = legacyInvRef;
        sourceCollection = 'studentInvitations';
      }
    }

    const inviteData = invSnap.exists ? (invSnap.data() as Record<string, any>) : null;
    const evaluation = evaluateInvitationForActivation({
      invite: inviteData,
      callerUid: uid,
      callerEmail: effectiveEmail,
      emailVerified: effectiveEmailVerified,
      nowMs
    });

    if (!evaluation.ok) {
      throw new HttpsError(evaluation.error.code, evaluation.error.message);
    }

    const userRef = db.collection('users').doc(uid);
    const existingUserSnap = await tx.get(userRef);
    if (existingUserSnap.exists) {
      const existingUser = existingUserSnap.data() || {};
      if (
        existingUser.role === 'SUPER_ADMIN' ||
        (Array.isArray(existingUser.roles) && existingUser.roles.includes('SUPER_ADMIN'))
      ) {
        throw new HttpsError(
          'permission-denied',
          'Conta SUPER_ADMIN não pode ser sobrescrita por fluxo de convite.'
        );
      }
      const existingInstId = String(existingUser.institutionId || '').trim();
      const existingEstado = String(existingUser.estado || '').trim().toLowerCase();
      const existingStatus = String(existingUser.status || '').trim().toLowerCase();
      const inactiveStates = new Set([
        'inativo', 'inactivo', 'suspenso', 'suspensa', 'revogado', 'revogada',
        'bloqueado', 'bloqueada', 'desativado', 'desactivado'
      ]);
      const isExistingInactive =
        existingUser.disabled === true ||
        inactiveStates.has(existingEstado) ||
        inactiveStates.has(existingStatus);
      if (existingInstId && existingInstId !== evaluation.institutionId && !isExistingInactive) {
        throw new HttpsError(
          'permission-denied',
          'Esta conta já se encontra activa noutra instituição e não pode ser sobrescrita por convite.'
        );
      }
    }

    const permissions = Array.isArray(inviteData?.permissions)
      ? inviteData!.permissions.filter((p: unknown): p is string => typeof p === 'string').slice(0, 100)
      : [];

    const branchId = String(inviteData?.branchId || 'todas');
    const fullName = String(inviteData?.fullName || inviteData?.studentName || authRecord.displayName || 'Utilizador SIGAR');
    const linkedEntityType = inviteData?.linkedEntityType || (sourceCollection === 'studentInvitations' ? 'student' : undefined);
    const linkedEntityId = inviteData?.linkedEntityId || inviteData?.studentId;

    const userPayload: Record<string, any> = {
      id: uid,
      uid,
      name: fullName,
      displayName: fullName,
      email: evaluation.normalizedEmail,
      phone: String(inviteData?.phone || ''),
      institutionId: evaluation.institutionId,
      institutionIds: [evaluation.institutionId],
      branchId,
      role: evaluation.targetRole,
      roles: [evaluation.targetRole],
      permissions,
      inviteToken: token,
      isSuperAdmin: false,
      emailVerified: true,
      estado: 'ativo',
      status: 'aprovado',
      activatedAt: nowIso,
      lastLoginAt: nowIso,
      updatedAt: nowIso,
      createdAt: existingUserSnap.exists ? existingUserSnap.data()?.createdAt || nowIso : nowIso
    };

    if (linkedEntityType === 'student' && isValidFirestoreId(linkedEntityId)) {
      userPayload.studentId = linkedEntityId;
      userPayload.studentIds = [linkedEntityId];
    } else if (linkedEntityType === 'teacher' && isValidFirestoreId(linkedEntityId)) {
      userPayload.teacherId = linkedEntityId;
    }

    const linkedStudentRef =
      linkedEntityType === 'student' && isValidFirestoreId(linkedEntityId)
        ? db.collection('students').doc(linkedEntityId)
        : null;
    const linkedStudentSnap = linkedStudentRef ? await tx.get(linkedStudentRef) : null;

    tx.set(userRef, userPayload, { merge: true });

    if (sourceCollection === 'userInvitations') {
      tx.update(invRef, {
        used: true,
        status: 'ativado',
        usedAt: nowIso,
        usedByUid: uid
      });
    } else {
      tx.update(invRef, {
        used: true,
        usedAt: nowIso,
        usedByUid: uid
      });
    }

    if (linkedStudentRef && linkedStudentSnap && linkedStudentSnap.exists && linkedStudentSnap.data()?.institutionId === evaluation.institutionId) {
      tx.update(linkedStudentRef, {
        userId: uid,
        updatedAt: nowIso
      });
    }

    const auditRef = db.collection('auditLogs').doc(`invaud_${token}_${uid}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: evaluation.institutionId,
      action: 'USER_INVITATION_ACTIVATED',
      severity: 'info',
      actorUid: uid,
      actorEmail: evaluation.normalizedEmail,
      actorRole: evaluation.targetRole,
      targetEntity: sourceCollection,
      targetId: token,
      details: `Convite activado com verificação de e-mail confirmada para perfil ${evaluation.targetRole}.`,
      timestamp: nowIso
    });

    return {
      uid,
      institutionId: evaluation.institutionId,
      role: evaluation.targetRole,
      permissions,
      branchId,
      fullName,
      email: evaluation.normalizedEmail
    };
  });

  // Emite Custom Claims no Firebase Auth para reforçar Rules/Storage sem alterar SUPER_ADMIN
  await adminAuth.setCustomUserClaims(uid, {
    role: txResult.role,
    roles: [txResult.role],
    institutionId: txResult.institutionId,
    sigarVerified: true,
    superAdmin: false
  });

  return {
    ok: true,
    ...txResult,
    customClaimsApplied: true
  };
});

/**
 * 2. Submissão segura no servidor para candidaturas a vagas de emprego (Callable).
 * - Valida dados e anexos (PDF/DOC/DOCX <= 450 KB, base64 real)
 * - Verifica vaga publicada e prazo vigente (UTC+2 Moçambique)
 * - Bloqueia candidaturas duplicadas (mesmo email + mesma vaga) via documento dedup atómico
 * - Aplica rate limiting em janela deslizante contra submissões abusivas
 * - Actualiza applicationsCount atomicamente e grava histórico, tracking sem PII e auditoria
 */
export const submitPublicJobApplicationCallable = onCall(async (request) => {
  const validation = validateJobApplicationServerPayload(request.data);
  if (!validation.ok) {
    throw new HttpsError(validation.error.code, validation.error.message);
  }

  const clean = validation.clean;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const emailHash = sha256Hex(clean.email);
  const dedupId = buildJobDedupKey(clean.vacancyId, clean.email);

  const vacancyRef = db
    .collection('institutions')
    .doc(clean.institutionId)
    .collection('jobVacancies')
    .doc(clean.vacancyId);

  const dedupRef = db
    .collection('institutions')
    .doc(clean.institutionId)
    .collection('jobApplicationDedup')
    .doc(dedupId);

  const trustedIp = extractTrustedClientIp(request.rawRequest);
  const jobRateBuckets = buildCompositeRateLimitKeys({
    prefix: 'jobsub',
    institutionId: clean.institutionId,
    actorUid: request.auth?.uid,
    trustedIp,
    contactIdentifier: clean.email,
    ipMax: 10,
    contactMax: 5,
    institutionMax: 120,
    windowMs: 15 * 60 * 1000
  });
  const rateLimitRefs = jobRateBuckets.map((b) => db.collection('_rateLimits').doc(b.docId));

  const appId = `jobapp-${nowMs}-${crypto.randomBytes(4).toString('hex')}`;
  const trackingToken = crypto.randomBytes(24).toString('hex'); // 192 bits de entropia
  const year = new Date(nowMs).getUTCFullYear();
  const seq = crypto.randomInt(1000, 9999);
  const applicationCode = `VAGA-${year}-${seq}`;

  const result = await db.runTransaction(async (tx) => {
    const [vacancySnap, dedupSnap, ...rateSnaps] = await Promise.all([
      tx.get(vacancyRef),
      tx.get(dedupRef),
      ...rateLimitRefs.map((ref) => tx.get(ref))
    ]);

    const vacancyData = vacancySnap.exists ? (vacancySnap.data() as Record<string, any>) : null;
    const vacancyCheck = validateVacancyAcceptingApplications(vacancyData, clean.institutionId, nowMs);
    if (!vacancyCheck.ok) {
      throw new HttpsError(vacancyCheck.error.code, vacancyCheck.error.message);
    }

    const rateUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; timestamps: number[] }> = [];
    for (let i = 0; i < jobRateBuckets.length; i++) {
      const bucket = jobRateBuckets[i];
      const snap = rateSnaps[i];
      const existingTimestamps = snap.exists && Array.isArray(snap.data()?.timestamps)
        ? (snap.data()!.timestamps as number[])
        : [];
      const rateCheck = evaluateRateLimitWindow(existingTimestamps, nowMs, bucket.windowMs, bucket.maxAttempts);
      if (!rateCheck.allowed) {
        throw new HttpsError(
          'resource-exhausted',
          'Demasiadas submissões em pouco tempo. Aguarde alguns minutos antes de tentar novamente.'
        );
      }
      rateUpdates.push({ ref: rateLimitRefs[i], timestamps: rateCheck.nextTimestamps });
    }

    if (dedupSnap.exists) {
      throw new HttpsError(
        'already-exists',
        'Já existe uma candidatura registada com este e-mail para esta vaga.'
      );
    }

    const initialAudit = {
      id: `aud-${nowMs}`,
      action: 'SUBMITTED',
      toStatus: 'RECEBIDA',
      note: 'Candidatura validada e registada pelo servidor SIGAR PRO.',
      actorUid: request.auth?.uid || 'public_applicant',
      actorName: clean.fullName,
      actorRole: 'CANDIDATO',
      timestamp: nowIso
    };

    const applicationRecord = {
      id: appId,
      applicationCode,
      trackingToken,
      vacancyId: clean.vacancyId,
      vacancyTitle: String(vacancyData?.title || ''),
      institutionId: clean.institutionId,
      institutionName: String(vacancyData?.institutionName || ''),
      fullName: clean.fullName,
      email: clean.email,
      phone: clean.phone,
      academicLevel: clean.academicLevel,
      experienceSummary: clean.experienceSummary,
      coverLetter: clean.coverLetter,
      attachments: clean.attachments,
      status: 'RECEBIDA',
      statusHistory: [initialAudit],
      countedInVacancy: true,
      submittedAt: nowIso,
      updatedAt: nowIso
    };

    const trackingRecord = {
      token: trackingToken,
      applicationCode,
      applicationId: appId,
      vacancyId: clean.vacancyId,
      vacancyTitle: String(vacancyData?.title || ''),
      institutionId: clean.institutionId,
      institutionName: String(vacancyData?.institutionName || ''),
      maskedCandidateName: maskCandidateNameServer(clean.fullName),
      status: 'RECEBIDA',
      publicHistory: [
        {
          status: 'RECEBIDA',
          timestamp: nowIso,
          summary: 'Candidatura validada e registada com sucesso na instituição.'
        }
      ],
      submittedAt: nowIso,
      updatedAt: nowIso
    };

    const appRef = db
      .collection('institutions')
      .doc(clean.institutionId)
      .collection('jobApplications')
      .doc(appId);
    const trackingRef = db.collection('jobApplicationTracking').doc(trackingToken);
    const auditRef = db.collection('auditLogs').doc(`jobaud_${appId}`);
    const notifRef = db.collection('notifications').doc(`jobnotif_${appId}`);

    tx.set(appRef, applicationRecord);
    tx.set(trackingRef, trackingRecord);
    tx.set(dedupRef, {
      id: dedupId,
      vacancyId: clean.vacancyId,
      institutionId: clean.institutionId,
      applicationId: appId,
      createdAt: nowIso
    });
    for (const ru of rateUpdates) {
      tx.set(
        ru.ref,
        {
          timestamps: ru.timestamps,
          updatedAt: nowIso
        },
        { merge: true }
      );
    }
    tx.update(vacancyRef, {
      applicationsCount: FieldValue.increment(1),
      updatedAt: nowIso
    });
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: clean.institutionId,
      action: 'JOB_APPLICATION_SUBMITTED',
      severity: 'info',
      actorUid: request.auth?.uid || 'public_applicant',
      actorRole: 'CANDIDATO',
      targetEntity: 'jobApplications',
      targetId: appId,
      vacancyId: clean.vacancyId,
      applicationCode,
      timestamp: nowIso
    });
    tx.set(notifRef, {
      id: notifRef.id,
      institutionId: clean.institutionId,
      targetRoles: ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'SECRETARIA'],
      type: 'recruitment',
      title: 'Nova Candidatura Recebida',
      message: `${clean.fullName} submeteu candidatura (${applicationCode}) para ${String(vacancyData?.title || 'vaga')}.`,
      read: false,
      createdAt: nowIso
    });

    return {
      application: applicationRecord,
      trackingToken
    };
  });

  return result;
});

/**
 * 3. Gatilho complementar idempotente ao criar candidatura em /institutions/{institutionId}/jobApplications/{applicationId}.
 * Garante contagem única de applicationsCount, notificação institucional e log de auditoria mesmo em retries.
 */
export const onJobApplicationCreated = onDocumentCreated(
  'institutions/{institutionId}/jobApplications/{applicationId}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const { institutionId, applicationId } = event.params;
    const data = snap.data() || {};
    const vacancyId = String(data.vacancyId || '');
    const nowIso = new Date().toISOString();

    await db.runTransaction(async (tx) => {
      const appRef = snap.ref;
      const currentAppSnap = await tx.get(appRef);
      if (!currentAppSnap.exists) return;

      const currentData = currentAppSnap.data() || {};
      const auditRef = db.collection('auditLogs').doc(`jobaud_${applicationId}`);
      const notifRef = db.collection('notifications').doc(`jobnotif_${applicationId}`);

      const [auditSnap, notifSnap] = await Promise.all([tx.get(auditRef), tx.get(notifRef)]);

      if (currentData.countedInVacancy !== true && isValidFirestoreId(vacancyId)) {
        const vacancyRef = db
          .collection('institutions')
          .doc(institutionId)
          .collection('jobVacancies')
          .doc(vacancyId);
        const vacancySnap = await tx.get(vacancyRef);
        if (vacancySnap.exists) {
          tx.update(vacancyRef, {
            applicationsCount: FieldValue.increment(1),
            updatedAt: nowIso
          });
        }
        tx.update(appRef, { countedInVacancy: true });
      }

      if (!auditSnap.exists) {
        tx.set(auditRef, {
          id: auditRef.id,
          institutionId,
          action: 'JOB_APPLICATION_RECORDED',
          severity: 'info',
          actorUid: 'system_trigger',
          actorRole: 'SYSTEM',
          targetEntity: 'jobApplications',
          targetId: applicationId,
          vacancyId,
          applicationCode: String(currentData.applicationCode || ''),
          timestamp: nowIso
        });
      }

      if (!notifSnap.exists) {
        tx.set(notifRef, {
          id: notifRef.id,
          institutionId,
          targetRoles: ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'SECRETARIA'],
          type: 'recruitment',
          title: 'Nova Candidatura Registada',
          message: `Candidatura ${String(currentData.applicationCode || applicationId)} recebida para ${String(currentData.vacancyTitle || 'vaga institucional')}.`,
          read: false,
          createdAt: nowIso
        });
      }
    });
  }
);

async function verifyServerInstitutionActor(
  uid: string,
  token: Record<string, any> | undefined,
  institutionId: string,
  allowedRoles: string[],
  requiredSecretariaPermissions?: string[]
): Promise<{ isSuperAdmin: boolean; role: string }> {
  const email = String(token?.email || '').trim().toLowerCase();
  const isVerifiedSuper =
    token?.email_verified === true &&
    (email === 'moztechwavenacala8@gmail.com' ||
      (uid === '2dRLWqnY1zf1MlR9rZYhAKPvGbV2' && (!email || email === 'moztechwavenacala8@gmail.com')));
  if (isVerifiedSuper) {
    return { isSuperAdmin: true, role: 'SUPER_ADMIN' };
  }

  const userSnap = await db.collection('users').doc(uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('permission-denied', 'Perfil SIGAR PRO não encontrado para o utilizador autenticado.');
  }
  const u = userSnap.data() || {};
  const rawEstado = String(u.estado || '').trim().toLowerCase();
  const rawStatus = String(u.status || '').trim().toLowerCase();
  const blockedStates = new Set(['inativo', 'inactivo', 'suspenso', 'suspensa', 'revogado', 'revogada', 'bloqueado', 'bloqueada', 'desativado', 'desactivado', 'pendente']);
  if (u.disabled === true || blockedStates.has(rawEstado) || blockedStates.has(rawStatus)) {
    throw new HttpsError('permission-denied', 'Conta de utilizador inactiva, suspensa ou revogada.');
  }
  const candidateRoles = Array.from(
    new Set(
      [
        ...(u.role ? [normalizeRoleUpper(u.role)] : []),
        ...(Array.isArray(u.roles) ? u.roles.map((r: any) => normalizeRoleUpper(r)) : [])
      ].filter(Boolean)
    )
  );
  const matchedRole = candidateRoles.find((r) => allowedRoles.includes(r));
  const role = matchedRole || normalizeRoleUpper(u.role || '');
  if (!matchedRole) {
    throw new HttpsError('permission-denied', `Perfil "${role}" não autorizado para esta operação.`);
  }
  if (
    role === 'SECRETARIA' &&
    Array.isArray(requiredSecretariaPermissions) &&
    requiredSecretariaPermissions.length > 0
  ) {
    const userPerms = Array.isArray(u.permissions)
      ? u.permissions.filter((p: unknown): p is string => typeof p === 'string').map((p: string) => p.trim())
      : [];
    const hasRequiredPerm = requiredSecretariaPermissions.some((reqPerm) => userPerms.includes(reqPerm));
    if (!hasRequiredPerm) {
      throw new HttpsError(
        'permission-denied',
        `Perfil SECRETARIA sem permissão explícita obrigatória (${requiredSecretariaPermissions.join(' ou ')}).`
      );
    }
  }
  const belongs =
    u.institutionId === institutionId ||
    (Array.isArray(u.institutionIds) && u.institutionIds.includes(institutionId)) ||
    (Array.isArray(u.ownedInstitutions) && u.ownedInstitutions.includes(institutionId));
  if (!belongs) {
    throw new HttpsError('permission-denied', 'Utilizador não pertence à instituição alvo.');
  }
  return { isSuperAdmin: false, role };
}

function normalizeNfdSlugCandidate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function collectAllowedInstitutionSlugs(privData: Record<string, any>, institutionId: string): Set<string> {
  const allowed = new Set<string>();
  if (institutionId === 'ceu-azul-nacala') allowed.add('ceu-azul-nacala');
  if (institutionId === 'inst-1') allowed.add('moztechwave');
  if (institutionId === 'inst-peniel') allowed.add('peniel');

  const idSlug = normalizeSlugServer(institutionId);
  if (idSlug && idSlug !== '_index') allowed.add(idSlug);

  if (typeof privData.slug === 'string' && privData.slug.trim()) {
    const s = normalizeSlugServer(privData.slug);
    if (s && s !== '_index') allowed.add(s);
    const nfd = normalizeNfdSlugCandidate(privData.slug);
    if (nfd && nfd !== '_index') allowed.add(nfd);
  }
  if (Array.isArray(privData.slugAliases)) {
    for (const a of privData.slugAliases) {
      const s = normalizeSlugServer(a);
      if (s && s !== '_index') allowed.add(s);
    }
  }
  if (typeof privData.shortName === 'string' && privData.shortName.trim()) {
    const s = normalizeNfdSlugCandidate(privData.shortName);
    if (s && s !== '_index') allowed.add(s);
  }
  if (typeof privData.name === 'string' && privData.name.trim()) {
    const s = normalizeNfdSlugCandidate(privData.name);
    if (s && s !== '_index') allowed.add(s);
  }
  return allowed;
}

const BLOCKED_INSTITUTION_STATES = new Set([
  'suspensa',
  'suspenso',
  'inativa',
  'inativo',
  'inactiva',
  'inactivo',
  'bloqueada',
  'bloqueado',
  'revogada',
  'revogado',
  'desativada',
  'desactivada'
]);

/**
 * 4. Publicação segura e autoritativa no servidor para portais institucionais
 * (evita estourar o limite de 1000 expressões CEL das Firestore Rules cliente em publicInstitutions/{slug}).
 */
export const publishPublicInstitutionCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Autenticação obrigatória para publicar portal público.');
  }
  const institutionId = String(request.data?.institutionId || '').trim();
  const slug = String(request.data?.slug || '').trim().toLowerCase();
  const rawPublicData = request.data?.publicData;

  if (!isValidFirestoreId(institutionId)) {
    throw new HttpsError('invalid-argument', 'Identificador institucional inválido.');
  }
  if (!isValidFirestoreId(slug) || slug === '_index') {
    throw new HttpsError('invalid-argument', 'Slug institucional inválido ou reservado.');
  }
  if (!rawPublicData || typeof rawPublicData !== 'object') {
    throw new HttpsError('invalid-argument', 'Payload público em falta.');
  }

  const actor = await verifyServerInstitutionActor(
    request.auth.uid,
    request.auth.token as any,
    institutionId,
    ['ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'],
    ['candidatos.config', 'cursos.create', 'cursos.edit']
  );

  const nowIso = new Date().toISOString();
  const sanitized = sanitizePublicInstitutionServerPayload(rawPublicData, slug, institutionId);

  await db.runTransaction(async (tx) => {
    const privRef = db.collection('institutions').doc(institutionId);
    const pubRef = db.collection('publicInstitutions').doc(slug);
    const indexRef = db.collection('publicInstitutions').doc('_index');

    const [privSnap, pubSnap, indexSnap] = await Promise.all([
      tx.get(privRef),
      tx.get(pubRef),
      tx.get(indexRef)
    ]);

    if (!privSnap.exists) {
      throw new HttpsError('not-found', `Instituição "${institutionId}" não encontrada para publicação.`);
    }

    const privData = privSnap.data() || {};
    if (
      (typeof privData.id === 'string' && privData.id.trim() && privData.id.trim() !== institutionId) ||
      (typeof privData.institutionId === 'string' &&
        privData.institutionId.trim() &&
        privData.institutionId.trim() !== institutionId)
    ) {
      throw new HttpsError('permission-denied', 'Identificador institucional inconsistente no registo privado.');
    }

    const rawStatus = String(privData.status || '').trim();
    const rawEstado = String(privData.estado || '').trim();
    const rawBilling = String(privData.saasBillingStatus || '').trim();
    if (
      BLOCKED_INSTITUTION_STATES.has(rawStatus.toLowerCase()) ||
      BLOCKED_INSTITUTION_STATES.has(rawEstado.toLowerCase()) ||
      BLOCKED_INSTITUTION_STATES.has(rawBilling.toLowerCase())
    ) {
      throw new HttpsError(
        'failed-precondition',
        `Instituição com estado "${rawStatus || rawEstado || rawBilling}" não pode ser publicada.`
      );
    }

    const allowedSlugs = collectAllowedInstitutionSlugs(privData, institutionId);
    if (!actor.isSuperAdmin && !allowedSlugs.has(slug)) {
      throw new HttpsError(
        'permission-denied',
        `O slug "${slug}" não corresponde ao identificador oficial da instituição "${institutionId}".`
      );
    }

    if (pubSnap.exists) {
      const existingOwner = String(pubSnap.data()?.institutionId || '').trim();
      if (existingOwner && existingOwner !== institutionId) {
        throw new HttpsError('permission-denied', `Slug "${slug}" já pertence a outra instituição.`);
      }
      if (!existingOwner && !actor.isSuperAdmin) {
        throw new HttpsError('permission-denied', `Documento público "${slug}" sem proprietário válido.`);
      }
    }

    // Impede que um alias colida com um portal já publicado por outra instituição
    const aliasTargets: string[] = Array.isArray(sanitized.slugAliases)
      ? sanitized.slugAliases.filter((a: string) => a && a !== slug && a !== '_index' && isValidFirestoreId(a))
      : [];
    if (aliasTargets.length > 0) {
      const aliasSnaps = await Promise.all(
        aliasTargets.map((alias) => tx.get(db.collection('publicInstitutions').doc(alias)))
      );
      for (let i = 0; i < aliasSnaps.length; i++) {
        const aliasSnap = aliasSnaps[i];
        if (!aliasSnap.exists) continue;
        const aliasOwner = String(aliasSnap.data()?.institutionId || '').trim();
        if (aliasOwner && aliasOwner !== institutionId) {
          throw new HttpsError(
            'permission-denied',
            `Alias "${aliasTargets[i]}" já pertence a outra instituição.`
          );
        }
        if (!aliasOwner && !actor.isSuperAdmin) {
          throw new HttpsError(
            'permission-denied',
            `Alias "${aliasTargets[i]}" referencia documento público sem proprietário válido.`
          );
        }
      }
    }

    const rawSlugs = indexSnap.exists && Array.isArray(indexSnap.data()?.slugs) ? indexSnap.data()!.slugs : [];
    const nextSlugs = Array.from(
      new Set([
        ...rawSlugs.filter((s: unknown): s is string => typeof s === 'string' && isValidFirestoreId(s) && s !== '_index'),
        slug
      ])
    );

    tx.set(pubRef, sanitized);
    tx.set(indexRef, { slugs: nextSlugs, updatedAt: nowIso });
    tx.set(privRef, { publicPortalPublished: true, updatedAt: nowIso }, { merge: true });

    const auditRef = db.collection('auditLogs').doc(`pubaud_${institutionId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: 'PUBLIC_PORTAL_PUBLISHED_SERVER',
      severity: 'info',
      actorUid: request.auth!.uid,
      actorRole: actor.role,
      targetEntity: 'publicInstitutions',
      targetId: slug,
      timestamp: nowIso
    });
  });

  return { ok: true, slug };
});

/**
 * 4B. Despublicação segura e transaccional no servidor para remover portal público,
 * actualizar `publicInstitutions/_index` e marcar `institutions/{institutionId}.publicPortalPublished = false`.
 */
export const unpublishPublicInstitutionCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Autenticação obrigatória para despublicar portal público.');
  }
  const explicitInstId = String(request.data?.institutionId || '').trim();
  const slug = String(request.data?.slug || '').trim().toLowerCase();

  if (!isValidFirestoreId(slug) || slug === '_index') {
    throw new HttpsError('invalid-argument', 'Slug institucional inválido ou reservado.');
  }
  if (explicitInstId && !isValidFirestoreId(explicitInstId)) {
    throw new HttpsError('invalid-argument', 'Identificador institucional inválido.');
  }

  let targetInstId = explicitInstId;
  if (!targetInstId) {
    const prePubSnap = await db.collection('publicInstitutions').doc(slug).get();
    const inferredInstId = prePubSnap.exists ? String(prePubSnap.data()?.institutionId || '').trim() : '';
    if (!isValidFirestoreId(inferredInstId)) {
      throw new HttpsError('not-found', `Portal público "${slug}" sem instituição proprietária identificável.`);
    }
    targetInstId = inferredInstId;
  }

  const actor = await verifyServerInstitutionActor(
    request.auth.uid,
    request.auth.token as any,
    targetInstId,
    ['ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'],
    ['candidatos.config', 'cursos.create', 'cursos.edit']
  );

  const nowIso = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const privRef = db.collection('institutions').doc(targetInstId);
    const pubRef = db.collection('publicInstitutions').doc(slug);
    const indexRef = db.collection('publicInstitutions').doc('_index');

    const [privSnap, pubSnap, indexSnap] = await Promise.all([
      tx.get(privRef),
      tx.get(pubRef),
      tx.get(indexRef)
    ]);

    if (pubSnap.exists) {
      const existingOwner = String(pubSnap.data()?.institutionId || '').trim();
      if (existingOwner && existingOwner !== targetInstId) {
        throw new HttpsError('permission-denied', `Slug "${slug}" pertence a outra instituição.`);
      }
      if (!existingOwner && !actor.isSuperAdmin) {
        throw new HttpsError('permission-denied', `Documento público "${slug}" sem proprietário válido.`);
      }
    } else if (privSnap.exists && !actor.isSuperAdmin) {
      const allowedSlugs = collectAllowedInstitutionSlugs(privSnap.data() || {}, targetInstId);
      if (!allowedSlugs.has(slug)) {
        throw new HttpsError(
          'permission-denied',
          `O slug "${slug}" não pertence à instituição "${targetInstId}".`
        );
      }
    }

    const rawSlugs = indexSnap.exists && Array.isArray(indexSnap.data()?.slugs) ? indexSnap.data()!.slugs : [];
    const nextSlugs = Array.from(
      new Set(
        rawSlugs.filter(
          (s: unknown): s is string =>
            typeof s === 'string' && isValidFirestoreId(s) && s !== '_index' && s.toLowerCase() !== slug
        )
      )
    );

    if (pubSnap.exists) {
      tx.delete(pubRef);
    }
    tx.set(indexRef, { slugs: nextSlugs, updatedAt: nowIso });
    if (privSnap.exists) {
      tx.set(privRef, { publicPortalPublished: false, updatedAt: nowIso }, { merge: true });
    }

    const auditRef = db.collection('auditLogs').doc(`pubunpub_${targetInstId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: targetInstId,
      action: 'PUBLIC_PORTAL_UNPUBLISHED_SERVER',
      severity: 'info',
      actorUid: request.auth!.uid,
      actorRole: actor.role,
      targetEntity: 'publicInstitutions',
      targetId: slug,
      timestamp: nowIso
    });
  });

  return { ok: true, slug };
});

/**
 * 5. Submissão transaccional de candidatura pública a curso com verificação de vagas e deduplicação no servidor.
 */
export const submitPublicCourseApplicationCallable = onCall(async (request) => {
  const validation = validateCourseApplicationServerPayload(request.data);
  if (!validation.ok) {
    throw new HttpsError(validation.error.code, validation.error.message);
  }

  const clean = validation.clean;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const appId = `app-${nowMs}-${crypto.randomBytes(4).toString('hex')}`;
  const trackingToken = crypto.randomBytes(16).toString('hex');
  const year = new Date(nowMs).getUTCFullYear();
  const appCode = `CAND-${year}-${crypto.randomInt(10000000, 99999999)}`;
  const dedupKeys = buildCourseApplicationDedupKeys({
    institutionId: clean.institutionId,
    courseId: clean.courseId,
    documentNumber: clean.documentNumber,
    email: clean.email,
    phone: clean.phone
  });

  const trustedIp = extractTrustedClientIp(request.rawRequest);
  const courseRateBuckets = buildCompositeRateLimitKeys({
    prefix: 'capp',
    institutionId: clean.institutionId,
    actorUid: request.auth?.uid,
    trustedIp,
    contactIdentifier: clean.email || clean.phone || clean.documentNumber,
    ipMax: 12,
    contactMax: 6,
    institutionMax: 200,
    windowMs: 15 * 60 * 1000
  });
  const rateLimitRefs = courseRateBuckets.map((b) => db.collection('_rateLimits').doc(b.docId));
  const privateInviteToken =
    clean.isPrivateApplication === true && typeof clean.privateInviteToken === 'string'
      ? clean.privateInviteToken.trim()
      : '';
  if (clean.isPrivateApplication === true && !isValidInviteTokenFormat(privateInviteToken)) {
    throw new HttpsError('invalid-argument', 'Token de convite privado inválido ou ausente.');
  }

  await db.runTransaction(async (tx) => {
    const pubRef = db.collection('publicInstitutions').doc(clean.slug);
    const privRef = db.collection('institutions').doc(clean.institutionId);
    const courseRef = db.collection('courses').doc(clean.courseId);
    const dedupRefs = dedupKeys.map((k) =>
      db.collection('institutions').doc(clean.institutionId).collection('courseApplicationDedup').doc(k.id)
    );
    const inviteRef = privateInviteToken ? db.collection('privateInvites').doc(privateInviteToken) : null;

    const [pubSnap, privSnap, courseSnap, inviteSnap, ...restSnaps] = await Promise.all([
      tx.get(pubRef),
      tx.get(privRef),
      tx.get(courseRef),
      inviteRef ? tx.get(inviteRef) : Promise.resolve(null),
      ...rateLimitRefs.map((ref) => tx.get(ref)),
      ...dedupRefs.map((ref) => tx.get(ref))
    ]);

    const rateSnaps = restSnaps.slice(0, rateLimitRefs.length);
    const dedupSnaps = restSnaps.slice(rateLimitRefs.length);

    const rateUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; timestamps: number[] }> = [];
    for (let i = 0; i < courseRateBuckets.length; i++) {
      const bucket = courseRateBuckets[i];
      const snap = rateSnaps[i];
      const existingTimestamps = snap.exists && Array.isArray(snap.data()?.timestamps)
        ? (snap.data()!.timestamps as number[])
        : [];
      const rateCheck = evaluateRateLimitWindow(existingTimestamps, nowMs, bucket.windowMs, bucket.maxAttempts);
      if (!rateCheck.allowed) {
        throw new HttpsError(
          'resource-exhausted',
          'Demasiadas candidaturas em pouco tempo. Aguarde alguns minutos antes de tentar novamente.'
        );
      }
      rateUpdates.push({ ref: rateLimitRefs[i], timestamps: rateCheck.nextTimestamps });
    }

    let validPrivateInviteEval: {
      usageMode: 'reusable' | 'single_use';
      nextUseCount: number;
      shouldMarkUsed: boolean;
    } | null = null;

    if (inviteRef) {
      const inviteEval = evaluatePrivateInviteForApplication({
        invite: inviteSnap && inviteSnap.exists ? (inviteSnap.data() as Record<string, any>) : null,
        institutionId: clean.institutionId,
        nowMs
      });
      if (!inviteEval.ok) {
        throw new HttpsError(inviteEval.error.code, inviteEval.error.message);
      }
      validPrivateInviteEval = {
        usageMode: inviteEval.usageMode,
        nextUseCount: inviteEval.nextUseCount,
        shouldMarkUsed: inviteEval.shouldMarkUsed
      };
    }

    if (!pubSnap.exists) {
      throw new HttpsError('not-found', 'Portal público não encontrado ou despublicado.');
    }
    const pub = pubSnap.data() || {};
    if (pub.institutionId !== clean.institutionId) {
      throw new HttpsError('permission-denied', 'O slug não corresponde à instituição indicada.');
    }
    if (privSnap.exists) {
      const st = String(privSnap.data()?.status || '');
      if (st === 'Suspensa' || st === 'Inativa') {
        throw new HttpsError('failed-precondition', 'Esta instituição não está activa para candidaturas.');
      }
    }

    const cfg = pub.onlineRegistrationConfig || {};
    // Convite privado válido autoriza candidatura mesmo quando o portal público geral está fechado (isOpen === false).
    if (cfg.isOpen === false && !validPrivateInviteEval) {
      throw new HttpsError('failed-precondition', 'As inscrições online desta instituição estão encerradas.');
    }

    const coursesCfg: Array<Record<string, any>> = Array.isArray(cfg.coursesConfig) ? cfg.coursesConfig : [];
    const targetCourse = coursesCfg.find((c) => c && c.courseId === clean.courseId) || null;
    const vacancyCheck = validateCourseVacancyAvailable(targetCourse);
    if (!vacancyCheck.ok) {
      throw new HttpsError(vacancyCheck.error.code, vacancyCheck.error.message);
    }

    if (courseSnap.exists && courseSnap.data()?.institutionId === clean.institutionId) {
      const privVacCheck = validateCourseVacancyAvailable(courseSnap.data());
      if (!privVacCheck.ok) {
        throw new HttpsError(privVacCheck.error.code, privVacCheck.error.message);
      }
    }

    if (dedupSnaps.some((s) => s.exists)) {
      throw new HttpsError(
        'already-exists',
        'Já existe uma candidatura registada para este curso com os dados informados.'
      );
    }

    const serverCoursePrice =
      typeof targetCourse?.price === 'number' && Number.isFinite(targetCourse.price) && targetCourse.price >= 0
        ? targetCourse.price
        : courseSnap.exists &&
            courseSnap.data()?.institutionId === clean.institutionId &&
            typeof courseSnap.data()?.price === 'number' &&
            Number.isFinite(courseSnap.data()!.price) &&
            courseSnap.data()!.price >= 0
          ? courseSnap.data()!.price
          : 0;

    const appRecord = {
      ...clean,
      id: appId,
      code: appCode,
      trackingToken,
      paymentAmount: serverCoursePrice,
      paymentReference: clean.paymentReference || `PEND-${appCode}`,
      status: 'submetida',
      paymentStatus: 'Pendente',
      origin: 'online_portal',
      submittedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const trackingRecord = {
      token: trackingToken,
      code: appCode,
      applicationId: appId,
      institutionId: clean.institutionId,
      institutionName: String(pub.name || ''),
      slug: clean.slug,
      courseId: clean.courseId,
      courseName: clean.courseName,
      maskedCandidateName: maskCandidateNameServer(clean.fullName),
      maskedName: maskCandidateNameServer(clean.fullName),
      status: 'submetida',
      paymentStatus: 'Pendente',
      submittedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    tx.set(db.collection('applications').doc(appId), appRecord);
    tx.set(
      db.collection('institutions').doc(clean.institutionId).collection('applications').doc(appId),
      appRecord
    );
    tx.set(db.collection('applicationTracking').doc(trackingToken), trackingRecord);
    tx.set(db.collection('applicationTracking').doc(appCode), trackingRecord);
    for (const ru of rateUpdates) {
      tx.set(ru.ref, { timestamps: ru.timestamps, updatedAt: nowIso }, { merge: true });
    }

    if (inviteRef && validPrivateInviteEval) {
      const inviteUpdate: Record<string, any> = {
        useCount: validPrivateInviteEval.nextUseCount,
        lastUsedAt: nowIso,
        lastApplicationId: appId
      };
      // Links partilhados de 30 dias permanecem activos; apenas uso único / maxUses atingido marca used=true.
      if (validPrivateInviteEval.shouldMarkUsed) {
        inviteUpdate.used = true;
        inviteUpdate.usedAt = nowIso;
        inviteUpdate.applicationId = appId;
        inviteUpdate.status = 'used';
      }
      tx.update(inviteRef, inviteUpdate);
    }

    dedupKeys.forEach((k, idx) => {
      tx.set(dedupRefs[idx], {
        institutionId: clean.institutionId,
        courseId: clean.courseId,
        dedupHash: k.hash,
        createdAt: nowIso
      });
    });

    const auditRef = db.collection('auditLogs').doc(`cappaud_${appId}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: clean.institutionId,
      action: 'PUBLIC_COURSE_APPLICATION_SUBMITTED',
      severity: 'info',
      actorUid: request.auth?.uid || 'public_applicant',
      actorRole: 'CANDIDATO',
      targetEntity: 'applications',
      targetId: appId,
      courseId: clean.courseId,
      timestamp: nowIso
    });
  });

  return {
    ok: true,
    applicationId: appId,
    code: appCode,
    trackingToken
  };
});

/**
 * 6. Confirmação atómica de vaga preenchida na conversão para matrícula / inscrição directa.
 */
export const confirmEnrollmentVacancyCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sessão autenticada obrigatória.');
  }
  const institutionId = String(request.data?.institutionId || '').trim();
  const courseId = String(request.data?.courseId || '').trim();
  if (!isValidFirestoreId(institutionId) || !isValidFirestoreId(courseId)) {
    throw new HttpsError('invalid-argument', 'Instituição ou curso inválido.');
  }

  await verifyServerInstitutionActor(
    request.auth.uid,
    request.auth.token as any,
    institutionId,
    ['ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA']
  );

  const nowIso = new Date().toISOString();
  const result = await db.runTransaction(async (tx) => {
    const courseRef = db.collection('courses').doc(courseId);
    const instRef = db.collection('institutions').doc(institutionId);
    const [courseSnap, instSnap] = await Promise.all([tx.get(courseRef), tx.get(instRef)]);

    const instData = instSnap.exists ? instSnap.data() || {} : {};
    const slug = String(instData.slug || '').trim().toLowerCase();
    const pubRef = slug && isValidFirestoreId(slug) && slug !== '_index'
      ? db.collection('publicInstitutions').doc(slug)
      : null;
    const pubSnap = pubRef ? await tx.get(pubRef) : null;

    const hasCourseDoc = courseSnap.exists && courseSnap.data()?.institutionId === institutionId;
    const courseData = hasCourseDoc ? (courseSnap.data() || {}) : null;

    const instCoursesCfg: Array<Record<string, any>> = Array.isArray(instData.onlineRegistrationConfig?.coursesConfig)
      ? instData.onlineRegistrationConfig.coursesConfig
      : [];
    const instCourseCfg = instCoursesCfg.find((c) => c && c.courseId === courseId) || null;

    const pubCoursesCfg: Array<Record<string, any>> =
      pubSnap && pubSnap.exists && pubSnap.data()?.institutionId === institutionId &&
      Array.isArray(pubSnap.data()?.onlineRegistrationConfig?.coursesConfig)
        ? pubSnap.data()!.onlineRegistrationConfig.coursesConfig
        : [];
    const pubCourseCfg = pubCoursesCfg.find((c) => c && c.courseId === courseId) || null;

    if (!courseData && !instCourseCfg && !pubCourseCfg) {
      throw new HttpsError('not-found', 'Curso não encontrado na instituição informada.');
    }

    const vacancySources = [courseData, instCourseCfg, pubCourseCfg].filter(
      (src): src is Record<string, any> => Boolean(src)
    );
    const currentFilled = Math.max(
      0,
      ...vacancySources.map((src) =>
        typeof src.filledVacancies === 'number' && Number.isFinite(src.filledVacancies) && src.filledVacancies > 0
          ? src.filledVacancies
          : 0
      )
    );

    for (const src of vacancySources) {
      const check = validateCourseVacancyAvailable({ ...src, filledVacancies: currentFilled });
      if (!check.ok) {
        throw new HttpsError(check.error.code, check.error.message);
      }
    }

    const nextFilled = currentFilled + 1;

    if (hasCourseDoc) {
      tx.update(courseRef, { filledVacancies: nextFilled, updatedAt: nowIso });
    }

    const updateCoursesConfig = (cfg: any) => {
      if (!cfg || !Array.isArray(cfg.coursesConfig)) return null;
      let changed = false;
      const updated = cfg.coursesConfig.map((c: any) => {
        if (c && c.courseId === courseId) {
          changed = true;
          return { ...c, filledVacancies: nextFilled };
        }
        return c;
      });
      return changed ? { ...cfg, coursesConfig: updated } : null;
    };

    if (instSnap.exists) {
      const nextCfg = updateCoursesConfig(instData.onlineRegistrationConfig);
      if (nextCfg) {
        tx.update(instRef, { onlineRegistrationConfig: nextCfg, updatedAt: nowIso });
      }
    }

    if (pubRef && pubSnap && pubSnap.exists && pubSnap.data()?.institutionId === institutionId) {
      const nextPubCfg = updateCoursesConfig(pubSnap.data()?.onlineRegistrationConfig);
      if (nextPubCfg) {
        tx.update(pubRef, { onlineRegistrationConfig: nextPubCfg, updatedAt: nowIso });
      }
    }

    return { filledVacancies: nextFilled };
  });

  return { ok: true, ...result };
});

/**
 * 7. Auto-cadastro seguro de nova instituição por utilizador autenticado com e-mail verificado (ex.: Google Sign-In).
 * - Bloqueia se o utilizador já possuir perfil em /users/{uid}
 * - Cria atomicamente /institutions/{instId}, /users/{uid} (ADMIN_INSTITUICAO), primeiro curso (opcional),
 *   /publicInstitutions/{slug}, /publicInstitutions/_index e /auditLogs
 * - Aplica custom claims no Firebase Auth
 */
export const registerSelfServiceInstitutionCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Autenticação obrigatória para registar uma instituição.');
  }
  const uid = request.auth.uid;
  const authRecord = await adminAuth.getUser(uid);
  const emailVerified = Boolean(authRecord.emailVerified && request.auth.token?.email_verified === true);
  const callerEmail = String(authRecord.email || request.auth.token?.email || '').trim().toLowerCase();
  if (!emailVerified || !callerEmail) {
    throw new HttpsError('failed-precondition', 'É necessário um e-mail verificado para criar uma instituição.');
  }

  const rawInst = (request.data?.institution && typeof request.data.institution === 'object') ? request.data.institution : {};
  const instName = String(rawInst.name || '').trim();
  if (instName.length < 3) {
    throw new HttpsError('invalid-argument', 'Informe o nome oficial da instituição (mínimo 3 caracteres).');
  }

  const generatedId = `inst-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const requestedId = isValidFirestoreId(rawInst.id) ? String(rawInst.id).trim() : generatedId;
  if (RESERVED_INSTITUTION_IDS.has(requestedId.toLowerCase())) {
    throw new HttpsError('permission-denied', 'Identificador institucional reservado pelo sistema.');
  }

  const rawSlug = normalizeSlugServer(rawInst.slug || rawInst.sigla || instName) || generatedId;
  const slug = isValidFirestoreId(rawSlug) && !RESERVED_INSTITUTION_IDS.has(rawSlug.toLowerCase())
    ? rawSlug
    : generatedId;
  const nowIso = new Date().toISOString();

  const sanitizedInstFields = sanitizeSelfServiceInstitutionInput(rawInst);
  const initialCourse = request.data?.initialCourse && typeof request.data.initialCourse === 'object'
    ? request.data.initialCourse
    : null;
  const sanitizedCourse = initialCourse ? sanitizeSelfServiceInitialCourse(initialCourse, requestedId) : null;
  const courseId = sanitizedCourse
    ? (isValidFirestoreId(initialCourse?.id)
        ? String(initialCourse.id).trim()
        : `crs-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`)
    : null;

  const result = await db.runTransaction(async (tx) => {
    const userRef = db.collection('users').doc(uid);
    const instRef = db.collection('institutions').doc(requestedId);
    const pubRef = db.collection('publicInstitutions').doc(slug);
    const indexRef = db.collection('publicInstitutions').doc('_index');
    const courseRef = courseId ? db.collection('courses').doc(courseId) : null;

    const [userSnap, instSnap, pubSnap, indexSnap, courseSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(instRef),
      tx.get(pubRef),
      tx.get(indexRef),
      courseRef ? tx.get(courseRef) : Promise.resolve(null)
    ]);

    if (userSnap.exists) {
      throw new HttpsError(
        'already-exists',
        'Esta conta já possui um perfil registado no SIGAR PRO e não pode criar uma nova conta por auto-cadastro.'
      );
    }
    if (instSnap.exists) {
      throw new HttpsError('already-exists', 'Já existe uma instituição registada com este identificador.');
    }
    if (pubSnap.exists) {
      throw new HttpsError('already-exists', `O endereço /i/${slug} já está em uso por outra instituição.`);
    }
    if (courseSnap && courseSnap.exists) {
      throw new HttpsError('already-exists', 'O identificador do curso inicial já está em uso.');
    }

    const instPayload: Record<string, any> = {
      ...sanitizedInstFields,
      id: requestedId,
      slug,
      name: instName.slice(0, 250),
      ownerUid: uid,
      ownerEmail: callerEmail,
      isSuperAdmin: false,
      status: 'Ativa',
      publicPortalPublished: true,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const ownerName = String(
      sanitizedInstFields.representativeName || request.auth?.token?.name || callerEmail.split('@')[0] || 'Administrador'
    ).trim().slice(0, 180);
    const userPayload: Record<string, any> = {
      id: uid,
      uid,
      email: callerEmail,
      name: ownerName,
      displayName: ownerName,
      role: 'ADMIN_INSTITUICAO',
      roles: ['ADMIN_INSTITUICAO'],
      institutionId: requestedId,
      institutionIds: [requestedId],
      ownedInstitutions: [requestedId],
      branchId: 'all',
      isSuperAdmin: false,
      emailVerified: true,
      estado: 'ativo',
      status: 'Ativo',
      preferences: { onboardingCompleted: true },
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const existingSlugs: string[] =
      indexSnap.exists && Array.isArray(indexSnap.data()?.slugs)
        ? indexSnap.data()!.slugs.filter((s: unknown): s is string => typeof s === 'string' && s !== '_index')
        : [];
    const nextSlugs = Array.from(new Set([...existingSlugs, slug]));

    const pubPayload = sanitizePublicInstitutionServerPayload(instPayload, slug, requestedId);

    tx.set(instRef, instPayload);
    tx.set(userRef, userPayload);
    tx.set(pubRef, pubPayload);
    tx.set(indexRef, { slugs: nextSlugs, updatedAt: nowIso });

    if (courseRef && sanitizedCourse) {
      tx.set(courseRef, {
        ...sanitizedCourse,
        id: courseId,
        institutionId: requestedId,
        createdAt: nowIso,
        updatedAt: nowIso
      });
    }

    const auditRef = db.collection('auditLogs').doc(`selfreg_${requestedId}_${uid}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: requestedId,
      action: 'SELF_SERVICE_INSTITUTION_REGISTERED',
      severity: 'info',
      actorUid: uid,
      actorEmail: callerEmail,
      actorRole: 'ADMIN_INSTITUICAO',
      targetEntity: 'institutions',
      targetId: requestedId,
      timestamp: nowIso
    });

    return {
      institution: instPayload,
      user: userPayload,
      slug
    };
  });

  await adminAuth.setCustomUserClaims(uid, {
    role: 'ADMIN_INSTITUICAO',
    roles: ['ADMIN_INSTITUICAO'],
    institutionId: result.institution.id,
    sigarVerified: true,
    superAdmin: false
  });

  return {
    ok: true,
    ...result
  };
});

// =============================================================================
// FASE 5A — Document Studio, Contratos, Assinaturas e Verificação Pública SIVEC
// =============================================================================

async function loadVerifiedPhase5AActor(
  request: { auth?: { uid: string; token?: Record<string, any> } | null },
  targetInstitutionId: string,
  requiredPermission?: string
) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sessão Firebase obrigatória.');
  }
  const uid = request.auth.uid;
  const email = String(request.auth.token?.email || '').trim().toLowerCase();
  const emailVerified = request.auth.token?.email_verified === true;

  const userSnap = await db.collection('users').doc(uid).get();
  const actorProfile = userSnap.exists ? (userSnap.data() as Record<string, any>) : null;

  const check = validateActorInstitutionAccess({
    actorProfile,
    actorUid: uid,
    actorEmail: email,
    emailVerified,
    targetInstitutionId,
    requiredPermission
  });

  if (!check.ok) {
    throw new HttpsError(check.error.code, check.error.message);
  }

  return {
    uid,
    email,
    ...check
  };
}

/**
 * 8. Criação, edição, fork institucional, arquivamento lógico e versionamento imutável
 * de modelos do Document Studio e de Contratos.
 */
export const createOrForkTemplateVersionCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  const kind = request.data?.kind === 'contract' ? 'contract' : 'studio';
  const modeRaw = String(request.data?.mode || 'version').trim();
  const mode = (['create', 'update', 'archive', 'fork', 'version'].includes(modeRaw)
    ? modeRaw
    : 'version') as 'create' | 'update' | 'archive' | 'fork' | 'version';
  const templateId = String(request.data?.templateId || '').trim();
  const incoming = (request.data?.payload && typeof request.data.payload === 'object')
    ? (request.data.payload as Record<string, any>)
    : {};

  const requiredPerm =
    kind === 'contract'
      ? 'contratos.template_manage'
      : mode === 'archive'
        ? 'studio.template_archive'
        : mode === 'create' || mode === 'fork'
          ? 'studio.template_create'
          : 'studio.template_edit';

  const actor = await loadVerifiedPhase5AActor(request, institutionId, requiredPerm);
  const collectionName = kind === 'contract' ? 'contractTemplates' : 'studioTemplates';
  const versionsCollection =
    kind === 'contract' ? 'contractTemplateVersions' : 'studioTemplateVersions';

  const nowIso = new Date().toISOString();
  const targetId =
    mode === 'create' || mode === 'fork'
      ? (isValidFirestoreId(request.data?.newTemplateId)
          ? String(request.data.newTemplateId)
          : `${kind === 'contract' ? 'ctpl' : 'stpl'}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`)
      : templateId;

  if (!isValidFirestoreId(targetId)) {
    throw new HttpsError('invalid-argument', 'Identificador do modelo inválido.');
  }
  if ((mode === 'update' || mode === 'archive' || mode === 'version' || mode === 'fork') && !isValidFirestoreId(templateId)) {
    throw new HttpsError('invalid-argument', 'Identificador do modelo de origem inválido.');
  }

  const result = await db.runTransaction(async (tx) => {
    const sourceRef =
      mode !== 'create' && templateId ? db.collection(collectionName).doc(templateId) : null;
    const targetRef = db.collection(collectionName).doc(targetId);

    const [sourceSnap, targetSnap] = await Promise.all([
      sourceRef ? tx.get(sourceRef) : Promise.resolve(null),
      mode === 'create' || mode === 'fork' ? tx.get(targetRef) : Promise.resolve(null)
    ]);

    if ((mode === 'create' || mode === 'fork') && targetSnap && targetSnap.exists) {
      throw new HttpsError(
        'already-exists',
        `Já existe um modelo registado com o identificador "${targetId}".`
      );
    }

    const existing = sourceSnap && sourceSnap.exists
      ? { id: sourceSnap.id, ...(sourceSnap.data() as Record<string, any>) }
      : null;

    const validation =
      kind === 'contract'
        ? validateContractTemplateMutation({
            mode,
            existing,
            incoming,
            actorInstitutionId: institutionId,
            isSuperAdmin: actor.isSuperAdmin
          })
        : validateStudioTemplateMutation({
            mode,
            existing,
            incoming,
            actorInstitutionId: institutionId,
            isSuperAdmin: actor.isSuperAdmin
          });

    if (!validation.ok) {
      throw new HttpsError(validation.error.code, validation.error.message);
    }

    const savedDoc: Record<string, any> = {
      ...validation.sanitized,
      id: targetId,
      updatedAt: nowIso,
      updatedByUid: actor.uid,
      ...(mode === 'create' || mode === 'fork'
        ? { createdAt: nowIso, createdByUid: actor.uid }
        : {
            createdAt: existing?.createdAt || nowIso,
            ...(existing?.createdByUid ? { createdByUid: existing.createdByUid } : {})
          }),
      ...(mode === 'archive'
        ? { isActive: false, archivedAt: nowIso, archivedByUid: actor.uid }
        : {})
    };

    tx.set(targetRef, savedDoc, { merge: mode !== 'create' && mode !== 'fork' });

    const versionId = `${targetId}_v_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const versionRef = db.collection(versionsCollection).doc(versionId);
    const versionPayload = {
      id: versionId,
      templateId: targetId,
      institutionId: savedDoc.institutionId,
      version: savedDoc.version,
      mode,
      snapshot: savedDoc,
      savedAt: nowIso,
      savedByUid: actor.uid,
      integrityHashSha256: computeIntegrityDigestSha256({
        templateId: targetId,
        institutionId: savedDoc.institutionId,
        version: savedDoc.version,
        mode,
        name: savedDoc.name,
        savedAt: nowIso
      })
    };
    tx.set(versionRef, versionPayload);

    const auditRef = db.collection('auditLogs').doc(`tplaud_${versionId}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId: savedDoc.institutionId,
      action: `${kind.toUpperCase()}_TEMPLATE_${mode.toUpperCase()}`,
      severity: mode === 'archive' ? 'warning' : 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: collectionName,
      targetId,
      versionId,
      timestamp: nowIso
    });

    return {
      templateId: targetId,
      versionId,
      version: savedDoc.version,
      institutionId: savedDoc.institutionId,
      isActive: savedDoc.isActive
    };
  });

  return { ok: true, ...result };
});

/**
 * 9. Emissão transaccional de documento oficial do Document Studio
 * com snapshot histórico imutável, SHA-256 e projecção pública SIVEC sem PII.
 */
export const issueStudioDocumentCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  const templateId = String(request.data?.templateId || '').trim();
  const studentId = String(request.data?.studentId || '').trim();
  const docNumber = String(request.data?.docNumber || '').trim();
  const resolvedVariables = (request.data?.resolvedVariables && typeof request.data.resolvedVariables === 'object')
    ? (request.data.resolvedVariables as Record<string, string>)
    : {};
  const requiredVariables = Array.isArray(request.data?.requiredVariables)
    ? request.data.requiredVariables.filter((k: unknown): k is string => typeof k === 'string').slice(0, 50)
    : [];
  const publishPublicVerification = request.data?.publishPublicVerification !== false;

  if (!isValidFirestoreId(templateId) || !isValidFirestoreId(studentId)) {
    throw new HttpsError('invalid-argument', 'Identificador de modelo ou aluno inválido.');
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId, 'studio.issue_document');
  const nowIso = new Date().toISOString();
  const docId = `idoc-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const rawCode = String(request.data?.verificationCode || `SIV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).trim();
  const verificationCode = isValidFirestoreId(rawCode) ? rawCode : `SIV-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

  const result = await db.runTransaction(async (tx) => {
    const templateRef = db.collection('studioTemplates').doc(templateId);
    const studentRef = db.collection('students').doc(studentId);
    const instRef = db.collection('institutions').doc(institutionId);
    const pubVerRef = publishPublicVerification
      ? db.collection('publicDocumentVerifications').doc(verificationCode)
      : null;

    const [templateSnap, studentSnap, instSnap, pubVerSnap] = await Promise.all([
      tx.get(templateRef),
      tx.get(studentRef),
      tx.get(instRef),
      pubVerRef ? tx.get(pubVerRef) : Promise.resolve(null)
    ]);

    if (pubVerSnap && pubVerSnap.exists) {
      throw new HttpsError(
        'already-exists',
        'O código de verificação informado já está em uso por outro documento.'
      );
    }

    const template = templateSnap.exists
      ? { id: templateSnap.id, ...(templateSnap.data() as Record<string, any>) }
      : null;
    const student = studentSnap.exists
      ? { id: studentSnap.id, ...(studentSnap.data() as Record<string, any>) }
      : null;
    const institutionName = instSnap.exists ? String(instSnap.data()?.name || '').trim() : '';

    const check = validateStudioDocumentIssuance({
      template,
      student,
      institutionId,
      actorUid: actor.uid,
      docNumber,
      resolvedVariables,
      requiredVariables,
      nowIso
    });

    if (!check.ok) {
      throw new HttpsError(check.error.code, check.error.message);
    }

    const issuedRef = db.collection('issuedDocuments').doc(docId);
    const issuedPayload: Record<string, any> = {
      id: docId,
      institutionId,
      templateId,
      templateVersion: String(template!.version || '1.0'),
      studentId,
      ...(student!.userId ? { studentUserId: String(student!.userId) } : {}),
      ...(student!.guardianUserId ? { guardianUserId: String(student!.guardianUserId) } : {}),
      docNumber,
      verificationCode,
      integrityHashSha256: check.integrityHashSha256,
      snapshot: check.snapshot,
      status: 'emitido',
      issuedAt: nowIso,
      issuedByUid: actor.uid
    };
    tx.set(issuedRef, issuedPayload);

    if (pubVerRef) {
      const projection = buildPublicVerificationProjection(
        {
          code: verificationCode,
          status: 'emitido',
          documentType: String(template!.category || 'Documento'),
          institutionName,
          courseName: String(resolvedVariables.curso || resolvedVariables.courseName || student!.course || ''),
          issuedDate: nowIso.slice(0, 10),
          templateVersion: String(template!.version || '1.0'),
          integrityHashSha256: check.integrityHashSha256
        },
        verificationCode
      );
      tx.set(pubVerRef, {
        ...projection,
        updatedAt: nowIso
      });
    }

    const auditRef = db.collection('auditLogs').doc(`idoc_aud_${docId}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: 'STUDIO_DOCUMENT_ISSUED',
      severity: 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: 'issuedDocuments',
      targetId: docId,
      verificationCode,
      integrityHashSha256: check.integrityHashSha256,
      timestamp: nowIso
    });

    return {
      issuedDocumentId: docId,
      verificationCode,
      integrityHashSha256: check.integrityHashSha256,
      issuedAt: nowIso
    };
  });

  return { ok: true, ...result };
});

/**
 * 10. Emissão transaccional de contrato institucional.
 * Bloqueia estritamente auto-assinatura automática tanto do aluno como do director.
 */
export const issueContractCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  const templateId = String(request.data?.templateId || '').trim();
  const studentId = String(request.data?.studentId || '').trim();

  if (!isValidFirestoreId(templateId) || !isValidFirestoreId(studentId)) {
    throw new HttpsError('invalid-argument', 'Identificador de modelo ou aluno inválido.');
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId, 'contratos.create');
  const nowIso = new Date().toISOString();
  const contractId = `ctr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const referenceNumber = String(
    request.data?.referenceNumber || `CTR-${new Date().getUTCFullYear()}-${crypto.randomInt(1000, 9999)}`
  ).trim();

  if (!referenceNumber || referenceNumber.length < 3 || referenceNumber.length > 100) {
    throw new HttpsError('invalid-argument', 'Número de referência do contrato inválido.');
  }

  const refLockId = sha256Hex(referenceNumber.toUpperCase()).slice(0, 40);

  const result = await db.runTransaction(async (tx) => {
    const templateRef = db.collection('contractTemplates').doc(templateId);
    const studentRef = db.collection('students').doc(studentId);
    const refLockRef = db
      .collection('institutions')
      .doc(institutionId)
      .collection('contractRefs')
      .doc(refLockId);

    const [templateSnap, studentSnap, refLockSnap] = await Promise.all([
      tx.get(templateRef),
      tx.get(studentRef),
      tx.get(refLockRef)
    ]);

    if (refLockSnap.exists) {
      throw new HttpsError(
        'already-exists',
        `Já existe um contrato emitido com a referência "${referenceNumber}" nesta instituição.`
      );
    }

    const template = templateSnap.exists
      ? { id: templateSnap.id, ...(templateSnap.data() as Record<string, any>) }
      : null;
    const student = studentSnap.exists
      ? { id: studentSnap.id, ...(studentSnap.data() as Record<string, any>) }
      : null;

    const check = validateContractIssuancePayload({
      template,
      student,
      institutionId,
      customVariables: request.data?.customVariables,
      inputFlags: request.data,
      referenceNumber,
      startDate: request.data?.startDate,
      endDate: request.data?.endDate,
      nowIso
    });

    if (!check.ok) {
      throw new HttpsError(check.error.code, check.error.message);
    }

    const contractRef = db.collection('contracts').doc(contractId);
    tx.set(refLockRef, {
      contractId,
      institutionId,
      referenceNumber,
      createdAt: nowIso
    });
    tx.set(contractRef, {
      id: contractId,
      ...check.contractData,
      issuedByUid: actor.uid,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    const auditRef = db.collection('auditLogs').doc(`ctraud_${contractId}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: 'CONTRACT_ISSUED',
      severity: 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: 'contracts',
      targetId: contractId,
      referenceNumber,
      integrityHashSha256: check.integrityHashSha256,
      timestamp: nowIso
    });

    return {
      contractId,
      referenceNumber,
      integrityHashSha256: check.integrityHashSha256,
      status: 'ativo'
    };
  });

  return { ok: true, ...result };
});

/**
 * 11. Assinatura autenticada e auditada de contrato (aluno/encarregado OU director).
 * Impede assinatura dupla, alteração após estado terminal e acesso entre instituições.
 */
export const signContractCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sessão autenticada obrigatória para assinar contrato.');
  }

  const institutionId = String(request.data?.institutionId || '').trim();
  const contractId = String(request.data?.contractId || '').trim();
  const party = request.data?.party === 'director' ? 'director' : request.data?.party === 'student' ? 'student' : null;
  const signatureDataUrl = typeof request.data?.signatureDataUrl === 'string' ? request.data.signatureDataUrl : undefined;
  const documentNumber = typeof request.data?.documentNumber === 'string' ? request.data.documentNumber.trim() : undefined;

  if (!isValidFirestoreId(contractId) || !party) {
    throw new HttpsError('invalid-argument', 'Contrato ou parte de assinatura inválida.');
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId);
  const hasDirectorSignPerm = actor.roles.some((r) =>
    hasServerRolePermission(r, 'contratos.sign_director', actor.explicitPermissions)
  );

  const nowIso = new Date().toISOString();

  const result = await db.runTransaction(async (tx) => {
    const contractRef = db.collection('contracts').doc(contractId);
    const contractSnap = await tx.get(contractRef);
    const contract = contractSnap.exists
      ? { id: contractSnap.id, ...(contractSnap.data() as Record<string, any>) }
      : null;

    const check = validateContractSignatureTransition({
      contract,
      party,
      actorUid: actor.uid,
      actorInstitutionId: institutionId,
      actorRole: actor.role,
      hasDirectorSignPerm,
      isSuperAdmin: actor.isSuperAdmin,
      signatureDataUrl,
      documentNumber
    });

    if (!check.ok) {
      throw new HttpsError(check.error.code, check.error.message);
    }

    const signatureHash = computeIntegrityDigestSha256({
      contractId,
      institutionId,
      party,
      signerUid: actor.uid,
      signedAt: nowIso,
      contractIntegrityHash: contract!.integrityHashSha256 || ''
    });

    const nextSignatures = {
      ...(contract!.signatures || {}),
      [party]: {
        signed: true,
        signedAt: nowIso,
        signedByUid: actor.uid,
        signedByRole: actor.role,
        ...(documentNumber ? { documentNumber } : {}),
        ...(signatureDataUrl ? { signatureDataUrl } : {}),
        signatureHash
      }
    };

    tx.update(contractRef, {
      signatures: nextSignatures,
      updatedAt: nowIso
    });

    const auditRef = db.collection('auditLogs').doc(`ctrsig_${contractId}_${party}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: party === 'director' ? 'CONTRACT_SIGNED_DIRECTOR' : 'CONTRACT_SIGNED_STUDENT',
      severity: 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: 'contracts',
      targetId: contractId,
      signatureHash,
      timestamp: nowIso
    });

    return { contractId, party, signedAt: nowIso, signatureHash };
  });

  return { ok: true, ...result };
});

/**
 * 12. Transição controlada de estado de contrato (encerrar / cancelar).
 * Estados terminais (cancelado / encerrado) são imutáveis e auditados.
 */
export const transitionContractStatusCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  const contractId = String(request.data?.contractId || '').trim();
  const nextStatus = String(request.data?.nextStatus || '').trim().toLowerCase();
  const reason = typeof request.data?.reason === 'string' ? request.data.reason.trim() : '';

  if (!isValidFirestoreId(contractId)) {
    throw new HttpsError('invalid-argument', 'Identificador do contrato inválido.');
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId);
  const hasEditPerm = actor.isSuperAdmin || actor.roles.some((r) => hasServerRolePermission(r, 'contratos.edit', actor.explicitPermissions));
  const hasRenewPerm = actor.isSuperAdmin || actor.roles.some((r) => hasServerRolePermission(r, 'contratos.renew', actor.explicitPermissions));
  const hasCancelPerm = actor.isSuperAdmin || actor.roles.some((r) => hasServerRolePermission(r, 'contratos.cancel', actor.explicitPermissions));

  const nowIso = new Date().toISOString();

  const result = await db.runTransaction(async (tx) => {
    const contractRef = db.collection('contracts').doc(contractId);
    const contractSnap = await tx.get(contractRef);
    if (!contractSnap.exists) {
      throw new HttpsError('not-found', 'Contrato não encontrado.');
    }
    const contract = contractSnap.data() || {};
    if (!actor.isSuperAdmin && contract.institutionId !== institutionId) {
      throw new HttpsError('permission-denied', 'Contrato pertence a outra instituição.');
    }

    const check = validateContractStatusTransition({
      currentStatus: String(contract.status || 'ativo'),
      nextStatus,
      hasEditPerm,
      hasRenewPerm,
      hasCancelPerm,
      reason
    });
    if (!check.ok) {
      throw new HttpsError(check.error.code, check.error.message);
    }

    // Todas as leituras (tx.get) devem ocorrer ANTES de qualquer escrita (tx.update / tx.set).
    const verRef =
      nextStatus === 'cancelado' &&
      typeof contract.verificationCode === 'string' &&
      isValidFirestoreId(contract.verificationCode)
        ? db.collection('publicDocumentVerifications').doc(contract.verificationCode)
        : null;
    const verSnap = verRef ? await tx.get(verRef) : null;

    tx.update(contractRef, {
      status: nextStatus,
      ...(nextStatus === 'cancelado'
        ? { cancelledAt: nowIso, cancelledByUid: actor.uid, cancellationReason: reason }
        : {}),
      ...(nextStatus === 'encerrado'
        ? { closedAt: nowIso, closedByUid: actor.uid, ...(reason ? { closeReason: reason } : {}) }
        : {}),
      updatedAt: nowIso
    });

    if (verRef && verSnap && verSnap.exists) {
      tx.update(verRef, {
        valid: false,
        status: 'revoked',
        revokedAt: nowIso,
        updatedAt: nowIso
      });
    }

    const auditRef = db.collection('auditLogs').doc(`ctrst_${contractId}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: `CONTRACT_STATUS_${nextStatus.toUpperCase()}`,
      severity: nextStatus === 'cancelado' ? 'warning' : 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: 'contracts',
      targetId: contractId,
      previousStatus: String(contract.status || 'ativo'),
      nextStatus,
      ...(reason ? { reason } : {}),
      timestamp: nowIso
    });

    return { contractId, status: nextStatus, updatedAt: nowIso };
  });

  return { ok: true, ...result };
});

/**
 * 13. Renovação transaccional de contrato preservando o registo anterior
 * e gerando novo contrato sem assinaturas pré-preenchidas.
 */
export const renewContractCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  const previousContractId = String(request.data?.contractId || '').trim();
  const newEndDate = String(request.data?.newEndDate || '').trim();
  const newStartDate = String(request.data?.newStartDate || '').trim();

  if (!isValidFirestoreId(previousContractId)) {
    throw new HttpsError('invalid-argument', 'Contrato de origem inválido.');
  }

  const datesCheck = validateContractRenewalDates({ startDate: newStartDate, endDate: newEndDate });
  if (!datesCheck.ok) {
    throw new HttpsError(datesCheck.error.code, datesCheck.error.message);
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId, 'contratos.renew');
  const nowIso = new Date().toISOString();
  const newContractId = `ctr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;

  const result = await db.runTransaction(async (tx) => {
    const prevRef = db.collection('contracts').doc(previousContractId);
    const prevSnap = await tx.get(prevRef);
    if (!prevSnap.exists) {
      throw new HttpsError('not-found', 'Contrato original não encontrado.');
    }
    const prev = prevSnap.data() || {};
    if (!actor.isSuperAdmin && prev.institutionId !== institutionId) {
      throw new HttpsError('permission-denied', 'Contrato original pertence a outra instituição.');
    }

    const statusCheck = validateContractStatusTransition({
      currentStatus: String(prev.status || 'ativo'),
      nextStatus: 'renovado',
      hasEditPerm: true,
      hasRenewPerm: true,
      hasCancelPerm: false
    });
    if (!statusCheck.ok) {
      throw new HttpsError(statusCheck.error.code, statusCheck.error.message);
    }

    const newReferenceNumber = `${String(prev.referenceNumber || previousContractId)}-R${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const newBasePayload = {
      institutionId,
      templateId: String(prev.templateId || ''),
      templateVersion: String(prev.templateVersion || '1.0'),
      templateTitle: String(prev.templateTitle || 'Contrato Renovado'),
      studentId: String(prev.studentId || ''),
      ...(prev.studentUserId ? { studentUserId: String(prev.studentUserId) } : {}),
      ...(prev.guardianUserId ? { guardianUserId: String(prev.guardianUserId) } : {}),
      referenceNumber: newReferenceNumber,
      resolvedVariables: prev.resolvedVariables || {},
      contentSnapshot: String(prev.contentSnapshot || ''),
      startDate: newStartDate || nowIso.slice(0, 10),
      endDate: newEndDate || '',
      status: 'ativo',
      renewedFromContractId: previousContractId,
      signatures: {
        student: { signed: false },
        director: { signed: false }
      },
      issuedAt: nowIso
    };
    const integrityHashSha256 = computeIntegrityDigestSha256(newBasePayload);

    tx.update(prevRef, {
      status: 'renovado',
      renewedToContractId: newContractId,
      renewedAt: nowIso,
      renewedByUid: actor.uid,
      updatedAt: nowIso
    });

    tx.set(db.collection('contracts').doc(newContractId), {
      id: newContractId,
      ...newBasePayload,
      integrityHashSha256,
      issuedByUid: actor.uid,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    const auditRef = db.collection('auditLogs').doc(`ctrren_${newContractId}`);
    tx.set(auditRef, {
      id: auditRef.id,
      institutionId,
      action: 'CONTRACT_RENEWED',
      severity: 'info',
      actorUid: actor.uid,
      actorRole: actor.role,
      targetEntity: 'contracts',
      targetId: newContractId,
      previousContractId,
      integrityHashSha256,
      timestamp: nowIso
    });

    return {
      previousContractId,
      newContractId,
      newReferenceNumber,
      integrityHashSha256
    };
  });

  return { ok: true, ...result };
});

/**
 * 14. Verificação pública SIVEC / Document Studio estritamente SEM PII.
 * Compatível com publicDocumentVerifications, sivecCertificates e certificates legados.
 */
export const verifyPublicDocumentCallable = onCall(async (request) => {
  const code = String(request.data?.code || request.data?.sivecCode || '').trim();
  const channel = String(request.data?.channel || 'web_qr').trim().slice(0, 40);

  if (!isValidFirestoreId(code)) {
    throw new HttpsError('invalid-argument', 'Código de verificação inválido.');
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // Rate limiting composto em janela deslizante (60 consultas / 15 min por IP confiável ou UID)
  const trustedIp = extractTrustedClientIp(request.rawRequest);
  const verifyRateBuckets = buildCompositeRateLimitKeys({
    prefix: 'ver',
    actorUid: request.auth?.uid,
    trustedIp,
    ipMax: 60,
    windowMs: 15 * 60 * 1000
  });
  const verifyRateRefs = verifyRateBuckets.map((b) => db.collection('_rateLimits').doc(b.docId));

  await db.runTransaction(async (tx) => {
    const rateSnaps = await Promise.all(verifyRateRefs.map((ref) => tx.get(ref)));
    const rateUpdates: Array<{ ref: FirebaseFirestore.DocumentReference; timestamps: number[] }> = [];
    for (let i = 0; i < verifyRateBuckets.length; i++) {
      const bucket = verifyRateBuckets[i];
      const rateSnap = rateSnaps[i];
      const existingTimestamps = rateSnap.exists && Array.isArray(rateSnap.data()?.timestamps)
        ? (rateSnap.data()!.timestamps as number[])
        : [];
      const rateCheck = evaluateRateLimitWindow(existingTimestamps, nowMs, bucket.windowMs, bucket.maxAttempts);
      if (!rateCheck.allowed) {
        throw new HttpsError(
          'resource-exhausted',
          'Demasiadas tentativas de verificação em pouco tempo. Aguarde alguns minutos.'
        );
      }
      rateUpdates.push({ ref: verifyRateRefs[i], timestamps: rateCheck.nextTimestamps });
    }
    for (const ru of rateUpdates) {
      tx.set(ru.ref, { timestamps: ru.timestamps, updatedAt: nowIso }, { merge: true });
    }
  });

  const pubSnap = await db.collection('publicDocumentVerifications').doc(code).get();
  let rawRecord: Record<string, any> | null = pubSnap.exists ? (pubSnap.data() as Record<string, any>) : null;

  if (!rawRecord) {
    const sivecSnap = await db.collection('sivecCertificates').doc(code).get();
    if (sivecSnap.exists) {
      rawRecord = sivecSnap.data() as Record<string, any>;
    }
  }

  if (!rawRecord) {
    const legacyCertSnap = await db.collection('certificates').doc(code).get();
    if (legacyCertSnap.exists) {
      rawRecord = legacyCertSnap.data() as Record<string, any>;
    }
  }

  const projection = buildPublicVerificationProjection(rawRecord, code);

  // Evita amplificação de escritas para códigos inexistentes (not_found).
  if (rawRecord && projection.status !== 'not_found') {
    const verId = `ver-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    await db.collection('sivecVerifications').doc(verId).set({
      sivecCode: code,
      ...(typeof rawRecord.institutionId === 'string'
        ? { institutionId: rawRecord.institutionId.slice(0, 128) }
        : {}),
      result: projection.status,
      channel,
      verifiedAt: nowIso
    });
  }

  // Não expõe `source` nem nomes internos de colecções Firestore.
  return projection;
});

/**
 * 15. Inventário e pré-visualização ESTRITAMENTE READ-ONLY de projecções públicas sem PII
 * para certificados antigos. NUNCA escreve, migra, apaga ou revoga tokens nesta fase.
 */
export const prepareLegacySivecPublicProjectionsCallable = onCall(async (request) => {
  const institutionId = String(request.data?.institutionId || '').trim();
  if (!isValidFirestoreId(institutionId)) {
    throw new HttpsError('invalid-argument', 'Identificador institucional inválido.');
  }
  const actor = await loadVerifiedPhase5AActor(request, institutionId);
  const canInspect = actor.isSuperAdmin || actor.roles.includes('ADMIN_INSTITUICAO') || actor.roles.includes('DIRETOR');
  if (!canInspect) {
    throw new HttpsError(
      'permission-denied',
      'Apenas SUPER_ADMIN, ADMIN_INSTITUICAO ou DIRETOR podem consultar o inventário SIVEC.'
    );
  }

  const limitCountRaw = Number(request.data?.limit);
  const limitCount = Number.isFinite(limitCountRaw) && limitCountRaw > 0 ? Math.min(Math.floor(limitCountRaw), 100) : 25;
  const nowIso = new Date().toISOString();

  const [certsSnap, sivecSnap] = await Promise.all([
    db.collection('certificates').where('institutionId', '==', institutionId).limit(limitCount).get(),
    db.collection('sivecCertificates').where('institutionId', '==', institutionId).limit(limitCount).get()
  ]);

  const seenCodes = new Set<string>();
  const preview: Array<Record<string, any>> = [];
  let alreadyProjected = 0;
  let missingProjection = 0;

  for (const docSnap of [...sivecSnap.docs, ...certsSnap.docs]) {
    const data = docSnap.data() || {};
    const code = String(data.verificationCode || data.sivecCode || data.code || docSnap.id).trim();
    if (!isValidFirestoreId(code) || seenCodes.has(code)) continue;
    seenCodes.add(code);

    const existingPub = await db.collection('publicDocumentVerifications').doc(code).get();
    if (existingPub.exists) {
      alreadyProjected += 1;
      continue;
    }
    missingProjection += 1;
    preview.push(buildLegacyPublicVerificationDoc(data, code, nowIso));
  }

  return {
    ok: true,
    readOnly: true,
    writesPerformed: 0,
    institutionId,
    inspectedCertificates: seenCodes.size,
    alreadyProjected,
    missingProjection,
    previewSample: preview.slice(0, 20),
    note: 'Modo estritamente read-only. Nenhuma projecção foi gravada, nenhum token foi revogado e nenhuma migração foi executada.'
  };
});

/**
 * 16. Emissão de URL temporário assinado para download autorizado de PDFs de certificados no Storage.
 * - Exige sessão autenticada, utilizador activo e pertença à instituição (staff ou titular).
 * - Não revoga tokens antigos nem altera ou elimina ficheiros PDF.
 */
export const getAuthorizedCertificateDownloadUrlCallable = onCall(async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Sessão autenticada obrigatória para descarregar o certificado.');
  }

  const institutionId = String(request.data?.institutionId || '').trim();
  const certId = String(request.data?.certId || '').trim();
  const fileName = String(request.data?.fileName || '').trim();

  if (!isValidFirestoreId(institutionId) || !isValidFirestoreId(certId)) {
    throw new HttpsError('invalid-argument', 'Identificador de instituição ou certificado inválido.');
  }
  if (!fileName || fileName.length > 180 || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
    throw new HttpsError('invalid-argument', 'Nome de ficheiro PDF inválido.');
  }
  if (!/\.pdf$/i.test(fileName)) {
    throw new HttpsError('invalid-argument', 'Apenas ficheiros PDF são permitidos neste endpoint.');
  }

  const actor = await loadVerifiedPhase5AActor(request, institutionId);
  const staffRoles = new Set(['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'COORDENADOR', 'CEO', 'SECRETARIA', 'FINANCEIRO', 'PROFESSOR', 'FORMADOR', 'DOCENTE', 'PORTEIRO']);
  const isStaffActor = actor.isSuperAdmin || actor.roles.some((r) => staffRoles.has(r));

  let certSnap = await db.collection('certificates').doc(certId).get();
  if (!certSnap.exists) {
    certSnap = await db.collection('sivecCertificates').doc(certId).get();
  }
  if (!certSnap.exists) {
    throw new HttpsError('not-found', 'Certificado não encontrado.');
  }
  const cert = certSnap.data() || {};
  if (!actor.isSuperAdmin && cert.institutionId !== institutionId) {
    throw new HttpsError('permission-denied', 'Certificado pertence a outra instituição.');
  }
  const isOwner =
    cert.studentUserId === actor.uid ||
    cert.guardianUserId === actor.uid;
  if (!isStaffActor && !isOwner) {
    throw new HttpsError('permission-denied', 'Sem permissão para aceder ao PDF deste certificado.');
  }

  const storagePath = `institutions/${institutionId}/certificates/${certId}/${fileName}`;
  const fileRef = adminStorage.bucket().file(storagePath);
  const [exists] = await fileRef.exists();
  if (!exists) {
    throw new HttpsError('not-found', 'Ficheiro PDF do certificado não localizado no Storage.');
  }

  const expiresAtMs = Date.now() + 5 * 60 * 1000;
  const [signedUrl] = await fileRef.getSignedUrl({
    action: 'read',
    expires: expiresAtMs
  });

  return {
    ok: true,
    signedUrl,
    expiresAt: new Date(expiresAtMs).toISOString(),
    ttlSeconds: 300
  };
});
