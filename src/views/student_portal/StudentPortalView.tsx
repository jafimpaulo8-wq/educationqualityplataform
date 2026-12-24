import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { RequestCategory, SecretariatRequest } from './types';

// Componentes modulares
import { SecretariatRequestModal } from './components/SecretariatRequestModal';
import { StudentProfileTab } from './components/StudentProfileTab';
import { StudentDisciplinesTab } from './components/StudentDisciplinesTab';
import { StudentCourseTurmaTab } from './components/StudentCourseTurmaTab';
import { StudentScheduleTab } from './components/StudentScheduleTab';
import { StudentLessonsMaterialsTab } from './components/StudentLessonsMaterialsTab';
import { StudentOnlineClassesTab } from './components/StudentOnlineClassesTab';
import { StudentAttendanceTab } from './components/StudentAttendanceTab';
import { StudentEvaluationsPautasTab } from './components/StudentEvaluationsPautasTab';
import { StudentBoletimTab } from './components/StudentBoletimTab';
import { StudentFinanceTab } from './components/StudentFinanceTab';
import { StudentReceiptsTab } from './components/StudentReceiptsTab';
import { StudentCertificatesTab } from './components/StudentCertificatesTab';
import { StudentDocumentsTab } from './components/StudentDocumentsTab';
import { StudentInternshipTab } from './components/StudentInternshipTab';
import { StudentNotificationsTab } from './components/StudentNotificationsTab';
import { StudentCarteirinhaTab } from './components/StudentCarteirinhaTab';
import { StudentSupportTab } from './components/StudentSupportTab';
import { RealQRCode } from '../../components/common/RealQRCode';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { resolveInstitutionIdentity } from '../../utils/institutionIdentity';

