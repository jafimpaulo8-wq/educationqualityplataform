import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCompositeRateLimitKeys,
  buildLegacyPublicVerificationDoc,
  buildPublicVerificationProjection,
  computeIntegrityDigestSha256,
  detectMagicBytesMimeType,
  evaluatePrivateInviteForApplication,
  evaluateRateLimitWindow,
  extractTrustedClientIp,
  hasServerRolePermission,
  normalizeRoleUpper,
  parseFirestoreTimestampMs,
  RESERVED_INSTITUTION_IDS,
  sanitizeSelfServiceInitialCourse,
  sanitizeSelfServiceInstitutionInput,
  TERMINAL_CONTRACT_STATUSES,
  validateActorInstitutionAccess,
  validateContractIssuancePayload,
  validateContractRenewalDates,
  validateContractSignatureTransition,
  validateContractStatusTransition,
  validateContractTemplateMutation,
  validateCourseApplicationServerPayload,
  validateServerAttachment,
  validateStudioDocumentIssuance,
  validateStudioTemplateMutation
} from '../../firebase/functions/src/validation.ts';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

console.log('=== Fase 5A — Testes Unitários de Validação Server-Side ===');

// 1. Sincronização de regras e ausência de funções duplicadas
runTest('firestore.rules e firebase/firestore.rules são idênticos byte-a-byte', () => {
  const rootRules = fs.readFileSync(path.resolve('firestore.rules'));
  const mirrorRules = fs.readFileSync(path.resolve('firebase/firestore.rules'));
  assert.equal(Buffer.compare(rootRules, mirrorRules), 0, 'Os dois ficheiros firestore.rules divergem!');
});

runTest('firebase/functions/index.ts preserva as 8 originais + 7 Fase 5A + 2 Fase 5A.3 sem duplicações (17 total)', () => {
  const src = fs.readFileSync(path.resolve('firebase/functions/index.ts'), 'utf8');
  const exportMatches = Array.from(src.matchAll(/^export\s+const\s+([a-zA-Z0-9_]+)\s*=/gm)).map((m) => m[1]);
  const uniqueExports = new Set(exportMatches);
  assert.equal(exportMatches.length, uniqueExports.size, 'Existem nomes de Cloud Functions duplicados!');

  const requiredOriginal = [
    'validateAndConsumeUserInvitation',
    'submitPublicJobApplicationCallable',
    'onJobApplicationCreated',
    'publishPublicInstitutionCallable',
    'unpublishPublicInstitutionCallable',
    'submitPublicCourseApplicationCallable',
    'confirmEnrollmentVacancyCallable',
    'registerSelfServiceInstitutionCallable'
  ];
  const requiredNew = [
    'createOrForkTemplateVersionCallable',
    'issueStudioDocumentCallable',
    'issueContractCallable',
    'signContractCallable',
    'transitionContractStatusCallable',
    'renewContractCallable',
    'verifyPublicDocumentCallable'
  ];
  const requiredPhase5A3 = [
    'prepareLegacySivecPublicProjectionsCallable',
    'getAuthorizedCertificateDownloadUrlCallable'
  ];

  for (const fnName of [...requiredOriginal, ...requiredNew, ...requiredPhase5A3]) {
    assert.ok(uniqueExports.has(fnName), `Cloud Function ausente: ${fnName}`);
  }
  assert.equal(uniqueExports.size, 17, `Esperadas 17 Cloud Functions, encontradas ${uniqueExports.size}`);
});

// 2. RBAC & Isolamento Multi-Tenant
runTest('ADMIN_INSTITUICAO de inst-a é bloqueado ao tentar aceder inst-b', () => {
  const res = validateActorInstitutionAccess({
    actorProfile: {
      institutionId: 'inst-a',
      institutionIds: ['inst-a'],
      role: 'ADMIN_INSTITUICAO',
      estado: 'ativo'
    },
    actorUid: 'uid-admin-a',
    actorEmail: 'admin@insta.mz',
    emailVerified: true,
    targetInstitutionId: 'inst-b',
    requiredPermission: 'studio.template_edit'
  });
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.code, 'permission-denied');
});

runTest('Conta suspensa/inactiva é bloqueada mesmo dentro da própria instituição', () => {
  const res = validateActorInstitutionAccess({
    actorProfile: {
      institutionId: 'inst-a',
      role: 'ADMIN_INSTITUICAO',
      estado: 'suspenso'
    },
    actorUid: 'uid-susp',
    actorEmail: 'susp@insta.mz',
    emailVerified: true,
    targetInstitutionId: 'inst-a',
    requiredPermission: 'studio.issue_document'
  });
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.code, 'permission-denied');
});

runTest('Perfil SUPER_ADMIN não verificado via campo no documento é neutralizado', () => {
  const res = validateActorInstitutionAccess({
    actorProfile: {
      institutionId: 'inst-a',
      role: 'SUPER_ADMIN',
      estado: 'ativo'
    },
    actorUid: 'uid-fake-super',
    actorEmail: 'attacker@evil.mz',
    emailVerified: true,
    targetInstitutionId: 'inst-b'
  });
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.code, 'permission-denied');
});

runTest('SUPER_ADMIN canónico verificado tem acesso global', () => {
  const res = validateActorInstitutionAccess({
    actorProfile: null,
    actorUid: '2dRLWqnY1zf1MlR9rZYhAKPvGbV2',
    actorEmail: 'moztechwavenacala8@gmail.com',
    emailVerified: true,
    targetInstitutionId: 'inst-b',
    requiredPermission: 'studio.template_archive'
  });
  assert.equal(res.ok, true);
  if (res.ok) assert.equal(res.isSuperAdmin, true);
});

