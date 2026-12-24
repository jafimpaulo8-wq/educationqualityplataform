import {
  Course,
  Institution,
  OnlineCourseConfig,
  RegistrationApplication,
  Student
} from '../types';
import { ContaReceber, PaymentRecord } from '../types/finance';

export interface ResolvedBankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  nib?: string;
  iban?: string;
  accountHolder?: string;
  currency: string;
  isDefault: boolean;
  mpesaNumber?: string;
  emolaNumber?: string;
  mkeshNumber?: string;
}

export interface CandidatePaymentObligationItem {
  kind: 'inscricao' | 'mensalidade';
  label: string;
  amount: number;
}

export interface CandidatePaymentEvaluation {
  registrationFee: number;
  registrationPaid: boolean;
  monthlyFee: number;
  monthlyPaid: boolean;
  unpaidItems: CandidatePaymentObligationItem[];
  alreadyPaidItems: string[];
  totalDue: number;
  allPaid: boolean;
  currency: string;
}

export interface ApprovedWhatsAppPayload {
  phone: string;
  message: string;
  evaluation: CandidatePaymentEvaluation;
  bankAccounts: ResolvedBankAccount[];
}

export function getCandidateStatusLabel(status?: string): string {
  if (!status || status === 'submetida' || status === 'Pendente') {
    return 'Pendente';
  }
  return status;
}

export function resolveCandidateWhatsAppPhone(
  candidate?: Pick<RegistrationApplication, 'phone' | 'guardianPhone'> | null
): string {
  if (!candidate) return '';
  const primary = (candidate.phone || '').trim();
  if (primary) return primary;
  return (candidate.guardianPhone || '').trim();
}

