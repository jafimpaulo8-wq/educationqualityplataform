import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Printer,
  ShieldCheck,
  BookOpen,
  Layers,
  ExternalLink,
  AlertCircle,
  Loader2,
  FileText,
  Lock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  CertificateCurricularStructure,
  CertificateData,
  CertificateSidedness,
  Course,
  Institution,
  InstitutionCertificateType,
  Student
} from '../../types';
import { RealQRCode } from '../../components/common/RealQRCode';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { getInstitutionById, getStudentsByInstitution, saveCertificate } from '../../services/firestoreService';
import { resolveInstitutionSlug } from '../../services/publicInstitutionService';
import { getSivecRegistry, saveSivecRegistry } from '../sivec/sivecStorage';
import { resolveInstitutionIdentity } from '../../utils/institutionIdentity';

const CERT_TYPE_LABELS: Record<InstitutionCertificateType, string> = {
  certificado_profissional: 'CERTIFICADO DE FORMAÇÃO PROFISSIONAL',
  diploma_tecnico: 'DIPLOMA DE FORMAÇÃO TÉCNICO-PROFISSIONAL',
  certificado_modular: 'CERTIFICADO MODULAR DE COMPETÊNCIAS',
  certificado_academico: 'CERTIFICADO DE HABILITAÇÕES ACADÉMICAS',
  declaracao_com_notas: 'DECLARAÇÃO OFICIAL COM NOTAS'
};

const AUTHORIZED_ISSUER_ROLES = new Set([
  'SUPER_ADMIN', 'superadmin', 'Super Admin',
  'ADMIN_INSTITUICAO', 'admin_instituicao', 'Admin Instituição',
  'ADMIN', 'admin', 'Administrador',
  'DIRETOR', 'DIRECTOR', 'Diretor', 'Director', 'diretor', 'director',
  'DIRETOR_GERAL', 'DIRECTOR_GERAL', 'Diretor Geral', 'Director Geral',
  'CEO', 'ceo',
  'SECRETARIA', 'secretaria', 'Secretaria', 'Secretária',
  'SECRETARIA_ACADEMICA', 'secretaria_academica', 'Secretaria Académica', 'Secretária Académica'
]);

async function computeSha256Hex(canonicalPayload: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(canonicalPayload);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Criptografia SHA-256 indisponível neste navegador.');
}

