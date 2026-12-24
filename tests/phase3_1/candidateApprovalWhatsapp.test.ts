import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildApprovedCandidateWhatsAppMessage,
  evaluateCandidatePaymentObligations,
  getCandidateStatusLabel,
  resolveCandidateWhatsAppPhone,
  resolveInstitutionBankAccounts
} from '../../src/utils/whatsappApprovalMessage';
import { Course, Institution, RegistrationApplication, Student } from '../../src/types';
import { ContaReceber, PaymentRecord } from '../../src/types/finance';

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
}

const baseInstitution: Institution = {
  id: 'inst-ceu-azul',
  code: 'CEU-AZUL-001',
  name: 'Centro Infantil Céu Azul',
  type: 'centro_infantil',
  nuit: '400123456',
  licenseNumber: 'LIC-001',
  representativeName: 'Jafim Paulo Rupia',
  representativeRole: 'Director',
  phone: '853181189',
  email: 'contato@ceuazul.mz',
  province: 'Nampula',
  city: 'Nacala-Porto',
  address: 'Bairro Central',
  plan: 'Profissional',
  status: 'Ativa',
  connectedSystem: 'SIGAR',
  sivecEnabled: true,
  totalStudents: 22,
  totalTeachers: 5,
  totalCourses: 4,
  createdAt: '2026-01-01',
  currency: 'MT',
  financialAccounts: [
    {
      id: 'acc-1',
      bankName: 'Millennium BIM',
      accountNumber: '123456789',
      nib: '000100001234567891054',
      currency: 'MT',
      isDefault: true,
      mpesaNumber: '853181189'
    }
  ]
};

const baseCourse: Course = {
  id: 'course-inf-1',
  institutionId: 'inst-ceu-azul',
  code: 'CEU-01',
  name: 'Pré-Escolar Nível I',
  category: 'Educação Infantil',
  description: 'Turma infantil',
  modality: 'Presencial',
  duration: 'Ano Letivo 2026',
  workloadHours: 480,
  totalVacancies: 20,
  filledVacancies: 5,
  registrationFee: 1000,
  monthlyFee: 3000,
  requirements: [],
  modules: [],
  status: 'Inscrições Abertas'
};

const baseCandidate: RegistrationApplication = {
  id: 'app-1',
  institutionId: 'inst-ceu-azul',
  code: 'CEU-2026-AB12CD',
  fullName: 'Ana Maria Mutisse',
  documentType: 'Cédula',
  documentNumber: '110100456789A',
  email: 'ana@exemplo.mz',
  phone: '841234567',
  province: 'Nampula',
  city: 'Nacala-Porto',
  birthDate: '2021-03-10',
  gender: 'Feminino',
  courseId: 'course-inf-1',
  courseName: 'Pré-Escolar Nível I',
  regime: 'Laboral',
  status: 'Aprovada',
  photoUrl: '',
  createdAt: '2026-03-01',
  paymentStatus: 'Pendente',
  paymentReference: 'PEND-CEU-2026-AB12CD',
  paymentAmount: 1000
};

runTest('1. Mapeamento de estado submetida/Pendente apresenta Pendente na lista de candidatos', () => {
  assert.equal(getCandidateStatusLabel('submetida'), 'Pendente');
  assert.equal(getCandidateStatusLabel('Pendente'), 'Pendente');
  assert.equal(getCandidateStatusLabel(undefined), 'Pendente');
  assert.equal(getCandidateStatusLabel('Aprovada'), 'Aprovada');
  assert.equal(getCandidateStatusLabel('Matriculado'), 'Matriculado');
});

runTest('2. Candidato aprovado sem pagamentos registados recebe valor de inscrição + mensalidade + conta bancária', () => {
  const payload = buildApprovedCandidateWhatsAppMessage({
    candidate: baseCandidate,
    institution: baseInstitution,
    course: baseCourse
  });

  assert.equal(payload.phone, '841234567');
  assert.equal(payload.evaluation.allPaid, false);
  assert.equal(payload.evaluation.totalDue, 4000);
  assert.ok(payload.message.includes('APROVADA'));
  assert.ok(payload.message.includes('Pré-Escolar Nível I'));
  assert.ok(payload.message.includes('Taxa de Inscrição'));
  assert.ok(payload.message.includes('1ª Mensalidade / Propina'));
  assert.ok(payload.message.includes('Millennium BIM'));
  assert.ok(payload.message.includes('123456789'));
  assert.ok(payload.message.includes('000100001234567891054'));
  assert.ok(payload.message.includes('853181189'));
});

