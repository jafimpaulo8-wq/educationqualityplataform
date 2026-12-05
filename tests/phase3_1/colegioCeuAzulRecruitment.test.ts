import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COLEGIO_CEU_AZUL_CONCURSO_ID,
  COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE,
  COLEGIO_CEU_AZUL_INSTITUTION,
  COLEGIO_CEU_AZUL_INSTITUTION_ID,
  COLEGIO_CEU_AZUL_OFFICIAL_AVISO,
  COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS,
  COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS,
  CONCURSO_EXPECTED_TOTAL_VACANCIES,
  computeConcursoDeadline,
  createColegioCeuAzulConcursoDraft,
  createPublishedColegioCeuAzulOfficialConcurso,
  getRoleSpecificQuestionnaire,
  isConcursoOpenForApplications,
  validateConcursoTotalVacancies
} from '../../src/data/colegioCeuAzulRecruitmentData';
import {
  assertHumanAuthorizationForStatusChange,
  buildWhatsAppCandidateUrl,
  buildWhatsAppDocumentRequestMessage,
  buildWhatsAppInterviewMessage,
  calculateRubricEvaluation,
  canActorManageJobVacancies,
  canActorReviewJobApplications,
  exportApplicationsToCsv,
  getInstitutionEvaluationRubric,
  getLocalInstitutionConcursos,
  getLocalInstitutionVacancies,
  listAllPublishedJobVacancies,
  listLocalInstitutionJobApplications,
  lookupJobApplicationByToken,
  MAX_TOTAL_ATTACHMENTS_BYTES,
  recordLocalApplicationAccessAudit,
  resetLocalRecruitmentStoreForTests,
  saveAndValidateColegioConcursoLocal,
  saveInstitutionEvaluationRubric,
  saveLocalApplicationEvaluationAndSchedule,
  seedPublishedColegioCeuAzulOfficialNotice,
  submitPublicJobApplicationLocal,
  validateJobApplicationInput
} from '../../src/services/jobRecruitmentService';
import { resolveInstitutionSlug } from '../../src/services/publicInstitutionService';
import { JobApplicationAttachment, JobVacancy } from '../../src/types';

async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

function buildValidFiveAttachments(sizeEachBytes = 20 * 1024): JobApplicationAttachment[] {
  return COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS.map((docDef, idx) => ({
    id: `att-test-${idx + 1}`,
    docKey: docDef.key,
    label: docDef.label,
    fileName: `${docDef.key}.pdf`,
    mimeType: 'application/pdf',
    sizeBytes: sizeEachBytes,
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQK',
    uploadedAt: '2026-12-04T10:00:00.000Z',
    verified: false
  }));
}

