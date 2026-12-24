import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_ENROLLMENT_STATUSES,
  Student,
  StudentEnrollment
} from '../../src/types';
import {
  buildLegacyDerivedEnrollment,
  buildStudentEnrollmentTimeline,
  buildStudentPeriodSnapshot,
  findPotentialDuplicateStudents,
  mapEnrollmentStatusToStudentStatus,
  mapStudentStatusToEnrollmentStatus,
  resolveEffectiveEnrollmentsForStudent,
  validateNewEnrollmentForStudent
} from '../../src/utils/studentEnrollmentUtils';

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
}

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 'std-1',
    institutionId: 'inst-A',
    code: 'CEU-2026-001',
    fullName: 'Benedito Américo Langa',
    gender: 'Masculino',
    birthDate: '2019-05-20',
    documentType: 'BI',
    documentNumber: '110293847182A',
    phone: '+258 84 111 2222',
    email: 'benedito@exemplo.mz',
    province: 'Nampula',
    city: 'Nacala-Porto',
    address: 'Bairro Central',
    photoUrl: '',
    courseId: 'course-1',
    courseName: 'Pré-Escolar',
    classGroupId: 'class-1',
    classGroupName: 'Turma A',
    regime: 'Laboral',
    enrollmentDate: '2026-02-01',
    status: 'Ativo',
    paymentStatus: 'Pago',
    balanceOwing: 0,
    attendancePercentage: 100,
    averageGrade: 0,
    assessments: [],
    createdAt: '2026-02-01T08:00:00.000Z',
    ...overrides
  };
}

function makeEnrollment(overrides: Partial<StudentEnrollment> = {}): StudentEnrollment {
  return {
    id: 'enr-1',
    studentId: 'std-1',
    institutionId: 'inst-A',
    academicYear: '2026',
    period: 'Anual',
    courseId: 'course-1',
    courseName: 'Pré-Escolar',
    classLevel: '1.ª Classe',
    classGroupId: 'class-1',
    classGroupName: 'Turma A',
    room: 'Sala 01',
    regime: 'Laboral',
    enrollmentDate: '2026-02-01',
    status: 'Ativa',
    isRenewal: false,
    createdAt: '2026-02-01T08:00:00.000Z',
    updatedAt: '2026-02-01T08:00:00.000Z',
    ...overrides
  };
}

// =========================================================================
// CENÁRIO 1 & 2: Cadastrar aluno novo e criar matrícula para 2026
// =========================================================================
runTest('Cenário 1 & 2: Cadastro permanente único + matrícula inicial 2026', () => {
  const student = makeStudent({ id: 'std-joao', fullName: 'João Mucavele', documentNumber: '100100100100B' });
  const enr2026 = makeEnrollment({
    id: 'enr-2026',
    studentId: student.id,
    institutionId: student.institutionId,
    academicYear: '2026',
    classLevel: '1.ª Classe',
    status: 'Ativa',
    isRenewal: false
  });

  const resolved = resolveEffectiveEnrollmentsForStudent(student, [enr2026]);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].academicYear, '2026');
  assert.equal(resolved[0].status, 'Ativa');
  assert.equal(resolved[0].isRenewal, false);

  const snapshot2026 = buildStudentPeriodSnapshot({
    student,
    allEnrollments: [enr2026],
    selectedAcademicYear: '2026'
  });
  assert.equal(snapshot2026.classification, 'aluno_novo');
  assert.equal(snapshot2026.effectiveStatusLabel, 'Ativa');
});

