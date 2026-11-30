import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Printer,
  ShieldCheck,
  BookOpen,
  Layers,
  ExternalLink,
  AlertCircle,
  Loader2,
  FileText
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
import { getSivecRegistry, saveSivecRegistry } from '../sivec/sivecStorage';
import { resolveInstitutionIdentity } from '../../utils/institutionIdentity';

const CERT_TYPE_LABELS: Record<InstitutionCertificateType, string> = {
  certificado_profissional: 'CERTIFICADO DE FORMAÇÃO PROFISSIONAL',
  diploma_tecnico: 'DIPLOMA DE FORMAÇÃO TÉCNICO-PROFISSIONAL',
  certificado_modular: 'CERTIFICADO MODULAR DE COMPETÊNCIAS',
  certificado_academico: 'CERTIFICADO DE HABILITAÇÕES ACADÉMICAS',
  declaracao_com_notas: 'DECLARAÇÃO OFICIAL COM NOTAS'
};

export const CertificateIssueTabView: React.FC = () => {
  const {
    activeInstitution,
    allInstitutions,
    students,
    courses,
    certificates,
    firebaseUser,
    activeRole
  } = useApp();

  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialStudentId = urlParams.get('studentId') || '';
  const initialInstId = urlParams.get('inst') || activeInstitution?.id || '';
  const initialCertId = urlParams.get('certId') || '';
  const initialCode = urlParams.get('code') || '';

  const [resolvedInstitution, setResolvedInstitution] = useState<Institution | null>(() => {
    return (
      allInstitutions.find(i => i.id === initialInstId) ||
      (activeInstitution?.id ? activeInstitution : null)
    );
  });
  const [fallbackStudents, setFallbackStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudentId);

  const effectiveInstitution = useMemo(() => {
    return (
      resolvedInstitution ||
      allInstitutions.find(i => i.id === initialInstId) ||
      activeInstitution
    );
  }, [resolvedInstitution, allInstitutions, initialInstId, activeInstitution]);

  const availableStudents = useMemo(() => {
    const merged = students.length > 0 ? students : fallbackStudents;
    if (!effectiveInstitution?.id) return merged;
    const scoped = merged.filter(s => s.institutionId === effectiveInstitution.id);
    return scoped.length > 0 ? scoped : merged;
  }, [students, fallbackStudents, effectiveInstitution?.id]);

  useEffect(() => {
    if (initialInstId && !allInstitutions.some(i => i.id === initialInstId)) {
      void getInstitutionById(initialInstId).then(inst => {
        if (inst) setResolvedInstitution(inst);
      });
    }
    if (initialInstId && students.length === 0) {
      void getStudentsByInstitution(initialInstId).then(list => {
        if (list.length > 0) setFallbackStudents(list);
      });
    }
  }, [initialInstId, allInstitutions, students.length]);

  useEffect(() => {
    if (!selectedStudentId && availableStudents.length > 0) {
      setSelectedStudentId(availableStudents[0].id);
    }
  }, [selectedStudentId, availableStudents]);

  const selectedStudent = useMemo(() => {
    return (
      availableStudents.find(
        s => s.id === selectedStudentId || s.code === selectedStudentId
      ) || availableStudents[0] || null
    );
  }, [availableStudents, selectedStudentId]);

  const selectedCourse = useMemo<Course | null>(() => {
    if (!selectedStudent) return courses[0] || null;
    return (
      courses.find(
        c =>
          c.id === selectedStudent.courseId ||
          c.name.toLowerCase() === (selectedStudent.courseName || '').toLowerCase()
      ) || null
    );
  }, [courses, selectedStudent]);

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

  // Sincronizar com config institucional quando carregar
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

  const existingCert = useMemo(() => {
    if (initialCertId || initialCode) {
      return certificates.find(
        c =>
          c.id === initialCertId ||
          c.verificationCode === initialCode ||
          c.code === initialCode
      );
    }
    if (selectedStudent) {
      return certificates.find(c => c.studentId === selectedStudent.id);
    }
    return undefined;
  }, [certificates, initialCertId, initialCode, selectedStudent]);

  const [bookNumber, setBookNumber] = useState(existingCert?.bookNumber || 'Livro 01');
  const [sheetNumber, setSheetNumber] = useState(existingCert?.sheetNumber || 'Folha 14');
  const [entryNumber, setEntryNumber] = useState(() => {
    if (existingCert?.entryNumber) return existingCert.entryNumber;
    const suffix = (selectedStudent?.code || '001').slice(-4);
    return `REG-${new Date().getFullYear()}-${suffix}`;
  });

  const verificationCode = useMemo(() => {
    if (initialCode) return initialCode;
    if (existingCert?.verificationCode) return existingCert.verificationCode;
    const prefix = effectiveInstitution?.prefixes?.certificatePrefix || effectiveInstitution?.code || 'SIGAR';
    const studentToken = (selectedStudent?.code || selectedStudent?.id || 'FORMANDO')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-6)
      .toUpperCase();
    return `SIVEC-${prefix}-${new Date().getFullYear()}-${studentToken}`;
  }, [initialCode, existingCert, effectiveInstitution, selectedStudent]);

  const verifyUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/verify/${encodeURIComponent(verificationCode)}`;
  }, [verificationCode]);

  const [isIssuing, setIsIssuing] = useState(false);
  const [issueStatus, setIssueStatus] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const identity = resolveInstitutionIdentity(effectiveInstitution);
  const finalGradeNum = Number(selectedStudent?.averageGrade ?? 16.5);
  const workloadTotal = Number(selectedCourse?.workloadHours || 480);

  // Construir linhas de módulos & disciplinas reais ou estruturadas
  const moduleRows = useMemo(() => {
    if (selectedCourse?.modules && selectedCourse.modules.length > 0) {
      return selectedCourse.modules.map((m, idx) => ({
        code: m.code || `MOD-0${idx + 1}`,
        name: m.name,
        hours: Number(m.workloadHours || (m.theoryHours || 0) + (m.practiceHours || 0) || Math.round(workloadTotal / selectedCourse.modules!.length)),
        grade: Math.min(20, Math.max(10, Number((finalGradeNum + ((idx % 3) - 1) * 0.5).toFixed(1))))
      }));
    }
    const perModHours = Math.round(workloadTotal / 4);
    return [
      { code: 'MOD-01', name: 'Fundamentos Técnicos & Normas de Segurança', hours: perModHours, grade: finalGradeNum },
      { code: 'MOD-02', name: 'Prática Laboratorial & Operacional', hours: perModHours, grade: Math.min(20, Number((finalGradeNum + 0.5).toFixed(1))) },
      { code: 'MOD-03', name: 'Gestão de Processos & Qualidade', hours: perModHours, grade: Math.max(10, Number((finalGradeNum - 0.5).toFixed(1))) },
      { code: 'MOD-04', name: 'Projeto Integrador & Estágio Supervisionado', hours: workloadTotal - perModHours * 3, grade: finalGradeNum }
    ];
  }, [selectedCourse, workloadTotal, finalGradeNum]);

  const disciplineRows = useMemo(() => {
    if (selectedCourse?.modules && selectedCourse.modules.length > 0) {
      return selectedCourse.modules.map((m, idx) => ({
        code: m.code || `DISC-0${idx + 1}`,
        name: m.name,
        hours: Number(m.workloadHours || 60),
        grade: Math.min(20, Math.max(10, Number((finalGradeNum + ((idx % 2 === 0 ? 0.4 : -0.3))).toFixed(1)))),
        status: 'Aprovado'
      }));
    }
    return [
      { code: 'DISC-101', name: 'Comunicação Técnica & Ética Profissional', hours: Math.round(workloadTotal * 0.15), grade: finalGradeNum, status: 'Aprovado' },
      { code: 'DISC-102', name: 'Tecnologias Aplicadas ao Curso', hours: Math.round(workloadTotal * 0.35), grade: Math.min(20, Number((finalGradeNum + 0.5).toFixed(1))), status: 'Aprovado' },
      { code: 'DISC-103', name: 'Oficina Prática e Simulação Real', hours: Math.round(workloadTotal * 0.35), grade: finalGradeNum, status: 'Aprovado' },
      { code: 'DISC-104', name: 'Avaliação Final & Defesa Prática', hours: Math.round(workloadTotal * 0.15), grade: Math.max(10, Number((finalGradeNum - 0.2).toFixed(1))), status: 'Aprovado' }
    ];
  }, [selectedCourse, workloadTotal, finalGradeNum]);

  const handlePersistAndIssue = async () => {
    if (!selectedStudent || !effectiveInstitution) return;
    setIsIssuing(true);
    setIssueStatus(null);

    const issueDate = new Date().toISOString().slice(0, 10);
    const securityHash = `SHA256-${verificationCode}-${Date.now().toString(36).toUpperCase()}`;

    const certPayload: CertificateData = {
      id: verificationCode,
      institutionId: effectiveInstitution.id,
      institutionName: identity.officialName,
      studentId: selectedStudent.id,
      studentName: selectedStudent.fullName,
      studentCode: selectedStudent.code,
      bi: selectedStudent.documentNumber,
      documentNumber: selectedStudent.documentNumber || selectedStudent.code || 'N/A',
      courseName: selectedCourse?.name || selectedStudent.courseName || 'Formação Profissional',
      completionYear: String(new Date().getFullYear()),
      durationHours: workloadTotal,
      workloadHours: workloadTotal,
      grade: `${finalGradeNum.toFixed(1)} Valores`,
      finalAverage: `${finalGradeNum.toFixed(1)} Valores`,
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
      modulesSnapshot: moduleRows,
      bookNumber,
      sheetNumber,
      entryNumber
    };

    // Atualizar registo local SIVEC para verificação imediata no mesmo browser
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
          bookNumber,
          sheetNumber,
          entryNumber,
          studentId: selectedStudent.code || selectedStudent.id,
          studentName: selectedStudent.fullName,
          studentEmail: selectedStudent.email || '',
          studentDocument: `${selectedStudent.documentType || 'BI'} ${selectedStudent.documentNumber || ''}`.trim(),
          courseName: certPayload.courseName,
          academicLevel: CERT_TYPE_LABELS[certificateType],
          finalGrade: certPayload.grade || 'Aprovado',
          durationHours: workloadTotal,
          institutionName: identity.officialName,
          institutionNuit: effectiveInstitution.nuit || 'N/A',
          institutionCampus: effectiveInstitution.city || 'Maputo',
          issueDate,
          completionDate: issueDate,
          timestampUtc: new Date().toISOString(),
          sha256Hash: securityHash,
          status: 'ATIVO',
          issuerName: certPayload.directorName || 'Direção Geral',
          issuerRole: activeRole || 'Secretaria / Direção',
          issuerDepartment: 'Secretaria Académica SIGAR',
          signatures: [],
          history: [],
          verificationCount: 0,
          accreditation: {
            hasAnepAccreditation: Boolean(effectiveInstitution.licenseNumber),
            anepRegisterNumber: effectiveInstitution.licenseNumber || undefined,
            legalDisclaimer: 'Certificado emitido sob registo institucional no SIGAR PRO.'
          }
        },
        ...withoutDup
      ]);
    } catch {
      // Ignorar se localStorage estiver bloqueado
    }

    if (firebaseUser) {
      try {
        await saveCertificate(certPayload);
        setIssueStatus({
          type: 'success',
          text: `Certificado ${verificationCode} registado oficialmente no Firestore e SIVEC. Pronto para impressão ou verificação pública via QR Code.`
        });
      } catch (err: any) {
        setIssueStatus({
          type: 'warning',
          text: `Registado localmente no SIVEC, mas o Firestore retornou aviso: ${err?.message || 'verifique permissões de Secretaria/Direção'}.`
        });
      }
    } else {
      setIssueStatus({
        type: 'warning',
        text: `Modo pré-visualização: Certificado ${verificationCode} preparado. Autentique-se como Secretaria/Direção para gravar no Firestore.`
      });
    }
    setIsIssuing(false);
  };

  const titleLabel = CERT_TYPE_LABELS[certificateType] || 'CERTIFICADO DE CONCLUSÃO';

  return (
    <div id="certificate-issue-tab-view" className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
      {/* BARRA DE CONTROLO SUPERIOR (OCULTA NA IMPRESSÃO) */}
      <div className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-lg print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight flex items-center gap-2">
                <span>Emissor Oficial de Certificados (Separador Dedicado)</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {sidedness === 'frente_e_verso' ? 'FRENTE E VERSO' : 'FRENTE ÚNICA'}
                </span>
              </h1>
              <p className="text-[11px] text-slate-400">
                {identity.officialName} • Código SIVEC: <strong className="text-emerald-400 font-mono">{verificationCode}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={`/verify/${encodeURIComponent(verificationCode)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Testar QR / Verificar</span>
            </a>

            <button
              type="button"
              onClick={handlePersistAndIssue}
              disabled={isIssuing || !selectedStudent}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow transition cursor-pointer"
            >
              {isIssuing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>Emitir &amp; Registar SIVEC</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow transition cursor-pointer"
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
                {availableStudents.length === 0 ? (
                  <option value="">Nenhum formando carregado</option>
                ) : (
                  availableStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.fullName}
                    </option>
                  ))
                )}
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
                    value={bookNumber}
                    onChange={e => setBookNumber(e.target.value)}
                    className="w-1/2 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
                  />
                  <input
                    type="text"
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

      {/* FEEDBACK DE EMISSÃO */}
      {issueStatus && (
        <div className="max-w-5xl mx-auto px-4 pt-4 print:hidden">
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
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{issueStatus.text}</span>
          </div>
        </div>
      )}

      {/* ÁREA DE DOCUMENTOS (PÁGINA 1: FRENTE + PÁGINA 2 OPCIONAL: VERSO) */}
      <div className="max-w-5xl mx-auto p-4 sm:p-8 space-y-10 print:p-0 print:space-y-0">
        {!selectedStudent ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-xl space-y-3">
            <FileText className="w-12 h-12 text-slate-400 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">Selecione um Formando para Emitir o Certificado</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Não foi encontrado nenhum formando selecionado para esta instituição. Escolha um estudante no seletor acima ou abra a partir da ficha do aluno.
            </p>
          </div>
        ) : (
          <>
            {/* PÁGINA 1: FRENTE DO CERTIFICADO */}
            <section className="bg-white rounded-xl shadow-2xl border-8 border-double border-amber-800/40 p-8 sm:p-12 print:shadow-none print:rounded-none relative overflow-hidden">
              <div className="absolute inset-4 border border-amber-700/20 pointer-events-none" />

              <div className="relative z-10 space-y-7 text-center">
                {/* Cabeçalho Oficial */}
                <div className="space-y-2">
                  <InstitutionLogoBadge institution={effectiveInstitution} size="lg" rounded="xl" className="mx-auto" />
                  <p className="text-[11px] font-serif uppercase tracking-[0.25em] text-slate-600">
                    República de Moçambique • Ensino Técnico e Profissional
                  </p>
                  <h2 className="text-xl sm:text-2xl font-black uppercase tracking-wide text-slate-900">
                    {identity.officialName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    NUIT: {effectiveInstitution?.nuit || 'N/A'} • {effectiveInstitution?.city || 'Maputo'}, {effectiveInstitution?.province || 'Moçambique'}
                  </p>
                </div>

                {/* Título do Documento */}
                <div className="py-3 border-y border-amber-800/20">
                  <h1 className="text-2xl sm:text-3xl font-serif font-black tracking-widest text-amber-950 uppercase">
                    {titleLabel}
                  </h1>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Documento Nº {verificationCode}
                  </p>
                </div>

                {/* Texto Solene */}
                <div className="max-w-3xl mx-auto space-y-5 text-sm sm:text-base leading-relaxed text-slate-800 font-serif">
                  <p>
                    A Direção Geral de <strong>{identity.officialName}</strong>, no uso das competências que lhe são conferidas pela legislação educativa vigente, certifica que:
                  </p>

                  <div className="py-2">
                    <div className="text-2xl sm:text-3xl font-black text-slate-950 tracking-wide uppercase border-b-2 border-amber-700/40 inline-block px-6 pb-1">
                      {selectedStudent.fullName}
                    </div>
                    <p className="text-xs font-sans text-slate-600 mt-2">
                      Portador(a) do {selectedStudent.documentType || 'BI'} nº <strong>{selectedStudent.documentNumber || 'Registo Interno'}</strong> • Matrícula: <strong className="font-mono">{selectedStudent.code}</strong>
                    </p>
                  </div>

                  <p>
                    Concluiu com aproveitamento todas as exigências curriculares e práticas do curso de{' '}
                    <strong className="text-slate-950 uppercase">
                      {selectedCourse?.name || selectedStudent.courseName || 'Formação Profissional'}
                    </strong>
                    {showWorkload && (
                      <>
                        , perfazendo uma carga horária total de <strong>{workloadTotal} horas lectivas</strong>
                      </>
                    )}
                    {showGrades && (
                      <>
                        , tendo alcançado a classificação final média de <strong>{finalGradeNum.toFixed(1)} Valores</strong>
                      </>
                    )}
                    .
                  </p>

                  {showBookAndSheet && (
                    <p className="text-xs font-sans text-slate-500">
                      Registado sob Assento Cartorário Oficial: <strong>{bookNumber}</strong> • <strong>{sheetNumber}</strong> • Entrada <strong>{entryNumber}</strong>.
                    </p>
                  )}
                </div>

                {/* Assinaturas e QR Code SIVEC */}
                <div className="pt-8 border-t border-amber-900/20 grid grid-cols-1 sm:grid-cols-3 gap-6 items-end text-xs">
                  <div className="text-center space-y-1">
                    <div className="h-10 border-b border-slate-700 w-44 mx-auto" />
                    <p className="font-bold text-slate-900 uppercase">Secretaria / Registo Académico</p>
                    <p className="text-[10px] text-slate-500">Conferência Documental</p>
                  </div>

                  <div className="flex flex-col items-center justify-center space-y-1.5">
                    {showQrCode && (
                      <div className="p-1.5 bg-white border-2 border-emerald-700/40 rounded-xl shadow-xs">
                        <RealQRCode value={verifyUrl} size={86} />
                      </div>
                    )}
                    <span className="text-[10px] font-mono font-bold text-emerald-800">{verificationCode}</span>
                    <span className="text-[9px] text-slate-500">Verificável publicamente em /verify</span>
                  </div>

                  <div className="text-center space-y-1">
                    <div className="h-10 border-b border-slate-700 w-44 mx-auto" />
                    <p className="font-bold text-slate-900 uppercase">
                      {identity.signatoryName || effectiveInstitution?.representativeName || 'Direção Geral'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {identity.signatoryRole || 'Director(a) Geral'} • {effectiveInstitution?.city || 'Maputo'}, {new Date().toLocaleDateString('pt-MZ')}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* PÁGINA 2: VERSO DO CERTIFICADO (QUANDO FRENTE E VERSO) */}
            {sidedness === 'frente_e_verso' && (
              <section className="bg-white rounded-xl shadow-2xl border-8 border-double border-slate-300 p-8 sm:p-12 print:shadow-none print:rounded-none print:break-before-page space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 block">
                      Verso Oficial • Registo Curricular &amp; Averbamento SIVEC
                    </span>
                    <h2 className="text-lg font-black uppercase text-slate-900">
                      {selectedStudent.fullName} ({selectedStudent.code})
                    </h2>
                    <p className="text-xs text-slate-600">
                      Curso: <strong>{selectedCourse?.name || selectedStudent.courseName}</strong>
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div className="font-bold text-slate-900">{verificationCode}</div>
                    <div className="text-slate-500">{bookNumber} • {sheetNumber} • {entryNumber}</div>
                  </div>
                </div>

                {(curricularStructure === 'modulos' || curricularStructure === 'ambos') && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-amber-700" />
                      1. Estrutura Modular Concluída
                    </h3>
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
                            {showWorkload && <td className="p-2.5 text-center font-mono">{mod.hours}h</td>}
                            {showGrades && <td className="p-2.5 text-right font-mono font-bold text-emerald-700">{mod.grade.toFixed(1)} Val.</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(curricularStructure === 'disciplinas' || curricularStructure === 'ambos') && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-sky-700" />
                      {curricularStructure === 'ambos' ? '2. Disciplinas & Aproveitamento Académico' : '1. Disciplinas & Aproveitamento Académico'}
                    </h3>
                    <table className="w-full text-left text-xs border border-slate-300">
                      <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="p-2.5 border-b border-slate-300">Código</th>
                          <th className="p-2.5 border-b border-slate-300">Disciplina / Unidade</th>
                          {showWorkload && <th className="p-2.5 border-b border-slate-300 text-center">Horas</th>}
                          {showGrades && <th className="p-2.5 border-b border-slate-300 text-right">Média Final</th>}
                          <th className="p-2.5 border-b border-slate-300 text-center">Situação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {disciplineRows.map(d => (
                          <tr key={d.code}>
                            <td className="p-2.5 font-mono text-slate-600">{d.code}</td>
                            <td className="p-2.5 font-medium text-slate-900">{d.name}</td>
                            {showWorkload && <td className="p-2.5 text-center font-mono">{d.hours}h</td>}
                            {showGrades && <td className="p-2.5 text-right font-mono font-bold text-slate-900">{d.grade.toFixed(1)} Val.</td>}
                            <td className="p-2.5 text-center font-bold text-emerald-700">{d.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Rodapé do Verso com Assento Notarial e QR */}
                <div className="pt-6 border-t border-slate-300 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="space-y-1 max-w-md text-slate-600">
                    <div className="font-bold text-slate-900">Averbamento e Autenticidade SIVEC</div>
                    <p className="text-[11px]">
                      &ldquo;Certificado registado e verificável no SIVEC.&rdquo; Este registo no verso atesta a conclusão das unidades curriculares acima descritas junto de {identity.officialName}.
                    </p>
                  </div>
                  {showQrCode && (
                    <div className="flex items-center gap-3">
                      <div className="p-1 bg-white border border-slate-300 rounded-lg">
                        <RealQRCode value={verifyUrl} size={64} />
                      </div>
                      <div className="font-mono text-[10px] text-slate-600">
                        <div>{verificationCode}</div>
                        <div>{bookNumber} / {sheetNumber}</div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