async function main() {
  console.log('Running Colégio Céu Azul S.U. LDA recruitment & multi-institution tests (local authorized environment)...\n');
  resetLocalRecruitmentStoreForTests();

  const colegioAdmin = {
    uid: 'uid-cca-admin',
    name: 'Direcção Colégio Céu Azul',
    role: 'DIRETOR',
    institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
    email: 'rh@colegioceuazul.co.mz',
    emailVerified: true
  };

  const moztechAdmin = {
    uid: 'uid-moz-admin',
    name: 'Admin Moztechwave',
    role: 'ADMIN_INSTITUICAO',
    institutionId: 'inst-1',
    email: 'admin@moztechwave.co.mz',
    emailVerified: true
  };

  await check('1. Instituição e catálogo oficial do Colégio Céu Azul validam exactamente 40 vagas em 20 funções', () => {
    assert.equal(COLEGIO_CEU_AZUL_INSTITUTION.name, 'COLÉGIO CÉU AZUL S.U. LDA');
    assert.equal(COLEGIO_CEU_AZUL_INSTITUTION.city, 'Nacala');
    assert.equal(resolveInstitutionSlug(COLEGIO_CEU_AZUL_INSTITUTION), 'colegio-ceu-azul');

    const draft = createColegioCeuAzulConcursoDraft();
    assert.equal(draft.id, COLEGIO_CEU_AZUL_CONCURSO_ID);
    assert.equal(draft.title, 'Concurso de Ingresso – Colégio Céu Azul');
    assert.equal(draft.responsibleDepartment, 'Administração e Finanças');
    assert.equal(draft.location, 'Nacala');
    assert.equal(draft.publicationDate, '');
    assert.equal(draft.status, 'rascunho');
    assert.equal(draft.validatedByInstitution, false);
    assert.equal(draft.totalVacancies, CONCURSO_EXPECTED_TOTAL_VACANCIES);

    assert.equal(COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.length, 20);
    const profSum = COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.filter((v) => v.categoryGroup === 'CORPO DE PROFESSORES').reduce(
      (s, v) => s + v.vacanciesCount,
      0
    );
    const dirSum = COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.filter((v) => v.categoryGroup === 'CORPO DIRECTIVO').reduce(
      (s, v) => s + v.vacanciesCount,
      0
    );
    const admSum = COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.filter((v) => v.categoryGroup === 'CORPO ADMINISTRATIVO').reduce(
      (s, v) => s + v.vacanciesCount,
      0
    );
    assert.equal(profSum, 22);
    assert.equal(dirSum, 1);
    assert.equal(admSum, 17);

    const validation = validateConcursoTotalVacancies(COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS);
    assert.equal(validation.valid, true);
    assert.equal(validation.total, 40);

    const invalidValidation = validateConcursoTotalVacancies(COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.slice(0, 19));
    assert.equal(invalidValidation.valid, false);
  });

  await check('2. Nunca inventa data de publicação, calcula automaticamente +20 dias e oculta concurso antes de validar/publicar ou após expirar', async () => {
    resetLocalRecruitmentStoreForTests();

    // Sem publicação configurada, portal público devolve 0 vagas
    const initialPublic = await listAllPublishedJobVacancies(COLEGIO_CEU_AZUL_INSTITUTION_ID);
    assert.equal(initialPublic.length, 0);

    // Tentativa de publicar sem data ou sem validação institucional deve falhar
    assert.throws(
      () =>
        saveAndValidateColegioConcursoLocal({
          actor: colegioAdmin,
          publicationDate: '',
          status: 'publicada',
          validatedByInstitution: true
        }),
      /data efectiva de publicação/
    );
    assert.throws(
      () =>
        saveAndValidateColegioConcursoLocal({
          actor: colegioAdmin,
          publicationDate: '2026-12-01',
          status: 'publicada',
          validatedByInstitution: false
        }),
      /validado formalmente/
    );

    // Cálculo automático de +20 dias
    assert.equal(computeConcursoDeadline('2026-12-01', 20), '2026-12-21');
    assert.equal(computeConcursoDeadline('2026-02-15', 20), '2026-03-07');

    // Data já expirada comparada a 2026-12-04 não pode abrir concurso
    const fixedNow = Date.parse('2026-12-04T10:00:00.000Z');
    assert.throws(
      () =>
        saveAndValidateColegioConcursoLocal({
          actor: colegioAdmin,
          publicationDate: '2026-11-01',
          status: 'publicada',
          validatedByInstitution: true,
          nowMs: fixedNow
        }),
      /já expirou/
    );

    // Publicação válida com data configurada pela instituição
    const todayStr = new Date().toISOString().slice(0, 10);
    const { concurso, vacancies } = saveAndValidateColegioConcursoLocal({
      actor: colegioAdmin,
      publicationDate: todayStr,
      status: 'publicada',
      validatedByInstitution: true
    });

    assert.equal(concurso.status, 'publicada');
    assert.equal(concurso.validatedByInstitution, true);
    assert.equal(concurso.deadline, computeConcursoDeadline(todayStr, 20));
    assert.equal(vacancies.length, 20);
    assert.equal(
      vacancies.reduce((s, v) => s + (v.vacanciesCount || 0), 0),
      40
    );

    const openNow = isConcursoOpenForApplications(concurso);
    assert.equal(openNow.open, true);

    // Quando o prazo passa (> deadline), o concurso fecha automaticamente
    const afterDeadlineMs = Date.parse(`${concurso.deadline}T12:00:00.000Z`) + 2 * 86400000;
    const afterCheck = isConcursoOpenForApplications(concurso, afterDeadlineMs);
    assert.equal(afterCheck.open, false);

    const publicVacancies = await listAllPublishedJobVacancies(COLEGIO_CEU_AZUL_INSTITUTION_ID);
    assert.equal(publicVacancies.length, 20);
  });

  await check('3. Questionários específicos cobrem todas as 20 funções com >= 18 perguntas e respeitam salvaguardas éticas', () => {
    const forbiddenRegex = /gravid|gestante|hiv|sida|doen[cç]a cr[oó]nica|religi[aã]o|igreja|partido pol[ií]tico|estado de sa[uú]de/i;

    for (const def of COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS) {
      const qs = getRoleSpecificQuestionnaire({ roleKey: def.roleKey, title: def.title });
      assert.ok(qs.length >= 18, `Esperadas >=18 perguntas para ${def.title}, encontradas ${qs.length}`);
      for (const q of qs) {
        assert.ok(q.question.trim().length > 10);
        assert.equal(forbiddenRegex.test(q.question), false, `Pergunta ética proibida detectada em ${def.title}: ${q.question}`);
      }
    }
  });

  await check('4. Submissão em 6 passos valida BI, NUIT, 5 documentos e questionário; devolve comprovativo e mascara PII no tracking', async () => {
    resetLocalRecruitmentStoreForTests();
    const todayStr = new Date().toISOString().slice(0, 10);
    const { vacancies } = saveAndValidateColegioConcursoLocal({
      actor: colegioAdmin,
      publicationDate: todayStr,
      status: 'publicada',
      validatedByInstitution: true
    });

    const targetVacancy: JobVacancy = vacancies[0]; // Professor de regime geral (10ª classe + 1)
    const questions = getRoleSpecificQuestionnaire(targetVacancy);
    const fullAnswers = questions.map((q) => ({
      questionId: q.id,
      section: q.section,
      question: q.question,
      type: q.type,
      answer: q.type === 'multiple_choice' && q.options ? q.options[0] : 'Resposta técnica fundamentada conforme o contexto pedagógico de Nacala.'
    }));

    // Falha se faltar BI / documentos / perguntas
    const missingDocCheck = validateJobApplicationInput(targetVacancy, {
      fullName: 'Maria João Sitoe',
      birthDate: '1995-04-12',
      biNumber: '030101234567B',
      nuitNumber: '123456789',
      email: 'maria.sitoe@example.mz',
      phone: '+258841234567',
      academicLevel: '10ª Classe + 1',
      experienceSummary: '3 anos de docência no ensino primário em Nampula.',
      attachments: buildValidFiveAttachments().slice(0, 3),
      questionnaireAnswers: fullAnswers,
      truthDeclarationAccepted: true
    });
    assert.equal(missingDocCheck.valid, false);
    assert.match(missingDocCheck.error || '', /Documentação obrigatória em falta/);

    // Falha se exceder limite de tamanho combinado
    const oversizeCheck = validateJobApplicationInput(targetVacancy, {
      fullName: 'Maria João Sitoe',
      birthDate: '1995-04-12',
      biNumber: '030101234567B',
      nuitNumber: '123456789',
      email: 'maria.sitoe@example.mz',
      phone: '+258841234567',
      academicLevel: '10ª Classe + 1',
      experienceSummary: '3 anos de docência no ensino primário em Nampula.',
      attachments: buildValidFiveAttachments(Math.ceil(MAX_TOTAL_ATTACHMENTS_BYTES / 3)),
      questionnaireAnswers: fullAnswers,
      truthDeclarationAccepted: true
    });
    assert.equal(oversizeCheck.valid, false);

    // Falha se faltarem perguntas obrigatórias
    const missingQuestionCheck = validateJobApplicationInput(targetVacancy, {
      fullName: 'Maria João Sitoe',
      birthDate: '1995-04-12',
      biNumber: '030101234567B',
      nuitNumber: '123456789',
      email: 'maria.sitoe@example.mz',
      phone: '+258841234567',
      academicLevel: '10ª Classe + 1',
      experienceSummary: '3 anos de docência no ensino primário em Nampula.',
      attachments: buildValidFiveAttachments(),
      questionnaireAnswers: fullAnswers.slice(0, 5),
      truthDeclarationAccepted: true
    });
    assert.equal(missingQuestionCheck.valid, false);

    // Submissão completa com sucesso
    const res = await submitPublicJobApplicationLocal(targetVacancy, {
      fullName: 'Maria João Sitoe',
      birthDate: '1995-04-12',
      biNumber: '030101234567B',
      nuitNumber: '123456789',
      email: 'maria.sitoe@example.mz',
      phone: '+258841234567',
      whatsapp: '+258841234567',
      academicLevel: '10ª Classe + 1',
      experienceYears: 3,
      experienceSummary: '3 anos de docência no ensino primário em Nampula.',
      writtenRequerimento: 'Exmo. Sr. Director do Colégio Céu Azul...',
      notarizedConfirmation: true,
      attachments: buildValidFiveAttachments(),
      questionnaireAnswers: fullAnswers,
      truthDeclarationAccepted: true,
      privacyConsentAccepted: true
    });

    assert.ok(res.application.applicationCode.startsWith('CCA-'));
    assert.equal(res.application.status, 'SUBMETIDA');
    assert.equal(res.application.documentsComplete, true);
    assert.equal(res.confirmationMessage, COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE);

    // Duplicação pelo mesmo e-mail na mesma vaga bloqueada
    await assert.rejects(
      () =>
        submitPublicJobApplicationLocal(targetVacancy, {
          fullName: 'Maria João Sitoe',
          birthDate: '1995-04-12',
          biNumber: '030101234567B',
          nuitNumber: '123456789',
          email: 'maria.sitoe@example.mz',
          phone: '+258841234567',
          academicLevel: '10ª Classe + 1',
          experienceSummary: '3 anos de docência no ensino primário em Nampula.',
          attachments: buildValidFiveAttachments(),
          questionnaireAnswers: fullAnswers,
          truthDeclarationAccepted: true
        }),
      /Já existe uma candidatura registada/
    );

    // Tracking público mascara PII e não expõe BI/NUIT/anexos/respostas
    const tracking = await lookupJobApplicationByToken(res.trackingToken);
    assert.ok(tracking);
    assert.equal(tracking?.applicationCode, res.application.applicationCode);
    assert.notEqual(tracking?.maskedCandidateName, 'Maria João Sitoe');
    assert.equal((tracking as any).biNumber, undefined);
    assert.equal((tracking as any).nuitNumber, undefined);
    assert.equal((tracking as any).email, undefined);
    assert.equal((tracking as any).attachments, undefined);
    assert.equal((tracking as any).questionnaireAnswers, undefined);
  });

  await check('5. Isolamento multi-instituição bloqueia acesso cruzado entre Colégio Céu Azul e outras instituições', () => {
    assert.equal(canActorManageJobVacancies(moztechAdmin, COLEGIO_CEU_AZUL_INSTITUTION_ID), false);
    assert.equal(canActorReviewJobApplications(moztechAdmin, COLEGIO_CEU_AZUL_INSTITUTION_ID), false);
    assert.equal(canActorManageJobVacancies(colegioAdmin, 'inst-1'), false);
    assert.equal(canActorReviewJobApplications(colegioAdmin, 'ceu-azul-nacala'), false);

    assert.throws(
      () => listLocalInstitutionJobApplications(COLEGIO_CEU_AZUL_INSTITUTION_ID, undefined, moztechAdmin),
      /isolamento institucional/
    );
    assert.throws(
      () =>
        saveAndValidateColegioConcursoLocal({
          actor: moztechAdmin,
          publicationDate: '2026-12-04',
          status: 'rascunho',
          validatedByInstitution: false
        }),
      /Permissão insuficiente/
    );
  });

  await check('6. Decisão exclusivamente humana, grelha ponderada, entrevista, auditoria, WhatsApp manual e CSV funcionam correctamente', async () => {
    const apps = listLocalInstitutionJobApplications(COLEGIO_CEU_AZUL_INSTITUTION_ID, undefined, colegioAdmin);
    assert.equal(apps.length, 1);
    const app = apps[0];

    // Bloqueio de decisões automáticas ou sem confirmação humana
    assert.throws(
      () =>
        assertHumanAuthorizationForStatusChange(
          'APROVADO',
          { uid: 'system_auto', name: 'Auto', role: 'DIRETOR', institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID },
          COLEGIO_CEU_AZUL_INSTITUTION_ID,
          true
        ),
      /utilizadores humanos/
    );
    assert.throws(
      () => assertHumanAuthorizationForStatusChange('CONVOCADO PARA ENTREVISTA', colegioAdmin, COLEGIO_CEU_AZUL_INSTITUTION_ID, false),
      /confirmação humana explícita/
    );

    // Grelha de avaliação exige pesos = 100%
    const rubric = getInstitutionEvaluationRubric(COLEGIO_CEU_AZUL_INSTITUTION_ID);
    assert.throws(
      () =>
        saveInstitutionEvaluationRubric(
          COLEGIO_CEU_AZUL_INSTITUTION_ID,
          {
            ...rubric,
            criteria: rubric.criteria.map((c, idx) => (idx === 0 ? { ...c, weightPercent: 5 } : c))
          },
          colegioAdmin
        ),
      /100%/
    );

    const scoresByCriterionId: Record<string, { score: number; comment?: string }> = {};
    for (const c of rubric.criteria) {
      scoresByCriterionId[c.id] = { score: 16, comment: 'Bom desempenho técnico' };
    }
    const evaluation = calculateRubricEvaluation({
      rubric,
      scoresByCriterionId,
      recommendation: 'Convocar para Entrevista',
      humanCommissionDecision: 'Aprovar para entrevista presencial.',
      actor: colegioAdmin
    });
    assert.equal(evaluation.weightedScore20, 16);
    assert.equal(evaluation.weightedTotalPercent, 80);

    recordLocalApplicationAccessAudit(COLEGIO_CEU_AZUL_INSTITUTION_ID, app.id, colegioAdmin, 'VIEWED_DOSSIER');

    const updated = saveLocalApplicationEvaluationAndSchedule({
      institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
      application: app,
      actor: colegioAdmin,
      evaluation,
      interviewSchedule: {
        scheduledDate: '2026-12-10',
        scheduledTime: '09:30',
        location: 'Colégio Céu Azul — Sala da Direcção, Nacala',
        mode: 'Presencial',
        notes: 'Trazer originais de BI e certificado.',
        scheduledByUid: colegioAdmin.uid,
        scheduledByName: colegioAdmin.name,
        scheduledAt: new Date().toISOString()
      },
      nextStatus: 'CONVOCADO PARA ENTREVISTA',
      internalNotes: 'Documentação 5/5 verificada.',
      humanConfirmed: true
    });

    assert.equal(updated.status, 'CONVOCADO PARA ENTREVISTA');
    assert.equal(updated.evaluation?.weightedScore20, 16);
    assert.equal(updated.commissionAuthorizedBy, colegioAdmin.name);
    assert.ok((updated.statusHistory || []).some((h) => h.action === 'EVALUATED'));
    assert.ok((updated.statusHistory || []).some((h) => h.action === 'INTERVIEW_SCHEDULED'));

    // Templates manuais de WhatsApp e link wa.me
    const msgInterview = buildWhatsAppInterviewMessage({
      candidateName: app.fullName,
      vacancyTitle: app.vacancyTitle,
      date: '2026-12-10',
      time: '09:30',
      location: 'Colégio Céu Azul — Nacala'
    });
    assert.ok(msgInterview.includes('Administração e Finanças do Colégio Céu Azul'));
    assert.ok(msgInterview.includes('Por favor confirme a sua presença'));

    const msgDoc = buildWhatsAppDocumentRequestMessage({
      candidateName: app.fullName,
      vacancyTitle: app.vacancyTitle,
      missingDocument: 'NUIT'
    });
    assert.ok(msgDoc.includes('Solicitamos o envio ou correcção do documento NUIT'));

    const wa = buildWhatsAppCandidateUrl(app.whatsapp || app.phone, msgInterview);
    assert.ok(wa?.url.startsWith('https://wa.me/258841234567?text='));

    const csv = exportApplicationsToCsv([updated]);
    assert.ok(csv.includes(updated.applicationCode));
    assert.ok(csv.includes('CONVOCADO PARA ENTREVISTA'));
    assert.ok(csv.includes('16'));
  });

  await check('7. Ficheiros locais de regras mantêm integridade sem deploy remoto', () => {
    const rootRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const fbRules = fs.readFileSync(path.resolve(process.cwd(), 'firebase/firestore.rules'), 'utf8');
    assert.equal(rootRules, fbRules);
    for (const marker of ['match /jobConcursos/{concursoId}', 'match /evaluationRubrics/{rubricId}', "'CONVOCADO PARA ENTREVISTA'"]) {
      assert.ok(rootRules.includes(marker), `Marcador em falta nas regras locais: ${marker}`);
    }
  });

  await check('8. Aviso oficial de 16/11/2026 publica automaticamente as 40 vagas no Colégio Céu Azul com dados fidedignos', () => {
    assert.equal(COLEGIO_CEU_AZUL_OFFICIAL_AVISO.dispatchDate, '2026-10-13');
    assert.equal(COLEGIO_CEU_AZUL_OFFICIAL_AVISO.publicationDate, '2026-11-16');
    assert.equal(COLEGIO_CEU_AZUL_OFFICIAL_AVISO.deadline, '2026-12-06');
    assert.equal(COLEGIO_CEU_AZUL_OFFICIAL_AVISO.coordinatorName, 'Jafim Paulo Pereira Rupia');
    assert.ok(COLEGIO_CEU_AZUL_INSTITUTION.phone.includes('83 576 8277'));
    assert.ok(COLEGIO_CEU_AZUL_INSTITUTION.address.includes('Mathapuè'));
    assert.ok(COLEGIO_CEU_AZUL_INSTITUTION.address.includes('Endrissa'));
    assert.ok(COLEGIO_CEU_AZUL_INSTITUTION.address.includes('Girassol'));

    const officialNotice = createPublishedColegioCeuAzulOfficialConcurso();
    assert.equal(officialNotice.status, 'publicada');
    assert.equal(officialNotice.validatedByInstitution, true);
    assert.equal(officialNotice.publicationDate, '2026-11-16');
    assert.equal(officialNotice.deadline, '2026-12-06');
    assert.equal(isConcursoOpenForApplications(officialNotice, Date.parse('2026-12-05T12:00:00.000Z')).open, true);
    assert.equal(isConcursoOpenForApplications(officialNotice, Date.parse('2026-12-08T12:00:00.000Z')).open, false);

    resetLocalRecruitmentStoreForTests();
    const seeded = seedPublishedColegioCeuAzulOfficialNotice();
    assert.equal(seeded.concurso.status, 'publicada');
    assert.equal(seeded.vacancies.length, 20);
    assert.equal(seeded.vacancies.reduce((s, v) => s + (v.vacanciesCount || 0), 0), 40);

    const storedConcursos = getLocalInstitutionConcursos(COLEGIO_CEU_AZUL_INSTITUTION_ID);
    const storedVacancies = getLocalInstitutionVacancies(COLEGIO_CEU_AZUL_INSTITUTION_ID);
    assert.equal(storedConcursos.length, 1);
    assert.equal(storedVacancies.length, 20);
    assert.ok(storedVacancies.every((v) => v.status === 'publicada' && v.deadline === '2026-12-06'));

    const jafimActor = {
      uid: 'uid-jafim',
      name: 'Jafim Paulo Pereira Rupia',
      role: 'DIRETOR',
      institutionId: 'ceu-azul-nacala',
      email: 'jafimpaulo8@gmail.com',
      emailVerified: true
    };
    assert.equal(canActorManageJobVacancies(jafimActor, COLEGIO_CEU_AZUL_INSTITUTION_ID), true);
    assert.equal(canActorReviewJobApplications(jafimActor, COLEGIO_CEU_AZUL_INSTITUTION_ID), true);
  });

  console.log('\nAll Colégio Céu Azul recruitment & isolation tests passed.');
}

main().catch((err) => {
  console.error('Colégio Céu Azul recruitment tests failed:', err);
  process.exit(1);
});
