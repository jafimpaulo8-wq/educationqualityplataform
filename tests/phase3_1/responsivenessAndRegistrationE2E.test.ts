import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateRegistrationStep,
  validateFullRegistration,
  createEmptyOnlineRegistrationConfig,
  RegistrationFormInput
} from '../../src/utils/registrationConfigUtils';
import { CEU_AZUL_INSTITUTION } from '../../src/data/ceuAzulData';
import { INITIAL_INSTITUTIONS } from '../../src/data/mockData';
import { OnlineCourseConfig, OnlineRegistrationConfig } from '../../src/types';
import { validateCourseApplicationServerPayload } from '../../firebase/functions/src/validation';

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

function readWorkspaceFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

async function main() {
  console.log('Running SIGAR PRO global responsiveness & registration E2E checks...\n');

  await check('1. Sidebar, Main Container, MobileBottomNav & Navbar enforce exact 1280px (xl:) / 768px (md:) responsive breakpoints', () => {
    const appSrc = readWorkspaceFile('src/App.tsx');
    assert.ok(appSrc.includes('xl:pl-72'), 'App.tsx deve usar xl:pl-72 (1280px+) em vez de lg:pl-72');
    assert.ok(appSrc.includes('overflow-x-clip'), 'App.tsx deve impedir overflow horizontal com overflow-x-clip');
    assert.ok(appSrc.includes('min-w-0'), 'App.tsx <main> deve ter min-w-0');

    const sidebarSrc = readWorkspaceFile('src/components/Sidebar.tsx');
    assert.ok(sidebarSrc.includes('xl:hidden'), 'Sidebar deve ocultar backdrop e botão X em >=1280px (xl:hidden)');
    assert.ok(sidebarSrc.includes('xl:translate-x-0'), 'Sidebar deve permanecer fixa apenas em >=1280px (xl:translate-x-0)');

    const bottomNavSrc = readWorkspaceFile('src/components/MobileBottomNav.tsx');
    assert.ok(bottomNavSrc.includes('md:hidden'), 'MobileBottomNav deve aparecer só em telemóveis (<768px)');

    const navbarSrc = readWorkspaceFile('src/components/Navbar.tsx');
    assert.ok(navbarSrc.includes('xl:hidden') && navbarSrc.includes('xl:flex'), 'Navbar pública deve alinhar breakpoints em 1280px (xl:)');
  });

  await check('2. AppHeader simplifies top bar and moves secondary controls inside profile dropdown', () => {
    const headerSrc = readWorkspaceFile('src/components/AppHeader.tsx');
    assert.ok(headerSrc.includes('xl:hidden'), 'Botão ☰ do AppHeader deve aparecer abaixo de 1280px (xl:hidden)');
    assert.ok(headerSrc.includes('isProfileMenuOpen'), 'AppHeader deve usar menu dropdown de perfil');
    assert.ok(headerSrc.includes('aria-haspopup="menu"'), 'Botão do perfil deve expor aria-haspopup="menu"');
    assert.ok(headerSrc.includes('Personalizar Aparência e Cores'), 'Tema e personalização preservados no dropdown');
    assert.ok(headerSrc.includes('Carteira MOZCOIN'), 'Saldo MOZCOIN preservado no dropdown');
    assert.ok(headerSrc.includes('Filial Activa'), 'Selector de Filial disponível também no dropdown mobile');
    assert.ok(headerSrc.includes("setLanguage('pt')") && headerSrc.includes("setLanguage('en')"), 'Idioma PT/EN preservado no dropdown');
  });

  await check('3. CenterDashboard & Management views apply max-w-[1600px], min-w-0, mobile cards, and horizontal scroll containment', () => {
    const dashSrc = readWorkspaceFile('src/views/center/CenterDashboard.tsx');
    assert.ok(dashSrc.includes('max-w-[1600px]'), 'CenterDashboard deve usar max-w-[1600px] sem espaço vazio excessivo');
    assert.ok(dashSrc.includes('flex flex-col gap-5'), 'Hero do dashboard deve empilhar identidade e ações para nunca comprimir o título');
    assert.ok(!dashSrc.includes('SIVERC 2.0 Homologado'), 'Selo SIVERC 2.0 Homologado removido do dashboard');
    assert.ok(dashSrc.includes('min-w-0 flex-1'), 'Título da instituição no dashboard deve ter min-w-0 flex-1 para não comprimir letras');

    const candSrc = readWorkspaceFile('src/views/secretariat/CandidatesManagementView.tsx');
    assert.ok(candSrc.includes('md:hidden divide-y'), 'CandidatesManagementView deve renderizar cards móveis abaixo de 768px');
    assert.ok(!candSrc.includes('bg-emerald-400 animate-pulse'), 'CandidatesManagementView removeu animate-pulse decorativo do cabeçalho');

    const finSrc = readWorkspaceFile('src/views/finance/FinanceModuleView.tsx');
    assert.ok(finSrc.includes('overflow-x-auto max-w-full'), 'Tabs financeiras devem permitir scroll limpo sem overflow global');

    const pdtSrc = readWorkspaceFile('src/components/common/ProfessionalDataTable.tsx');
    assert.ok(pdtSrc.includes('w-full min-w-0'), 'ProfessionalDataTable deve ter w-full min-w-0');
  });

  await check('4. PublicRegistrationView includes review card, double-click mutex, inline error banner & strict submission validation', () => {
    const pubRegSrc = readWorkspaceFile('src/views/public/PublicRegistrationView.tsx');
    assert.ok(pubRegSrc.includes('id="review-summary-card"'), 'Passo 5 deve incluir Resumo da Candidatura antes de Submeter');
    assert.ok(pubRegSrc.includes('submittingRef.current || isSubmitting'), 'handleSubmit deve possuir mutex síncrono anti duplo clique');
    assert.ok(pubRegSrc.includes('submitErrorMsg'), 'handleSubmit deve expor erro inline no Passo 5');
    assert.ok(!pubRegSrc.includes('const freshInst = freshRes.institution || resolvedPublicInst'), 'Submissão não pode usar fallback local fantasma');
    assert.ok(pubRegSrc.includes('isTransportOrIamFallback'), 'Callable fallback deve aceitar fallback em erro de rede/IAM');

    const appCtxSrc = readWorkspaceFile('src/context/AppContext.tsx');
    assert.ok(appCtxSrc.includes('isPortalOrCourseSync && isPermOrMissing'), 'persistInstitutionAndPublicState deve tentar gravação parcial pública se escrita total privada falhar');
  });

  await check('5. Multi-institution Registration E2E & server validation (Child Center guardianPhone vs Technical Institute)', () => {
    // A) Instituição 1: Centro Infantil Céu Azul (usa telefone do encarregado, telefone do aluno opcional/oculto)
    const ceuInst = CEU_AZUL_INSTITUTION;
    const baseCeuCfg = createEmptyOnlineRegistrationConfig(ceuInst);
    const ceuCfg: OnlineRegistrationConfig = {
      ...(ceuInst.onlineRegistrationConfig as OnlineRegistrationConfig),
      requiredFields: {
        ...baseCeuCfg.requiredFields,
        phone: 'oculto',
        email: 'opcional',
        documentNumber: 'opcional',
        birthDate: 'obrigatorio',
        gender: 'obrigatorio',
        guardianName: 'obrigatorio',
        guardianPhone: 'obrigatorio'
      }
    };
    const ceuCourses: OnlineCourseConfig[] = ceuCfg.coursesConfig.map((c) => ({ ...c, active: true }));

    const childInput: RegistrationFormInput = {
      selectedCourseId: ceuCourses[0].courseId,
      fullName: 'Amina Hassane',
      documentNumber: '',
      birthDate: '2024-03-10',
      gender: 'Feminino',
      phone: '',
      email: '',
      province: 'Nampula',
      city: 'Nacala Porto',
      address: 'Bairro Maiaia',
      guardianName: 'Fátima Hassane',
      guardianPhone: '849012345',
      guardianRelationship: 'Mãe',
      authorizedPickupPersons: 'Fátima Hassane',
      nuit: '',
      previousSchool: '',
      customAnswers: Object.fromEntries(
        (ceuCfg.customQuestions || []).filter((q) => q.required).map((q) => [q.id, 'Sem alergias'])
      ),
      uploadedDocs: Object.fromEntries(
        (ceuCfg.requiredDocuments || []).map((docName) => [docName, { fileName: `${docName}.pdf` }])
      ),
      termsAccepted: true,
      privacyAccepted: true
    };

    for (let step = 1; step <= 5; step++) {
      const stepRes = validateRegistrationStep(step, childInput, ceuCfg, ceuCourses);
      assert.equal(stepRes.valid, true, `Passo ${step} Céu Azul falhou: ${stepRes.errors.join(', ')}`);
    }
    const fullChild = validateFullRegistration(childInput, ceuCfg, ceuCourses);
    assert.equal(fullChild.valid, true, fullChild.errors.join(', '));

    const serverChildPayload = validateCourseApplicationServerPayload({
      institutionId: ceuInst.id,
      slug: ceuInst.slug,
      courseId: ceuCourses[0].courseId,
      courseName: ceuCourses[0].courseName,
      fullName: childInput.fullName,
      birthDate: childInput.birthDate,
      gender: childInput.gender,
      phone: '',
      guardianName: childInput.guardianName,
      guardianPhone: childInput.guardianPhone,
      email: '',
      documentNumber: '',
      termsAccepted: true,
      privacyAccepted: true
    });
    assert.equal(serverChildPayload.ok, true, 'Validação do servidor deve aceitar guardianPhone quando telefone próprio da criança está vazio');

    // B) Instituição 2: Centro Técnico Profissional Moztechwave (isolada da primeira)
    const mozInst = { ...INITIAL_INSTITUTIONS[0], type: 'centro_formacao' as const };
    const baseMozCfg = createEmptyOnlineRegistrationConfig(mozInst);
    const mozCfg: OnlineRegistrationConfig = {
      ...(mozInst.onlineRegistrationConfig as OnlineRegistrationConfig),
      institutionId: mozInst.id,
      coursesConfig: [
        {
          courseId: 'crs-moz-1',
          courseName: 'Electricidade Industrial',
          category: 'Eletricidade',
          active: true,
          price: 1500,
          monthlyFee: 3500,
          duration: '6 Meses',
          requirements: ['BI'],
          vacancies: 40,
          filledVacancies: 0,
          regimes: ['Laboral'],
          shifts: ['Manhã']
        }
      ],
      requiredFields: {
        ...baseMozCfg.requiredFields,
        phone: 'obrigatorio',
        documentNumber: 'obrigatorio'
      },
      requiredDocuments: [],
      customQuestions: []
    };

    const techInput: RegistrationFormInput = {
      selectedCourseId: 'crs-moz-1',
      fullName: 'Carlos Mário Ernesto',
      documentNumber: '030100123456B',
      birthDate: '2001-08-22',
      gender: 'Masculino',
      phone: '842223344',
      email: 'carlos@exemplo.mz',
      province: 'Nampula',
      city: 'Nacala Porto',
      address: '',
      guardianName: '',
      guardianPhone: '',
      guardianRelationship: '',
      authorizedPickupPersons: '',
      nuit: '',
      previousSchool: '',
      customAnswers: {},
      uploadedDocs: {},
      termsAccepted: true,
      privacyAccepted: true
    };
    const fullTech = validateFullRegistration(techInput, mozCfg, mozCfg.coursesConfig);
    assert.equal(fullTech.valid, true, fullTech.errors.join(', '));

    // C) Garantir que inscrição de Instituição B num curso da Instituição A falha estritamente
    const crossTenantCheck = validateFullRegistration(
      { ...techInput, selectedCourseId: ceuCourses[0].courseId },
      mozCfg,
      mozCfg.coursesConfig
    );
    assert.equal(crossTenantCheck.valid, false, 'Curso de outra instituição não pode passar validação multi-instituição');
  });

  await check('6. firestore.rules and firebase/firestore.rules remain 100% byte-identical', () => {
    const rootRules = readWorkspaceFile('firestore.rules');
    const fbRules = readWorkspaceFile('firebase/firestore.rules');
    assert.equal(rootRules, fbRules);
  });

  await check('7. All portal/course publication flows explicitly surface localSyncedOnly instead of masking remote sync failures', () => {
    const appCtxSrc = readWorkspaceFile('src/context/AppContext.tsx');
    const candSrc = readWorkspaceFile('src/views/secretariat/CandidatesManagementView.tsx');
    const coursesSrc = readWorkspaceFile('src/views/courses/CoursesManagementView.tsx');
    const pubRegSrc = readWorkspaceFile('src/views/public/PublicRegistrationView.tsx');
    const landingSrc = readWorkspaceFile('src/components/public/PublicPortalLanding.tsx');
    const mozSeedSrc = readWorkspaceFile('src/services/moztechwaveBootstrap.ts');
    const ceuSeedSrc = readWorkspaceFile('src/services/ceuAzulBootstrap.ts');

    assert.ok(appCtxSrc.includes('if (syncRes.localSyncedOnly)'), 'AppContext deve distinguir syncRes.localSyncedOnly');
    assert.ok(candSrc.includes('if (syncRes.localSyncedOnly)'), 'CandidatesManagementView deve distinguir syncRes.localSyncedOnly');
    assert.ok(coursesSrc.includes('if (syncRes.localSyncedOnly)') && coursesSrc.includes('if (result.localSyncedOnly)'), 'CoursesManagementView deve distinguir localSyncedOnly na edição e no bootstrap');
    assert.ok(pubRegSrc.includes('if (publishedOk && localOnly)'), 'PublicRegistrationView deve distinguir localSyncedOnly');
    assert.ok(landingSrc.includes('if (publishedOk && localOnly)'), 'PublicPortalLanding deve distinguir localSyncedOnly');
    assert.ok(mozSeedSrc.includes('localSyncedOnly = Boolean(syncRes.localSyncedOnly)'), 'moztechwaveBootstrap deve propagar localSyncedOnly');
    assert.ok(ceuSeedSrc.includes('localSyncedOnly = Boolean(syncRes.localSyncedOnly)'), 'ceuAzulBootstrap deve propagar localSyncedOnly');
  });

  await check('8. Modal tables wrap <table> in overflow-x-auto to prevent mobile overflow', () => {
    const birthdaySrc = readWorkspaceFile('src/components/dashboard/BirthdaysAndNotesPanel.tsx');
    const annPrintSrc = readWorkspaceFile('src/views/communication/components/AnnouncementPrintModal.tsx');

    assert.ok(birthdaySrc.includes('<div className="overflow-x-auto">\n                  <table'), 'BirthdaysAndNotesPanel deve envolver <table> em overflow-x-auto');
    assert.ok(annPrintSrc.includes('<div className="overflow-x-auto print:overflow-visible">\n                <table'), 'AnnouncementPrintModal deve envolver <table> em overflow-x-auto print:overflow-visible');
  });

  await check('9. Online registration server payload rejects missing/invalid fields & protects deduplication/receipt order', () => {
    const pubRegSrc = readWorkspaceFile('src/views/public/PublicRegistrationView.tsx');
    assert.ok(pubRegSrc.includes('courseApplicationDedup'), 'Fallback directo deve gravar marcador atómico em courseApplicationDedup');

    const commitIdx = pubRegSrc.indexOf('await batch.commit();');
    const receiptIdx = pubRegSrc.indexOf('setSubmittedCandidate(createdLocal);');
    assert.ok(commitIdx > 0 && receiptIdx > commitIdx, 'Comprovativo só pode ser emitido após persistência confirmada');

    // Campo obrigatório em falta (nome vazio)
    const missingName = validateCourseApplicationServerPayload({
      institutionId: 'inst-test-a',
      slug: 'inst-a',
      courseId: 'crs-a',
      courseName: 'Curso Teste A',
      fullName: '',
      phone: '841112233',
      termsAccepted: true,
      privacyAccepted: true
    });
    assert.equal(missingName.ok, false, 'Servidor deve rejeitar nome vazio');

    // Telefone do encarregado inválido e sem contacto próprio
    const invalidGuardian = validateCourseApplicationServerPayload({
      institutionId: 'inst-test-a',
      slug: 'inst-a',
      courseId: 'crs-a',
      courseName: 'Curso Teste A',
      fullName: 'Teste Incompleto',
      phone: '',
      guardianPhone: '123',
      termsAccepted: true,
      privacyAccepted: true
    });
    assert.equal(invalidGuardian.ok, false, 'Servidor deve rejeitar telefone curto/inválido');
  });

  await check('10. Multi-institution isolation enforced in AppContext filters & firestore.rules', () => {
    const appCtxSrc = readWorkspaceFile('src/context/AppContext.tsx');
    assert.ok(appCtxSrc.includes('const scopedInstId = activeInstitution.id;'), 'Escopo deve derivar de activeInstitution.id');
    assert.ok(appCtxSrc.includes('if (app.institutionId !== scopedInstId) return false;'), 'Candidaturas filtradas estritamente por scopedInstId');
    assert.ok(appCtxSrc.includes('if (s.institutionId !== scopedInstId) return false;'), 'Alunos filtrados estritamente por scopedInstId');
    assert.ok(appCtxSrc.includes('allCourses.filter(c => c.institutionId === scopedInstId)'), 'Cursos filtrados estritamente por scopedInstId');

    const rulesSrc = readWorkspaceFile('firestore.rules');
    assert.ok(rulesSrc.includes('function belongsToInstitution(instId)'), 'firestore.rules define belongsToInstitution');
    assert.ok(rulesSrc.includes('allow get, list: if isSuperAdmin() || isSecretaria(institutionId);'), 'firestore.rules restringe leitura de candidaturas da subcoleção à própria secretaria');
    assert.ok(rulesSrc.includes('allow list: if isSuperAdmin() || (\n        resource != null && isSecretaria(resource.data.institutionId)\n      );'), 'applicationTracking bloqueia listagem aberta');
  });

  await check('11. Desktop Sidebar supports collapse/expand (xl:w-20 vs xl:w-72) while preserving mobile drawer', () => {
    const appSrc = readWorkspaceFile('src/App.tsx');
    assert.ok(appSrc.includes('desktopSidebarCollapsed'), 'App.tsx deve manter estado desktopSidebarCollapsed');
    assert.ok(appSrc.includes('xl:pl-20') && appSrc.includes('xl:pl-72'), 'App.tsx deve ajustar padding principal entre xl:pl-20 e xl:pl-72');
    assert.ok(appSrc.includes('onToggleDesktopSidebar'), 'App.tsx deve passar onToggleDesktopSidebar para Sidebar e AppHeader');

    const sidebarSrc = readWorkspaceFile('src/components/Sidebar.tsx');
    assert.ok(sidebarSrc.includes('xl:w-20') && sidebarSrc.includes('xl:w-72'), 'Sidebar deve alternar largura desktop entre xl:w-20 e xl:w-72');
    assert.ok(sidebarSrc.includes('PanelLeftClose') && sidebarSrc.includes('PanelLeftOpen'), 'Sidebar deve expor ícones de recolher/expandir');

    const headerSrc = readWorkspaceFile('src/components/AppHeader.tsx');
    assert.ok(headerSrc.includes('onToggleDesktopSidebar'), 'AppHeader deve expor alternador desktop de Sidebar');
  });

  await check('12. Secretariat registration enforces rule-compliant atomic Firestore create, deduplication, and post-save confirmation', () => {
    const fsServiceSrc = readWorkspaceFile('src/services/firestoreService.ts');
    assert.ok(fsServiceSrc.includes('export async function createApplicationInFirestore'), 'firestoreService deve exportar createApplicationInFirestore');
    assert.ok(fsServiceSrc.includes('buildRuleCompliantApplicationCreatePayload'), 'createApplicationInFirestore deve normalizar payload inicial com submetida/Pendente sem chaves proibidas');
    assert.ok(fsServiceSrc.includes("status: 'submetida'"), 'Payload create deve usar status submetida');
    assert.ok(fsServiceSrc.includes("paymentStatus: 'Pendente'"), 'Payload create deve usar paymentStatus Pendente');
    assert.ok(fsServiceSrc.includes('APPLICATION_CREATE_FORBIDDEN_KEYS'), 'create deve remover chaves proibidas antes de allow create');

    const appCtxSrc = readWorkspaceFile('src/context/AppContext.tsx');
    assert.ok(appCtxSrc.includes('addApplicationAsync') && appCtxSrc.includes('addStudentAsync'), 'AppContext deve expor addApplicationAsync e addStudentAsync');
    assert.ok(appCtxSrc.includes('assertNoDuplicateApplication') && appCtxSrc.includes('assertNoDuplicateStudentEnrollment'), 'AppContext deve bloquear duplicados por documento/curso');
    assert.ok(appCtxSrc.includes('await createApplicationInFirestore(application)'), 'addApplicationAsync deve aguardar createApplicationInFirestore antes de resolver');

    const privSrc = readWorkspaceFile('src/views/secretariat/PrivateRegistrationView.tsx');
    assert.ok(privSrc.includes('await addApplicationAsync('), 'PrivateRegistrationView deve aguardar addApplicationAsync antes de confirmar');
    assert.ok(privSrc.includes('await addStudentAsync('), 'PrivateRegistrationView deve aguardar addStudentAsync antes de confirmar');
    assert.ok(privSrc.includes('submittingRef.current || isSubmitting'), 'PrivateRegistrationView deve bloquear duplo clique');
    const awaitCandIdx = privSrc.indexOf('const newCand = await addApplicationAsync(');
    const setResIdx = privSrc.indexOf('code: newCand.code');
    assert.ok(awaitCandIdx > 0 && setResIdx > awaitCandIdx, 'Recibo da candidatura de balcão só pode ser emitido após persistência confirmada');

    const candViewSrc = readWorkspaceFile('src/views/secretariat/CandidatesManagementView.tsx');
    assert.ok(candViewSrc.includes('await addApplicationAsync('), 'CandidatesManagementView deve aguardar addApplicationAsync antes de fechar modal');
    assert.ok(candViewSrc.includes('isSavingNewCandidate'), 'CandidatesManagementView deve impedir submissão duplicada');

    const studFormSrc = readWorkspaceFile('src/views/students/StudentRegistrationForm.tsx');
    assert.ok(studFormSrc.includes('await addStudentAsync('), 'StudentRegistrationForm deve aguardar addStudentAsync antes de navegar para o perfil');
  });

  console.log('\nAll SIGAR PRO responsiveness & registration E2E checks passed.');
}

main().catch((err) => {
  console.error('Responsiveness & registration E2E suite failed:', err);
  process.exit(1);
});