runTest('SECRETARIA não pode arquivar modelos sem permissão explícita e nunca pode ganhar contratos.sign_student', () => {
  assert.equal(hasServerRolePermission('SECRETARIA', 'studio.issue_document'), true);
  assert.equal(hasServerRolePermission('SECRETARIA', 'studio.template_archive'), false);
  assert.equal(hasServerRolePermission('SECRETARIA', 'studio.template_archive', ['studio.template_archive']), true);
  assert.equal(hasServerRolePermission('SECRETARIA', 'contratos.sign_student', ['contratos.sign_student']), false);
  assert.equal(hasServerRolePermission('ADMIN_INSTITUICAO', 'contratos.sign_student', ['contratos.sign_student']), false);
});

// 3. Modelos Globais e Isolamento de Templates
runTest('Admin institucional NÃO pode editar nem arquivar modelo global do Document Studio', () => {
  const globalTpl = {
    id: 'tpl-global-cert',
    name: 'Certificado Oficial SIGAR',
    category: 'Certificado',
    format: 'A4_Horizontal',
    version: '1.0',
    isSystemDefault: true,
    origin: 'system',
    isActive: true
  };
  const editAttempt = validateStudioTemplateMutation({
    mode: 'update',
    existing: globalTpl,
    incoming: { name: 'Alterado Indevidamente' },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(editAttempt.ok, false);

  const archiveAttempt = validateStudioTemplateMutation({
    mode: 'archive',
    existing: globalTpl,
    incoming: {},
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(archiveAttempt.ok, false);
});

runTest('Fork institucional de modelo global cria cópia isolada com isSystemDefault=false', () => {
  const globalTpl = {
    id: 'tpl-global-cert',
    name: 'Certificado Oficial SIGAR',
    category: 'Certificado',
    format: 'A4_Horizontal',
    version: '1.0',
    isSystemDefault: true,
    origin: 'system',
    isActive: true
  };
  const spoofedFork = validateStudioTemplateMutation({
    mode: 'fork',
    existing: globalTpl,
    incoming: { name: 'Certificado Inst A', isSystemDefault: true },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(spoofedFork.ok, false);
  if (!spoofedFork.ok) assert.equal(spoofedFork.error.code, 'permission-denied');

  const fork = validateStudioTemplateMutation({
    mode: 'fork',
    existing: globalTpl,
    incoming: { name: 'Certificado Inst A' },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(fork.ok, true);
  if (fork.ok) {
    assert.equal(fork.sanitized.institutionId, 'inst-a');
    assert.equal(fork.sanitized.isSystemDefault, false);
    assert.equal(fork.sanitized.origin, 'institution_fork');
    assert.equal(fork.sanitized.sourceTemplateId, 'tpl-global-cert');
  }
});

runTest('Admin de inst-a NÃO pode editar ou duplicar modelo privado de contrato de inst-b', () => {
  const privContractTpl = {
    id: 'ctpl-inst-b',
    institutionId: 'inst-b',
    name: 'Contrato Privado B',
    title: 'Contrato Educacional B',
    content: 'Cláusula primeira de exemplo válido para teste.',
    version: '1.0',
    isDefault: false,
    isActive: true
  };
  const updateRes = validateContractTemplateMutation({
    mode: 'update',
    existing: privContractTpl,
    incoming: { name: 'Sequestro' },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(updateRes.ok, false);

  const forkRes = validateContractTemplateMutation({
    mode: 'fork',
    existing: privContractTpl,
    incoming: { name: 'Cópia Ilegal' },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(forkRes.ok, false);
});

// 4. Emissão Imutável + SHA-256
runTest('Emissão no Document Studio congela snapshot determinístico e calcula SHA-256 de 64 chars hex', () => {
  const template = {
    id: 'tpl-inst-a',
    institutionId: 'inst-a',
    name: 'Declaração Matrícula',
    category: 'Declaração',
    format: 'A4_Vertical',
    version: '2.1',
    isActive: true
  };
  const student = { id: 'stu-1', institutionId: 'inst-a' };
  const issued = validateStudioDocumentIssuance({
    template,
    student,
    institutionId: 'inst-a',
    actorUid: 'uid-sec-a',
    docNumber: 'DEC-2026-0001',
    resolvedVariables: { nome_aluno: 'João Silva', curso: 'Informática' },
    requiredVariables: ['nome_aluno', 'curso'],
    nowIso: '2026-12-24T10:00:00.000Z'
  });
  assert.equal(issued.ok, true);
  if (issued.ok) {
    assert.match(issued.integrityHashSha256, /^[a-f0-9]{64}$/);
    assert.equal(issued.integrityHashSha256, computeIntegrityDigestSha256(issued.snapshot));
    assert.equal(issued.snapshot.templateVersion, '2.1');
  }
});

runTest('Emissão no Document Studio rejeita aluno de outra instituição e variável obrigatória vazia', () => {
  const template = {
    id: 'tpl-inst-a',
    institutionId: 'inst-a',
    name: 'Certificado',
    category: 'Certificado',
    format: 'A4_Horizontal',
    version: '1.0',
    isActive: true
  };
  const crossStudent = validateStudioDocumentIssuance({
    template,
    student: { id: 'stu-b', institutionId: 'inst-b' },
    institutionId: 'inst-a',
    actorUid: 'uid-sec-a',
    docNumber: 'CERT-2026-0002',
    resolvedVariables: { nome_aluno: 'Maria' }
  });
  assert.equal(crossStudent.ok, false);

  const missingVar = validateStudioDocumentIssuance({
    template,
    student: { id: 'stu-a', institutionId: 'inst-a' },
    institutionId: 'inst-a',
    actorUid: 'uid-sec-a',
    docNumber: 'CERT-2026-0003',
    resolvedVariables: { nome_aluno: '  ' },
    requiredVariables: ['nome_aluno']
  });
  assert.equal(missingVar.ok, false);
});

// 5. Anti-auto-assinatura de ALUNO e DIRECTOR na emissão de contratos
runTest('Emissão de contrato bloqueia autoSignStudent=true E autoSignDirector=true', () => {
  const template = {
    id: 'ctpl-a',
    institutionId: 'inst-a',
    name: 'Contrato Formação',
    title: 'Contrato de Formação Profissional',
    content: 'Entre as partes aqui identificadas celebra-se o presente contrato.',
    version: '1.0',
    isActive: true
  };
  const student = { id: 'stu-a', institutionId: 'inst-a', userId: 'uid-stu-a' };

  const blockStudent = validateContractIssuancePayload({
    template,
    student,
    institutionId: 'inst-a',
    inputFlags: { autoSignStudent: true }
  });
  assert.equal(blockStudent.ok, false);
  if (!blockStudent.ok) assert.equal(blockStudent.error.code, 'permission-denied');

  const blockDirector = validateContractIssuancePayload({
    template,
    student,
    institutionId: 'inst-a',
    inputFlags: { autoSignDirector: true }
  });
  assert.equal(blockDirector.ok, false);
  if (!blockDirector.ok) assert.equal(blockDirector.error.code, 'permission-denied');

  const blockPreSigned = validateContractIssuancePayload({
    template,
    student,
    institutionId: 'inst-a',
    inputFlags: { signatures: { director: { signed: true }, student: { signed: false } } }
  });
  assert.equal(blockPreSigned.ok, false);

  const validIssue = validateContractIssuancePayload({
    template,
    student,
    institutionId: 'inst-a',
    referenceNumber: 'CTR-2026-1001',
    nowIso: '2026-12-24T10:00:00.000Z'
  });
  assert.equal(validIssue.ok, true);
  if (validIssue.ok) {
    assert.equal(validIssue.contractData.status, 'ativo');
    assert.equal(validIssue.contractData.signatures.student.signed, false);
    assert.equal(validIssue.contractData.signatures.director.signed, false);
    assert.match(validIssue.integrityHashSha256, /^[a-f0-9]{64}$/);
  }
});

// 6. Assinaturas e Máquina de Estados de Contratos
runTest('Assinatura bloqueia assinatura dupla, estado terminal, cross-tenant e falta de permissão', () => {
  const baseContract = {
    id: 'ctr-1',
    institutionId: 'inst-a',
    studentUserId: 'uid-stu-a',
    status: 'ativo',
    signatures: {
      student: { signed: true },
      director: { signed: false }
    }
  };

  // Double sign blocked
  const doubleSign = validateContractSignatureTransition({
    contract: baseContract,
    party: 'student',
    actorUid: 'uid-stu-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'ALUNO',
    hasDirectorSignPerm: false
  });
  assert.equal(doubleSign.ok, false);

  // Director without permission blocked
  const noDirPerm = validateContractSignatureTransition({
    contract: baseContract,
    party: 'director',
    actorUid: 'uid-sec-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'SECRETARIA',
    hasDirectorSignPerm: false
  });
  assert.equal(noDirPerm.ok, false);

  // Terminal state blocked
  const terminal = validateContractSignatureTransition({
    contract: { ...baseContract, status: 'cancelado' },
    party: 'director',
    actorUid: 'uid-dir-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'DIRETOR',
    hasDirectorSignPerm: true
  });
  assert.equal(terminal.ok, false);

  // Cross-tenant blocked
  const cross = validateContractSignatureTransition({
    contract: baseContract,
    party: 'director',
    actorUid: 'uid-dir-b',
    actorInstitutionId: 'inst-b',
    actorRole: 'DIRETOR',
    hasDirectorSignPerm: true
  });
  assert.equal(cross.ok, false);

  // Valid director signature
  const validDir = validateContractSignatureTransition({
    contract: baseContract,
    party: 'director',
    actorUid: 'uid-dir-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'DIRETOR',
    hasDirectorSignPerm: true,
    signatureDataUrl: 'data:image/png;base64,iVBORw0KGgo='
  });
  assert.equal(validDir.ok, true);
});

runTest('Máquina de estados de contratos bloqueia saída de estados terminais e exige justificação no cancelamento', () => {
  assert.equal(
    validateContractStatusTransition({
      currentStatus: 'cancelado',
      nextStatus: 'ativo',
      hasEditPerm: true,
      hasRenewPerm: true,
      hasCancelPerm: true
    }).ok,
    false
  );
  assert.equal(
    validateContractStatusTransition({
      currentStatus: 'ativo',
      nextStatus: 'cancelado',
      hasEditPerm: true,
      hasRenewPerm: true,
      hasCancelPerm: true,
      reason: 'ok'
    }).ok,
    false
  );
  assert.equal(
    validateContractStatusTransition({
      currentStatus: 'ativo',
      nextStatus: 'cancelado',
      hasEditPerm: true,
      hasRenewPerm: true,
      hasCancelPerm: true,
      reason: 'Cancelamento solicitado formalmente pela família.'
    }).ok,
    true
  );
  assert.equal(
    validateContractStatusTransition({
      currentStatus: 'ativo',
      nextStatus: 'renovado',
      hasEditPerm: true,
      hasRenewPerm: false,
      hasCancelPerm: false
    }).ok,
    false
  );
});

// 7. Projeção Pública SIVEC Sem PII & Compatibilidade Legada
runTest('buildPublicVerificationProjection remove estritamente toda PII e preserva compatibilidade SIVEC', () => {
  const validHash = 'a'.repeat(64);
  const fullRecordWithPii = {
    code: 'SIV-2026-XYZ123',
    status: 'emitido',
    documentType: 'Certificado',
    institutionName: 'Instituto Técnico MozTech',
    courseName: 'Electricidade Industrial',
    issuedAt: '2026-12-20T14:30:00.000Z',
    templateVersion: '1.2',
    integrityHashSha256: validHash,
    // PII sensível que NUNCA pode ser exposta:
    fullName: 'Carlos Alberto Macamo',
    studentName: 'Carlos Alberto Macamo',
    studentId: 'stu-secret-999',
    email: 'carlos@exemplo.mz',
    phone: '+258841234567',
    documentNumber: '030101234567B',
    bi: '030101234567B',
    address: 'Rua Principal 45, Nacala',
    birthDate: '1999-05-12',
    photoUrl: 'https://private.example/photo.jpg',
    signatureDataUrl: 'data:image/png;base64,AAAA',
    pdfUrl: 'https://private.example/cert.pdf'
  };

  const proj = buildPublicVerificationProjection(fullRecordWithPii);
  assert.equal(proj.valid, true);
  assert.equal(proj.status, 'valid');
  assert.equal(proj.institutionName, 'Instituto Técnico MozTech');
  assert.equal(proj.courseName, 'Electricidade Industrial');
  assert.equal(proj.issuedDate, '2026-12-20');
  assert.equal(proj.integrityHashSha256, validHash);

  const forbiddenKeys = [
    'fullName',
    'studentName',
    'studentId',
    'email',
    'phone',
    'documentNumber',
    'bi',
    'address',
    'birthDate',
    'photoUrl',
    'signatureDataUrl',
    'pdfUrl'
  ];
  for (const k of forbiddenKeys) {
    assert.equal(k in proj, false, `PII vazada na projecção pública: ${k}`);
  }

  // Certificado revogado
  const revokedProj = buildPublicVerificationProjection({
    ...fullRecordWithPii,
    status: 'revogado',
    revokedAt: '2026-12-22T09:00:00.000Z'
  });
  assert.equal(revokedProj.valid, false);
  assert.equal(revokedProj.status, 'revoked');
  assert.equal(revokedProj.revokedAt, '2026-12-22T09:00:00.000Z');

  // Código inexistente
  const missingProj = buildPublicVerificationProjection(null, 'SIV-NAO-EXISTE');
  assert.equal(missingProj.valid, false);
  assert.equal(missingProj.status, 'not_found');
  assert.equal(missingProj.code, 'SIV-NAO-EXISTE');
});

// 8. Fase 5A.1 (P0) & Fase 5A.2 (P1) — Testes de Endurecimento Adicional
runTest('SUPER_ADMIN e ADMIN_INSTITUICAO NÃO podem assinar em nome do aluno (party=student)', () => {
  const contract = {
    id: 'ctr-stu-sig',
    institutionId: 'inst-a',
    studentUserId: 'uid-real-student',
    status: 'ativo',
    signatures: { student: { signed: false }, director: { signed: false } }
  };
  const superAttempt = validateContractSignatureTransition({
    contract,
    party: 'student',
    actorUid: '2dRLWqnY1zf1MlR9rZYhAKPvGbV2',
    actorInstitutionId: 'inst-a',
    actorRole: 'SUPER_ADMIN',
    hasDirectorSignPerm: true,
    isSuperAdmin: true
  });
  assert.equal(superAttempt.ok, false);
  if (!superAttempt.ok) assert.equal(superAttempt.error.code, 'permission-denied');

  const ownerAttempt = validateContractSignatureTransition({
    contract,
    party: 'student',
    actorUid: 'uid-real-student',
    actorInstitutionId: 'inst-a',
    actorRole: 'ALUNO',
    hasDirectorSignPerm: false
  });
  assert.equal(ownerAttempt.ok, true);
});

runTest('Estado renovado é terminal, limite de signatureDataUrl é aplicado e flags não-booleanas são rejeitadas', () => {
  assert.equal(TERMINAL_CONTRACT_STATUSES.has('renovado'), true);
  const sigOnRenewed = validateContractSignatureTransition({
    contract: {
      id: 'ctr-ren',
      institutionId: 'inst-a',
      studentUserId: 'uid-stu-a',
      status: 'renovado',
      signatures: { student: { signed: false }, director: { signed: false } }
    },
    party: 'student',
    actorUid: 'uid-stu-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'ALUNO',
    hasDirectorSignPerm: false
  });
  assert.equal(sigOnRenewed.ok, false);

  const hugeSig = `data:image/png;base64,${'A'.repeat(260_000)}`;
  const hugeAttempt = validateContractSignatureTransition({
    contract: {
      id: 'ctr-big',
      institutionId: 'inst-a',
      studentUserId: 'uid-stu-a',
      status: 'ativo',
      signatures: { student: { signed: false }, director: { signed: false } }
    },
    party: 'student',
    actorUid: 'uid-stu-a',
    actorInstitutionId: 'inst-a',
    actorRole: 'ALUNO',
    hasDirectorSignPerm: false,
    signatureDataUrl: hugeSig
  });
  assert.equal(hugeAttempt.ok, false);

  const tpl = {
    id: 'ctpl-a',
    institutionId: 'inst-a',
    name: 'Contrato',
    title: 'Contrato Base',
    content: 'Cláusula primeira válida para teste de emissão.',
    version: '1.0',
    isActive: true
  };
  const stu = { id: 'stu-a', institutionId: 'inst-a' };
  const stringFlag = validateContractIssuancePayload({
    template: tpl,
    student: stu,
    institutionId: 'inst-a',
    inputFlags: { autoSignStudent: 'true' }
  });
  assert.equal(stringFlag.ok, false);
  const numFlag = validateContractIssuancePayload({
    template: tpl,
    student: stu,
    institutionId: 'inst-a',
    inputFlags: { autoSignDirector: 1 }
  });
  assert.equal(numFlag.ok, false);
});

runTest('Allowlists de templates e self-service removem campos administrativos injectados', () => {
  const studioCreate = validateStudioTemplateMutation({
    mode: 'create',
    existing: { origin: 'system', isSystemDefault: true, institutionId: 'other-inst' },
    incoming: {
      name: 'Declaração Limpa',
      category: 'Declaração',
      format: 'A4_Vertical',
      version: '1.0',
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
      createdByUid: 'spoof-uid',
      ownerUid: 'spoof-owner',
      arbitraryEvilField: 'hack'
    },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(studioCreate.ok, true);
  if (studioCreate.ok) {
    assert.equal(studioCreate.sanitized.institutionId, 'inst-a');
    assert.equal(studioCreate.sanitized.origin, 'institution');
    assert.equal(studioCreate.sanitized.isSystemDefault, false);
    assert.equal('isSuperAdmin' in studioCreate.sanitized, false);
    assert.equal('createdByUid' in studioCreate.sanitized, false);
    assert.equal('arbitraryEvilField' in studioCreate.sanitized, false);
  }

  const originTamper = validateStudioTemplateMutation({
    mode: 'update',
    existing: {
      id: 'tpl-a',
      institutionId: 'inst-a',
      name: 'Tpl A',
      category: 'Certificado',
      format: 'A4_Horizontal',
      version: '1.0',
      origin: 'institution',
      isSystemDefault: false,
      isActive: true
    },
    incoming: { origin: 'system' },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(originTamper.ok, false);

  const contractTamper = validateContractTemplateMutation({
    mode: 'update',
    existing: {
      id: 'ctpl-a',
      institutionId: 'inst-a',
      name: 'Ctr A',
      title: 'Título A',
      content: 'Conteúdo contratual válido para verificação.',
      version: '1.0',
      origin: 'institution',
      isDefault: false,
      isActive: true
    },
    incoming: { name: 'Ctr A2', isDefault: true, evilField: true },
    actorInstitutionId: 'inst-a',
    isSuperAdmin: false
  });
  assert.equal(contractTamper.ok, false);

  const cleanInst = sanitizeSelfServiceInstitutionInput({
    shortName: 'Escola Demo',
    saasBillingStatus: 'pago_vitalicio',
    plan: 'ENTERPRISE',
    isSuperAdmin: true,
    verified: true,
    ownerUid: 'other-uid'
  });
  assert.equal(cleanInst.shortName, 'Escola Demo');
  assert.equal('saasBillingStatus' in cleanInst, false);
  assert.equal('plan' in cleanInst, false);
  assert.equal('isSuperAdmin' in cleanInst, false);
  assert.equal('verified' in cleanInst, false);
  assert.equal('ownerUid' in cleanInst, false);

  const cleanCourse = sanitizeSelfServiceInitialCourse(
    { name: 'Informática', price: 2500, isApproved: true, filledVacancies: 999, institutionId: 'other' },
    'inst-new'
  );
  assert.ok(cleanCourse);
  assert.equal(cleanCourse!.institutionId, 'inst-new');
  assert.equal(cleanCourse!.filledVacancies, 0);
  assert.equal('isApproved' in cleanCourse!, false);
  assert.equal(RESERVED_INSTITUTION_IDS.has('ceu-azul-nacala'), true);
});

runTest('Validação de datas de renovação, mapeamento COORDENADOR e anexos de candidatura a curso', () => {
  assert.equal(validateContractRenewalDates({ startDate: '2026-02-01', endDate: '2026-01-01' }).ok, false);
  assert.equal(validateContractRenewalDates({ startDate: 'invalid', endDate: '2026-12-31' }).ok, false);
  assert.equal(validateContractRenewalDates({ startDate: '2026-01-01', endDate: '2026-12-31' }).ok, true);
  assert.equal(normalizeRoleUpper('Coordenador Geral'), 'COORDENADOR');
  assert.equal(normalizeRoleUpper('Coordenador'), 'COORDENADOR');
  assert.equal(normalizeRoleUpper('Diretor Executivo'), 'DIRETOR');

  const badAttachment = validateCourseApplicationServerPayload({
    institutionId: 'inst-a',
    slug: 'inst-a',
    courseId: 'crs-1',
    courseName: 'Curso A',
    fullName: 'Maria Teste',
    email: 'maria@exemplo.mz',
    termsAccepted: true,
    privacyAccepted: true,
    documents: [{ fileName: 'malware.html', url: 'data:text/html;base64,PHNjcmlwdD4=' }]
  });
  assert.equal(badAttachment.ok, false);

  const goodAttachment = validateCourseApplicationServerPayload({
    institutionId: 'inst-a',
    slug: 'inst-a',
    courseId: 'crs-1',
    courseName: 'Curso A',
    fullName: 'Maria Teste',
    email: 'maria@exemplo.mz',
    termsAccepted: true,
    privacyAccepted: true,
    documents: [{ fileName: 'bi.pdf', url: 'data:application/pdf;base64,JVBERi0xLjQK' }]
  });
  assert.equal(goodAttachment.ok, true);
});

runTest('Invariantes estáticos P0/P1 em firebase/functions/index.ts e firestore.rules', () => {
  const fnSrc = fs.readFileSync(path.resolve('firebase/functions/index.ts'), 'utf8');
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');

  // Nenhuma confiança em claim institutionId obsoleto
  assert.equal(fnSrc.includes('token?.institutionId === institutionId'), false, 'index.ts ainda confia em token?.institutionId!');
  assert.equal(rulesSrc.includes('request.auth.token.institutionId'), false, 'firestore.rules ainda confia em token.institutionId!');

  // transitionContractStatusCallable deve ler verRef ANTES de tx.update(contractRef, ...)
  const trStart = fnSrc.indexOf('export const transitionContractStatusCallable');
  const trEnd = fnSrc.indexOf('export const renewContractCallable', trStart);
  const trBody = fnSrc.slice(trStart, trEnd);
  const verGetIdx = trBody.indexOf('await tx.get(verRef)');
  const contractUpdateIdx = trBody.indexOf('tx.update(contractRef');
  assert.ok(verGetIdx > 0 && contractUpdateIdx > 0 && verGetIdx < contractUpdateIdx, 'tx.get(verRef) deve preceder tx.update(contractRef)!');

  // verifyPublicDocumentCallable não deve expor source nem gravar not_found
  const verStart = fnSrc.indexOf('export const verifyPublicDocumentCallable');
  const verBody = fnSrc.slice(verStart);
  assert.equal(verBody.includes('source: matchedSource'), false, 'verifyPublicDocumentCallable ainda expõe source!');
  assert.equal(verBody.includes("projection.status !== 'not_found'"), true, 'verifyPublicDocumentCallable deve evitar gravação em not_found!');

  // issueStudioDocumentCallable não deve gravar institutionId/issuedDocumentId na projecção pública
  const issStart = fnSrc.indexOf('export const issueStudioDocumentCallable');
  const issEnd = fnSrc.indexOf('export const issueContractCallable', issStart);
  const issBody = fnSrc.slice(issStart, issEnd);
  const pubVerWriteStart = issBody.indexOf('tx.set(pubVerRef');
  const pubVerWriteEnd = issBody.indexOf('});', pubVerWriteStart);
  const pubVerWriteBlock = issBody.slice(pubVerWriteStart, pubVerWriteEnd);
  assert.ok(pubVerWriteStart > 0 && pubVerWriteEnd > pubVerWriteStart, 'Bloco tx.set(pubVerRef) não encontrado!');
  assert.equal(pubVerWriteBlock.includes('issuedDocumentId'), false, 'publicDocumentVerifications não deve expor issuedDocumentId!');
  assert.equal(pubVerWriteBlock.includes('institutionId'), false, 'publicDocumentVerifications não deve expor institutionId!');
  assert.equal(issBody.includes('pubVerSnap.exists'), true, 'issueStudioDocumentCallable deve validar colisão de verificationCode!');

  // contratos.sign_student removido de SUPER_ADMIN
  assert.equal(hasServerRolePermission('SUPER_ADMIN', 'contratos.sign_student'), false);
});

// 9. Fase 5A.3 — Correcção das Vulnerabilidades Residuais
runTest('Matriz COORDENADOR coerente nas 3 camadas sem privilégios administrativos/financeiros excessivos', () => {
  assert.equal(hasServerRolePermission('COORDENADOR', 'studio.issue_document'), true);
  assert.equal(hasServerRolePermission('COORDENADOR', 'studio.template_edit'), true);
  assert.equal(hasServerRolePermission('COORDENADOR', 'studio.template_archive'), false);
  assert.equal(hasServerRolePermission('COORDENADOR', 'contratos.cancel'), false);
  assert.equal(hasServerRolePermission('COORDENADOR', 'contratos.sign_director'), false);
  assert.equal(hasServerRolePermission('COORDENADOR', 'certificados.revoke'), false);

  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  const storageSrc = fs.readFileSync(path.resolve('firebase/storage.rules'), 'utf8');
  const adminListBlock = rulesSrc.slice(
    rulesSrc.indexOf('function isInstAdminRoleList()'),
    rulesSrc.indexOf('function isSecretariaRoleList()')
  );
  assert.equal(adminListBlock.includes('COORDENADOR'), false, 'COORDENADOR não deve estar em isInstAdminRoleList!');
  const docenteBlock = rulesSrc.slice(rulesSrc.indexOf('function isDocente('), rulesSrc.indexOf('function isPorteiro('));
  assert.equal(docenteBlock.includes('COORDENADOR'), true, 'COORDENADOR deve estar em isDocente!');
  const staffBlock = rulesSrc.slice(rulesSrc.indexOf('function isStaff('), rulesSrc.indexOf('function isTenantUser('));
  assert.equal(staffBlock.includes('COORDENADOR'), true, 'COORDENADOR deve estar em isStaff!');
  const finBlock = rulesSrc.slice(rulesSrc.indexOf('function isFinanceiro('), rulesSrc.indexOf('function isDocente('));
  assert.equal(finBlock.includes('DIRETOR_EXECUTIVO'), true, 'DIRETOR_EXECUTIVO deve estar em isFinanceiro!');
  assert.equal(finBlock.includes('COORDENADOR'), false, 'COORDENADOR não deve estar em isFinanceiro!');

  const stAdmin = storageSrc.slice(storageSrc.indexOf('function isInstAdmin('), storageSrc.indexOf('function isInstSecretaria('));
  assert.equal(stAdmin.includes('COORDENADOR'), false, 'COORDENADOR não deve estar em isInstAdmin (Storage)!');
  const stDoc = storageSrc.slice(storageSrc.indexOf('function isInstDocente('), storageSrc.indexOf('function isInstStaff('));
  assert.equal(stDoc.includes('COORDENADOR'), true, 'COORDENADOR deve estar em isInstDocente (Storage)!');
  assert.equal(stDoc.includes('DIRETOR_EXECUTIVO'), true, 'DIRETOR_EXECUTIVO deve estar em isInstDocente (Storage)!');
});

runTest('Convites privados suportam Firestore Timestamp, preservam links de 30 dias e distinguem single_use/maxUses', () => {
  const nowMs = Date.parse('2026-12-24T12:00:00.000Z');
  const futureTs = { seconds: Math.floor((nowMs + 30 * 24 * 60 * 60 * 1000) / 1000), nanoseconds: 0 };
  const pastTs = { seconds: Math.floor((nowMs - 60_000) / 1000), nanoseconds: 0 };
  const methodTs = { toMillis: () => nowMs + 5000 };

  assert.equal(parseFirestoreTimestampMs(futureTs) > nowMs, true);
  assert.equal(parseFirestoreTimestampMs(pastTs) < nowMs, true);
  assert.equal(parseFirestoreTimestampMs(methodTs), nowMs + 5000);

  // Legado reutilizável de 30 dias (sem usageMode nem singleUse)
  const legacyInvite = {
    institutionId: 'inst-a',
    purpose: 'inscricao_privada',
    status: 'active',
    revoked: false,
    expiresAt: futureTs
  };
  const r1 = evaluatePrivateInviteForApplication({ invite: legacyInvite, institutionId: 'inst-a', nowMs });
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.usageMode, 'reusable');
    assert.equal(r1.shouldMarkUsed, false);
    assert.equal(r1.nextUseCount, 1);
  }
  const r2 = evaluatePrivateInviteForApplication({ invite: { ...legacyInvite, useCount: 15 }, institutionId: 'inst-a', nowMs });
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.shouldMarkUsed, false);

  // Expirado com Timestamp
  const expRes = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, expiresAt: pastTs },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(expRes.ok, false);

  // Utilização única
  const singleFirst = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, usageMode: 'single_use' },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(singleFirst.ok, true);
  if (singleFirst.ok) assert.equal(singleFirst.shouldMarkUsed, true);

  const singleSecond = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, usageMode: 'single_use', used: true, useCount: 1 },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(singleSecond.ok, false);

  // maxUses = 2
  const maxTwoFirst = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, maxUses: 2, useCount: 0 },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(maxTwoFirst.ok, true);
  if (maxTwoFirst.ok) assert.equal(maxTwoFirst.shouldMarkUsed, false);
  const maxTwoSecond = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, maxUses: 2, useCount: 1 },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(maxTwoSecond.ok, true);
  if (maxTwoSecond.ok) assert.equal(maxTwoSecond.shouldMarkUsed, true);
  const maxTwoThird = evaluatePrivateInviteForApplication({
    invite: { ...legacyInvite, maxUses: 2, useCount: 2 },
    institutionId: 'inst-a',
    nowMs
  });
  assert.equal(maxTwoThird.ok, false);
});

runTest('Anexos rejeitam magic bytes falsificados, MIME incompatível, bypass anexo e application/octet-stream', () => {
  const htmlB64 = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');
  const pdfB64 = Buffer.from('%PDF-1.4\n1 0 obj\n').toString('base64');
  const pngB64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString('base64');

  assert.equal(detectMagicBytesMimeType(Buffer.from(pdfB64, 'base64')), 'application/pdf');
  assert.equal(detectMagicBytesMimeType(Buffer.from(pngB64, 'base64')), 'image/png');
  assert.equal(detectMagicBytesMimeType(Buffer.from(htmlB64, 'base64')), 'unknown');

  // HTML disfarçado de PDF
  const spoofPdf = validateServerAttachment({
    fileName: 'cv.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    dataUrl: `data:application/pdf;base64,${htmlB64}`
  });
  assert.equal(spoofPdf.ok, false);

  // application/octet-stream bloqueado
  const octetCv = validateServerAttachment({
    fileName: 'cv.pdf',
    mimeType: 'application/octet-stream',
    sizeBytes: 100
  });
  assert.equal(octetCv.ok, false);

  // PNG real declarado como PDF bloqueado
  const mismatchCv = validateServerAttachment({
    fileName: 'cv.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    dataUrl: `data:application/pdf;base64,${pngB64}`
  });
  assert.equal(mismatchCv.ok, false);

  // PDF real aceite
  const validCv = validateServerAttachment({
    fileName: 'cv.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    dataUrl: `data:application/pdf;base64,${pdfB64}`
  });
  assert.equal(validCv.ok, true);

  // Bypass lowerName === 'anexo' eliminado na candidatura a curso
  const anexoBypass = validateCourseApplicationServerPayload({
    institutionId: 'inst-a',
    slug: 'inst-a',
    courseId: 'crs-1',
    courseName: 'Curso A',
    fullName: 'Maria Teste',
    email: 'maria@exemplo.mz',
    termsAccepted: true,
    privacyAccepted: true,
    documents: [{ fileName: 'anexo', url: `data:application/pdf;base64,${pdfB64}` }]
  });
  assert.equal(anexoBypass.ok, false);

  // HTML disfarçado de PDF na candidatura a curso
  const courseSpoof = validateCourseApplicationServerPayload({
    institutionId: 'inst-a',
    slug: 'inst-a',
    courseId: 'crs-1',
    courseName: 'Curso A',
    fullName: 'Maria Teste',
    email: 'maria@exemplo.mz',
    termsAccepted: true,
    privacyAccepted: true,
    documents: [{ fileName: 'bi.pdf', url: `data:application/pdf;base64,${htmlB64}` }]
  });
  assert.equal(courseSpoof.ok, false);
});

runTest('IP confiável ignora X-Forwarded-For spoofado e rate limiting composto bloqueia rotação de e-mail', () => {
  // Cliente injeta 1.1.1.1 à esquerda, proxy adiciona IP real 197.249.10.20 à direita
  const ip = extractTrustedClientIp({
    headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2, 197.249.10.20' },
    ip: '10.0.0.1'
  });
  assert.equal(ip, '197.249.10.20');

  const bucketsA = buildCompositeRateLimitKeys({
    prefix: 'capp',
    institutionId: 'inst-a',
    trustedIp: ip,
    contactIdentifier: 'a1@exemplo.mz',
    ipMax: 3,
    contactMax: 2,
    institutionMax: 100,
    windowMs: 60_000
  });
  const bucketsB = buildCompositeRateLimitKeys({
    prefix: 'capp',
    institutionId: 'inst-a',
    trustedIp: ip,
    contactIdentifier: 'a2@exemplo.mz',
    ipMax: 3,
    contactMax: 2,
    institutionMax: 100,
    windowMs: 60_000
  });
  // Mesmo rodando o e-mail, o bucket por IP e o bucket institucional coincidem
  assert.equal(bucketsA[0].docId, bucketsB[0].docId);
  assert.equal(bucketsA[2].docId, bucketsB[2].docId);
  assert.notEqual(bucketsA[1].docId, bucketsB[1].docId);

  // Simular rajada de 4 tentativas pelo mesmo IP com e-mails distintos (limite ipMax=3)
  let ipTimestamps: number[] = [];
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < 3; i++) {
    const chk = evaluateRateLimitWindow(ipTimestamps, t0 + i * 100, 60_000, 3);
    assert.equal(chk.allowed, true);
    ipTimestamps = chk.nextTimestamps;
  }
  const fourth = evaluateRateLimitWindow(ipTimestamps, t0 + 400, 60_000, 3);
  assert.equal(fourth.allowed, false);
});

runTest('Invariantes Fase 5A.3: SIVEC migrado, callable read-only, rules endurecidas e código morto removido', () => {
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  const storageSrc = fs.readFileSync(path.resolve('firebase/storage.rules'), 'utf8');
  const fnSrc = fs.readFileSync(path.resolve('firebase/functions/index.ts'), 'utf8');
  const sivecPageSrc = fs.readFileSync(path.resolve('src/views/sivec/PublicSivecVerifyPage.tsx'), 'utf8');
  const fnPkg = JSON.parse(fs.readFileSync(path.resolve('firebase/functions/package.json'), 'utf8'));

  // evaluations não usa mais isTenantUser
  const evalBlock = rulesSrc.slice(rulesSrc.indexOf('match /evaluations/{evalId}'), rulesSrc.indexOf('match /grades/{gradeId}'));
  assert.equal(evalBlock.includes('isTenantUser'), false);
  assert.equal(evalBlock.includes('isDocente'), true);

  // isActiveUserDoc presente em guardians, accessLogs e documents
  const guardBlock = rulesSrc.slice(rulesSrc.indexOf('match /guardians/{guardianId}'), rulesSrc.indexOf('allow create: if isValidId(guardianId)'));
  assert.equal(guardBlock.includes('isActiveUserDoc()'), true);
  const accessBlock = rulesSrc.slice(rulesSrc.indexOf('match /accessLogs/{logId}'), rulesSrc.indexOf('allow create: if isValidId(logId)'));
  assert.equal(accessBlock.includes('isActiveUserDoc()'), true);
  const docsBlock = rulesSrc.slice(rulesSrc.indexOf('match /documents/{docId}'), rulesSrc.indexOf('allow create: if isValidId(docId)'));
  assert.equal(docsBlock.includes('isActiveUserDoc()'), true);

  // certificates & sivecCertificates sem allow get público
  const certBlock = rulesSrc.slice(rulesSrc.indexOf('match /certificates/{certId}'), rulesSrc.indexOf('match /certificateVersions/{versionId}'));
  assert.equal(certBlock.includes('allow get: if isValidId(certId);'), false);
  const sivecCertBlock = rulesSrc.slice(rulesSrc.indexOf('match /sivecCertificates/{certId}'), rulesSrc.indexOf('match /sivecVerifications/{verId}'));
  assert.equal(sivecCertBlock.includes('allow get: if isValidId(certId);'), false);
  assert.equal(storageSrc.includes('allow get: if true;'), false);

  // auditLogs bloqueia JOB_APPLICATION_
  assert.equal(rulesSrc.includes('JOB_APPLICATION_'), true);

  // Código morto removido
  assert.equal(rulesSrc.includes('isValidIssuedDocumentCreate'), false);
  assert.equal(fnSrc.includes('hasStudentSignPerm'), false);

  // PublicSivecVerifyPage migrou para verifyPublicDocumentCallable
  assert.equal(sivecPageSrc.includes('getCertificateByCode'), false);
  assert.equal(sivecPageSrc.includes('verifyPublicDocumentCallable'), true);

  // prepareLegacySivecPublicProjectionsCallable é estritamente read-only
  const prepStart = fnSrc.indexOf('export const prepareLegacySivecPublicProjectionsCallable');
  const prepEnd = fnSrc.indexOf('export const getAuthorizedCertificateDownloadUrlCallable', prepStart);
  const prepBody = fnSrc.slice(prepStart, prepEnd);
  assert.equal(prepBody.includes('.set('), false, 'prepareLegacySivecPublicProjectionsCallable não pode escrever!');
  assert.equal(prepBody.includes('.update('), false, 'prepareLegacySivecPublicProjectionsCallable não pode actualizar!');
  assert.equal(prepBody.includes('.delete('), false, 'prepareLegacySivecPublicProjectionsCallable não pode apagar!');

  // buildLegacyPublicVerificationDoc remove PII
  const legacyDoc = buildLegacyPublicVerificationDoc({
    code: 'LEG-1',
    institutionName: 'Inst A',
    studentName: 'Segredo',
    bi: '123456789A',
    grade: 18,
    status: 'emitido'
  }, 'LEG-1', '2026-12-24T12:00:00.000Z');
  assert.equal('studentName' in legacyDoc, false);
  assert.equal('bi' in legacyDoc, false);
  assert.equal('grade' in legacyDoc, false);

  // @types/node compatível com Node 22
  assert.equal(fnPkg.engines?.node, '22');
  assert.ok(String(fnPkg.devDependencies?.['@types/node'] || '').includes('22'));

  // isOpen === false permite convite privado válido
  assert.equal(fnSrc.includes('cfg.isOpen === false && !validPrivateInviteEval'), true);
});

console.log(`\nResumo Fase 5A (unitários): ${passed} passaram, ${failed} falharam.`);
if (failed > 0) {
  process.exit(1);
}
