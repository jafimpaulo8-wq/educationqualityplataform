import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';

import { INITIAL_INSTITUTIONS } from '../../src/data/mockData';
import {
  filterScopedApplications,
  formatApplicationDateValue,
  formatApplicationsReadError,
  isPublicPortalApplication,
  resolveApplicationDateSource
} from '../../src/utils/applicationVisibilityUtils';
import { buildApprovedCandidateWhatsAppMessage } from '../../src/utils/whatsappApprovalMessage';
import { RegistrationApplication } from '../../src/types';

const require = createRequire(import.meta.url);

async function runAsyncTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
}

const moztechwave = INITIAL_INSTITUTIONS.find(i => i.id === 'inst-1');
assert.ok(moztechwave, 'Moztechwave (inst-1) deve existir em INITIAL_INSTITUTIONS');
const mozBranches = moztechwave.branches || [];
assert.ok(mozBranches.some(b => b.id === 'branch-1-maputo'), 'branch-1-maputo deve existir');
assert.ok(mozBranches.some(b => b.id === 'branch-1-nacala'), 'branch-1-nacala deve existir');
assert.ok(mozBranches.some(b => b.id === 'branch-1-mathapue'), 'branch-1-mathapue deve existir');

const publicPortalApp: RegistrationApplication = {
  id: 'reg-portal-1',
  institutionId: 'inst-1',
  branchId: 'branch-1-maputo', // branchId principal atribuído pelo portal
  slug: 'moztechwave',
  origin: 'online_portal',
  code: 'MTW-2026-AB12CD',
  trackingToken: 'trk_abcdef1234567890abcdef1234567890',
  fullName: 'Joana Alberto Sitoe',
  documentType: 'BI',
  documentNumber: '030100123456B',
  email: 'joana@exemplo.mz',
  phone: '841112233',
  province: 'Nampula',
  city: 'Nacala-Porto',
  birthDate: '2002-05-14',
  gender: 'Feminino',
  courseId: 'course-1',
  courseName: 'Informática Aplicada',
  regime: 'Pós-Laboral',
  status: 'submetida',
  photoUrl: '',
  createdAt: { seconds: 1775000000, nanoseconds: 0 },
  paymentStatus: 'Pendente',
  paymentReference: 'PEND-MTW-2026-AB12CD',
  paymentAmount: 1500,
  termsAccepted: true,
  privacyAccepted: true
};

// Registo histórico do portal público gravado antes da introdução de `origin`
const legacyPublicPortalApp: RegistrationApplication = {
  ...publicPortalApp,
  id: 'reg-portal-legacy',
  code: 'MTW-2026-LEG001',
  origin: undefined
};

// Candidatura específica de outra instituição
const otherInstitutionApp: RegistrationApplication = {
  ...publicPortalApp,
  id: 'reg-ceu-azul-1',
  institutionId: 'ceu-azul-nacala',
  branchId: 'branch-ceu-azul-main',
  slug: 'ceu-azul-nacala',
  code: 'CEU-2026-ZZ9999',
  fullName: 'Carlos Mário Langa'
};

// Candidatura manual de balcão associada especificamente a Mathapue
const branchSpecificManualApp: RegistrationApplication = {
  ...publicPortalApp,
  id: 'reg-manual-mathapue',
  origin: 'secretaria_balcao',
  slug: undefined,
  trackingToken: undefined,
  termsAccepted: undefined,
  branchId: 'branch-1-mathapue',
  code: 'MTW-2026-BAL001',
  fullName: 'Pedro Balcão Mathapue'
};

