/**
 * Fase 5A — Suite de Testes Firestore & Storage Emulator
 *
 * ISOLAMENTO ESTRITO:
 * - Executa EXCLUSIVAMENTE contra projectId `demo-sigar-test` em 127.0.0.1.
 * - Aborta imediatamente se GCLOUD_PROJECT apontar para `siverc-94da3`
 *   ou se as variáveis de Emulator não estiverem definidas.
 *
 * Como executar (num ambiente com Java 17+ e binários do Firebase Emulator):
 *   firebase emulators:exec --only auth,firestore,storage --project demo-sigar-test \
 *     "npx tsx tests/phase5a/firestoreAndStorageEmulator.test.ts"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';

const REQUIRED_PROJECT = 'demo-sigar-test';
const FORBIDDEN_PROD_PROJECT = 'siverc-94da3';

function assertSafeEmulatorEnvironment() {
  const project = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || '';
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || '';
  const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || '';

  if (project === FORBIDDEN_PROD_PROJECT) {
    throw new Error(`ABORTADO: tentativa de executar testes contra o projecto de produção ${FORBIDDEN_PROD_PROJECT}.`);
  }
  if (project !== REQUIRED_PROJECT) {
    throw new Error(
      `ABORTADO: defina GCLOUD_PROJECT=${REQUIRED_PROJECT} através de firebase emulators:exec. Valor actual: "${project || '(vazio)'}".`
    );
  }
  if (!firestoreHost.startsWith('127.0.0.1:') && !firestoreHost.startsWith('localhost:')) {
    throw new Error(`ABORTADO: FIRESTORE_EMULATOR_HOST deve apontar para loopback local. Valor actual: "${firestoreHost || '(vazio)'}".`);
  }
  if (!storageHost.startsWith('127.0.0.1:') && !storageHost.startsWith('localhost:')) {
    throw new Error(`ABORTADO: FIREBASE_STORAGE_EMULATOR_HOST deve apontar para loopback local. Valor actual: "${storageHost || '(vazio)'}".`);
  }
}

async function run() {
  assertSafeEmulatorEnvironment();

  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: REQUIRED_PROJECT,
    firestore: {
      rules: fs.readFileSync(path.resolve('firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080
    },
    storage: {
      rules: fs.readFileSync(path.resolve('firebase/storage.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 9199
    }
  });

  const validHash = 'b'.repeat(64);
  const nowIso = '2026-12-24T12:00:00.000Z';

  try {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const storage = ctx.storage();

      // Utilizadores
      await setDoc(doc(db, 'users', 'admin-a'), {
        uid: 'admin-a',
        role: 'ADMIN_INSTITUICAO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'sec-a'), {
        uid: 'sec-a',
        role: 'SECRETARIA',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        permissions: ['studio.issue_document'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'admin-b'), {
        uid: 'admin-b',
        role: 'ADMIN_INSTITUICAO',
        institutionId: 'inst-b',
        institutionIds: ['inst-b'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'student-a'), {
        uid: 'student-a',
        role: 'ALUNO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'student-b'), {
        uid: 'student-b',
        role: 'ALUNO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'suspended-a'), {
        uid: 'suspended-a',
        role: 'ADMIN_INSTITUICAO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'suspenso'
      });
      await setDoc(doc(db, 'users', 'porteiro-a'), {
        uid: 'porteiro-a',
        role: 'PORTEIRO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });

      await setDoc(doc(db, 'users', 'coord-a'), {
        uid: 'coord-a',
        role: 'COORDENADOR',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'docente-a'), {
        uid: 'docente-a',
        role: 'DOCENTE',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'ativo'
      });
      await setDoc(doc(db, 'users', 'suspended-student-a'), {
        uid: 'suspended-student-a',
        role: 'ALUNO',
        institutionId: 'inst-a',
        institutionIds: ['inst-a'],
        estado: 'suspenso'
      });

      // Dados académicos privados para teste de isolamento entre alunos
      await setDoc(doc(db, 'evaluations', 'eval-a1'), {
        id: 'eval-a1',
        institutionId: 'inst-a',
        scores: { 'stu-a': { studentId: 'stu-a', score: 17 }, 'stu-b': { studentId: 'stu-b', score: 11 } }
      });
      await setDoc(doc(db, 'documents', 'doc-susp-1'), {
        id: 'doc-susp-1',
        institutionId: 'inst-a',
        studentUserId: 'suspended-student-a'
      });
      await setDoc(doc(db, 'accessLogs', 'acc-susp-1'), {
        id: 'acc-susp-1',
        institutionId: 'inst-a',
        studentUserId: 'suspended-student-a'
      });
      await setDoc(doc(db, 'guardians', 'guard-susp-1'), {
        id: 'guard-susp-1',
        institutionId: 'inst-a',
        userId: 'suspended-student-a'
      });
      await setDoc(doc(db, 'grades', 'grd-a1'), {
        id: 'grd-a1',
        institutionId: 'inst-a',
        studentId: 'stu-a',
        studentUserId: 'student-a',
        grade: 16
      });
      await setDoc(doc(db, 'reportCards', 'rc-a1'), {
        id: 'rc-a1',
        institutionId: 'inst-a',
        studentId: 'stu-a',
        studentUserId: 'student-a',
        average: 16
      });
      await setDoc(doc(db, 'attendance', 'att-a1'), {
        id: 'att-a1',
        institutionId: 'inst-a',
        studentId: 'stu-a',
        studentUserId: 'student-a',
        present: true
      });
      await setDoc(doc(db, 'signatures', 'sig-dir-a'), {
        id: 'sig-dir-a',
        institutionId: 'inst-a',
        ownerName: 'Director A'
      });
      await setDoc(doc(db, 'officialSigners', 'os-a'), {
        id: 'os-a',
        institutionId: 'inst-a',
        name: 'Director A'
      });
      await setDoc(doc(db, 'certificates', 'CERT-LEG-001'), {
        id: 'CERT-LEG-001',
        institutionId: 'inst-a',
        studentUserId: 'student-a',
        status: 'emitido',
        courseName: 'Informática'
      });

      // Modelos
      await setDoc(doc(db, 'studioTemplates', 'tpl-global'), {
        id: 'tpl-global',
        name: 'Certificado Global',
        category: 'Certificado',
        format: 'A4_Horizontal',
        version: '1.0',
        isSystemDefault: true,
        origin: 'system',
        isActive: true
      });
      await setDoc(doc(db, 'studioTemplates', 'tpl-a'), {
        id: 'tpl-a',
        institutionId: 'inst-a',
        name: 'Declaração Inst A',
        category: 'Declaração',
        format: 'A4_Vertical',
        version: '1.0',
        isSystemDefault: false,
        origin: 'institution',
        isActive: true
      });
      await setDoc(doc(db, 'studioTemplateVersions', 'tpl-a-v1'), {
        id: 'tpl-a-v1',
        templateId: 'tpl-a',
        institutionId: 'inst-a',
        version: '1.0',
        savedAt: nowIso
      });
      await setDoc(doc(db, 'issuedDocuments', 'idoc-a1'), {
        id: 'idoc-a1',
        institutionId: 'inst-a',
        templateId: 'tpl-a',
        templateVersion: '1.0',
        studentId: 'stu-a',
        studentUserId: 'student-a',
        docNumber: 'DOC-2026-0001',
        integrityHashSha256: validHash,
        snapshot: { docNumber: 'DOC-2026-0001' },
        issuedAt: nowIso,
        issuedByUid: 'sec-a',
        status: 'emitido'
      });
      await setDoc(doc(db, 'contracts', 'ctr-a1'), {
        id: 'ctr-a1',
        institutionId: 'inst-a',
        studentId: 'stu-a',
        studentUserId: 'student-a',
        templateId: 'ctpl-a',
        referenceNumber: 'CTR-2026-001',
        status: 'ativo',
        signatures: { student: { signed: false }, director: { signed: false } }
      });
      await setDoc(doc(db, 'contracts', 'ctr-cancelled'), {
        id: 'ctr-cancelled',
        institutionId: 'inst-a',
        studentId: 'stu-a',
        templateId: 'ctpl-a',
        referenceNumber: 'CTR-2026-002',
        status: 'cancelado'
      });
      await setDoc(doc(db, 'publicDocumentVerifications', 'SIV-2026-PUB1'), {
        code: 'SIV-2026-PUB1',
        valid: true,
        status: 'valid',
        documentType: 'Certificado',
        institutionName: 'Instituição A',
        issuedDate: '2026-12-24',
        integrityHashSha256: validHash
      });

      // Ficheiros Storage para testes (caminhos exactos das regras)
      await uploadBytes(
        ref(storage, 'institutions/inst-a/certificates/CERT-LEG-001/cert-1.pdf'),
        new Uint8Array([37, 80, 68, 70]),
        { contentType: 'application/pdf' }
      );
      await uploadBytes(
        ref(storage, 'institutions/inst-a/finance/rec-1/receipt.pdf'),
        new Uint8Array([37, 80, 68, 70]),
        { contentType: 'application/pdf' }
      );
      await uploadBytes(
        ref(storage, 'institutions/inst-a/contracts/ctr-1.pdf'),
        new Uint8Array([37, 80, 68, 70]),
        { contentType: 'application/pdf' }
      );
      await uploadBytes(
        ref(storage, 'institutions/inst-a/signatures/sig-1.png'),
        new Uint8Array([137, 80, 78, 71]),
        { contentType: 'image/png' }
      );
      await uploadBytes(
        ref(storage, 'institutions/inst-a/documents/bi-1.pdf'),
        new Uint8Array([37, 80, 68, 70]),
        { contentType: 'application/pdf' }
      );
      await uploadBytes(
        ref(storage, 'institutions/inst-a/letterheads/lh-1.png'),
        new Uint8Array([137, 80, 78, 71]),
        { contentType: 'image/png' }
      );
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const anonStorage = testEnv.unauthenticatedContext().storage();
    const adminADb = testEnv.authenticatedContext('admin-a', { email: 'admin@insta.mz', email_verified: true }).firestore();
    const adminAStorage = testEnv.authenticatedContext('admin-a', { email: 'admin@insta.mz', email_verified: true }).storage();
    const secADb = testEnv.authenticatedContext('sec-a', { email: 'sec@insta.mz', email_verified: true }).firestore();
    const secAStorage = testEnv.authenticatedContext('sec-a', { email: 'sec@insta.mz', email_verified: true }).storage();
    const porteiroAStorage = testEnv.authenticatedContext('porteiro-a', { email: 'port@insta.mz', email_verified: true }).storage();
    const adminBDb = testEnv.authenticatedContext('admin-b', { email: 'admin@instb.mz', email_verified: true }).firestore();
    const adminBStorage = testEnv.authenticatedContext('admin-b', { email: 'admin@instb.mz', email_verified: true }).storage();
    const staleClaimBDb = testEnv.authenticatedContext('admin-b', { email: 'admin@instb.mz', email_verified: true, institutionId: 'inst-a' }).firestore();
    const suspendedADb = testEnv.authenticatedContext('suspended-a', { email: 'susp@insta.mz', email_verified: true }).firestore();
    const suspendedStudentADb = testEnv.authenticatedContext('suspended-student-a', { email: 'sstud@insta.mz', email_verified: true }).firestore();
    const coordADb = testEnv.authenticatedContext('coord-a', { email: 'coord@insta.mz', email_verified: true }).firestore();
    const coordAStorage = testEnv.authenticatedContext('coord-a', { email: 'coord@insta.mz', email_verified: true }).storage();
    const docenteADb = testEnv.authenticatedContext('docente-a', { email: 'doc@insta.mz', email_verified: true }).firestore();
    const studentADb = testEnv.authenticatedContext('student-a', { email: 'stu@insta.mz', email_verified: true }).firestore();
    const studentBDb = testEnv.authenticatedContext('student-b', { email: 'stub@insta.mz', email_verified: true }).firestore();

    // 1. Isolamento multi-tenant + rejeição de claim institutionId obsoleto
    await assertFails(getDoc(doc(adminBDb, 'studioTemplates', 'tpl-a')));
    await assertFails(getDoc(doc(adminBDb, 'issuedDocuments', 'idoc-a1')));
    await assertFails(getDoc(doc(adminBDb, 'contracts', 'ctr-a1')));
    await assertFails(getDoc(doc(staleClaimBDb, 'studioTemplates', 'tpl-a')));
    await assertFails(getDoc(doc(staleClaimBDb, 'contracts', 'ctr-a1')));
    await assertFails(getDoc(doc(suspendedADb, 'contracts', 'ctr-a1')));
    await assertSucceeds(getDoc(doc(adminADb, 'studioTemplates', 'tpl-a')));
    await assertSucceeds(getDoc(doc(adminADb, 'issuedDocuments', 'idoc-a1')));

    // 2. Isolamento de dados académicos (incluindo evaluations) e utilizadores suspensos
    await assertFails(getDoc(doc(studentADb, 'evaluations', 'eval-a1')));
    await assertFails(getDoc(doc(studentBDb, 'evaluations', 'eval-a1')));
    await assertSucceeds(getDoc(doc(docenteADb, 'evaluations', 'eval-a1')));
    await assertSucceeds(getDoc(doc(secADb, 'evaluations', 'eval-a1')));
    await assertSucceeds(getDoc(doc(coordADb, 'evaluations', 'eval-a1')));
    await assertFails(getDoc(doc(suspendedStudentADb, 'documents', 'doc-susp-1')));
    await assertFails(getDoc(doc(suspendedStudentADb, 'accessLogs', 'acc-susp-1')));
    await assertFails(getDoc(doc(suspendedStudentADb, 'guardians', 'guard-susp-1')));
    await assertSucceeds(getDoc(doc(studentADb, 'grades', 'grd-a1')));
    await assertFails(getDoc(doc(studentBDb, 'grades', 'grd-a1')));
    await assertSucceeds(getDoc(doc(studentADb, 'reportCards', 'rc-a1')));
    await assertFails(getDoc(doc(studentBDb, 'reportCards', 'rc-a1')));
    await assertSucceeds(getDoc(doc(studentADb, 'attendance', 'att-a1')));
    await assertFails(getDoc(doc(studentBDb, 'attendance', 'att-a1')));

    // 2b. Matriz COORDENADOR (acesso académico/operacional, sem admin/financeiro)
    await assertSucceeds(getDoc(doc(coordADb, 'studioTemplates', 'tpl-a')));
    await assertFails(getDoc(doc(coordADb, 'signatures', 'sig-dir-a')));
    await assertFails(getDoc(doc(coordADb, 'officialSigners', 'os-a')));
    await assertFails(getBytes(ref(coordAStorage, 'institutions/inst-a/finance/rec-1/receipt.pdf')));

    // 3. Modelos globais: leitura permitida, alteração/exclusão/spoof de origin negados
    await assertSucceeds(getDoc(doc(adminADb, 'studioTemplates', 'tpl-global')));
    await assertFails(updateDoc(doc(adminADb, 'studioTemplates', 'tpl-global'), { name: 'Hack' }));
    await assertFails(updateDoc(doc(adminADb, 'studioTemplates', 'tpl-a'), { origin: 'system' }));
    await assertFails(deleteDoc(doc(adminADb, 'studioTemplates', 'tpl-a')));

    // 4. Versões históricas imutáveis
    await assertFails(updateDoc(doc(adminADb, 'studioTemplateVersions', 'tpl-a-v1'), { version: '9.9' }));
    await assertFails(deleteDoc(doc(adminADb, 'studioTemplateVersions', 'tpl-a-v1')));

    // 5. Documentos emitidos: escrita directa pelo cliente totalmente bloqueada (Server/Cloud Functions only)
    await assertFails(deleteDoc(doc(adminADb, 'issuedDocuments', 'idoc-a1')));
    await assertFails(updateDoc(doc(adminADb, 'issuedDocuments', 'idoc-a1'), { docNumber: 'FAKE-999' }));
    await assertFails(updateDoc(doc(adminADb, 'issuedDocuments', 'idoc-a1'), {
      status: 'revogado',
      revokedByUid: 'admin-a',
      revocationReason: 'Tentativa cliente directa'
    }));

    // 6. Contratos: escrita directa pelo cliente totalmente bloqueada (Server/Cloud Functions only)
    await assertFails(setDoc(doc(secADb, 'contracts', 'ctr-autosign-stu'), {
      institutionId: 'inst-a',
      studentId: 'stu-a',
      templateId: 'ctpl-a',
      referenceNumber: 'CTR-AUTO-1',
      status: 'ativo',
      signatures: { student: { signed: true }, director: { signed: false } }
    }));
    await assertFails(setDoc(doc(adminADb, 'contracts', 'ctr-direct-create'), {
      institutionId: 'inst-a',
      studentId: 'stu-a',
      templateId: 'ctpl-a',
      referenceNumber: 'CTR-DIR-1',
      status: 'ativo',
      signatures: { student: { signed: false }, director: { signed: false } }
    }));
    await assertFails(updateDoc(doc(adminADb, 'contracts', 'ctr-cancelled'), { status: 'ativo' }));
    await assertFails(deleteDoc(doc(adminADb, 'contracts', 'ctr-a1')));
    await assertSucceeds(getDoc(doc(studentADb, 'contracts', 'ctr-a1')));
    await assertFails(getDoc(doc(studentBDb, 'contracts', 'ctr-a1')));

    // 7. Assinaturas institucionais & officialSigners restritos a admin
    await assertFails(getDoc(doc(secADb, 'signatures', 'sig-dir-a')));
    await assertSucceeds(getDoc(doc(adminADb, 'signatures', 'sig-dir-a')));
    await assertFails(getDoc(doc(secADb, 'officialSigners', 'os-a')));
    await assertSucceeds(getDoc(doc(adminADb, 'officialSigners', 'os-a')));

    // 8. Verificação pública sem PII + bloqueio de leitura directa anónima em certificates/sivecCertificates
    await assertSucceeds(getDoc(doc(anonDb, 'publicDocumentVerifications', 'SIV-2026-PUB1')));
    await assertFails(getDocs(collection(anonDb, 'publicDocumentVerifications')));
    await assertFails(setDoc(doc(adminADb, 'publicDocumentVerifications', 'SIV-FAKE'), {
      code: 'SIV-FAKE',
      valid: true,
      status: 'valid'
    }));
    await assertFails(getDoc(doc(anonDb, 'certificates', 'CERT-LEG-001')));
    await assertFails(getDoc(doc(studentBDb, 'certificates', 'CERT-LEG-001')));
    await assertSucceeds(getDoc(doc(studentADb, 'certificates', 'CERT-LEG-001')));
    await assertSucceeds(getDoc(doc(secADb, 'certificates', 'CERT-LEG-001')));
    await assertFails(deleteDoc(doc(adminADb, 'certificates', 'CERT-LEG-001')));
    await assertFails(setDoc(doc(anonDb, 'sivecVerifications', 'ver-fake'), {
      sivecCode: 'CERT-LEG-001',
      result: 'valid'
    }));

    // 9. auditLogs: bloqueio de prefixos reservados ao servidor (incluindo JOB_APPLICATION_) e exclusão
    await assertFails(setDoc(doc(studentADb, 'auditLogs', 'aud-stu'), {
      institutionId: 'inst-a',
      action: 'SPOOF',
      actorUid: 'student-a'
    }));
    await assertFails(setDoc(doc(secADb, 'auditLogs', 'aud-forge'), {
      institutionId: 'inst-a',
      action: 'CONTRACT_SIGNED_STUDENT',
      actorUid: 'sec-a'
    }));
    await assertFails(setDoc(doc(secADb, 'auditLogs', 'aud-forge-job'), {
      institutionId: 'inst-a',
      action: 'JOB_APPLICATION_SUBMITTED',
      actorUid: 'sec-a'
    }));
    await assertSucceeds(setDoc(doc(secADb, 'auditLogs', 'aud-sec-1'), {
      institutionId: 'inst-a',
      action: 'STUDIO_EXPORT',
      actorUid: 'sec-a'
    }));
    await assertFails(deleteDoc(doc(adminADb, 'auditLogs', 'aud-sec-1')));

    // 10. historicalRecords: aluno não pode criar
    await assertFails(setDoc(doc(studentADb, 'historicalRecords', 'hr-stu'), {
      institutionId: 'inst-a',
      actorUid: 'student-a'
    }));

    // 11. Storage: PDFs de certificados restritos a staff autenticado (tokens antigos não revogados)
    await assertFails(getBytes(ref(anonStorage, 'institutions/inst-a/certificates/CERT-LEG-001/cert-1.pdf')));
    await assertSucceeds(getBytes(ref(secAStorage, 'institutions/inst-a/certificates/CERT-LEG-001/cert-1.pdf')));
    await assertFails(listAll(ref(anonStorage, 'institutions/inst-a/certificates')));
    await assertFails(deleteObject(ref(adminAStorage, 'institutions/inst-a/certificates/CERT-LEG-001/cert-1.pdf')));
    await assertFails(getBytes(ref(adminBStorage, 'institutions/inst-a/contracts/ctr-1.pdf')));
    await assertSucceeds(getBytes(ref(adminAStorage, 'institutions/inst-a/contracts/ctr-1.pdf')));
    await assertFails(uploadBytes(
      ref(adminAStorage, 'institutions/inst-a/contracts/ctr-1.pdf'),
      new Uint8Array([37, 80, 68, 70]),
      { contentType: 'application/pdf' }
    ));
    await assertFails(deleteObject(ref(adminAStorage, 'institutions/inst-a/contracts/ctr-1.pdf')));
    await assertFails(getBytes(ref(secAStorage, 'institutions/inst-a/signatures/sig-1.png')));
    await assertSucceeds(getBytes(ref(adminAStorage, 'institutions/inst-a/signatures/sig-1.png')));
    await assertFails(getBytes(ref(porteiroAStorage, 'institutions/inst-a/documents/bi-1.pdf')));
    await assertSucceeds(getBytes(ref(secAStorage, 'institutions/inst-a/documents/bi-1.pdf')));
    await assertFails(getBytes(ref(porteiroAStorage, 'institutions/inst-a/letterheads/lh-1.png')));
    await assertSucceeds(getBytes(ref(secAStorage, 'institutions/inst-a/letterheads/lh-1.png')));

    console.log('PASS: Suite Firestore & Storage Emulator Fase 5A.3 concluída com sucesso.');
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error('FAIL: Emulator suite Fase 5A:', err);
  process.exit(1);
});