// =========================================================================
// CENÁRIO 3: Criar matrícula para 2027 reutilizando o mesmo cadastro + bloquear duplicada no mesmo período
// =========================================================================
runTest('Cenário 3: Matrícula 2027 reutilizando o mesmo cadastro permanente e bloqueio de duplicidade no mesmo ano', () => {
  const student = makeStudent({ id: 'std-joao' });
  const enr2026 = makeEnrollment({
    id: 'enr-2026',
    studentId: student.id,
    academicYear: '2026',
    classLevel: '1.ª Classe',
    status: 'Concluída',
    isRenewal: false
  });

  // Tentar criar segunda matrícula ativa/pendente em 2026 -> bloqueado
  const dup2026 = validateNewEnrollmentForStudent({
    student,
    existingEnrollments: [enr2026],
    academicYear: '2026',
    period: 'Anual'
  });
  assert.equal(dup2026.allowed, false);

  // Criar matrícula para 2027 -> permitido e marcado como renovação ligando à anterior
  const valid2027 = validateNewEnrollmentForStudent({
    student,
    existingEnrollments: [enr2026],
    academicYear: '2027',
    period: 'Anual'
  });
  assert.equal(valid2027.allowed, true);
  assert.equal(valid2027.isRenewal, true);
  assert.equal(valid2027.previousEnrollmentId, enr2026.id);

  // Também não pode duplicar 2027 Ativa
  const enr2027 = makeEnrollment({
    id: 'enr-2027',
    studentId: student.id,
    academicYear: '2027',
    classLevel: '2.ª Classe',
    status: 'Ativa',
    isRenewal: true,
    previousEnrollmentId: enr2026.id
  });
  const dup2027 = validateNewEnrollmentForStudent({
    student,
    existingEnrollments: [enr2026, enr2027],
    academicYear: '2027',
    period: 'Anual'
  });
  assert.equal(dup2027.allowed, false);
});

// =========================================================================
// CENÁRIO 4: Confirmar que o aluno aparece apenas UMA vez na lista de cadastros
// =========================================================================
runTest('Cenário 4: Aluno com múltiplas matrículas aparece apenas uma vez na listagem com distinção visual', () => {
  const students = [
    makeStudent({ id: 'std-1', fullName: 'Ana Renovada' }),
    makeStudent({ id: 'std-2', fullName: 'Bruno Novo', documentNumber: '999888777666C', enrollmentDate: '2027-02-01' })
  ];
  const enrollments = [
    makeEnrollment({ id: 'e1', studentId: 'std-1', academicYear: '2026', status: 'Concluída', isRenewal: false }),
    makeEnrollment({ id: 'e2', studentId: 'std-1', academicYear: '2027', status: 'Ativa', isRenewal: true, previousEnrollmentId: 'e1' }),
    makeEnrollment({ id: 'e3', studentId: 'std-2', academicYear: '2027', status: 'Ativa', isRenewal: false })
  ];

  // Um registo por aluno permanente
  const rows2027 = students.map(s =>
    buildStudentPeriodSnapshot({ student: s, allEnrollments: enrollments, selectedAcademicYear: '2027' })
  );
  assert.equal(rows2027.length, 2);
  assert.equal(new Set(rows2027.map(r => r.student.id)).size, 2);

  const ana2027 = rows2027.find(r => r.student.id === 'std-1')!;
  const bruno2027 = rows2027.find(r => r.student.id === 'std-2')!;
  assert.equal(ana2027.classification, 'matricula_renovada');
  assert.equal(ana2027.totalEnrollments, 2);
  assert.equal(bruno2027.classification, 'aluno_novo');

  // Ano 2028 sem matrícula ainda para ninguém
  const ana2028 = buildStudentPeriodSnapshot({
    student: students[0],
    allEnrollments: enrollments,
    selectedAcademicYear: '2028'
  });
  assert.equal(ana2028.classification, 'sem_matricula');
  assert.equal(ana2028.effectiveStatusLabel, 'Sem Matrícula');
});

// =========================================================================
// CENÁRIO 5: Consultar o histórico das duas matrículas (e anos sem matrícula)
// =========================================================================
runTest('Cenário 5: Histórico cronológico exibe 2026, 2027 e 2028 — Sem matrícula', () => {
  const student = makeStudent({ id: 'std-1' });
  const enrollments = [
    makeEnrollment({ id: 'e2', studentId: 'std-1', academicYear: '2027', classLevel: '2.ª Classe', status: 'Ativa', isRenewal: true }),
    makeEnrollment({ id: 'e1', studentId: 'std-1', academicYear: '2026', classLevel: '1.ª Classe', status: 'Concluída', isRenewal: false })
  ];

  const timeline = buildStudentEnrollmentTimeline({
    student,
    allEnrollments: enrollments,
    inspectionYears: ['2026', '2027', '2028']
  });

  assert.equal(timeline.length, 3);
  assert.equal(timeline[0].label, '2026 — 1.ª Classe — Concluída');
  assert.equal(timeline[1].label, '2027 — 2.ª Classe — Ativa');
  assert.equal(timeline[2].label, '2028 — Sem matrícula');
  assert.equal(timeline[2].hasEnrollment, false);
});

