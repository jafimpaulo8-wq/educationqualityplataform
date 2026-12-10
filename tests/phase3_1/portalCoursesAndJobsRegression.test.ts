import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPublicInstitutionFromModel,
  cachePublishedPublicInstitutionLocal,
  executePublishPublicInstitutionTransaction,
  extractPublishedPublicCourses,
  getClientDirectWriteOverflowReasons,
  markPublicPortalUnpublishedLocal,
  mergePublishedPublicCatalog,
  sanitizePublicInstitutionForClientDirectWrite,
  validateInstitutionalImageInput
} from '../../src/services/publicInstitutionService';
import { CEU_AZUL_INSTITUTION } from '../../src/data/ceuAzulData';
import { COLEGIO_CEU_AZUL_INSTITUTION } from '../../src/data/colegioCeuAzulRecruitmentData';
import { INITIAL_INSTITUTIONS } from '../../src/data/mockData';
import { resolveDefaultInstitutionLogo } from '../../src/assets/institutionLogos';
import { resolveInstitutionIdentity } from '../../src/utils/institutionIdentity';
import {
  canActorManageJobVacancies,
  canActorReviewJobApplications,
  isVacancyWithinDeadline,
  validateJobVacancyInput
} from '../../src/services/jobRecruitmentService';
import { buildMoztechwaveInstitutionModel } from '../../src/services/moztechwaveBootstrap';
import { Institution, OnlineCourseConfig } from '../../src/types';

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