export const CertificateIssueTabView: React.FC = () => {
  const {
    activeInstitution,
    allInstitutions,
    students,
    courses,
    certificates,
    allEvaluations,
    allPautaHomologations,
    firebaseUser,
    activeRole,
    setPublicPortalIdentity
  } = useApp();

  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialStudentId = urlParams.get('studentId') || '';
  const initialInstId = urlParams.get('inst') || activeInstitution?.id || '';
  const initialCertId = urlParams.get('certId') || '';
  const initialCode = urlParams.get('code') || '';

  const isAuthorizedIssuer = Boolean(
    firebaseUser && activeRole && AUTHORIZED_ISSUER_ROLES.has(activeRole)
  );

  const [resolvedInstitution, setResolvedInstitution] = useState<Institution | null>(() => {
    return (
      allInstitutions.find(i => i.id === initialInstId) ||
      (activeInstitution?.id === initialInstId ? activeInstitution : null)
    );
  });
  const [institutionLoading, setInstitutionLoading] = useState<boolean>(false);
  const [institutionError, setInstitutionError] = useState<string | null>(null);
  const [remoteStudents, setRemoteStudents] = useState<Student[]>([]);
  const [studentsLoading, setStudentsLoading] = useState<boolean>(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudentId);

  const effectiveInstitution = useMemo(() => {
    if (resolvedInstitution && (!initialInstId || resolvedInstitution.id === initialInstId)) {
      return resolvedInstitution;
    }
    if (initialInstId) {
      return allInstitutions.find(i => i.id === initialInstId) || null;
    }
    return activeInstitution || null;
  }, [resolvedInstitution, allInstitutions, initialInstId, activeInstitution]);

  // Carregamento coerente da instituição alvo e dos respectivos alunos (nunca mistura instituições)
  useEffect(() => {
    let active = true;
    if (!initialInstId) return;

    const localMatch = allInstitutions.find(i => i.id === initialInstId);
    if (localMatch) {
      setResolvedInstitution(localMatch);
      setInstitutionError(null);
    } else {
      setInstitutionLoading(true);
      setInstitutionError(null);
      void getInstitutionById(initialInstId)
        .then(inst => {
          if (!active) return;
          if (inst) {
            setResolvedInstitution(inst);
          } else {
            setResolvedInstitution(null);
            setInstitutionError(`Instituição "${initialInstId}" não encontrada ou sem permissão de leitura.`);
          }
        })
        .catch(() => {
          if (!active) return;
          setInstitutionError(`Não foi possível validar a instituição "${initialInstId}".`);
        })
        .finally(() => {
          if (active) setInstitutionLoading(false);
        });
    }

    setStudentsLoading(true);
    void getStudentsByInstitution(initialInstId)
      .then(list => {
        if (!active) return;
        setRemoteStudents((list || []).filter(s => s.institutionId === initialInstId));
      })
      .catch(() => {
        if (!active) return;
        setRemoteStudents([]);
      })
      .finally(() => {
        if (active) setStudentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialInstId, allInstitutions]);

  // Filtro ESTRITO por effectiveInstitution.id — NUNCA devolve alunos de outra instituição
  const availableStudents = useMemo<Student[]>(() => {
    if (!effectiveInstitution?.id) return [];
    const fromContext = students.filter(s => s.institutionId === effectiveInstitution.id);
    const fromRemote = remoteStudents.filter(s => s.institutionId === effectiveInstitution.id);
    const mergedMap = new Map<string, Student>();
    [...fromRemote, ...fromContext].forEach(s => mergedMap.set(s.id, s));
    return Array.from(mergedMap.values());
  }, [students, remoteStudents, effectiveInstitution?.id]);

  // Limpar/sincronizar selectedStudentId quando muda de instituição
  useEffect(() => {
    if (!effectiveInstitution?.id) {
      setSelectedStudentId('');
      return;
    }
    if (selectedStudentId && availableStudents.some(s => s.id === selectedStudentId || s.code === selectedStudentId)) {
      return;
    }
    if (initialStudentId && availableStudents.some(s => s.id === initialStudentId || s.code === initialStudentId)) {
      setSelectedStudentId(initialStudentId);
      return;
    }
    setSelectedStudentId('');
  }, [effectiveInstitution?.id, availableStudents, selectedStudentId, initialStudentId]);

  useEffect(() => {
    if (effectiveInstitution?.id) {
      const resolved = resolveInstitutionIdentity(effectiveInstitution);
      setPublicPortalIdentity({
        officialName: resolved.officialName,
        logoUrl: resolved.logoUrl,
        emblemUrl: resolved.emblemUrl,
        faviconUrl: resolved.faviconUrl,
        institutionId: resolved.id,
        slug: resolveInstitutionSlug(effectiveInstitution)
      });
    } else {
      setPublicPortalIdentity(null);
    }
    return () => {
      setPublicPortalIdentity(null);
    };
  }, [effectiveInstitution, setPublicPortalIdentity]);

  const selectedStudent = useMemo<Student | null>(() => {
    if (!selectedStudentId) return null;
    return (
      availableStudents.find(
        s => s.id === selectedStudentId || s.code === selectedStudentId
      ) || null
    );
  }, [availableStudents, selectedStudentId]);

  const selectedCourse = useMemo<Course | null>(() => {
    if (!selectedStudent || !effectiveInstitution?.id) return null;
    return (
      courses.find(
        c =>
          c.institutionId === effectiveInstitution.id &&
          (c.id === selectedStudent.courseId ||
            c.name.toLowerCase() === (selectedStudent.courseName || '').toLowerCase())
      ) || null
    );
  }, [courses, selectedStudent, effectiveInstitution?.id]);

  const instCertCfg = effectiveInstitution?.certificateConfig;

  const [certificateType, setCertificateType] = useState<InstitutionCertificateType>(
    (urlParams.get('type') as InstitutionCertificateType) ||
      instCertCfg?.certificateType ||
      'certificado_profissional'
  );
  const [sidedness, setSidedness] = useState<CertificateSidedness>(
    (urlParams.get('sided') as CertificateSidedness) ||
      instCertCfg?.sidedness ||
      'frente_e_verso'
  );
  const [curricularStructure, setCurricularStructure] = useState<CertificateCurricularStructure>(
    (urlParams.get('structure') as CertificateCurricularStructure) ||
      instCertCfg?.curricularStructure ||
      'ambos'
  );
  const [showGrades, setShowGrades] = useState<boolean>(instCertCfg?.showGradesOnBackOrTable ?? true);
  const [showWorkload, setShowWorkload] = useState<boolean>(instCertCfg?.showWorkloadHours ?? true);
  const [showQrCode, setShowQrCode] = useState<boolean>(instCertCfg?.includeQrVerification ?? true);
  const [showBookAndSheet, setShowBookAndSheet] = useState<boolean>(instCertCfg?.includeBookAndSheet ?? true);

  useEffect(() => {
    if (!instCertCfg) return;
    if (!urlParams.get('type')) setCertificateType(instCertCfg.certificateType);
    if (!urlParams.get('sided')) setSidedness(instCertCfg.sidedness);
    if (!urlParams.get('structure')) setCurricularStructure(instCertCfg.curricularStructure);
    setShowGrades(instCertCfg.showGradesOnBackOrTable);
    setShowWorkload(instCertCfg.showWorkloadHours);
    setShowQrCode(instCertCfg.includeQrVerification);
    setShowBookAndSheet(instCertCfg.includeBookAndSheet);
  }, [instCertCfg, urlParams]);

  // Escopar existingCert estritamente pela instituição efectiva
  const existingCert = useMemo(() => {
    if (!effectiveInstitution?.id) return undefined;
    const scopedCerts = certificates.filter(c => c.institutionId === effectiveInstitution.id);
    if (initialCertId || initialCode) {
      return scopedCerts.find(
        c =>
          c.id === initialCertId ||
          c.verificationCode === initialCode ||
          c.code === initialCode
      );
    }
    if (selectedStudent) {
      return scopedCerts.find(
        c =>
          c.studentId === selectedStudent.id &&
          (!selectedCourse?.name || c.courseName === selectedCourse.name) &&
          (c.status || '').toLowerCase() !== 'revogado' &&
          (c.status || '').toLowerCase() !== 'cancelado' &&
          (c.status || '').toLowerCase() !== 'anulado'
      );
    }
    return undefined;
  }, [certificates, effectiveInstitution?.id, initialCertId, initialCode, selectedStudent, selectedCourse?.name]);

  const [bookNumber, setBookNumber] = useState('');
  const [sheetNumber, setSheetNumber] = useState('');
  const [entryNumber, setEntryNumber] = useState('');

  // Sincronizar campos de assento sempre que muda aluno/instituição/certificado existente
  useEffect(() => {
    if (existingCert) {
      setBookNumber(existingCert.bookNumber || '');
      setSheetNumber(existingCert.sheetNumber || '');
      setEntryNumber(existingCert.entryNumber || '');
    } else if (selectedStudent) {
      setBookNumber('');
      setSheetNumber('');
      const suffix = (selectedStudent.code || selectedStudent.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4);
      setEntryNumber(suffix ? `REG-${new Date().getFullYear()}-${suffix}` : '');
    } else {
      setBookNumber('');
      setSheetNumber('');
      setEntryNumber('');
    }
  }, [existingCert, selectedStudent?.id, selectedStudent?.code, effectiveInstitution?.id]);

  // Avaliações reais do aluno na instituição efectiva (apenas dados reais, sem fabricação)
  const studentRealAssessments = useMemo(() => {
    if (!selectedStudent || !effectiveInstitution?.id) return [];
    const fromStudent = (selectedStudent.assessments || []).filter(
      a => a && typeof a.score === 'number' && Number.isFinite(a.score)
    );
    return fromStudent;
  }, [selectedStudent, effectiveInstitution?.id]);

  // Avaliações homologadas do aluno no motor de avaliações
  const studentHomologatedEvals = useMemo(() => {
    if (!selectedStudent || !effectiveInstitution?.id) return [];
    return allEvaluations.filter(
      ev =>
        ev.institutionId === effectiveInstitution.id &&
        ev.status === 'homologada' &&
        ev.scores?.[selectedStudent.id] !== undefined &&
        typeof ev.scores[selectedStudent.id].score === 'number'
    );
  }, [allEvaluations, selectedStudent, effectiveInstitution?.id]);

  // Pauta homologada real vinculada à instituição e turma/curso do aluno
  const matchingHomologatedPauta = useMemo(() => {
    if (!selectedStudent || !effectiveInstitution?.id) return null;
    return (
      allPautaHomologations.find(
        p =>
          p.institutionId === effectiveInstitution.id &&
          p.status === 'HOMOLOGADA' &&
          ((selectedStudent.classGroupId && p.classGroupId === selectedStudent.classGroupId) ||
            (selectedStudent.courseId && p.courseId === selectedStudent.courseId))
      ) || null
    );
  }, [allPautaHomologations, selectedStudent, effectiveInstitution?.id]);

  // Cálculo da nota real — NUNCA inventa 16.5 nem aplica piso 10
  const finalGradeNum = useMemo<number | null>(() => {
    if (!selectedStudent) return null;
    if (studentHomologatedEvals.length > 0) {
      const totalWeight = studentHomologatedEvals.reduce((sum, ev) => sum + (ev.weight || 1), 0);
      const weighted = studentHomologatedEvals.reduce((sum, ev) => {
        const rawScore = ev.scores[selectedStudent.id].score;
        const normalized = (rawScore / (ev.maxScore || 20)) * 20;
        return sum + normalized * (ev.weight || 1);
      }, 0);
      return totalWeight > 0 ? Math.round((weighted / totalWeight) * 10) / 10 : null;
    }
    if (studentRealAssessments.length > 0 && typeof selectedStudent.averageGrade === 'number' && Number.isFinite(selectedStudent.averageGrade)) {
      return selectedStudent.averageGrade;
    }
    return null;
  }, [selectedStudent, studentHomologatedEvals, studentRealAssessments.length]);

  const workloadTotal = Number(selectedCourse?.workloadHours || 0);

  // Verificação estrita de elegibilidade antes de permitir emissão
  const eligibilityCheck = useMemo<{ eligible: boolean; reasons: string[] }>(() => {
    const reasons: string[] = [];
    if (!isAuthorizedIssuer) {
      reasons.push('Perfil sem autorização para emitir certificados oficiais.');
    }
    if (!effectiveInstitution?.id) {
      reasons.push('Instituição emissora não validada.');
    }
    if (!selectedStudent) {
      reasons.push('Nenhum formando selecionado para esta instituição.');
      return { eligible: false, reasons };
    }
    if (selectedStudent.institutionId !== effectiveInstitution?.id) {
      reasons.push('O formando selecionado não pertence à instituição emissora.');
    }
    if (['Inativo', 'Suspenso', 'Cancelado', 'Baixado'].includes(selectedStudent.status)) {
      reasons.push(`Estado do formando impedido para certificação (${selectedStudent.status}).`);
    }
    if (existingCert && !initialCertId && !initialCode) {
      reasons.push(`Já existe um certificado válido (${existingCert.verificationCode || existingCert.code}) para este formando neste curso.`);
    }
    if (certificateType !== 'declaracao_com_notas') {
      if (finalGradeNum === null) {
        reasons.push('O formando não possui avaliações registadas/consolidadas para certificação.');
      } else if (finalGradeNum < 10) {
        reasons.push(`Média final insuficiente (${finalGradeNum.toFixed(1)} Valores — mínimo 10.0). Formando reprovado.`);
      }
      if (!matchingHomologatedPauta) {
        reasons.push('Não existe pauta oficial homologada para a turma/curso deste formando.');
      }
    }
    return { eligible: reasons.length === 0, reasons };
  }, [
    isAuthorizedIssuer,
    effectiveInstitution?.id,
    selectedStudent,
    existingCert,
    initialCertId,
    initialCode,
    certificateType,
    finalGradeNum,
    matchingHomologatedPauta
  ]);

  // Apenas linhas reais de avaliações/módulos (NUNCA inventa notas nem força piso 10)
  const moduleRows = useMemo(() => {
    if (!selectedCourse?.modules || selectedCourse.modules.length === 0) return [];
    return selectedCourse.modules.map((m, idx) => {
      const matchedEval = studentHomologatedEvals.find(
        ev => ev.discipline?.toLowerCase() === m.name.toLowerCase()
      );
      const matchedStudentAss = studentRealAssessments.find(
        a => a.moduleName?.toLowerCase() === m.name.toLowerCase()
      );
      const realScore = matchedEval && selectedStudent
        ? Number(((matchedEval.scores[selectedStudent.id].score / (matchedEval.maxScore || 20)) * 20).toFixed(1))
        : matchedStudentAss
          ? Number(((matchedStudentAss.score / (matchedStudentAss.maxScore || 20)) * 20).toFixed(1))
          : null;
      return {
        code: m.code || `MOD-${String(idx + 1).padStart(2, '0')}`,
        name: m.name,
        hours: Number(m.workloadHours || (m.theoryHours || 0) + (m.practiceHours || 0) || 0),
        grade: realScore
      };
    });
  }, [selectedCourse, studentHomologatedEvals, studentRealAssessments, selectedStudent]);

  const disciplineRows = useMemo(() => {
    if (studentHomologatedEvals.length > 0 && selectedStudent) {
      const byDisc = new Map<string, { total: number; weight: number }>();
      studentHomologatedEvals.forEach(ev => {
        const key = ev.discipline || ev.name;
        const curr = byDisc.get(key) || { total: 0, weight: 0 };
        const norm = (ev.scores[selectedStudent.id].score / (ev.maxScore || 20)) * 20;
        const w = ev.weight || 1;
        byDisc.set(key, { total: curr.total + norm * w, weight: curr.weight + w });
      });
      return Array.from(byDisc.entries()).map(([name, acc], idx) => {
        const grade = acc.weight > 0 ? Number((acc.total / acc.weight).toFixed(1)) : null;
        return {
          code: `DISC-${String(idx + 1).padStart(2, '0')}`,
          name,
          hours: 0,
          grade,
          status: grade === null ? 'Sem avaliação' : grade >= 10 ? 'Aprovado' : 'Reprovado'
        };
      });
    }
    return studentRealAssessments.map((a, idx) => {
      const grade = Number(((a.score / (a.maxScore || 20)) * 20).toFixed(1));
      return {
        code: `AV-${String(idx + 1).padStart(2, '0')}`,
        name: a.moduleName || a.title,
        hours: 0,
        grade,
        status: grade >= 10 ? 'Aprovado' : 'Reprovado'
      };
    });
  }, [studentHomologatedEvals, studentRealAssessments, selectedStudent]);

  const verificationCode = useMemo(() => {
    if (initialCode) return initialCode;
    if (existingCert?.verificationCode) return existingCert.verificationCode;
    const prefix = effectiveInstitution?.prefixes?.certificatePrefix || effectiveInstitution?.code || 'SIGAR';
    const studentToken = (selectedStudent?.code || selectedStudent?.id || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-6)
      .toUpperCase();
    return studentToken ? `SIVEC-${prefix}-${new Date().getFullYear()}-${studentToken}` : '';
  }, [initialCode, existingCert, effectiveInstitution, selectedStudent]);

  const verifyUrl = useMemo(() => {
    if (!verificationCode) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/verify/${encodeURIComponent(verificationCode)}`;
  }, [verificationCode]);

  const [isIssuing, setIsIssuing] = useState(false);
  const [issueStatus, setIssueStatus] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const identity = resolveInstitutionIdentity(effectiveInstitution);

  const handlePersistAndIssue = async () => {
    setIssueStatus(null);
    if (!isAuthorizedIssuer) {
      setIssueStatus({ type: 'error', text: 'Acesso negado: apenas Direção ou Secretaria autenticadas podem emitir certificados.' });
      return;
    }
    if (!selectedStudent || !effectiveInstitution?.id) {
      setIssueStatus({ type: 'error', text: 'Selecione uma instituição válida e um formando correspondente.' });
      return;
    }
    if (!eligibilityCheck.eligible) {
      setIssueStatus({ type: 'error', text: `Emissão bloqueada: ${eligibilityCheck.reasons.join(' ')}` });
      return;
    }
    if (!verificationCode) {
      setIssueStatus({ type: 'error', text: 'Código de verificação inválido.' });
      return;
    }

    setIsIssuing(true);
    try {
      const issueDate = new Date().toISOString().slice(0, 10);
      const courseName = selectedCourse?.name || selectedStudent.courseName || '';
      const canonical = JSON.stringify({
        verificationCode,
        institutionId: effectiveInstitution.id,
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        courseName,
        finalGrade: finalGradeNum,
        issueDate,
        bookNumber,
        sheetNumber,
        entryNumber
      });
      const securityHash = await computeSha256Hex(canonical);

      const certPayload: CertificateData = {
        id: verificationCode,
        institutionId: effectiveInstitution.id,
        institutionName: identity.officialName,
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        studentCode: selectedStudent.code,
        bi: selectedStudent.documentNumber,
        documentNumber: selectedStudent.documentNumber || selectedStudent.code || '',
        courseName,
        completionYear: String(new Date().getFullYear()),
        durationHours: workloadTotal,
        workloadHours: workloadTotal,
        grade: finalGradeNum !== null ? `${finalGradeNum.toFixed(1)} Valores` : 'Não registada',
        finalAverage: finalGradeNum !== null ? `${finalGradeNum.toFixed(1)} Valores` : undefined,
        issueDate,
        validationUrl: verifyUrl,
        verificationCode,
        code: verificationCode,
        directorName: identity.signatoryName || effectiveInstitution.representativeName || 'Direção Geral',
        pedagogicDirector: effectiveInstitution.representativeName || 'Direção Pedagógica',
        authHash: securityHash,
        securityHash,
        category: selectedCourse?.category || CERT_TYPE_LABELS[certificateType],
        status: 'Válido',
        certificateType,
        sidedness,
        curricularStructure,
        modulesSnapshot: moduleRows.map(m => ({
          name: m.name,
          score: m.grade !== null ? m.grade : '—',
          workloadHours: m.hours,
          status: m.grade === null ? 'Sem avaliação' : m.grade >= 10 ? 'Aprovado' : 'Reprovado'
        })),
        bookNumber,
        sheetNumber,
        entryNumber
      };

      // Persistir PRIMEIRO no Firestore. Apenas actualizar cache local após confirmação real!
      await saveCertificate(certPayload);

      try {
        const registry = getSivecRegistry();
        const withoutDup = registry.filter(e => e.sivecCode !== verificationCode && e.id !== verificationCode);
        saveSivecRegistry([
          {
            id: verificationCode,
            sivecCode: verificationCode,
            uniqueCertificateId: verificationCode,
            certificateNumber: verificationCode,
            certificateTitle: CERT_TYPE_LABELS[certificateType],
            credentialType:
              certificateType === 'diploma_tecnico'
                ? 'diploma'
                : certificateType === 'declaracao_com_notas'
                  ? 'declaracao_notas'
                  : 'certificado',
            bookNumber: bookNumber || '—',
            sheetNumber: sheetNumber || '—',
            entryNumber: entryNumber || verificationCode,
            studentId: selectedStudent.id,
            studentName: selectedStudent.fullName,
            studentEmail: selectedStudent.email || '',
            studentDocument: `${selectedStudent.documentType || 'BI'} ${selectedStudent.documentNumber || ''}`.trim(),
            courseName: certPayload.courseName,
            academicLevel: CERT_TYPE_LABELS[certificateType],
            finalGrade: certPayload.grade,
            durationHours: workloadTotal,
            institutionName: identity.officialName,
            institutionNuit: effectiveInstitution.nuit || 'N/A',
            institutionCampus: effectiveInstitution.city || '—',
            issueDate,
            completionDate: issueDate,
            timestampUtc: new Date().toISOString(),
            sha256Hash: securityHash,
            status: 'ATIVO',
            issuerName: certPayload.directorName,
            issuerRole: activeRole || 'Secretaria / Direção',
            issuerDepartment: 'Secretaria Académica SIGAR',
            signatures: [],
            history: [],
            verificationCount: 0,
            accreditation: {
              hasAnepAccreditation: Boolean(effectiveInstitution.licenseNumber),
              anepRegisterNumber: effectiveInstitution.licenseNumber || undefined,
              legalDisclaimer: 'Certificado emitido sob registo institucional no Firestore SIGAR PRO.'
            }
          },
          ...withoutDup
        ]);
      } catch {
        // Cache local opcional não deve mascarar sucesso confirmado no Firestore
      }

      setIssueStatus({
        type: 'success',
        text: `Certificado ${verificationCode} gravado e confirmado no Firestore (SHA-256: ${securityHash.slice(0, 16)}...).`
      });
    } catch (err: any) {
      setIssueStatus({
        type: 'error',
        text: `Falha ao gravar no Firestore — o certificado NÃO foi emitido: ${err?.message || 'verifique permissões ou ligação'}.`
      });
    } finally {
      setIsIssuing(false);
    }
  };

  if (!isAuthorizedIssuer) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <Lock className="w-10 h-10 text-rose-400 mx-auto" />
          <h2 className="text-xl font-black text-white">Emissão Bloqueada</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Apenas utilizadores autenticados da Secretaria Académica ou Direção têm autorização para emitir certificados oficiais.
          </p>
        </div>
      </div>
    );
  }

  const titleLabel = CERT_TYPE_LABELS[certificateType] || 'CERTIFICADO DE CONCLUSÃO';

  return (
    <div id="certificate-issue-tab-view" className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
      {/* BARRA DE CONTROLO SUPERIOR (OCULTA NA IMPRESSÃO) */}
      <div className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-lg print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <InstitutionLogoBadge institution={effectiveInstitution} size="sm" rounded="xl" />
            <div>
              <h1 className="text-sm font-black tracking-tight flex items-center gap-2">
                <span>Emissor Oficial de Certificados</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {sidedness === 'frente_e_verso' ? 'FRENTE E VERSO' : 'FRENTE ÚNICA'}
                </span>
              </h1>
              <p className="text-[11px] text-slate-400">
                {identity.officialName || 'Instituição não validada'} {verificationCode ? <>• Código: <strong className="text-emerald-400 font-mono">{verificationCode}</strong></> : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {verificationCode && (
              <a
                href={`/verify/${encodeURIComponent(verificationCode)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Verificar</span>
              </a>
            )}

            <button
              type="button"
              onClick={handlePersistAndIssue}
              disabled={isIssuing || !eligibilityCheck.eligible}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow transition cursor-pointer"
            >
              {isIssuing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>Emitir &amp; Registar no Firestore</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!selectedStudent || !existingCert}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 text-xs font-black flex items-center gap-1.5 shadow transition cursor-pointer"
              title={!existingCert ? 'Emita e confirme a gravação antes de imprimir o documento oficial' : 'Imprimir'}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>

        {/* Painel de Parametrização Rápida */}
        <div className="border-t border-slate-800 bg-slate-950/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Formando / Titular</label>
              <select
                value={selectedStudent?.id || ''}
                onChange={e => setSelectedStudentId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="">
                  {studentsLoading ? 'A carregar formandos...' : availableStudents.length === 0 ? 'Nenhum formando nesta instituição' : 'Selecione um formando'}
                </option>
                {availableStudents.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Tipo de Certificado</label>
              <select
                value={certificateType}
                onChange={e => setCertificateType(e.target.value as InstitutionCertificateType)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="certificado_profissional">Certificado de Formação Profissional</option>
                <option value="diploma_tecnico">Diploma Técnico / Graduação</option>
                <option value="certificado_modular">Certificado Modular</option>
                <option value="certificado_academico">Certificado Académico / Escolar</option>
                <option value="declaracao_com_notas">Declaração com Notas</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Impressão (Lados)</label>
              <select
                value={sidedness}
                onChange={e => setSidedness(e.target.value as CertificateSidedness)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="frente_e_verso">Frente e Verso (Com Plano Curricular)</option>
                <option value="frente_unica">Frente Única (1 Página)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Estrutura no Verso</label>
              <select
                value={curricularStructure}
                onChange={e => setCurricularStructure(e.target.value as CertificateCurricularStructure)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="ambos">Módulos e Disciplinas</option>
                <option value="modulos">Apenas por Módulos</option>
                <option value="disciplinas">Apenas por Disciplinas</option>
              </select>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Livro / Folha</label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    placeholder="Livro"
                    value={bookNumber}
                    onChange={e => setBookNumber(e.target.value)}
                    className="w-1/2 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
                  />
                  <input
                    type="text"
                    placeholder="Folha"
                    value={sheetNumber}
                    onChange={e => setSheetNumber(e.target.value)}
                    className="w-1/2 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ALERTAS DE ESTADO / ELEGIBILIDADE / DEPENDÊNCIA DE CLOUD FUNCTION */}
      <div className="max-w-5xl mx-auto px-4 pt-4 space-y-2.5 print:hidden">
        <div className="p-3 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Nota técnica: a validação de elegibilidade no servidor (Cloud Function <code>issueCertificateCallable</code> e regras Firestore endurecidas) ainda aguarda publicação no Firebase. Esta interface bloqueia emissões inelegíveis e não grava no cache local antes da confirmação do Firestore.
          </span>
        </div>

        {institutionLoading && (
          <div className="p-3 rounded-2xl border border-slate-300 bg-white text-slate-700 text-xs flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>A validar identidade da instituição...</span>
          </div>
        )}

        {institutionError && (
          <div className="p-3.5 rounded-2xl border border-rose-300 bg-rose-50 text-rose-900 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{institutionError}</span>
          </div>
        )}

        {!eligibilityCheck.eligible && selectedStudent && (
          <div className="p-3.5 rounded-2xl border border-rose-300 bg-rose-50 text-rose-900 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Emissão bloqueada pelos critérios de integridade académica:</span>
            </div>
            <ul className="list-disc pl-6 space-y-0.5">
              {eligibilityCheck.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {issueStatus && (
          <div className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
            issueStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : issueStatus.type === 'warning'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}>
            {issueStatus.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{issueStatus.text}</span>
          </div>
        )}
      </div>

      {/* ÁREA DE DOCUMENTOS */}
      <div className="max-w-5xl mx-auto p-4 sm:p-8 space-y-10 print:p-0 print:space-y-0">
        {!selectedStudent ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-xl space-y-3">
            <FileText className="w-12 h-12 text-slate-400 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">
              {availableStudents.length === 0 ? 'Nenhum formando encontrado nesta instituição' : 'Selecione um Formando para Verificar Elegibilidade'}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              A lista apresenta exclusivamente formandos pertencentes à instituição validada ({identity.officialName || initialInstId || '—'}). Nunca são carregados alunos de outras instituições como alternativa.
            </p>
          </div>
        ) : (
          <>
            {/* PÁGINA 1: FRENTE DO CERTIFICADO */}
            <section className="bg-white rounded-xl shadow-2xl border-8 border-double border-amber-800/40 p-8 sm:p-12 print:shadow-none print:rounded-none relative overflow-hidden">
              <div className="absolute inset-4 border border-amber-700/20 pointer-events-none" />
              {!existingCert && (
                <div className="mb-4 px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold uppercase tracking-wider inline-block print:hidden">
                  Pré-visualização — Ainda não emitido no Firestore
                </div>
              )}

              <div className="relative z-10 space-y-7 text-center">
                <div className="space-y-2">
                  <InstitutionLogoBadge institution={effectiveInstitution} size="lg" rounded="xl" className="mx-auto" />
                  <p className="text-[11px] font-serif uppercase tracking-[0.25em] text-slate-600">
                    República de Moçambique
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black uppercase tracking-wide text-slate-900">
                    {identity.officialName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    NUIT: {effectiveInstitution?.nuit || 'N/A'} • {effectiveInstitution?.city || '—'}, {effectiveInstitution?.province || 'Moçambique'}
                  </p>
                </div>

                <div className="py-3 border-y border-amber-800/20">
                  <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-widest text-amber-950 uppercase">
                    {titleLabel}
                  </h1>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Documento Nº {verificationCode || '—'}
                  </p>
                </div>

                <div className="max-w-3xl mx-auto space-y-5 text-sm sm:text-base leading-relaxed text-slate-800 font-serif">
                  <p>
                    A Direção Geral de <strong>{identity.officialName}</strong> certifica que:
                  </p>

                  <div className="py-2">
                    <div className="text-2xl sm:text-3xl font-black text-slate-950 tracking-wide uppercase border-b-2 border-amber-700/40 inline-block px-6 pb-1">
                      {selectedStudent.fullName}
                    </div>
                    <p className="text-xs font-sans text-slate-600 mt-2">
                      {selectedStudent.documentNumber ? <>Documento: <strong>{selectedStudent.documentType || 'BI'} {selectedStudent.documentNumber}</strong> • </> : null}
                      Matrícula: <strong className="font-mono">{selectedStudent.code}</strong>
                    </p>
                  </div>

                  <p>
                    Curso: <strong className="text-slate-950 uppercase">{selectedCourse?.name || selectedStudent.courseName || 'Não registado'}</strong>
                    {showWorkload && workloadTotal > 0 && (
                      <> • Carga horária: <strong>{workloadTotal} horas</strong></>
                    )}
                    {showGrades && (
                      <> • Classificação final: <strong>{finalGradeNum !== null ? `${finalGradeNum.toFixed(1)} Valores` : 'Sem avaliações lançadas'}</strong></>
                    )}
                    .
                  </p>

                  {showBookAndSheet && (bookNumber || sheetNumber || entryNumber) && (
                    <p className="text-xs font-sans text-slate-500">
                      Assento: <strong>{bookNumber || '—'}</strong> • <strong>{sheetNumber || '—'}</strong> • Entrada <strong>{entryNumber || '—'}</strong>.
                    </p>
                  )}
                </div>

                <div className="pt-8 border-t border-amber-900/20 grid grid-cols-1 sm:grid-cols-3 gap-6 items-end text-xs">
                  <div className="text-center space-y-1">
                    <div className="h-10 border-b border-slate-700 w-44 mx-auto" />
                    <p className="font-bold text-slate-900 uppercase">Secretaria / Registo Académico</p>
                  </div>

                  <div className="flex flex-col items-center justify-center space-y-1.5">
                    {showQrCode && verifyUrl && existingCert && (
                      <>
                        <div className="p-1.5 bg-white border-2 border-emerald-700/40 rounded-xl shadow-xs">
                          <RealQRCode value={verifyUrl} size={86} />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-emerald-800">{verificationCode}</span>
                        <span className="text-[9px] text-slate-500">Verificável em /verify</span>
                      </>
                    )}
                    {!existingCert && (
                      <span className="text-[10px] text-slate-400 italic">QR gerado após confirmação no Firestore</span>
                    )}
                  </div>

                  <div className="text-center space-y-1">
                    <div className="h-10 border-b border-slate-700 w-44 mx-auto" />
                    <p className="font-bold text-slate-900 uppercase">
                      {identity.signatoryName || effectiveInstitution?.representativeName || 'Direção Geral'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {identity.signatoryRole || 'Director(a) Geral'} • {effectiveInstitution?.city || '—'}, {existingCert?.issueDate || '—'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* PÁGINA 2: VERSO DO CERTIFICADO */}
            {sidedness === 'frente_e_verso' && (
              <section className="bg-white rounded-xl shadow-2xl border-8 border-double border-slate-300 p-8 sm:p-12 print:shadow-none print:rounded-none print:break-before-page space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
                      Verso • Registo Curricular
                    </span>
                    <h2 className="text-lg font-black uppercase text-slate-900">
                      {selectedStudent.fullName} ({selectedStudent.code})
                    </h2>
                    <p className="text-xs text-slate-600">
                      Curso: <strong>{selectedCourse?.name || selectedStudent.courseName || 'Não registado'}</strong>
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div className="font-bold text-slate-900">{verificationCode || '—'}</div>
                    <div className="text-slate-500">{bookNumber || '—'} • {sheetNumber || '—'} • {entryNumber || '—'}</div>
                  </div>
                </div>

                {(curricularStructure === 'modulos' || curricularStructure === 'ambos') && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-amber-700" />
                      1. Estrutura Modular do Curso
                    </h3>
                    {moduleRows.length === 0 ? (
                      <p className="text-xs text-slate-500 italic p-3 border border-slate-200 rounded-lg">
                        Nenhum módulo registado neste curso.
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs border border-slate-300">
                        <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="p-2.5 border-b border-slate-300">Código</th>
                            <th className="p-2.5 border-b border-slate-300">Módulo Formativo</th>
                            {showWorkload && <th className="p-2.5 border-b border-slate-300 text-center">Carga Horária</th>}
                            {showGrades && <th className="p-2.5 border-b border-slate-300 text-right">Classificação</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {moduleRows.map(mod => (
                            <tr key={mod.code}>
                              <td className="p-2.5 font-mono font-semibold text-slate-700">{mod.code}</td>
                              <td className="p-2.5 font-medium text-slate-900">{mod.name}</td>
                              {showWorkload && <td className="p-2.5 text-center font-mono">{mod.hours > 0 ? `${mod.hours}h` : '—'}</td>}
                              {showGrades && (
                                <td className={`p-2.5 text-right font-mono font-bold ${mod.grade === null ? 'text-slate-400' : mod.grade >= 10 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {mod.grade !== null ? `${mod.grade.toFixed(1)} Val.` : 'Sem avaliação'}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {(curricularStructure === 'disciplinas' || curricularStructure === 'ambos') && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-sky-700" />
                      {curricularStructure === 'ambos' ? '2. Avaliações & Disciplinas Registadas' : '1. Avaliações & Disciplinas Registadas'}
                    </h3>
                    {disciplineRows.length === 0 ? (
                      <p className="text-xs text-slate-500 italic p-3 border border-slate-200 rounded-lg">
                        Sem avaliações lançadas para este formando.
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs border border-slate-300">
                        <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="p-2.5 border-b border-slate-300">Código</th>
                            <th className="p-2.5 border-b border-slate-300">Disciplina / Avaliação</th>
                            {showGrades && <th className="p-2.5 border-b border-slate-300 text-right">Média Final</th>}
                            <th className="p-2.5 border-b border-slate-300 text-center">Situação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {disciplineRows.map(d => (
                            <tr key={d.code}>
                              <td className="p-2.5 font-mono text-slate-600">{d.code}</td>
                              <td className="p-2.5 font-medium text-slate-900">{d.name}</td>
                              {showGrades && (
                                <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                                  {d.grade !== null ? `${d.grade.toFixed(1)} Val.` : '—'}
                                </td>
                              )}
                              <td className={`p-2.5 text-center font-bold ${d.status === 'Aprovado' ? 'text-emerald-700' : d.status === 'Reprovado' ? 'text-rose-700' : 'text-slate-500'}`}>
                                {d.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