import { 
  Home,
  User, 
  Users,
  BookOpen, 
  CalendarDays, 
  CheckSquare, 
  Award, 
  FileSpreadsheet, 
  CreditCard, 
  FileCheck, 
  Bell, 
  QrCode,
  Inbox,
  GraduationCap,
  MessageSquare,
  FileText,
  TrendingUp,
  AlertCircle,
  HelpCircle,
  Clock,
  Printer,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

export type PortalTabId = 
  | 'inicio'
  | 'perfil'
  | 'disciplinas'
  | 'horario'
  | 'notas'
  | 'frequencia'
  | 'pagamentos'
  | 'certificados'
  | 'carteirinha'
  | 'documentos'
  | 'mensagens'
  | 'suporte';

interface SubNavItem {
  id: PortalTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const SUB_NAV_ITEMS: SubNavItem[] = [
  { id: 'inicio', label: '1. Início', icon: Home },
  { id: 'perfil', label: '2. Meu Perfil', icon: User },
  { id: 'disciplinas', label: '3. Minhas Disciplinas', icon: BookOpen },
  { id: 'horario', label: '4. Horário de Aulas', icon: CalendarDays },
  { id: 'notas', label: '5. Minhas Notas (Pauta)', icon: FileSpreadsheet },
  { id: 'frequencia', label: '6. Frequência', icon: CheckSquare },
  { id: 'pagamentos', label: '7. Pagamentos', icon: CreditCard },
  { id: 'certificados', label: '8. Certificados', icon: FileCheck, badge: 'SIVEC' },
  { id: 'carteirinha', label: '9. Carteirinha Digital', icon: QrCode },
  { id: 'documentos', label: '10. Documentos', icon: FileText },
  { id: 'mensagens', label: '11. Mensagens', icon: MessageSquare },
  { id: 'suporte', label: '12. Suporte', icon: HelpCircle }
];

const VALID_PORTAL_TABS: PortalTabId[] = [
  'inicio',
  'perfil',
  'disciplinas',
  'horario',
  'notas',
  'frequencia',
  'pagamentos',
  'certificados',
  'carteirinha',
  'documentos',
  'mensagens',
  'suporte'
];

export const StudentPortalView: React.FC = () => {
  const {
    students,
    authenticatedStudent,
    activeInstitution,
    activeBranch,
    firebaseUser,
    certificates,
    courses,
    schedules,
    paymentRecords,
    notifications,
    allEvaluations,
    allPautaHomologations,
    activeRole,
    activeStudentPortalTab,
    setActiveStudentPortalTab
  } = useApp();
  const identity = resolveInstitutionIdentity(activeInstitution);

  // Resolução estrita de identidade: exige vínculo autenticado por UID (ou sessão discente validada)
  // e correspondência exacta da instituição activa. Nunca aceita match apenas por e-mail ou nome.
  const currentStudent = useMemo<Student | null>(() => {
    const activeInstId = activeInstitution?.id || '';
    if (authenticatedStudent) {
      if (activeInstId && authenticatedStudent.institutionId && authenticatedStudent.institutionId !== activeInstId) {
        return null;
      }
      return authenticatedStudent;
    }
    if (firebaseUser?.uid) {
      const matchByUid = students.find(
        s =>
          s.userId === firebaseUser.uid &&
          (!activeInstId || s.institutionId === activeInstId)
      );
      if (matchByUid) return matchByUid;
    }
    return null;
  }, [authenticatedStudent, firebaseUser, students, activeInstitution?.id]);

  const activeTab: PortalTabId = VALID_PORTAL_TABS.includes(activeStudentPortalTab as PortalTabId)
    ? (activeStudentPortalTab as PortalTabId)
    : 'inicio';
  const setActiveTab = (tab: PortalTabId) => setActiveStudentPortalTab(tab);

  // Gerenciamento de Requerimentos à Secretaria (Inicia vazio)
  const [requests, setRequests] = useState<SecretariatRequest[]>([]);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [initialRequestCategory, setInitialRequestCategory] = useState<RequestCategory>('alteracao_cadastral');
  const [initialRequestRef, setInitialRequestRef] = useState<string>('');

  const handleCreateRequest = (newReq: SecretariatRequest) => {
    setRequests(prev => [newReq, ...prev]);
  };

  const openRequestModal = (category: RequestCategory, referenceInfo?: string) => {
    setInitialRequestCategory(category);
    setInitialRequestRef(referenceInfo || '');
    setIsRequestModalOpen(true);
  };

  const effectiveInstId = currentStudent?.institutionId || activeInstitution?.id || '';

  // Curso real do aluno (mesma instituição)
  const studentCourse = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return null;
    return (
      courses.find(
        c =>
          c.institutionId === effectiveInstId &&
          (c.id === currentStudent.courseId ||
            c.name?.toLowerCase() === (currentStudent.courseName || '').toLowerCase())
      ) || null
    );
  }, [courses, currentStudent, effectiveInstId]);

  const realCourseModules = useMemo(() => {
    return studentCourse?.modules || [];
  }, [studentCourse]);

  // Avaliações oficiais (homologadas) do aluno na mesma instituição
  const officialStudentEvaluations = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return [];
    return allEvaluations.filter(
      ev =>
        ev.institutionId === effectiveInstId &&
        ev.status === 'homologada' &&
        ev.scores?.[currentStudent.id] !== undefined &&
        typeof ev.scores[currentStudent.id].score === 'number'
    );
  }, [allEvaluations, currentStudent, effectiveInstId]);

  // Pautas homologadas reais da turma/curso do aluno na mesma instituição
  const studentHomologatedPautas = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return [];
    return allPautaHomologations.filter(
      p =>
        p.institutionId === effectiveInstId &&
        p.status === 'HOMOLOGADA' &&
        ((currentStudent.classGroupId && p.classGroupId === currentStudent.classGroupId) ||
          (currentStudent.courseId && p.courseId === currentStudent.courseId))
    );
  }, [allPautaHomologations, currentStudent, effectiveInstId]);

  // Média real apenas quando há avaliações oficiais homologadas (nunca inventa 14.5 ou aprovação)
  const studentAverage = useMemo<number | null>(() => {
    if (!currentStudent) return null;
    if (officialStudentEvaluations.length > 0 && studentHomologatedPautas.length > 0) {
      const totalWeight = officialStudentEvaluations.reduce((sum, ev) => sum + (ev.weight || 1), 0);
      const weighted = officialStudentEvaluations.reduce((sum, ev) => {
        const raw = ev.scores[currentStudent.id].score;
        const norm = (raw / (ev.maxScore || 20)) * 20;
        return sum + norm * (ev.weight || 1);
      }, 0);
      return totalWeight > 0 ? Math.round((weighted / totalWeight) * 10) / 10 : null;
    }
    return null;
  }, [currentStudent, officialStudentEvaluations, studentHomologatedPautas.length]);

  const realAttendanceRate =
    currentStudent?.attendanceRate !== undefined && currentStudent?.attendanceRate !== null && currentStudent.attendanceRate > 0
      ? currentStudent.attendanceRate
      : null;

  // Horários reais da turma na mesma instituição
  const studentSchedules = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return [];
    return schedules.filter(
      s =>
        s.institutionId === effectiveInstId &&
        Boolean(currentStudent.classGroupId) &&
        s.classGroupId === currentStudent.classGroupId
    );
  }, [schedules, currentStudent, effectiveInstId]);

  // Pagamentos reais do aluno na mesma instituição
  const studentPayments = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return [];
    return paymentRecords.filter(
      p =>
        p.institutionId === effectiveInstId &&
        p.studentId === currentStudent.id
    );
  }, [paymentRecords, currentStudent, effectiveInstId]);

  const totalPaidAmount = useMemo(() => {
    return studentPayments
      .filter(p => ['APPROVED', 'PAGO', 'APROVADO', 'Confirmado', 'Pago'].includes(p.status))
      .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  }, [studentPayments]);

  // Comunicados reais da instituição/utilizador
  const realAnnouncements = useMemo(() => {
    if (!effectiveInstId) return [];
    return (notifications || []).filter(
      n =>
        (!n.institutionId || n.institutionId === effectiveInstId) &&
        (!n.userId || n.userId === firebaseUser?.uid)
    );
  }, [notifications, effectiveInstId, firebaseUser?.uid]);

  // Certificados reais do aluno na mesma instituição (NUNCA faz match por nome completo)
  const studentCertificates = useMemo(() => {
    if (!currentStudent || !effectiveInstId) return [];
    return certificates.filter(
      c =>
        c.institutionId === effectiveInstId &&
        Boolean(c.studentId) &&
        c.studentId === currentStudent.id &&
        (c.status || '').trim().toLowerCase() !== 'rascunho'
    );
  }, [certificates, currentStudent, effectiveInstId]);

  // Resumo académico real por disciplina/avaliação homologada
  const disciplineSummaries = useMemo(() => {
    if (!currentStudent || officialStudentEvaluations.length === 0) return [];
    const map = new Map<string, { total: number; weight: number }>();
    officialStudentEvaluations.forEach(ev => {
      const name = ev.discipline || ev.name;
      const cur = map.get(name) || { total: 0, weight: 0 };
      const norm = (ev.scores[currentStudent.id].score / (ev.maxScore || 20)) * 20;
      const w = ev.weight || 1;
      map.set(name, { total: cur.total + norm * w, weight: cur.weight + w });
    });
    return Array.from(map.entries()).map(([name, acc]) => {
      const score = acc.weight > 0 ? Math.round((acc.total / acc.weight) * 10) / 10 : null;
      return { name, score };
    });
  }, [currentStudent, officialStudentEvaluations]);

  if (!currentStudent) {
    return (
      <div className="p-8 max-w-2xl mx-auto my-12 bg-slate-900 border border-slate-800 rounded-3xl text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">Não existem registos de aluno associados</h2>
        <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
          A sua conta não possui uma matrícula de estudante ativa ou registada no Firestore. Se acabou de se inscrever, aguarde a homologação da secretaria académica.
        </p>
      </div>
    );
  }

  const isStudentAccountBlocked = ['Inativo', 'Baixado', 'Suspenso', 'Cancelado'].includes(currentStudent.status);
  const isActingAsStudent = (activeRole as string) === 'ALUNO' || (activeRole as string) === 'aluno' || Boolean(authenticatedStudent);

  if (isStudentAccountBlocked && isActingAsStudent) {
    return (
      <div className="p-8 max-w-2xl mx-auto my-12 bg-slate-900 border border-rose-500/40 rounded-3xl text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto">
          <AlertCircle className="w-9 h-9 text-rose-400" />
        </div>
        <div className="space-y-1">
          <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 inline-block">
            ACESSO BLOQUEADO • ESTADO: {currentStudent.status.toUpperCase()}
          </span>
          <h2 className="text-xl font-black text-white pt-2">
            Matrícula {currentStudent.status}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
          Olá <strong>{currentStudent.fullName}</strong> ({currentStudent.code}). O acesso ao Portal do Aluno encontra-se temporariamente bloqueado porque o seu processo está marcado como <strong>{currentStudent.status}</strong>.
        </p>
        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-400 max-w-md mx-auto space-y-1">
          <p className="text-slate-200 font-semibold">Como regularizar o acesso?</p>
          <p>Contacte a Secretaria Académica ou Tesouraria de <strong>{identity.officialName || activeInstitution.name}</strong>{activeInstitution.phone ? ` (${activeInstitution.phone})` : ''} para reativação da sua matrícula.</p>
        </div>
      </div>
    );
  }

  const realDisplayName = currentStudent.fullName || firebaseUser?.displayName || 'Estudante';
  const realCourse = currentStudent.courseName || 'Curso sob alocação';
  const realTurma = (currentStudent as any).className || (currentStudent as any).classCode || 'Turma não atribuída';
  const realBranch = currentStudent.branchName || activeBranch?.name || (identity.hasInstitution ? identity.officialName : 'Campus Principal');

  return (
    <div id="student-portal-container" className="p-4 sm:p-6 space-y-5 pb-12 max-w-7xl mx-auto">
      {/* WORKSPACE DO ESTUDANTE (Navegação única consolidada no menu lateral principal) */}
      <main className="space-y-5 min-w-0">
          {/* TAB 1: INÍCIO — DASHBOARD OFICIAL MOZTECHWAVE (IMAGE 3) */}
          {activeTab === 'inicio' && (
            <div className="space-y-6">
              {/* 1. WELCOME HERO BANNER */}
              <div className="bg-gradient-to-r from-[#0d1b2e] via-[#10223b] to-[#0d1b2e] border border-slate-700/60 rounded-3xl p-6 sm:p-8 shadow-xl text-white relative overflow-hidden">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                  <div className="flex items-center gap-5">
                    <div className="relative shrink-0">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-sky-400 overflow-hidden shadow-lg bg-slate-800 flex items-center justify-center">
                        {currentStudent.photoUrl ? (
                          <img 
                            src={currentStudent.photoUrl} 
                            alt={realDisplayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-10 h-10 text-slate-400" />
                        )}
                      </div>
                      <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center text-[10px] text-white font-bold" title="Aluno Ativo">
                        ✓
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                          Bem-vindo, {realDisplayName.split(' ')[0]}!
                        </h1>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                          Aluno Ativo
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300">
                        Aqui está o resumo da sua jornada académica.
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                        <span className="px-3 py-1 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-300 font-semibold flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                          Curso: <strong className="text-white">{realCourse}</strong>
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-300 font-semibold flex items-center gap-1.5 font-mono">
                          <Users className="w-3.5 h-3.5 text-indigo-400" />
                          Turma: <strong className="text-sky-300">{realTurma}</strong>
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-300 font-semibold flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
                          Período: <strong className="text-white">2026</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 lg:border-l lg:border-slate-700/60 lg:pl-6">
                    <div className="hidden lg:flex items-center gap-3 bg-slate-950/60 border border-slate-700/70 rounded-2xl px-3.5 py-2.5 max-w-xs">
                      <InstitutionLogoBadge institution={activeInstitution} size="sm" rounded="xl" />
                      <div className="text-left min-w-0">
                        <span className="text-[10px] text-amber-400 font-mono block truncate">
                          {identity.hasInstitution ? identity.officialName : 'SIGAR PRO'}
                        </span>
                        <p className="text-[11px] text-slate-300 italic leading-snug line-clamp-2">
                          &ldquo;O conhecimento é o primeiro passo para grandes conquistas.&rdquo;
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openRequestModal('declaracao_matricula', 'Declaração de Matrícula')}
                      className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>Pedir à Secretaria</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. 4 STAT CARDS (IMAGE 3) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Card 1: Disciplinas */}
                <div 
                  onClick={() => setActiveTab('disciplinas')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-blue-400 transition cursor-pointer flex items-center gap-4"
                >
                  <div className="w-13 h-13 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">Disciplinas</span>
                    <span className="text-2xl font-black text-slate-900 block leading-tight">
                      {realCourseModules.length > 0 ? realCourseModules.length : '—'}
                    </span>
                    <span className="text-[11px] text-blue-600 font-medium">
                      {realCourseModules.length > 0 ? 'registadas no curso' : 'Sem registos'}
                    </span>
                  </div>
                </div>

                {/* Card 2: Frequência */}
                <div 
                  onClick={() => setActiveTab('frequencia')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-emerald-400 transition cursor-pointer flex items-center gap-4"
                >
                  <div className="w-13 h-13 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 shrink-0">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">Frequência</span>
                    <span className="text-2xl font-black text-slate-900 block leading-tight">
                      {realAttendanceRate !== null ? `${realAttendanceRate}%` : '—'}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {realAttendanceRate !== null
                        ? (realAttendanceRate >= 75 ? 'Assiduidade regular' : 'Abaixo do mínimo')
                        : 'Sem registos'}
                    </span>
                  </div>
                </div>

                {/* Card 3: Média Geral */}
                <div 
                  onClick={() => setActiveTab('notas')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-purple-400 transition cursor-pointer flex items-center gap-4"
                >
                  <div className="w-13 h-13 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 shrink-0">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">Média Oficial</span>
                    <span className="text-2xl font-black text-slate-900 block leading-tight">
                      {studentAverage !== null ? studentAverage.toFixed(1) : '—'}
                    </span>
                    <span className={`text-[11px] font-medium ${
                      studentAverage === null
                        ? 'text-slate-500'
                        : studentAverage >= 10
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                    }`}>
                      {studentAverage === null
                        ? 'Sem avaliações lançadas'
                        : studentAverage >= 10
                          ? 'Aprovado'
                          : 'Reprovado'}
                    </span>
                  </div>
                </div>

                {/* Card 4: Pagamentos */}
                <div 
                  onClick={() => setActiveTab('pagamentos')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-amber-400 transition cursor-pointer flex items-center gap-4"
                >
                  <div className="w-13 h-13 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shrink-0">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">Pagamentos</span>
                    <span className="text-2xl font-black text-slate-900 block leading-tight">
                      {studentPayments.length > 0 ? (
                        <>
                          {totalPaidAmount.toLocaleString('pt-PT')} <span className="text-xs font-bold text-slate-500">MT</span>
                        </>
                      ) : '—'}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {studentPayments.length > 0 ? `${studentPayments.length} registo(s)` : 'Sem registos'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. MAIN DASHBOARD GRID: LEFT 8 COLS, RIGHT 4 COLS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* LEFT COLUMN (8 COLS) */}
                <div className="lg:col-span-8 space-y-6">
                  
                  {/* Próximas Aulas */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-blue-600" />
                        Próximas Aulas
                      </h3>
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('horario')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                      >
                        Ver todas →
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      {studentSchedules.length === 0 ? (
                        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 text-center text-xs text-slate-500">
                          Sem registos de horário atribuídos à sua turma.
                        </div>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-500 font-semibold">
                              <th className="pb-2.5 font-medium">Dia</th>
                              <th className="pb-2.5 font-medium">Hora</th>
                              <th className="pb-2.5 font-medium">Disciplina</th>
                              <th className="pb-2.5 font-medium">Turma</th>
                              <th className="pb-2.5 font-medium">Professor</th>
                              <th className="pb-2.5 font-medium text-right">Sala</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                            {studentSchedules.slice(0, 5).map(slot => (
                              <tr key={slot.id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="py-2.5 text-slate-900 font-semibold">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][slot.dayOfWeek] || '—'}</td>
                                <td className="py-2.5 text-slate-600 font-mono">{slot.startTime} - {slot.endTime}</td>
                                <td className="py-2.5 font-bold text-slate-900">{slot.disciplineName}</td>
                                <td className="py-2.5 text-slate-500 font-mono">{slot.classGroupName || realTurma}</td>
                                <td className="py-2.5 text-slate-600">{slot.teacherName || '—'}</td>
                                <td className="py-2.5 text-right font-mono font-semibold text-slate-800">{slot.room || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* Minhas Disciplinas */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                        Minhas Disciplinas
                      </h3>
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('disciplinas')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                      >
                        Ver todas →
                      </button>
                    </div>

                    {disciplineSummaries.length === 0 && realCourseModules.length === 0 ? (
                      <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 text-center text-xs text-slate-500">
                        Sem registos de disciplinas associadas ao seu curso.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {(disciplineSummaries.length > 0
                          ? disciplineSummaries
                          : realCourseModules.map(m => ({ name: m.name, score: null as number | null }))
                        ).slice(0, 6).map((item, idx) => {
                          const percent = item.score !== null ? Math.round((item.score / 20) * 100) : null;
                          return (
                            <div key={idx} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-white hover:border-slate-200 transition-all flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 bg-blue-50 text-blue-600">
                                <BookOpen className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex items-center justify-between text-xs gap-2">
                                  <span className="font-bold text-slate-900 truncate">{item.name}</span>
                                  <span className="font-mono font-bold text-slate-700 shrink-0">
                                    {item.score !== null ? `${item.score.toFixed(1)} / 20` : 'Sem nota'}
                                  </span>
                                </div>
                                {percent !== null && (
                                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                    <div className={`h-full rounded-full ${item.score! >= 10 ? 'bg-emerald-600' : 'bg-rose-500'}`} style={{ width: `${percent}%` }}></div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Resumo Académico & Últimos Pagamentos */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Resumo Académico Real */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-blue-600" />
                        Resumo Académico
                      </h3>

                      {disciplineSummaries.length === 0 ? (
                        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 text-center text-xs text-slate-500">
                          Sem avaliações lançadas ou homologadas até ao momento.
                        </div>
                      ) : (() => {
                        const approvedCount = disciplineSummaries.filter(d => d.score !== null && d.score >= 10).length;
                        const failedCount = disciplineSummaries.filter(d => d.score !== null && d.score < 10).length;
                        const total = disciplineSummaries.length;
                        const pendingCount = Math.max(0, total - approvedCount - failedCount);
                        return (
                          <div className="space-y-2.5 text-xs">
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                              <span className="font-semibold text-emerald-900">Aprovadas</span>
                              <span className="font-bold text-emerald-700">{approvedCount}</span>
                            </div>
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                              <span className="font-semibold text-slate-700">Sem avaliação / Em curso</span>
                              <span className="font-bold text-slate-900">{pendingCount}</span>
                            </div>
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 border border-rose-100">
                              <span className="font-semibold text-rose-900">Reprovadas</span>
                              <span className="font-bold text-rose-700">{failedCount}</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Últimos Pagamentos */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-emerald-600" />
                          Últimos Pagamentos
                        </h3>
                        <button 
                          type="button" 
                          onClick={() => setActiveTab('pagamentos')}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Ver todos →
                        </button>
                      </div>

                      {studentPayments.length === 0 ? (
                        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 text-center text-xs text-slate-500">
                          Sem registos de pagamento.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {studentPayments.slice(0, 4).map((p) => (
                            <div key={p.id} className="flex items-center justify-between text-xs p-2 rounded-xl hover:bg-slate-50 transition-colors">
                              <div>
                                <p className="font-bold text-slate-900">{p.feeType || p.monthReference || 'Pagamento'}</p>
                                <span className="text-[10px] text-slate-400 font-mono">{p.date || '—'} • {p.network || '—'}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-900 font-mono block">{Number(p.amount || 0).toLocaleString('pt-PT')} MT</span>
                                <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                                  {p.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN (4 COLS) */}
                <div className="lg:col-span-4 space-y-6">
                  
                  {/* Meu Cartão de Estudante (Carteirinha Digital) */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-blue-600" />
                        Meu Cartão de Estudante
                      </h3>
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('carteirinha')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        Ver detalhes →
                      </button>
                    </div>

                    {/* Dark Card Preview (Image 3 design with Real QR) */}
                    <div className="rounded-2xl p-5 bg-gradient-to-br from-[#0c1a2e] via-[#091424] to-[#040912] text-white shadow-lg space-y-3.5 border border-slate-700">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <InstitutionLogoBadge institution={activeInstitution} size="xs" rounded="lg" />
                          <div className="min-w-0">
                            <span className="text-xs font-black tracking-wider block leading-tight truncate">{identity.shortName}</span>
                            <span className="text-[8px] text-slate-400 uppercase tracking-widest font-mono">Carteirinha Estudantil</span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shrink-0">
                          Activo
                        </span>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-14 h-16 rounded-xl border border-sky-400 shrink-0 bg-slate-800 flex items-center justify-center overflow-hidden">
                          {currentStudent.photoUrl ? (
                            <img 
                              src={currentStudent.photoUrl}
                              alt={realDisplayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-6 h-6 text-slate-400" />
                          )}
                        </div>
                        <div className="space-y-0.5 text-xs min-w-0 flex-1">
                          <h4 className="font-bold text-white text-xs truncate">{realDisplayName}</h4>
                          <p className="text-[10px] text-amber-300 font-mono font-bold">{currentStudent.code || currentStudent.id.slice(0, 10)}</p>
                          <p className="text-[10px] text-slate-300 truncate">Turma: {realTurma}</p>
                          <p className="text-[9px] text-slate-400 truncate">{realBranch}</p>
                        </div>

                        {/* Real QR Code directly on Carteirinha Digital */}
                        <div className="p-1 bg-white rounded-xl shadow-md shrink-0">
                          <RealQRCode
                            value={`${typeof window !== 'undefined' ? window.location.origin : ''}/verificar/aluno/${encodeURIComponent(currentStudent.code || currentStudent.id)}`}
                            size={56}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[10px]">
                        <span className="text-slate-400 font-mono">Válido até: 31/12/2026</span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('carteirinha')}
                          className="px-2.5 py-1 rounded-lg bg-blue-600/30 text-sky-300 hover:bg-blue-600 hover:text-white transition-colors font-semibold text-[10px] cursor-pointer"
                        >
                          Ver Completa →
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Certificados Emitidos */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-500" />
                        Certificados
                      </h3>
                      <button 
                        type="button" 
                        onClick={() => setActiveTab('certificados')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        Ver todos →
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {studentCertificates.length === 0 ? (
                        <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 text-center text-xs text-slate-500">
                          Nenhum certificado emitido até ao momento.
                        </div>
                      ) : studentCertificates.slice(0, 2).map((cert) => (
                        <div key={cert.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-white hover:border-slate-200 transition-all flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 flex items-center justify-center shrink-0">
                              <Award className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-900 truncate">
                                {cert.code}
                              </h4>
                              <p className="text-[10px] text-slate-500 truncate">{cert.courseName || realCourse}</p>
                              <span className="text-[9px] text-slate-400 block font-mono">
                                Emitido em {cert.issueDate || '—'}
                              </span>
                            </div>
                          </div>

                          <button 
                            type="button"
                            onClick={() => setActiveTab('certificados')}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                              String(cert.status || '').toLowerCase().includes('revog') || String(cert.status || '').toLowerCase().includes('anul') || String(cert.status || '').toLowerCase().includes('cancel')
                                ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {cert.status || 'Ver'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Avisos & Mensagens Rápidas */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-blue-600" />
                        Comunicados da Secretaria
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                        {realAnnouncements.length}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      {realAnnouncements.length === 0 ? (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-500 text-center">
                          Sem comunicados registados.
                        </div>
                      ) : realAnnouncements.slice(0, 3).map((n) => (
                        <div key={n.id} className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-blue-950 space-y-1">
                          <span className="font-bold block">{n.title}</span>
                          <p className="text-[11px] text-blue-800 leading-relaxed">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              </div>

              {/* 4. FOOTER QUICK ACTION BAR */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 shadow-2xs">
                <div className="flex items-center gap-5 flex-wrap">
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('suporte')}
                    className="flex items-center gap-1.5 hover:text-blue-600 transition-colors cursor-pointer font-medium"
                  >
                    <HelpCircle className="w-4 h-4 text-blue-600" />
                    <span>Suporte</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('mensagens')}
                    className="flex items-center gap-1.5 hover:text-blue-600 transition-colors cursor-pointer font-medium"
                  >
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    <span>Mensagens</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('documentos')}
                    className="flex items-center gap-1.5 hover:text-blue-600 transition-colors cursor-pointer font-medium"
                  >
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>Documentos</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('perfil')}
                    className="flex items-center gap-1.5 hover:text-blue-600 transition-colors cursor-pointer font-medium"
                  >
                    <User className="w-4 h-4 text-blue-600" />
                    <span>Meu Perfil</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 italic text-slate-400">
                  <span>Disciplina hoje, conquistas amanhã.</span>
                  <GraduationCap className="w-4 h-4 text-blue-600" />
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: MEU PERFIL (SEM EDIÇÃO DE DOCUMENTOS) */}
          {activeTab === 'perfil' && (
            <StudentProfileTab 
              currentStudent={currentStudent} 
              onRequestChange={() => openRequestModal('alteracao_cadastral')} 
            />
          )}

          {/* TAB 3: MINHAS DISCIPLINAS */}
          {activeTab === 'disciplinas' && (
            <StudentDisciplinesTab 
              currentStudent={currentStudent} 
              onNavigateToNotas={() => setActiveTab('notas')} 
            />
          )}

          {/* TAB 4: HORÁRIO DE AULAS */}
          {activeTab === 'horario' && (
            <StudentScheduleTab currentStudent={currentStudent} />
          )}

          {/* TAB 5: MINHAS NOTAS & PAUTA PESSOAL */}
          {activeTab === 'notas' && (
            <StudentEvaluationsPautasTab 
              currentStudent={currentStudent} 
              onRequestReview={(ref) => openRequestModal('revisao_nota', ref)}
            />
          )}

          {/* TAB 6: FREQUÊNCIA */}
          {activeTab === 'frequencia' && (
            <StudentAttendanceTab 
              currentStudent={currentStudent} 
              onRequestJustification={(ref) => openRequestModal('justificacao_falta', ref)}
            />
          )}

          {/* TAB 7: PAGAMENTOS */}
          {activeTab === 'pagamentos' && (
            <StudentFinanceTab 
              currentStudent={currentStudent} 
              onViewReceipt={() => {}} 
              onRequestAgreement={() => openRequestModal('acordo_financeiro')}
            />
          )}

          {/* TAB 8: CERTIFICADOS */}
          {activeTab === 'certificados' && (
            <StudentCertificatesTab 
              currentStudent={currentStudent} 
              onRequestCertificateChange={(ref) => openRequestModal('outro', ref)}
            />
          )}

          {/* TAB 9: CARTEIRINHA DIGITAL */}
          {activeTab === 'carteirinha' && (
            <StudentCarteirinhaTab currentStudent={currentStudent} />
          )}

          {/* TAB 10: DOCUMENTOS */}
          {activeTab === 'documentos' && (
            <StudentDocumentsTab 
              currentStudent={currentStudent} 
              onRequestDocumentReview={() => openRequestModal('alteracao_cadastral')}
            />
          )}

          {/* TAB 11: MENSAGENS */}
          {activeTab === 'mensagens' && (
            <StudentNotificationsTab currentStudent={currentStudent} />
          )}

          {/* TAB 12: SUPORTE */}
          {activeTab === 'suporte' && (
            <StudentSupportTab 
              currentStudent={currentStudent} 
              onOpenRequestModal={() => openRequestModal('outro')}
            />
          )}
        </main>

      {/* Modal de Requerimento */}
      {isRequestModalOpen && (
        <SecretariatRequestModal
          isOpen={isRequestModalOpen}
          onClose={() => setIsRequestModalOpen(false)}
          currentStudent={currentStudent}
          initialCategory={initialRequestCategory}
          initialReferenceInfo={initialRequestRef}
          onSubmitRequest={handleCreateRequest}
        />
      )}
    </div>
  );
};