runTest('3. Candidato que já pagou a inscrição só recebe cobrança da mensalidade ainda não registada', () => {
  const paidRegCandidate: RegistrationApplication = {
    ...baseCandidate,
    paymentStatus: 'Pago'
  };
  const payload = buildApprovedCandidateWhatsAppMessage({
    candidate: paidRegCandidate,
    institution: baseInstitution,
    course: baseCourse
  });

  assert.equal(payload.evaluation.registrationPaid, true);
  assert.equal(payload.evaluation.monthlyPaid, false);
  assert.equal(payload.evaluation.totalDue, 3000);
  assert.ok(payload.message.includes('Já pago/registado'));
  assert.ok(payload.message.includes('1ª Mensalidade / Propina'));
  assert.ok(payload.message.includes('Millennium BIM'));
  assert.ok(!payload.message.includes('Total a depositar'));
});

runTest('4. Candidato com inscrição e mensalidade já registadas recebe instrução para se apresentar no centro', () => {
  const paidRegCandidate: RegistrationApplication = {
    ...baseCandidate,
    paymentStatus: 'Pago',
    convertedStudentId: 'std-1'
  };
  const student: Student = {
    id: 'std-1',
    institutionId: 'inst-ceu-azul',
    code: 'CEU-AL-001',
    fullName: 'Ana Maria Mutisse',
    documentType: 'Cédula',
    documentNumber: '110100456789A',
    birthDate: '2021-03-10',
    gender: 'Feminino',
    phone: '841234567',
    email: 'ana@exemplo.mz',
    province: 'Nampula',
    city: 'Nacala-Porto',
    address: 'Bairro Central',
    courseId: 'course-inf-1',
    courseName: 'Pré-Escolar Nível I',
    classGroupId: 'cls-1',
    classGroupName: 'CEU-1',
    regime: 'Laboral',
    status: 'Matriculado',
    enrollmentDate: '2026-03-02',
    paymentStatus: 'Pago',
    balanceOwing: 0
  };
  const paymentRecords: PaymentRecord[] = [
    {
      id: 'pay-1',
      institutionId: 'inst-ceu-azul',
      studentId: 'std-1',
      studentName: 'Ana Maria Mutisse',
      studentCode: 'CEU-AL-001',
      serviceItem: 'mensalidade',
      transactionCode: 'MP12345',
      amount: 3000,
      date: '2026-03-02',
      time: '10:00',
      network: 'M-Pesa',
      status: 'APPROVED',
      createdAt: '2026-03-02',
      serviceReleased: true,
      auditTrail: []
    }
  ];
  const contasReceber: ContaReceber[] = [];

  const payload = buildApprovedCandidateWhatsAppMessage({
    candidate: paidRegCandidate,
    institution: baseInstitution,
    course: baseCourse,
    student,
    paymentRecords,
    contasReceber
  });

  assert.equal(payload.evaluation.allPaid, true);
  assert.equal(payload.evaluation.totalDue, 0);
  assert.ok(payload.message.includes('APROVADA'));
  assert.ok(payload.message.includes('apresente-se no centro'));
  assert.ok(!payload.message.includes('Valores ainda por pagar'));
});

runTest('5. Sem conta bancária configurada e sem pagamento, orienta pagamento no centro sem inventar conta falsa', () => {
  const instNoBank: Institution = {
    ...baseInstitution,
    financialAccounts: [],
    bankAccounts: [],
    financialSettings: undefined
  };
  const payload = buildApprovedCandidateWhatsAppMessage({
    candidate: baseCandidate,
    institution: instNoBank,
    course: baseCourse
  });

  assert.equal(resolveInstitutionBankAccounts(instNoBank).length, 0);
  assert.equal(payload.evaluation.allPaid, false);
  assert.ok(payload.message.includes('secretaria / tesouraria'));
  assert.ok(!payload.message.includes('Millennium BIM'));
});

runTest('6. Telefone do encarregado é usado quando o telefone principal do candidato está vazio', () => {
  const childCand: RegistrationApplication = {
    ...baseCandidate,
    phone: '',
    guardianPhone: '864826647'
  };
  assert.equal(resolveCandidateWhatsAppPhone(childCand), '864826647');
});

runTest('7. CenterDashboard removeu o selo SIVERC 2.0 Homologado e empilhou o cabeçalho sem xl:flex-row', () => {
  const dashSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/views/center/CenterDashboard.tsx'),
    'utf-8'
  );
  assert.ok(!dashSource.includes('SIVERC 2.0 Homologado'));
  assert.ok(!dashSource.includes('flex-col xl:flex-row xl:items-center justify-between gap-5 p-4 sm:p-6 xl:p-8'));
});