// =========================================================================
// CENÁRIO 6 & 7: Marcar matrícula como Desistente e criar matrícula posterior sem duplicar aluno
// =========================================================================
runTest('Cenário 6 & 7: Marcar matrícula como Desistente preserva histórico e permite matrícula posterior sem duplicar aluno', () => {
  assert.deepEqual(
    [...ALL_ENROLLMENT_STATUSES],
    ['Pendente', 'Ativa', 'Desistente', 'Transferida', 'Concluída', 'Cancelada']
  );

  const student = makeStudent({ id: 'std-des' });
  const enr2026Desistente = makeEnrollment({
    id: 'enr-2026-des',
    studentId: student.id,
    academicYear: '2026',
    classLevel: '1.ª Classe',
    status: 'Desistente',
    statusReason: 'Interrupção familiar'
  });

  // Criar nova matrícula em 2027 (ou reingresso) sem duplicar o aluno
  const check2027 = validateNewEnrollmentForStudent({
    student,
    existingEnrollments: [enr2026Desistente],
    academicYear: '2027',
    period: 'Anual'
  });
  assert.equal(check2027.allowed, true);
  assert.equal(check2027.isRenewal, true);
  assert.equal(check2027.previousEnrollmentId, enr2026Desistente.id);

  // Mesmo no próprio 2026 (se quiser retomar após Desistente), Desistente não bloqueia nova matrícula
  const checkReentrySameYear = validateNewEnrollmentForStudent({
    student,
    existingEnrollments: [enr2026Desistente],
    academicYear: '2026',
    period: 'Anual'
  });
  assert.equal(checkReentrySameYear.allowed, true);

  const enr2027Ativa = makeEnrollment({
    id: 'enr-2027-ret',
    studentId: student.id,
    academicYear: '2027',
    classLevel: '1.ª Classe',
    status: 'Ativa',
    isRenewal: true,
    previousEnrollmentId: enr2026Desistente.id
  });

  const timeline = buildStudentEnrollmentTimeline({
    student,
    allEnrollments: [enr2026Desistente, enr2027Ativa],
    inspectionYears: ['2026', '2027']
  });
  assert.equal(timeline.length, 2);
  assert.equal(timeline[0].enrollment?.status, 'Desistente');
  assert.equal(timeline[1].enrollment?.status, 'Ativa');
});

// =========================================================================
// CENÁRIO 8: Tentar cadastrar novamente um aluno com o mesmo BI (sem fusão automática)
// =========================================================================
runTest('Cenário 8: Deteção exata por BI dentro da instituição sem fusão automática', () => {
  const existing = makeStudent({
    id: 'std-existing-bi',
    institutionId: 'inst-A',
    fullName: 'Carla Nhabanga',
    documentNumber: '1102 9384-7182A'
  });

  const matches = findPotentialDuplicateStudents({
    institutionId: 'inst-A',
    students: [existing],
    documentNumber: '110293847182a', // normalização case-insensitive e sem separadores
    fullName: 'Carla C. Nhabanga'
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0].student.id, existing.id);
  assert.equal(matches[0].matchedBy, 'documentNumber');
  assert.equal(matches[0].confidence, 'exact');
});

// =========================================================================
// CENÁRIO 9: Deteção de possíveis duplicados por nome + data de nascimento quando sem BI
// =========================================================================
runTest('Cenário 9: Deteção de possível duplicado por nome + data de nascimento quando sem BI', () => {
  const existing = makeStudent({
    id: 'std-no-bi',
    institutionId: 'inst-A',
    fullName: 'José António Sitóe',
    birthDate: '2018-09-14',
    documentNumber: ''
  });

  const matches = findPotentialDuplicateStudents({
    institutionId: 'inst-A',
    students: [existing],
    documentNumber: '',
    fullName: 'jose antonio sitoe', // sem acentos e em minúsculas
    birthDate: '2018-09-14'
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0].student.id, existing.id);
  assert.equal(matches[0].matchedBy, 'name_and_birthDate');
  assert.equal(matches[0].confidence, 'possible');

  // Data diferente não deve disparar falso positivo
  const diffBirth = findPotentialDuplicateStudents({
    institutionId: 'inst-A',
    students: [existing],
    documentNumber: '',
    fullName: 'José António Sitóe',
    birthDate: '2019-09-14'
  });
  assert.equal(diffBirth.length, 0);
});