function normalizeText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeIdentity(value?: string): string {
  return (value || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function normalizePhoneDigits(value?: string): string {
  return (value || '').replace(/\D/g, '').slice(-9);
}

export function resolveInstitutionBankAccounts(
  institution?: Partial<Institution> | null
): ResolvedBankAccount[] {
  if (!institution) return [];
  const defaultCurrency = institution.currency || 'MT';
  const defaultHolder =
    institution.financialSettings?.beneficiaryName?.trim() ||
    institution.name?.trim() ||
    '';

  const seen = new Set<string>();
  const collected: ResolvedBankAccount[] = [];

  const pushAccount = (raw: any, index: number) => {
    if (!raw || raw.isActive === false) return;
    const bankName = String(raw.bankName || raw.bank || '').trim();
    const accountNumber = String(raw.accountNumber || raw.conta || '').trim();
    const nib = String(raw.nib || '').trim();
    const iban = String(raw.iban || '').trim();

    if (!bankName && !accountNumber && !nib && !iban) return;
    const dedupKey = `${normalizeText(bankName)}|${normalizeIdentity(accountNumber || nib)}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);

    const cleanedNib =
      nib && !/^0[\s0]*$/.test(nib) ? nib : undefined;

    collected.push({
      id: String(raw.id || `bank-acc-${index}`),
      bankName: bankName || 'Conta Bancária Institucional',
      accountNumber,
      nib: cleanedNib,
      iban: iban || undefined,
      accountHolder:
        String(raw.accountHolder || raw.beneficiaryName || defaultHolder).trim() ||
        undefined,
      currency: String(raw.currency || defaultCurrency).trim() || defaultCurrency,
      isDefault: Boolean(raw.isDefault),
      mpesaNumber: raw.mpesaNumber ? String(raw.mpesaNumber).trim() : undefined,
      emolaNumber: raw.emolaNumber ? String(raw.emolaNumber).trim() : undefined,
      mkeshNumber: raw.mkeshNumber ? String(raw.mkeshNumber).trim() : undefined
    });
  };

  if (Array.isArray(institution.financialAccounts)) {
    institution.financialAccounts.forEach(pushAccount);
  }
  if (Array.isArray(institution.bankAccounts)) {
    institution.bankAccounts.forEach(pushAccount);
  }

  return collected.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

function findMatchingStudent(
  candidate: RegistrationApplication,
  students: Student[] = []
): Student | undefined {
  const instStudents = candidate.institutionId
    ? students.filter(s => s.institutionId === candidate.institutionId)
    : students;

  if (candidate.convertedStudentId) {
    const byId = instStudents.find(s => s.id === candidate.convertedStudentId);
    if (byId) return byId;
  }
  if (candidate.convertedStudentCode) {
    const byCode = instStudents.find(s => s.code === candidate.convertedStudentCode);
    if (byCode) return byCode;
  }
  const candDoc = normalizeIdentity(candidate.documentNumber);
  if (candDoc.length >= 4) {
    const byDoc = instStudents.find(s => normalizeIdentity(s.documentNumber) === candDoc);
    if (byDoc) return byDoc;
  }
  const candEmail = (candidate.email || '').trim().toLowerCase();
  if (candEmail && candEmail.includes('@')) {
    const byEmail = instStudents.find(s => (s.email || '').trim().toLowerCase() === candEmail);
    if (byEmail) return byEmail;
  }
  return undefined;
}

function matchesCandidateOrStudentPayment(
  record: {
    studentId?: string;
    studentCode?: string;
    documentNumber?: string;
    studentName?: string;
    debtorName?: string;
    studentPhone?: string;
    debtorPhone?: string;
  },
  candidate: RegistrationApplication,
  student?: Student
): boolean {
  if (student?.id && record.studentId && record.studentId === student.id) return true;
  if (student?.code && record.studentCode && record.studentCode === student.code) return true;
  if (candidate.id && record.studentId && record.studentId === candidate.id) return true;
  if (candidate.code && record.studentCode && record.studentCode === candidate.code) return true;

  const candDoc = normalizeIdentity(candidate.documentNumber);
  if (candDoc.length >= 4 && normalizeIdentity(record.documentNumber) === candDoc) return true;

  const candName = normalizeText(candidate.fullName);
  const recName = normalizeText(record.studentName || record.debtorName);
  if (candName.length >= 4 && recName === candName) {
    const candPhone = normalizePhoneDigits(candidate.phone || candidate.guardianPhone);
    const recPhone = normalizePhoneDigits(record.studentPhone || record.debtorPhone);
    if (!recPhone || !candPhone || recPhone === candPhone) return true;
  }

  return false;
}

function isApprovedPaymentRecord(p: PaymentRecord): boolean {
  const st = normalizeText(String(p.status));
  return st === 'approved' || st === 'pago';
}

function isPaidContaReceber(c: ContaReceber): boolean {
  if (c.status === 'pago') return true;
  const total = Number(c.totalAmount ?? c.amount ?? 0);
  const paid = Number(c.paidAmount ?? 0);
  return total > 0 && paid >= total;
}

export function evaluateCandidatePaymentObligations(params: {
  candidate: RegistrationApplication;
  institution?: Partial<Institution> | null;
  course?: Partial<Course> | null;
  onlineCourse?: Partial<OnlineCourseConfig> | null;
  student?: Student | null;
  students?: Student[];
  paymentRecords?: PaymentRecord[];
  contasReceber?: ContaReceber[];
}): CandidatePaymentEvaluation {
  const {
    candidate,
    institution,
    course,
    onlineCourse,
    student: explicitStudent,
    students = [],
    paymentRecords = [],
    contasReceber = []
  } = params;

  const currency = institution?.currency || 'MT';
  const linkedStudent = explicitStudent || findMatchingStudent(candidate, students);

  const matchingPayments = paymentRecords.filter(
    p =>
      (!candidate.institutionId || !p.institutionId || p.institutionId === candidate.institutionId) &&
      matchesCandidateOrStudentPayment(p, candidate, linkedStudent)
  );
  const matchingReceivables = contasReceber.filter(
    c =>
      (!candidate.institutionId || !c.institutionId || c.institutionId === candidate.institutionId) &&
      matchesCandidateOrStudentPayment(c, candidate, linkedStudent)
  );

  const approvedPayments = matchingPayments.filter(isApprovedPaymentRecord);
  const paidReceivables = matchingReceivables.filter(isPaidContaReceber);

  const rawRegAmount =
    candidate.paymentAmount ??
    course?.registrationFee ??
    course?.enrollmentFee ??
    onlineCourse?.price ??
    0;
  const registrationFee = Number.isFinite(Number(rawRegAmount)) ? Math.max(0, Number(rawRegAmount)) : 0;

  const rawMonthlyAmount =
    course?.monthlyFee ??
    course?.feeMonthly ??
    onlineCourse?.monthlyFee ??
    0;
  const monthlyFee = Number.isFinite(Number(rawMonthlyAmount)) ? Math.max(0, Number(rawMonthlyAmount)) : 0;

  const hasApprovedRegistrationPayment = approvedPayments.some(p => {
    const label = normalizeText(`${p.serviceItem || ''} ${p.feeType || ''} ${p.serviceDescription || ''}`);
    return label.includes('inscri') || label.includes('matricul');
  });
  const hasPaidRegistrationReceivable = paidReceivables.some(
    c => c.category === 'inscricao' || c.category === 'matricula'
  );
  const hasStudentRegistrationReceipt = Boolean(
    linkedStudent?.receipts?.some(r => {
      const desc = normalizeText(r.description);
      return desc.includes('inscri') || desc.includes('matricul');
    })
  );

  const registrationPaid =
    candidate.paymentStatus === 'Pago' ||
    hasApprovedRegistrationPayment ||
    hasPaidRegistrationReceivable ||
    hasStudentRegistrationReceipt;

  const hasApprovedMonthlyPayment = approvedPayments.some(p => {
    const label = normalizeText(`${p.serviceItem || ''} ${p.feeType || ''} ${p.serviceDescription || ''}`);
    return label.includes('mensal') || label.includes('propina');
  });
  const hasPaidMonthlyReceivable = paidReceivables.some(
    c => c.category === 'mensalidade' || c.category === 'propina'
  );
  const hasStudentMonthlyReceipt = Boolean(
    linkedStudent?.receipts?.some(r => {
      const desc = normalizeText(r.description);
      return desc.includes('mensal') || desc.includes('propina');
    })
  );

  const studentFullySettled = Boolean(
    linkedStudent &&
      (linkedStudent.paymentStatus === 'Pago' || linkedStudent.paymentStatus === 'Regularizado') &&
      Number(linkedStudent.balanceOwing ?? 0) <= 0
  );

  const monthlyPaid =
    monthlyFee <= 0 ||
    hasApprovedMonthlyPayment ||
    hasPaidMonthlyReceivable ||
    hasStudentMonthlyReceipt ||
    studentFullySettled;

  const unpaidItems: CandidatePaymentObligationItem[] = [];
  const alreadyPaidItems: string[] = [];

  if (registrationPaid) {
    if (registrationFee > 0) {
      alreadyPaidItems.push(`Taxa de Inscrição (${registrationFee.toLocaleString('pt-MZ')} ${currency})`);
    }
  } else if (registrationFee > 0) {
    unpaidItems.push({
      kind: 'inscricao',
      label: 'Taxa de Inscrição',
      amount: registrationFee
    });
  }

  if (monthlyFee > 0) {
    if (monthlyPaid) {
      alreadyPaidItems.push(`1ª Mensalidade (${monthlyFee.toLocaleString('pt-MZ')} ${currency})`);
    } else {
      unpaidItems.push({
        kind: 'mensalidade',
        label: '1ª Mensalidade / Propina',
        amount: monthlyFee
      });
    }
  }

  const totalDue = unpaidItems.reduce((sum, item) => sum + item.amount, 0);
  const allPaid = unpaidItems.length === 0 || totalDue <= 0;

  return {
    registrationFee,
    registrationPaid,
    monthlyFee,
    monthlyPaid,
    unpaidItems,
    alreadyPaidItems,
    totalDue,
    allPaid,
    currency
  };
}

export function buildApprovedCandidateWhatsAppMessage(params: {
  candidate: RegistrationApplication;
  institution?: Partial<Institution> | null;
  course?: Partial<Course> | null;
  onlineCourse?: Partial<OnlineCourseConfig> | null;
  student?: Student | null;
  students?: Student[];
  paymentRecords?: PaymentRecord[];
  contasReceber?: ContaReceber[];
}): ApprovedWhatsAppPayload {
  const { candidate, institution } = params;
  const institutionName = institution?.name?.trim() || 'Centro de Formação';
  const phone = resolveCandidateWhatsAppPhone(candidate);
  const bankAccounts = resolveInstitutionBankAccounts(institution);
  const evaluation = evaluateCandidatePaymentObligations(params);

  const lines: string[] = [
    `Olá *${candidate.fullName}*!`,
    ``,
    `Temos o prazer de informar que a sua inscrição (*#${candidate.code}*) no curso *${candidate.courseName}* na instituição *${institutionName}* foi *APROVADA*!`
  ];

  if (evaluation.allPaid) {
    lines.push('');
    if (evaluation.alreadyPaidItems.length > 0) {
      lines.push(
        `Constatámos que os valores aplicáveis já se encontram pagos e registados (${evaluation.alreadyPaidItems.join(' e ')}).`
      );
    } else {
      lines.push('Não existem valores pendentes registados para o início do seu processo.');
    }
    lines.push('');
    lines.push(
      `📍 *Próximo passo:* Por favor, apresente-se no centro / secretaria da *${institutionName}* com os seus documentos de identificação para confirmar a turma e iniciar as aulas.`
    );
  } else {
    lines.push('');
    if (evaluation.alreadyPaidItems.length > 0) {
      lines.push(`✅ Já pago/registado: ${evaluation.alreadyPaidItems.join(', ')}.`);
    }
    lines.push(`📌 *Valores ainda por pagar / registar:*`);
    for (const item of evaluation.unpaidItems) {
      lines.push(`• ${item.label}: *${item.amount.toLocaleString('pt-MZ')} ${evaluation.currency}*`);
    }
    if (evaluation.unpaidItems.length > 1) {
      lines.push(`💰 *Total a depositar:* *${evaluation.totalDue.toLocaleString('pt-MZ')} ${evaluation.currency}*`);
    }

    const mpesa =
      bankAccounts.find(a => a.mpesaNumber)?.mpesaNumber ||
      institution?.financialSettings?.mpesaNumber?.trim();
    const emola =
      bankAccounts.find(a => a.emolaNumber)?.emolaNumber ||
      institution?.financialSettings?.emolaNumber?.trim();
    const bankInfoText = institution?.financialSettings?.bankInfo?.trim();

    if (bankAccounts.length > 0) {
      lines.push('');
      lines.push(`🏦 *Dados Bancários para Depósito / Transferência:*`);
      bankAccounts.slice(0, 3).forEach((acc, idx) => {
        if (idx > 0) lines.push('---');
        lines.push(`• Banco: *${acc.bankName}*`);
        if (acc.accountNumber) lines.push(`• Conta: *${acc.accountNumber}*`);
        if (acc.nib) lines.push(`• NIB: *${acc.nib}*`);
        if (acc.iban) lines.push(`• IBAN: *${acc.iban}*`);
        if (acc.accountHolder) lines.push(`• Titular: ${acc.accountHolder}`);
      });
      if (mpesa || emola) {
        lines.push('');
        lines.push(`📱 *Carteiras Móveis Oficiais:*`);
        if (mpesa) lines.push(`• M-Pesa: *${mpesa}*`);
        if (emola) lines.push(`• e-Mola: *${emola}*`);
      }
      lines.push('');
      lines.push(
        `Após efectuar o depósito ou transferência, envie o comprovativo por aqui ou apresente-se no centro com o talão para concluir a sua matrícula.`
      );
    } else if (bankInfoText) {
      lines.push('');
      lines.push(`🏦 *Dados para Depósito / Pagamento:*`);
      lines.push(bankInfoText);
      if (institution?.financialSettings?.beneficiaryName) {
        lines.push(`• Titular: ${institution.financialSettings.beneficiaryName}`);
      }
      if (mpesa) lines.push(`• M-Pesa: *${mpesa}*`);
      if (emola) lines.push(`• e-Mola: *${emola}*`);
      lines.push('');
      lines.push(
        `Após o pagamento, envie o comprovativo por aqui ou apresente-se no centro para formalizar a sua matrícula.`
      );
    } else if (mpesa || emola) {
      lines.push('');
      lines.push(`📱 *Contas Móveis para Pagamento:*`);
      if (mpesa) lines.push(`• M-Pesa: *${mpesa}*`);
      if (emola) lines.push(`• e-Mola: *${emola}*`);
      lines.push('');
      lines.push(
        `Após o pagamento, envie o comprovativo ou apresente-se na secretaria do centro para formalizar a sua matrícula.`
      );
    } else {
      lines.push('');
      lines.push(
        `📍 Por favor, dirija-se à secretaria / tesouraria da *${institutionName}* para efectuar o pagamento e apresentar os seus documentos para formalizar a matrícula.`
      );
    }
  }

  return {
    phone,
    message: lines.join('\n'),
    evaluation,
    bankAccounts
  };
}