async function main() {
  await runAsyncTest('1. Candidatura pública preserva branchId principal (branch-1-maputo) e origem online_portal', () => {
    assert.equal(publicPortalApp.branchId, 'branch-1-maputo');
    assert.equal(isPublicPortalApplication(publicPortalApp), true);
    assert.equal(isPublicPortalApplication(legacyPublicPortalApp), true);
    assert.equal(isPublicPortalApplication(branchSpecificManualApp), false);

    const visibleCentral = filterScopedApplications({
      applications: [publicPortalApp, legacyPublicPortalApp],
      institutionId: 'inst-1',
      activeBranchId: 'todas',
      institutionBranches: mozBranches
    });
    assert.equal(visibleCentral.length, 2);
    assert.equal(visibleCentral[0].branchId, 'branch-1-maputo', 'branchId original deve ser preservado intacto');
  });

  await runAsyncTest('2. Candidatura pública visível na Secretaria com polo Nacala (branch-1-nacala)', () => {
    const visibleNacala = filterScopedApplications({
      applications: [publicPortalApp, legacyPublicPortalApp, branchSpecificManualApp, otherInstitutionApp],
      institutionId: 'inst-1',
      activeBranchId: 'branch-1-nacala',
      institutionBranches: mozBranches
    });
    const ids = visibleNacala.map(a => a.id);
    assert.ok(ids.includes('reg-portal-1'), 'Candidatura online_portal deve aparecer no polo Nacala');
    assert.ok(ids.includes('reg-portal-legacy'), 'Candidatura histórica do portal deve aparecer no polo Nacala');
    assert.ok(!ids.includes('reg-manual-mathapue'), 'Candidatura manual exclusiva de Mathapue não deve vazar para Nacala');
    assert.equal(visibleNacala.find(a => a.id === 'reg-portal-1')?.branchId, 'branch-1-maputo');
  });

  await runAsyncTest('3. Candidatura pública visível na Secretaria com polo Mathapue (branch-1-mathapue)', () => {
    const visibleMathapue = filterScopedApplications({
      applications: [publicPortalApp, legacyPublicPortalApp, branchSpecificManualApp, otherInstitutionApp],
      institutionId: 'inst-1',
      activeBranchId: 'branch-1-mathapue',
      institutionBranches: mozBranches
    });
    const ids = visibleMathapue.map(a => a.id);
    assert.ok(ids.includes('reg-portal-1'), 'Candidatura online_portal deve aparecer no polo Mathapue');
    assert.ok(ids.includes('reg-portal-legacy'), 'Candidatura histórica do portal deve aparecer no polo Mathapue');
    assert.ok(ids.includes('reg-manual-mathapue'), 'Candidatura manual do próprio polo Mathapue deve aparecer');
  });

  await runAsyncTest('4. Candidatura pública visível na Secretaria central (todas)', () => {
    const visibleCentral = filterScopedApplications({
      applications: [publicPortalApp, legacyPublicPortalApp, branchSpecificManualApp, otherInstitutionApp],
      institutionId: 'inst-1',
      activeBranchId: 'todas',
      institutionBranches: mozBranches
    });
    const ids = visibleCentral.map(a => a.id);
    assert.deepEqual(ids, ['reg-portal-1', 'reg-portal-legacy', 'reg-manual-mathapue']);
  });

  await runAsyncTest('5. Candidatura de outra instituição nunca é visível (isolamento multi-tenant)', () => {
    for (const branch of ['todas', 'branch-1-maputo', 'branch-1-nacala', 'branch-1-mathapue', 'branch-ceu-azul-main']) {
      const visible = filterScopedApplications({
        applications: [publicPortalApp, otherInstitutionApp],
        institutionId: 'inst-1',
        activeBranchId: branch,
        institutionBranches: mozBranches
      });
      assert.ok(!visible.some(a => a.institutionId === 'ceu-azul-nacala'), `Nenhuma candidatura de outra escola em branch=${branch}`);
    }

    const emptyInst = filterScopedApplications({
      applications: [publicPortalApp, otherInstitutionApp],
      institutionId: '',
      activeBranchId: 'todas',
      institutionBranches: mozBranches
    });
    assert.equal(emptyInst.length, 0);
  });

  await runAsyncTest('6. Erro de permissão e conexão apresentado corretamente em getApplicationsByInstitution e subscribeApplicationsByInstitution', async () => {
    // Carrega firestoreService.ts com mock estrito de firebase/firestore para simular permission-denied e unavailable sem tocar no Firebase real
    const origLoad = (Module as any)._load;
    let simulateMode: 'permission-denied' | 'unavailable' | 'ok' = 'permission-denied';
    let capturedOnError: ((err: any) => void) | null = null;

    (Module as any)._load = function (request: string, parent: any, isMain: boolean) {
      if (request === 'firebase/firestore') {
        return {
          getFirestore: () => ({}),
          connectFirestoreEmulator: () => undefined,
          collection: (_db: any, name: string) => ({ name }),
          doc: (_db: any, ...segs: string[]) => ({ path: segs.join('/') }),
          query: (...args: any[]) => ({ args }),
          where: (...args: any[]) => ({ args }),
          serverTimestamp: () => 'SERVER_TIMESTAMP',
          getDocFromServer: async () => ({ exists: () => false }),
          getDocs: async () => {
            if (simulateMode === 'permission-denied') {
              const e: any = new Error('Missing or insufficient permissions.');
              e.code = 'permission-denied';
              throw e;
            }
            if (simulateMode === 'unavailable') {
              const e: any = new Error('Failed to get document because the client is offline.');
              e.code = 'unavailable';
              throw e;
            }
            return { docs: [] };
          },
          onSnapshot: (_q: any, _onNext: any, onError: any) => {
            capturedOnError = onError;
            if (simulateMode === 'permission-denied') {
              const e: any = new Error('Missing or insufficient permissions.');
              e.code = 'permission-denied';
              onError(e);
            }
            return () => undefined;
          },
          getDoc: async () => ({ exists: () => false }),
          setDoc: async () => undefined,
          updateDoc: async () => undefined,
          deleteDoc: async () => undefined,
          runTransaction: async () => undefined,
          writeBatch: () => ({ set: () => undefined, commit: async () => undefined })
        };
      }
      if (request === 'firebase/auth') {
        return {
          getAuth: () => ({ currentUser: null }),
          connectAuthEmulator: () => undefined,
          GoogleAuthProvider: class {},
          signInWithPopup: async () => ({}),
          signOut: async () => undefined,
          onAuthStateChanged: () => () => undefined
        };
      }
      if (request === 'firebase/functions') {
        return { getFunctions: () => ({}), connectFunctionsEmulator: () => undefined };
      }
      return origLoad.call(this, request, parent, isMain);
    };

    try {
      const firestoreServicePath = path.resolve(process.cwd(), 'src/services/firestoreService.ts');
      delete require.cache[firestoreServicePath];
      const fsSvc = require(firestoreServicePath);

      simulateMode = 'permission-denied';
      await assert.rejects(
        () => fsSvc.getApplicationsByInstitution('inst-1'),
        (err: any) => {
          assert.equal(err?.code, 'permission-denied');
          assert.ok(String(err?.message || '').includes('Sem autorização para ler as candidaturas'));
          return true;
        }
      );

      let subErr: any = null;
      const unsub = fsSvc.subscribeApplicationsByInstitution(
        'inst-1',
        () => undefined,
        (err: any) => {
          subErr = err;
        }
      );
      assert.ok(capturedOnError, 'subscribeApplicationsByInstitution deve registar callback de erro no onSnapshot');
      assert.equal(subErr?.code, 'permission-denied');
      assert.ok(String(subErr?.message || '').includes('permission-denied'));
      unsub();

      simulateMode = 'unavailable';
      await assert.rejects(
        () => fsSvc.getApplicationsByInstitution('inst-1'),
        (err: any) => {
          assert.equal(err?.code, 'unavailable');
          assert.ok(String(err?.message || '').includes('Falha de conexão ao servidor'));
          return true;
        }
      );

      assert.ok(
        formatApplicationsReadError({ code: 'unauthenticated' }).includes('Sessão não autenticada')
      );
    } finally {
      (Module as any)._load = origLoad;
    }
  });

  await runAsyncTest('7. Data apresentada mesmo quando só existe submittedAt + Cloud Function grava createdAt', async () => {
    const onlySubmittedAtApp: RegistrationApplication = {
      ...publicPortalApp,
      createdAt: undefined,
      submittedAt: '2026-12-16T08:15:00.000Z'
    };
    const dateSrc = resolveApplicationDateSource(onlySubmittedAtApp);
    assert.equal(dateSrc, '2026-12-16T08:15:00.000Z');
    const formatted = formatApplicationDateValue(dateSrc);
    assert.ok(formatted.length > 0 && formatted.includes('2026'), `Data formatada esperada, obtida: "${formatted}"`);

    // Verificar também no build compilado da Cloud Function submitPublicCourseApplicationCallable
    let capturedAppRecord: Record<string, any> | null = null;
    const origLoad = (Module as any)._load;
    (Module as any)._load = function (request: string, parent: any, isMain: boolean) {
      if (request === 'firebase-admin/app') {
        return { getApps: () => [{}], getApp: () => ({}), initializeApp: () => ({}) };
      }
      if (request === 'firebase-admin/auth') {
        return { getAuth: () => ({ setCustomUserClaims: async () => undefined }) };
      }
      if (request === 'firebase-admin/firestore') {
        const fakeDb = {
          collection: (colName: string) => ({
            doc: (docId: string) => ({
              path: `${colName}/${docId}`,
              collection: (sub: string) => ({
                doc: (subId: string) => ({ path: `${colName}/${docId}/${sub}/${subId}` })
              })
            })
          }),
          runTransaction: async (cb: any) => {
            const tx = {
              get: async (ref: any) => {
                if (ref.path === 'publicInstitutions/moztechwave') {
                  return {
                    exists: true,
                    data: () => ({
                      institutionId: 'inst-1',
                      name: 'Moztechwave',
                      onlineRegistrationConfig: {
                        isOpen: true,
                        coursesConfig: [{ courseId: 'course-1', active: true, vacancies: 30, filledVacancies: 0, price: 1500 }]
                      }
                    })
                  };
                }
                if (ref.path === 'institutions/inst-1') {
                  return { exists: true, data: () => ({ status: 'Ativa' }) };
                }
                return { exists: false, data: () => undefined };
              },
              set: (ref: any, data: Record<string, any>) => {
                if (String(ref.path || '').startsWith('applications/')) {
                  capturedAppRecord = data;
                }
              }
            };
            return cb(tx);
          }
        };
        return { getFirestore: () => fakeDb, FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' } };
      }
      if (request === 'firebase-functions/v2/https') {
        class HttpsError extends Error {
          code: string;
          constructor(code: string, message: string) {
            super(message);
            this.code = code;
          }
        }
        return { onCall: (fn: any) => fn, HttpsError };
      }
      if (request === 'firebase-functions/v2/firestore') {
        return { onDocumentCreated: (_path: string, fn: any) => fn };
      }
      return origLoad.call(this, request, parent, isMain);
    };

    try {
      const fnPath = path.resolve(process.cwd(), 'firebase/functions/lib/index.js');
      delete require.cache[fnPath];
      const compiledFn = require(fnPath);
      const res = await compiledFn.submitPublicCourseApplicationCallable({
        data: {
          institutionId: 'inst-1',
          slug: 'moztechwave',
          branchId: 'branch-1-maputo',
          courseId: 'course-1',
          courseName: 'Informática Aplicada',
          fullName: 'Joana Alberto Sitoe',
          documentType: 'BI',
          documentNumber: '030100123456B',
          phone: '841112233',
          email: 'joana@exemplo.mz',
          termsAccepted: true,
          privacyAccepted: true
        },
        auth: null
      });
      assert.equal(res.ok, true);
      assert.ok(capturedAppRecord, 'appRecord deve ser gravado em applications/{appId}');
      assert.equal((capturedAppRecord as any).origin, 'online_portal');
      assert.ok((capturedAppRecord as any).submittedAt, 'Cloud Function deve gravar submittedAt');
      assert.ok((capturedAppRecord as any).createdAt, 'Cloud Function deve gravar createdAt');
    } finally {
      (Module as any)._load = origLoad;
    }
  });

  await runAsyncTest('8. Aprovação continua funcional sem alterar modelo de alunos/matrículas', () => {
    const approvedApp: RegistrationApplication = {
      ...publicPortalApp,
      status: 'Aprovada',
      analysisNotes: 'Documentação conferida pela Secretaria.',
      analyzedBy: 'Secretaria Moztechwave',
      analyzedAt: '16/12/2026 09:00'
    };

    // Mantém visibilidade após aprovação em qualquer polo (Nacala / Mathapue / Central) e gera WhatsApp normalmente
    const visibleAfterApproval = filterScopedApplications({
      applications: [approvedApp],
      institutionId: 'inst-1',
      activeBranchId: 'branch-1-nacala',
      institutionBranches: mozBranches
    });
    assert.equal(visibleAfterApproval.length, 1);
    assert.equal(visibleAfterApproval[0].status, 'Aprovada');

    const whatsappPayload = buildApprovedCandidateWhatsAppMessage({
      candidate: approvedApp,
      institution: moztechwave
    });
    assert.equal(whatsappPayload.phone, '841112233');
    assert.ok(whatsappPayload.message.includes('APROVADA'));

    // Confirmar que AppContext mantém approveApplication intacta e CandidatesManagementView usa resolveApplicationDateSource
    const appCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AppContext.tsx'), 'utf-8');
    const candViewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/views/secretariat/CandidatesManagementView.tsx'), 'utf-8');
    assert.ok(appCtxSrc.includes('const approveApplication = async'));
    assert.ok(candViewSrc.includes('resolveApplicationDateSource(candidate)'));
    assert.ok(candViewSrc.includes('applicationsError'));
  });

  console.log('\nTodos os 8 cenários de visibilidade, erros e datas passaram com sucesso.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
