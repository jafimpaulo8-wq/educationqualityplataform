import {
  DuplicateStudentMatch,
  EnrollmentStatus,
  PeriodEnrollmentClassification,
  Student,
  StudentEnrollment,
  StudentStatus
} from '../types';

export function normalizeIdentityToken(val?: string | null): string {
  return String(val || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function normalizePersonName(val?: string | null): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeBirthDateToken(val?: string | null): string {
  return String(val || '').trim().slice(0, 10);
}

export function normalizeAcademicYearLabel(academicYear?: string | null): string {
  const cleaned = String(academicYear || '').trim();
  if (!cleaned) return String(new Date().getFullYear());
  return cleaned;
}

export function normalizeEnrollmentPeriodKey(academicYear?: string | null, period?: string | null): string {
  const y = normalizeAcademicYearLabel(academicYear).toUpperCase();
  const p = String(period || '').trim().toUpperCase();
  if (!p || p === 'ANUAL' || p === 'REGULAR' || p === 'GERAL') {
    return y;
  }
  return `${y}::${p}`;
}

export function deriveAcademicYearFromDate(dateStr?: string | null): string {
  if (!dateStr) return String(new Date().getFullYear());
  const match = String(dateStr).match(/\b(19|20)\d{2}\b/);
  return match ? match[0] : String(new Date().getFullYear());
}

export function mapStudentStatusToEnrollmentStatus(
  status?: StudentStatus | string | null,
  terminationReason?: string | null
): EnrollmentStatus {
  const s = String(status || '').trim();
  const reason = String(terminationReason || '').trim().toLowerCase();

  if (s === 'Desistente') return 'Desistente';
  if (s === 'Transferido') return 'Transferida';
  if (s === 'Concluído') return 'Concluída';
  if (s === 'Cancelado' || s === 'Inativo' || s === 'Suspenso' || s === 'Reprovado') return 'Cancelada';
  if (s === 'Baixado') {
    if (reason.includes('desist') || reason.includes('abandono')) return 'Desistente';
    if (reason.includes('transfer')) return 'Transferida';
    return 'Cancelada';
  }
  if (
    s === 'Pré-inscrito' ||
    s === 'Inscrito' ||
    s === 'Em Análise' ||
    s === 'Aguardando Pagamento'
  ) {
    return 'Pendente';
  }
  return 'Ativa';
}

export function mapEnrollmentStatusToStudentStatus(status: EnrollmentStatus): StudentStatus {
  switch (status) {
    case 'Pendente':
      return 'Aguardando Pagamento';
    case 'Ativa':
      return 'Ativo';
    case 'Desistente':
      return 'Desistente';
    case 'Transferida':
      return 'Transferido';
    case 'Concluída':
      return 'Concluído';
    case 'Cancelada':
      return 'Cancelado';
    default:
      return 'Ativo';
  }
}

export function compareEnrollmentsChronologically(a: StudentEnrollment, b: StudentEnrollment): number {
  const yearA = parseInt(String(a.academicYear || '').match(/\d{4}/)?.[0] || '0', 10);
  const yearB = parseInt(String(b.academicYear || '').match(/\d{4}/)?.[0] || '0', 10);
  if (yearA !== yearB) return yearA - yearB;
  const dateA = String(a.enrollmentDate || a.createdAt || '');
  const dateB = String(b.enrollmentDate || b.createdAt || '');
  if (dateA !== dateB) return dateA.localeCompare(dateB);
  return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
}

export function buildLegacyDerivedEnrollment(student: Student): StudentEnrollment {
  const academicYear = deriveAcademicYearFromDate(student.enrollmentDate || student.createdAt);
  const status = mapStudentStatusToEnrollmentStatus(student.status, student.termination?.reason);
  const enrollmentDate = student.enrollmentDate || student.createdAt?.slice(0, 10) || `${academicYear}-02-01`;
  return {
    id: `legacy-enr-${student.id}`,
    studentId: student.id,
    studentCode: student.code,
    ...(student.userId ? { userId: student.userId } : {}),
    institutionId: student.institutionId,
    ...(student.branchId ? { branchId: student.branchId } : {}),
    academicYear,
    period: 'Anual',
    courseId: student.courseId || undefined,
    courseName: student.courseName || undefined,
    classGroupId: student.classGroupId || undefined,
    classGroupName: student.classGroupName || undefined,
    regime: student.regime || undefined,
    enrollmentDate,
    status,
    isRenewal: false,
    notes: student.notes || 'Matrícula inicial preservada do registo anterior.',
    createdAt: student.createdAt || enrollmentDate,
    updatedAt: student.updatedAt || enrollmentDate,
    legacyDerived: true
  };
}

/**
 * Resolves all enrollments for a permanent student strictly scoped to their institution.
 * If the student has legacy records (0 explicit enrollment docs yet), synthesizes a
 * non-destructive backward-compatible initial enrollment so no historical data is lost.
 */
export function resolveEffectiveEnrollmentsForStudent(
  student: Student,
  enrollments: StudentEnrollment[]
): StudentEnrollment[] {
  const explicit = enrollments
    .filter(e => e.studentId === student.id && e.institutionId === student.institutionId)
    .sort(compareEnrollmentsChronologically);

  if (explicit.length > 0) {
    return explicit;
  }

  return [buildLegacyDerivedEnrollment(student)];
}

/**
 * Searches for potential duplicate permanent student records strictly inside the same institution.
 * - Matches by normalized documentNumber (BI / DIRE / Passaporte) when provided (>= 4 chars).
 * - When BI/documentNumber is absent or not matched via BI, matches by normalized fullName + birthDate.
 * Never auto-merges or deletes records; returns candidate matches for Secretariat confirmation.
 */
export function findPotentialDuplicateStudents(params: {
  institutionId: string;
  students: Student[];
  documentNumber?: string;
  fullName?: string;
  birthDate?: string;
  excludeStudentId?: string;
}): DuplicateStudentMatch[] {
  const { institutionId, students, documentNumber, fullName, birthDate, excludeStudentId } = params;
  if (!institutionId) return [];

  const scopedStudents = students.filter(
    s => s.institutionId === institutionId && (!excludeStudentId || s.id !== excludeStudentId)
  );

  const matches: DuplicateStudentMatch[] = [];
  const seenIds = new Set<string>();

  const normDoc = normalizeIdentityToken(documentNumber);
  if (normDoc.length >= 4) {
    for (const s of scopedStudents) {
      if (normalizeIdentityToken(s.documentNumber) === normDoc) {
        seenIds.add(s.id);
        matches.push({
          student: s,
          matchedBy: 'documentNumber',
          confidence: 'exact',
          reason: `Documento (${s.documentType || 'BI'}: ${s.documentNumber}) já registado na instituição.`
        });
      }
    }
  }

  const normName = normalizePersonName(fullName);
  const normBirth = normalizeBirthDateToken(birthDate);
  // Check Name + BirthDate when no BI was provided OR when BI yielded no exact match
  if (normDoc.length < 4 && normName.length >= 4 && normBirth.length >= 8) {
    for (const s of scopedStudents) {
      if (seenIds.has(s.id)) continue;
      if (
        normalizePersonName(s.fullName) === normName &&
        normalizeBirthDateToken(s.birthDate) === normBirth
      ) {
        seenIds.add(s.id);
        matches.push({
          student: s,
          matchedBy: 'name_and_birthDate',
          confidence: 'possible',
          reason: `Mesmo nome completo ("${s.fullName}") e data de nascimento (${normBirth}) sem BI informado.`
        });
      }
    }
  }

  return matches;
}

export interface EnrollmentValidationResult {
  allowed: boolean;
  reason?: string;
  isRenewal: boolean;
  previousEnrollmentId?: string;
  conflictingEnrollment?: StudentEnrollment;
}

const BLOCKING_ENROLLMENT_STATUSES: ReadonlySet<EnrollmentStatus> = new Set([
  'Ativa',
  'Pendente',
  'Concluída'
]);

export function validateNewEnrollmentForStudent(params: {
  student: Student;
  existingEnrollments: StudentEnrollment[];
  academicYear: string;
  period?: string;
  courseId?: string;
}): EnrollmentValidationResult {
  const { student, existingEnrollments, academicYear, period } = params;
  const effective = resolveEffectiveEnrollmentsForStudent(student, existingEnrollments);
  const targetKey = normalizeEnrollmentPeriodKey(academicYear, period);

  const conflict = effective.find(
    e =>
      normalizeEnrollmentPeriodKey(e.academicYear, e.period) === targetKey &&
      BLOCKING_ENROLLMENT_STATUSES.has(e.status)
  );

  const sortedHistory = [...effective].sort(compareEnrollmentsChronologically);
  const previous = sortedHistory.length > 0 ? sortedHistory[sortedHistory.length - 1] : undefined;

  if (conflict) {
    return {
      allowed: false,
      reason: `O aluno "${student.fullName}" já possui uma matrícula "${conflict.status}" para o período ${academicYear}${period ? ` (${period})` : ''}.`,
      isRenewal: effective.length > 0,
      previousEnrollmentId: previous?.id,
      conflictingEnrollment: conflict
    };
  }

  return {
    allowed: true,
    isRenewal: effective.length > 0,
    previousEnrollmentId: previous?.id
  };
}

export interface StudentPeriodSnapshot {
  student: Student;
  effectiveEnrollments: StudentEnrollment[];
  activePeriodEnrollment: StudentEnrollment | null;
  latestEnrollment: StudentEnrollment | null;
  classification: PeriodEnrollmentClassification;
  effectiveStatusLabel: EnrollmentStatus | 'Sem Matrícula';
  totalEnrollments: number;
}

export function buildStudentPeriodSnapshot(params: {
  student: Student;
  allEnrollments: StudentEnrollment[];
  selectedAcademicYear?: string; // 'all' | '2026' | ...
}): StudentPeriodSnapshot {
  const { student, allEnrollments, selectedAcademicYear } = params;
  const effective = resolveEffectiveEnrollmentsForStudent(student, allEnrollments);
  const sorted = [...effective].sort(compareEnrollmentsChronologically);
  const latestEnrollment = sorted.length > 0 ? sorted[sorted.length - 1] : null;

  const yearFilter = String(selectedAcademicYear || '').trim();
  const isAllPeriods = !yearFilter || yearFilter.toLowerCase() === 'all';

  if (isAllPeriods) {
    const classification: PeriodEnrollmentClassification =
      sorted.length === 0
        ? 'sem_matricula'
        : sorted.length > 1 || sorted[0]?.isRenewal
          ? 'matricula_renovada'
          : 'aluno_novo';

    return {
      student,
      effectiveEnrollments: sorted,
      activePeriodEnrollment: latestEnrollment,
      latestEnrollment,
      classification,
      effectiveStatusLabel: latestEnrollment ? latestEnrollment.status : 'Sem Matrícula',
      totalEnrollments: sorted.length
    };
  }

  const targetYearUpper = yearFilter.toUpperCase();
  const periodMatches = sorted.filter(
    e => normalizeAcademicYearLabel(e.academicYear).toUpperCase() === targetYearUpper
  );
  const chosen = periodMatches.length > 0 ? periodMatches[periodMatches.length - 1] : null;

  if (!chosen) {
    return {
      student,
      effectiveEnrollments: sorted,
      activePeriodEnrollment: null,
      latestEnrollment,
      classification: 'sem_matricula',
      effectiveStatusLabel: 'Sem Matrícula',
      totalEnrollments: sorted.length
    };
  }

  const firstEnrollment = sorted[0];
  const hasEarlierEnrollment =
    firstEnrollment &&
    firstEnrollment.id !== chosen.id &&
    normalizeAcademicYearLabel(firstEnrollment.academicYear).toUpperCase() !== targetYearUpper;

  const classification: PeriodEnrollmentClassification =
    chosen.isRenewal || hasEarlierEnrollment ? 'matricula_renovada' : 'aluno_novo';

  return {
    student,
    effectiveEnrollments: sorted,
    activePeriodEnrollment: chosen,
    latestEnrollment,
    classification,
    effectiveStatusLabel: chosen.status,
    totalEnrollments: sorted.length
  };
}

export interface StudentTimelineEntry {
  key: string;
  academicYear: string;
  label: string;
  enrollment: StudentEnrollment | null;
  statusLabel: EnrollmentStatus | 'Sem Matrícula';
  hasEnrollment: boolean;
}

/**
 * Builds a chronological enrollment timeline across recorded enrollments and optional
 * comparison years (showing 'Sem Matrícula' explicitly for years with no enrollment).
 */
export function buildStudentEnrollmentTimeline(params: {
  student: Student;
  allEnrollments: StudentEnrollment[];
  inspectionYears?: string[];
}): StudentTimelineEntry[] {
  const { student, allEnrollments, inspectionYears = [] } = params;
  const effective = resolveEffectiveEnrollmentsForStudent(student, allEnrollments);

  const entries: StudentTimelineEntry[] = effective.map(e => ({
    key: e.id,
    academicYear: normalizeAcademicYearLabel(e.academicYear),
    label: [
      normalizeAcademicYearLabel(e.academicYear),
      e.classLevel || e.courseName || 'Formação Geral',
      e.status
    ].join(' — '),
    enrollment: e,
    statusLabel: e.status,
    hasEnrollment: true
  }));

  const recordedYears = new Set(entries.map(e => e.academicYear.toUpperCase()));
  for (const year of inspectionYears) {
    const cleanYear = normalizeAcademicYearLabel(year);
    if (!recordedYears.has(cleanYear.toUpperCase())) {
      recordedYears.add(cleanYear.toUpperCase());
      entries.push({
        key: `gap-${cleanYear}`,
        academicYear: cleanYear,
        label: `${cleanYear} — Sem matrícula`,
        enrollment: null,
        statusLabel: 'Sem Matrícula',
        hasEnrollment: false
      });
    }
  }

  return entries.sort((a, b) => {
    const numA = parseInt(a.academicYear.match(/\d{4}/)?.[0] || '0', 10);
    const numB = parseInt(b.academicYear.match(/\d{4}/)?.[0] || '0', 10);
    if (numA !== numB) return numA - numB;
    if (a.hasEnrollment && b.hasEnrollment && a.enrollment && b.enrollment) {
      return compareEnrollmentsChronologically(a.enrollment, b.enrollment);
    }
    return a.academicYear.localeCompare(b.academicYear);
  });
}