async function main() {
  console.log('Running SIGAR PRO portal courses & job vacancies regression tests...\n');

  await check('1. sanitizePublicInstitutionForClientDirectWrite strips unexpected nested keys and enforces Firestore rules bounds', () => {
    const manyCourses: OnlineCourseConfig[] = Array.from({ length: 35 }, (_, idx) => ({
      courseId: `crs-${idx + 1}`,
      courseName: `Curso ${idx + 1}`,
      category: 'Formação',
      active: idx >= 3, // first 3 inactive to test active-first sorting
      price: 1500,
      monthlyFee: 2000,
      duration: '6 Meses',
      requirements: ['BI'],
      vacancies: 30,
      filledVacancies: 0,
      regimes: ['Laboral'],
      shifts: ['Manhã'],
      // Inject unexpected key that would fail firestore.rules keys().hasOnly()
      ...( { legacyInternalTag: 'should-be-stripped', adminNote: 'secret' } as any )
    }));

    const dirtyPayload: any = {
      id: 'centro-teste',
      institutionId: 'inst-teste-1',
      slug: 'centro-teste',
      name: 'Centro Teste Multi-Tenant',
      code: 'CT-01',
      type: 'centro_formacao',
      phone: '+258840000000',
      email: 'contato@centroteste.mz',
      address: 'Rua 1',
      city: 'Nacala',
      province: 'Nampula',
      mpesaNumber: '841112223',
      secretKey: 'should-never-appear',
      branches: Array.from({ length: 18 }, (_, i) => ({
        id: `b-${i + 1}`,
        institutionId: 'inst-teste-1',
        name: `Polo ${i + 1}`,
        code: `P-${i + 1}`,
        phone: '',
        email: '',
        address: '',
        city: 'Nacala',
        province: 'Nampula',
        secretBranchPin: '9999'
      })),
      onlineRegistrationConfig: {
        institutionId: 'inst-teste-1',
        isOpen: true,
        title: 'Inscrições Abertas',
        description: 'Portal Teste',
        startDate: '',
        endDate: '',
        academicYear: '2026',
        semester: '1º Semestre',
        requiredFields: {
          email: 'opcional',
          phone: 'obrigatorio',
          documentNumber: 'obrigatorio',
          birthDate: 'obrigatorio',
          gender: 'obrigatorio',
          province: 'opcional',
          city: 'opcional',
          address: 'opcional',
          guardianName: 'opcional',
          guardianPhone: 'opcional',
          guardianRelationship: 'oculto',
          authorizedPickupPersons: 'oculto',
          nuit: 'opcional',
          previousSchool: 'opcional'
        },
        requiredDocuments: Array.from({ length: 30 }, (_, i) => `Doc ${i + 1}`),
        documentRequirements: {},
        customQuestions: Array.from({ length: 20 }, (_, i) => ({
          id: `q-${i + 1}`,
          question: `Pergunta ${i + 1}`,
          type: 'text' as const,
          required: false,
          extraField: 'strip-me'
        })),
        coursesConfig: manyCourses,
        autoApproveOnPayment: false,
        confirmationMessageTemplate: 'Obrigado',
        internalFlag: 'strip-me-too'
      },
      acceptedChannels: ['M-Pesa'],
      paymentMethods: {
        acceptedChannels: ['M-Pesa'],
        instructions: 'Pagar na secretaria',
        privateAccountPin: '1234'
      },
      updatedAt: new Date().toISOString()
    };

    const sanitized = sanitizePublicInstitutionForClientDirectWrite(dirtyPayload);
    assert.deepEqual(getClientDirectWriteOverflowReasons(sanitized), []);
    assert.equal((sanitized as any).mpesaNumber, undefined);
    assert.equal((sanitized as any).secretKey, undefined);
    assert.equal((sanitized.paymentMethods as any).privateAccountPin, undefined);
    assert.equal((sanitized.onlineRegistrationConfig as any).internalFlag, undefined);
    assert.equal(sanitized.branches?.length, 15);
    assert.equal((sanitized.branches?.[0] as any).secretBranchPin, undefined);
    assert.equal(sanitized.onlineRegistrationConfig?.customQuestions.length, 15);
    assert.equal((sanitized.onlineRegistrationConfig?.customQuestions[0] as any).extraField, undefined);
    assert.equal(sanitized.onlineRegistrationConfig?.requiredDocuments.length, 25);
    assert.equal(sanitized.onlineRegistrationConfig?.coursesConfig.length, 30);
    // Active courses sorted first, and unknown keys stripped
    assert.equal(sanitized.onlineRegistrationConfig?.coursesConfig[0].active, true);
    assert.equal((sanitized.onlineRegistrationConfig?.coursesConfig[0] as any).legacyInternalTag, undefined);
  });

  await check('2. Moztechwave bootstrap respects 30 courses / 15 branches and buildPublicInstitutionFromModel passes rules overflow', () => {
    const extraCourses: OnlineCourseConfig[] = Array.from({ length: 25 }, (_, i) => ({
      courseId: `crs-custom-${i + 1}`,
      courseName: `Curso Extra ${i + 1}`,
      category: 'Geral',
      active: true,
      price: 1000,
      monthlyFee: 1500,
      duration: '3 Meses',
      requirements: ['BI'],
      vacancies: 25,
      filledVacancies: 0,
      regimes: ['Laboral'],
      shifts: ['Manhã']
    }));

    const moz = buildMoztechwaveInstitutionModel({
      onlineRegistrationConfig: {
        institutionId: 'inst-1',
        isOpen: true,
        title: 'Inscrições Moztechwave',
        description: 'Teste',
        startDate: '',
        endDate: '',
        academicYear: '2026',
        semester: '',
        requiredFields: {
          email: 'opcional',
          phone: 'obrigatorio',
          documentNumber: 'obrigatorio',
          birthDate: 'obrigatorio',
          gender: 'obrigatorio',
          province: 'opcional',
          city: 'opcional',
          address: 'opcional',
          guardianName: 'opcional',
          guardianPhone: 'opcional',
          guardianRelationship: 'oculto',
          authorizedPickupPersons: 'oculto',
          nuit: 'opcional',
          previousSchool: 'opcional'
        },
        requiredDocuments: [],
        customQuestions: [],
        coursesConfig: extraCourses,
        autoApproveOnPayment: false,
        confirmationMessageTemplate: ''
      }
    } as Partial<Institution> as Institution);

    assert.equal(moz.onlineRegistrationConfig?.coursesConfig.length, 30);
    const pub = buildPublicInstitutionFromModel(moz);
    assert.deepEqual(getClientDirectWriteOverflowReasons(pub), []);
  });

  await check('3. Job vacancy RBAC enforces multi-institution isolation and allows verified Ceu Azul director', () => {
    const ceuDirectorNoProfile = {
      uid: 'uid-ceu-dir',
      name: 'Jafim Paulo',
      role: 'DIRETOR',
      email: 'jafimpaulo8@gmail.com',
      emailVerified: true
    };
    assert.equal(canActorManageJobVacancies(ceuDirectorNoProfile, 'ceu-azul-nacala'), true);
    assert.equal(canActorReviewJobApplications(ceuDirectorNoProfile, 'ceu-azul-nacala'), true);
    assert.equal(canActorManageJobVacancies(ceuDirectorNoProfile, 'inst-1'), false);
    assert.equal(canActorReviewJobApplications(ceuDirectorNoProfile, 'inst-1'), false);

    const instASec = {
      uid: 'uid-sec-a',
      name: 'Secretaria A',
      role: 'SECRETARIA',
      institutionId: 'inst-a',
      email: 'sec@insta.mz',
      emailVerified: true
    };
    assert.equal(canActorManageJobVacancies(instASec, 'inst-a'), true);
    assert.equal(canActorManageJobVacancies(instASec, 'inst-b'), false);

    const validVac = validateJobVacancyInput('inst-a', {
      title: 'Formador de Informática',
      description: 'Ministrar módulos práticos de programação web e redes.',
      requirements: ['Licenciatura em Informática'],
      location: 'Nacala Porto',
      contractType: 'Tempo Inteiro',
      deadline: '2099-12-31',
      requiredAttachments: ['Currículo (CV)'],
      status: 'publicada'
    });
    assert.equal(validVac.valid, true);
    assert.equal(isVacancyWithinDeadline({ status: 'publicada', deadline: '2099-12-31' }), true);
    assert.equal(isVacancyWithinDeadline({ status: 'rascunho', deadline: '2099-12-31' }), false);
  });

  await check('4. firestore.rules and firebase/firestore.rules are identical and keep all required markers', () => {
    const rootRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const fbRules = fs.readFileSync(path.resolve(process.cwd(), 'firebase/firestore.rules'), 'utf8');
    assert.equal(rootRules, fbRules);
    for (const marker of [
      'function isActiveUserDoc()',
      'function canManageCourses(instId)',
      'function canPublishPublicPortal(instId)',
      'branches.size() <= 15',
      'courses.size() <= 30',
      'isCourseOpenAndAvailableAt(pub.onlineRegistrationConfig.coursesConfig, 29, targetCourseId)',
      'function isVerifiedCeuAzulDirector()',
      'function isActiveCeuAzulDirector(instId)',
      "slug == 'ceu-azul-nacala' &&"
    ]) {
      assert.ok(rootRules.includes(marker), `Missing marker: ${marker}`);
    }
  });

  await check('5. Ceu Azul payload satisfies all firestore.rules allowlists and limits', () => {
    const pub = sanitizePublicInstitutionForClientDirectWrite(
      buildPublicInstitutionFromModel(CEU_AZUL_INSTITUTION as Institution)
    );
    assert.deepEqual(getClientDirectWriteOverflowReasons(pub), []);
    assert.equal(pub.slug, 'ceu-azul-nacala');
    assert.equal(pub.institutionId, 'ceu-azul-nacala');
    assert.ok(pub.id === pub.slug || pub.id === pub.institutionId);

    const allowedRootKeys = new Set([
      'id', 'institutionId', 'slug', 'slugAliases', 'name', 'code', 'sigla', 'type',
      'nuit', 'licenseNumber', 'phone', 'phoneAlt', 'email', 'whatsapp',
      'address', 'city', 'province', 'logoUrl', 'emblemUrl', 'faviconUrl',
      'slogan', 'primaryColor', 'accentColor', 'branches',
      'onlineRegistrationConfig', 'acceptedChannels', 'paymentMethods',
      'termsAndConditions', 'privacyPolicy', 'updatedAt'
    ]);
    for (const k of Object.keys(pub)) {
      assert.ok(allowedRootKeys.has(k), `Disallowed root key: ${k}`);
    }

    const allowedBranchKeys = new Set([
      'id', 'institutionId', 'name', 'code', 'phone', 'email',
      'address', 'city', 'province', 'isMainBranch', 'isHeadquarter',
      'status', 'createdAt'
    ]);
    for (const b of pub.branches || []) {
      for (const k of Object.keys(b)) {
        assert.ok(allowedBranchKeys.has(k), `Disallowed branch key: ${k}`);
      }
    }

    const allowedCourseKeys = new Set([
      'courseId', 'courseName', 'category', 'active', 'price', 'monthlyFee',
      'duration', 'requirements', 'vacancies', 'filledVacancies',
      'regimes', 'shifts', 'documents'
    ]);
    for (const c of pub.onlineRegistrationConfig?.coursesConfig || []) {
      for (const k of Object.keys(c)) {
        assert.ok(allowedCourseKeys.has(k), `Disallowed coursesConfig key: ${k}`);
      }
    }
  });

  await check('6. executePublishPublicInstitutionTransaction allows legacy Ceu Azul and Super Admin repair while blocking hijack', async () => {
    const pubData = sanitizePublicInstitutionForClientDirectWrite(
      buildPublicInstitutionFromModel(CEU_AZUL_INSTITUTION as Institution)
    );
    let writtenPub: Record<string, any> | null = null;
    let writtenIndex: Record<string, any> | null = null;

    await executePublishPublicInstitutionTransaction(
      {
        getIndex: async () => ({ exists: () => true, data: () => ({ slugs: ['moztechwave'] }) }),
        getPub: async () => ({ exists: () => true, data: () => ({ institutionId: 'CEU-AZUL-001', slug: 'ceu-azul-nacala' }) }),
        getPriv: async () => ({ exists: () => false, data: () => undefined }),
        setPub: (_s, d) => {
          writtenPub = d;
        },
        deletePub: () => {},
        setIndex: (d) => {
          writtenIndex = d;
        },
        setPrivPublishedFalse: () => {}
      },
      {
        slug: 'ceu-azul-nacala',
        institutionId: 'ceu-azul-nacala',
        publicData: pubData,
        isSuperAdmin: true,
        nowIso: '2026-12-04T00:00:00.000Z'
      }
    );

    assert.equal(writtenPub?.['institutionId'], 'ceu-azul-nacala');
    assert.deepEqual(writtenIndex?.['slugs'], ['moztechwave', 'ceu-azul-nacala']);

    await assert.rejects(
      () =>
        executePublishPublicInstitutionTransaction(
          {
            getIndex: async () => ({ exists: () => true, data: () => ({ slugs: ['moztechwave'] }) }),
            getPub: async () => ({ exists: () => true, data: () => ({ institutionId: 'inst-1', slug: 'moztechwave' }) }),
            getPriv: async () => ({ exists: () => false, data: () => undefined }),
            setPub: () => {},
            deletePub: () => {},
            setIndex: () => {},
            setPrivPublishedFalse: () => {}
          },
          {
            slug: 'moztechwave',
            institutionId: 'outra-inst',
            publicData: { ...pubData, institutionId: 'outra-inst', slug: 'moztechwave', id: 'moztechwave' },
            isSuperAdmin: false
          }
        ),
      /Operação bloqueada/
    );
  });

  await check('7. Multi-institution public catalog exposes all accredited institutions, handles local sync & unpublish cleanly, and omits empty documentRequirements', () => {
    const storeMap = new Map<string, string>();
    const prevStorage = (globalThis as any).localStorage;
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      },
      clear: () => storeMap.clear()
    };

    try {
      const merged = mergePublishedPublicCatalog([]);
      const slugs = merged.map((i) => i.slug);
      for (const expectedSlug of ['ceu-azul-nacala', 'colegio-ceu-azul', 'moztechwave', 'ctim', 'ipcb', 'apn']) {
        assert.ok(slugs.includes(expectedSlug), `Slug institucional esperado ausente no catálogo: ${expectedSlug}`);
      }

      const courses = extractPublishedPublicCourses(merged);
      assert.ok(courses.length > 0, 'Catálogo público deve expor cursos publicados');

      // Test explicit unpublish removes institution from merged catalog, even if built-in
      markPublicPortalUnpublishedLocal('ctim', 'inst-2');
      const afterUnpublish = mergePublishedPublicCatalog([]);
      assert.equal(afterUnpublish.some((i) => i.slug === 'ctim'), false, 'Instituição despublicada não deve aparecer');

      // Re-publishing restores it into catalog cleanly
      const ctimBuilt = merged.find((i) => i.slug === 'ctim')!;
      cachePublishedPublicInstitutionLocal(ctimBuilt);
      const afterRepublish = mergePublishedPublicCatalog([]);
      assert.equal(afterRepublish.some((i) => i.slug === 'ctim'), true, 'Instituição republicada deve voltar ao catálogo');

      // Empty documentRequirements must be omitted so older Firestore rules don't reject writes
      const ceuBuilt = buildPublicInstitutionFromModel(CEU_AZUL_INSTITUTION as Institution);
      assert.equal('documentRequirements' in (ceuBuilt.onlineRegistrationConfig || {}), false);

      const viewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/views/public/PublicRegistrationView.tsx'), 'utf8');
      assert.equal(viewSrc.includes('KNOWN_INSTITUTIONS'), false);
      assert.ok(viewSrc.includes('fetchPublishedPublicInstitutionStrict'));
      assert.ok(viewSrc.includes('resolvePublicInstitutionStrictWithAliases'));
    } finally {
      if (prevStorage === undefined) {
        delete (globalThis as any).localStorage;
      } else {
        (globalThis as any).localStorage = prevStorage;
      }
    }
  });

  await check('8. All built-in institutions, courses, portal views, links and browser tabs expose institution-specific logos and names', () => {
    const knownModels: Institution[] = [
      CEU_AZUL_INSTITUTION,
      COLEGIO_CEU_AZUL_INSTITUTION,
      ...INITIAL_INSTITUTIONS
    ];

    for (const inst of knownModels) {
      const identity = resolveInstitutionIdentity(inst);
      assert.equal(identity.hasInstitution, true);
      assert.equal(identity.isLogoConfigured, true, `Logo ausente para ${inst.name}`);
      assert.ok(identity.logoUrl.startsWith('data:image/svg+xml;'), `SVG crest esperado para ${inst.name}`);
      const imgCheck = validateInstitutionalImageInput(identity.logoUrl, { label: 'Logótipo' });
      assert.equal(imgCheck.valid, true, imgCheck.error || `Logo inválido para ${inst.name}`);

      const pub = sanitizePublicInstitutionForClientDirectWrite(buildPublicInstitutionFromModel(inst));
      assert.ok(pub.logoUrl?.startsWith('data:image/svg+xml;'), `Public logo ausente para ${pub.slug}`);
      assert.ok(pub.faviconUrl?.startsWith('data:image/svg+xml;'), `Public favicon ausente para ${pub.slug}`);
      assert.deepEqual(getClientDirectWriteOverflowReasons(pub), []);
    }

    // Even if a known built-in model arrives without logoUrl, fallback resolves its official crest
    const strippedCeuIdentity = resolveInstitutionIdentity({ id: 'ceu-azul-nacala', name: 'Centro Infantil Céu Azul' });
    assert.ok(strippedCeuIdentity.logoUrl.startsWith('data:image/svg+xml;'));
    assert.equal(resolveDefaultInstitutionLogo('colegio-ceu-azul').startsWith('data:image/svg+xml;'), true);

    // Arbitrary custom empty institution preserves isLogoConfigured: false
    const arbitraryEmpty = resolveInstitutionIdentity({ id: 'custom-empty-99', name: 'Escola Nova' });
    assert.equal(arbitraryEmpty.isLogoConfigured, false);

    // Published public courses include instLogoUrl for cards/modals
    const builtPublicList = knownModels.map((m) => buildPublicInstitutionFromModel(m));
    const courses = extractPublishedPublicCourses(builtPublicList);
    assert.ok(courses.length > 0);
    for (const course of courses) {
      assert.ok(course.instLogoUrl && course.instLogoUrl.startsWith('data:image/'), `Curso ${course.name} sem instLogoUrl`);
    }

    // Verify all portals and link hubs wire InstitutionLogoBadge and browser tab sync
    const docSyncSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/common/DocumentIdentitySync.tsx'), 'utf8');
    assert.ok(docSyncSrc.includes('isPublicJobsPath'));
    assert.ok(docSyncSrc.includes('Portal de Vagas —'));
    assert.ok(docSyncSrc.includes('Portal de Inscrições —'));
    assert.ok(docSyncSrc.includes('Portal de Pagamentos —'));

    for (const relPath of [
      'src/components/public/PublicPortalLanding.tsx',
      'src/views/public/PublicRegistrationView.tsx',
      'src/views/public/PublicJobsView.tsx',
      'src/views/finance/IndependentPaymentPortalView.tsx',
      'src/views/courses/CoursesManagementView.tsx',
      'src/views/recruitment/RecruitmentManagerView.tsx',
      'src/views/secretariat/PrivateRegistrationView.tsx',
      'src/views/student_portal/StudentPortalView.tsx',
      'src/views/teachers/TeacherPortalView.tsx'
    ]) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      assert.ok(content.includes('InstitutionLogoBadge'), `${relPath} deve usar InstitutionLogoBadge`);
    }

    const jobsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/views/public/PublicJobsView.tsx'), 'utf8');
    assert.ok(jobsSrc.includes('setPublicPortalIdentity'), 'PublicJobsView deve sincronizar publicPortalIdentity para separador/favicon');
  });

  console.log('\nAll portal courses & job vacancies regression tests passed.');
}

main().catch((err) => {
  console.error('Regression tests failed:', err);
  process.exit(1);
});