// =========================================================================
// CENÁRIO 10: Isolamento estrito entre instituições
// =========================================================================
runTest('Cenário 10: Isolamento multi-instituição em duplicados e resolução de matrículas', () => {
  const studentInstA = makeStudent({
    id: 'std-A1',
    institutionId: 'inst-A',
    fullName: 'Maria Chissano',
    documentNumber: '555666777888A',
    birthDate: '2010-01-10'
  });
  const studentInstB = makeStudent({
    id: 'std-B1',
    institutionId: 'inst-B',
    fullName: 'Maria Chissano',
    documentNumber: '555666777888A',
    birthDate: '2010-01-10'
  });

  // Pesquisa na inst-B nunca deteta aluno da inst-A
  const matchesForB = findPotentialDuplicateStudents({
    institutionId: 'inst-B',
    students: [studentInstA],
    documentNumber: '555666777888A',
    fullName: 'Maria Chissano',
    birthDate: '2010-01-10'
  });
  assert.equal(matchesForB.length, 0);

  // Matrículas de outra instituição nunca contaminam o histórico da instituição do aluno
  const crossTenantEnrollment = makeEnrollment({
    id: 'enr-other-tenant',
    studentId: 'std-A1',
    institutionId: 'inst-B',
    academicYear: '2027'
  });
  const resolvedA = resolveEffectiveEnrollmentsForStudent(studentInstA, [crossTenantEnrollment]);
  assert.equal(resolvedA.length, 1);
  assert.equal(resolvedA[0].legacyDerived, true);
  assert.equal(resolvedA[0].institutionId, 'inst-A');
  assert.ok(studentInstB.id !== studentInstA.id);
});

// =========================================================================
// CENÁRIO 11: Compatibilidade com dados antigos (legado sem coleção enrollments)
// =========================================================================
runTest('Cenário 11: Compatibilidade retroativa e preservação de IDs legados sem migração destrutiva', () => {
  const legacyStudent = makeStudent({
    id: 'std-legacy-99',
    institutionId: 'inst-A',
    code: 'CEU-2025-099',
    enrollmentDate: '2025-02-10',
    status: 'Concluído',
    courseId: 'course-legacy',
    courseName: 'Informática Básica'
  });

  // Sem documentos na coleção `enrollments`, gera matrícula inicial derivada não destrutiva
  const derived = buildLegacyDerivedEnrollment(legacyStudent);
  assert.equal(derived.legacyDerived, true);
  assert.equal(derived.studentId, 'std-legacy-99');
  assert.equal(derived.academicYear, '2025');
  assert.equal(derived.status, 'Concluída');
  assert.equal(derived.id, 'legacy-enr-std-legacy-99');

  // Mapeamento bidirecional de estados legado <-> matrícula
  assert.equal(mapStudentStatusToEnrollmentStatus('Pré-inscrito'), 'Pendente');
  assert.equal(mapStudentStatusToEnrollmentStatus('Desistente'), 'Desistente');
  assert.equal(mapStudentStatusToEnrollmentStatus('Transferido'), 'Transferida');
  assert.equal(mapStudentStatusToEnrollmentStatus('Baixado', 'Desistência voluntária'), 'Desistente');
  assert.equal(mapEnrollmentStatusToStudentStatus('Concluída'), 'Concluído');

  // Snapshot na listagem funciona com zero documentos em enrollments
  const snap2025 = buildStudentPeriodSnapshot({
    student: legacyStudent,
    allEnrollments: [],
    selectedAcademicYear: '2025'
  });
  assert.equal(snap2025.classification, 'aluno_novo');
  assert.equal(snap2025.effectiveStatusLabel, 'Concluída');

  // Regras e blueprint já suportam /enrollments sem alterar ou apagar /students
  const rootDir = process.cwd();
  const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
  const rulesCopy = fs.readFileSync(path.join(rootDir, 'firebase', 'firestore.rules'), 'utf8');
  assert.equal(rules, rulesCopy, 'firestore.rules e firebase/firestore.rules devem permanecer sincronizados');
  assert.match(rules, /match \/enrollments\/\{enrollmentId\}/);

  const blueprint = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8'));
  assert.ok(blueprint.entities.StudentEnrollment);
  assert.ok(blueprint.firestore['/enrollments/{enrollmentId}']);
});
