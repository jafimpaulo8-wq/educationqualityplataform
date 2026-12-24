import React, { useMemo, useState } from 'react';
import { 
  Users, 
  Plus, 
  ArrowUpRight, 
  CheckCircle2, 
  AlertCircle, 
  GraduationCap, 
  FileText,
  Phone,
  Mail,
  MoreVertical,
  CreditCard,
  MessageCircle,
  Award,
  ShieldCheck,
  Eye,
  Edit,
  History,
  Trash2,
  UserCheck,
  Download,
  KeyRound,
  Filter,
  Building2,
  RotateCcw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  Student,
  ALL_ENROLLMENT_STATUSES,
  EnrollmentStatus,
  PeriodEnrollmentClassification,
  getEnrollmentStatusBadgeStyle
} from '../../types';
import {
  buildStudentPeriodSnapshot,
  normalizeAcademicYearLabel,
  StudentPeriodSnapshot
} from '../../utils/studentEnrollmentUtils';
import { PermissionGate } from '../../components/PermissionGate';
import { ProfessionalDataTable, ColumnDef, QuickAction } from '../../components/common/ProfessionalDataTable';
import { RecordDetailsModal, DetailField } from '../../components/common/RecordDetailsModal';
import { RecordHistoryModal } from '../../components/common/RecordHistoryModal';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { StudentEditModal } from './StudentEditModal';
import { StudentInvitationModal } from '../../components/students/StudentInvitationModal';

interface StudentPeriodRow {
  id: string;
  student: Student;
  fullName: string;
  code: string;
  documentNumber: string;
  phone: string;
  email: string;
  courseId: string;
  courseName: string;
  classLevel: string;
  classGroupName: string;
  room: string;
  regime: string;
  academicYearLabel: string;
  classification: PeriodEnrollmentClassification;
  enrollmentStatus: EnrollmentStatus | 'Sem Matrícula';
  totalEnrollments: number;
  attendancePercentage: number;
  averageGrade: number;
  snapshot: StudentPeriodSnapshot;
}

const CLASSIFICATION_BADGE: Record<
  PeriodEnrollmentClassification,
  { label: string; className: string }
> = {
  aluno_novo: {
    label: 'Aluno Novo',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
  },
  matricula_renovada: {
    label: 'Matrícula Renovada',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30'
  },
  sem_matricula: {
    label: 'Sem Matrícula',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
  }
};

export const StudentsListView: React.FC = () => {
  const {
    students,
    studentEnrollments,
    courses,
    classes,
    institutions,
    navigate,
    activeInstitution,
    setActiveInstitution,
    openWhatsAppMessage,
    deleteStudent,
    changeStudentStatus
  } = useApp();
  const { success, error: toastError } = useToast();

  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [invitingStudent, setInvitingStudent] = useState<Student | null>(null);

  // Filtros obrigatórios da listagem adaptada
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>('all');
  const [selectedEnrollmentStatus, setSelectedEnrollmentStatus] = useState<string>('all');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [selectedClassLevel, setSelectedClassLevel] = useState<string>('all');
  const [selectedRoomOrClass, setSelectedRoomOrClass] = useState<string>('all');

  // Opções dinâmicas de Ano Letivo / Período
  const academicYearOptions = useMemo(() => {
    const years = new Set<string>(['2026', '2027', '2028']);
    if (activeInstitution.onlineRegistrationConfig?.academicYear) {
      years.add(normalizeAcademicYearLabel(activeInstitution.onlineRegistrationConfig.academicYear));
    }
    studentEnrollments.forEach(e => {
      if (e.academicYear) years.add(normalizeAcademicYearLabel(e.academicYear));
    });
    students.forEach(s => {
      if (s.enrollmentDate) {
        const y = s.enrollmentDate.slice(0, 4);
        if (/^\d{4}$/.test(y)) years.add(y);
      }
    });
    return Array.from(years).sort();
  }, [studentEnrollments, students, activeInstitution.onlineRegistrationConfig?.academicYear]);

  // Opções dinâmicas de Classe / Ano
  const classLevelOptions = useMemo(() => {
    const set = new Set<string>();
    studentEnrollments.forEach(e => {
      if (e.classLevel && e.classLevel.trim()) set.add(e.classLevel.trim());
    });
    return Array.from(set).sort();
  }, [studentEnrollments]);

  // Opções dinâmicas de Sala / Turma
  const roomAndClassOptions = useMemo(() => {
    const set = new Set<string>();
    classes.forEach(cl => {
      if (cl.name?.trim()) set.add(cl.name.trim());
      if (cl.room?.trim()) set.add(cl.room.trim());
    });
    studentEnrollments.forEach(e => {
      if (e.classGroupName?.trim()) set.add(e.classGroupName.trim());
      if (e.room?.trim()) set.add(e.room.trim());
    });
    students.forEach(s => {
      if (s.classGroupName?.trim()) set.add(s.classGroupName.trim());
    });
    return Array.from(set).sort();
  }, [classes, studentEnrollments, students]);

  // Cada aluno permanente aparece UMA ÚNICA VEZ na lista, com o resumo da matrícula no período selecionado
  const allPermanentRows: StudentPeriodRow[] = useMemo(() => {
    return students.map((student) => {
      const snapshot = buildStudentPeriodSnapshot({
        student,
        allEnrollments: studentEnrollments,
        selectedAcademicYear
      });
      const enr = snapshot.activePeriodEnrollment;
      const fallbackEnr = snapshot.latestEnrollment;
      const refEnr = enr || fallbackEnr;

      return {
        id: student.id,
        student,
        fullName: student.fullName,
        code: student.code,
        documentNumber: student.documentNumber || '',
        phone: student.phone,
        email: student.email,
        courseId: refEnr?.courseId || student.courseId || '',
        courseName: enr ? (enr.courseName || student.courseName) : snapshot.classification === 'sem_matricula' ? 'Sem matrícula neste ano' : (refEnr?.courseName || student.courseName),
        classLevel: enr?.classLevel || (!enr && selectedAcademicYear === 'all' ? (fallbackEnr?.classLevel || '') : ''),
        classGroupName: enr?.classGroupName || (selectedAcademicYear === 'all' ? (fallbackEnr?.classGroupName || student.classGroupName) : '—'),
        room: enr?.room || fallbackEnr?.room || '',
        regime: enr?.regime || student.regime,
        academicYearLabel: enr ? enr.academicYear : (selectedAcademicYear === 'all' ? (fallbackEnr?.academicYear || '—') : selectedAcademicYear),
        classification: snapshot.classification,
        enrollmentStatus: snapshot.effectiveStatusLabel,
        totalEnrollments: snapshot.totalEnrollments,
        attendancePercentage: student.attendancePercentage,
        averageGrade: student.averageGrade,
        snapshot
      };
    });
  }, [students, studentEnrollments, selectedAcademicYear]);

  const filteredRows = useMemo(() => {
    return allPermanentRows.filter((row) => {
      if (selectedEnrollmentStatus !== 'all' && row.enrollmentStatus !== selectedEnrollmentStatus) {
        return false;
      }
      if (selectedCourseId !== 'all') {
        const matchesCourse =
          row.courseId === selectedCourseId ||
          row.snapshot.effectiveEnrollments.some(e =>
            selectedAcademicYear === 'all'
              ? e.courseId === selectedCourseId
              : normalizeAcademicYearLabel(e.academicYear).toUpperCase() === selectedAcademicYear.toUpperCase() && e.courseId === selectedCourseId
          );
        if (!matchesCourse) return false;
      }
      if (selectedClassLevel !== 'all') {
        if (row.classLevel !== selectedClassLevel) return false;
      }
      if (selectedRoomOrClass !== 'all') {
        if (row.classGroupName !== selectedRoomOrClass && row.room !== selectedRoomOrClass) {
          return false;
        }
      }
      return true;
    });
  }, [
    allPermanentRows,
    selectedEnrollmentStatus,
    selectedCourseId,
    selectedClassLevel,
    selectedRoomOrClass,
    selectedAcademicYear
  ]);

  const countNewStudents = allPermanentRows.filter(r => r.classification === 'aluno_novo').length;
  const countRenewed = allPermanentRows.filter(r => r.classification === 'matricula_renovada').length;
  const countWithoutEnrollment = allPermanentRows.filter(r => r.classification === 'sem_matricula').length;
  const countActiveEnrollments = allPermanentRows.filter(r => r.enrollmentStatus === 'Ativa').length;

  const hasActiveFilters =
    selectedAcademicYear !== 'all' ||
    selectedEnrollmentStatus !== 'all' ||
    selectedCourseId !== 'all' ||
    selectedClassLevel !== 'all' ||
    selectedRoomOrClass !== 'all';

  const handleResetFilters = () => {
    setSelectedAcademicYear('all');
    setSelectedEnrollmentStatus('all');
    setSelectedCourseId('all');
    setSelectedClassLevel('all');
    setSelectedRoomOrClass('all');
  };

  const handleToggleActiveStatus = (s: Student) => {
    const isCurrentlyBlocked = ['Inativo', 'Suspenso', 'Baixado', 'Cancelado'].includes(s.status);
    const nextStatus = isCurrentlyBlocked ? 'Ativo' : 'Inativo';
    changeStudentStatus(
      s.id,
      nextStatus,
      nextStatus === 'Inativo'
        ? 'Desativação rápida na listagem de alunos (acesso ao portal suspenso).'
        : 'Reativação rápida na listagem de alunos.',
      activeInstitution.representativeName || 'Secretaria Académica'
    );
    success(
      nextStatus === 'Ativo' ? 'Aluno Ativado' : 'Aluno Inativado',
      `${s.fullName} marcado como "${nextStatus}".`
    );
  };

  const handleExportStudentsCsv = () => {
    try {
      const headers = [
        'Código',
        'Nome Completo',
        'Documento',
        'Telefone',
        'E-mail',
        'Ano Letivo',
        'Tipo Matrícula',
        'Estado Matrícula',
        'Curso',
        'Classe / Ano',
        'Turma / Sala',
        'Regime',
        'Total Matrículas'
      ];
      const rows = filteredRows.map(r => [
        `"${(r.code || '').replace(/"/g, '""')}"`,
        `"${(r.fullName || '').replace(/"/g, '""')}"`,
        `"${r.student.documentType || 'BI'}: ${(r.documentNumber || 'Sem BI').replace(/"/g, '""')}"`,
        `"${(r.phone || '').replace(/"/g, '""')}"`,
        `"${(r.email || '').replace(/"/g, '""')}"`,
        `"${(r.academicYearLabel || '').replace(/"/g, '""')}"`,
        `"${CLASSIFICATION_BADGE[r.classification].label}"`,
        `"${r.enrollmentStatus}"`,
        `"${(r.courseName || '').replace(/"/g, '""')}"`,
        `"${(r.classLevel || '—').replace(/"/g, '""')}"`,
        `"${[r.classGroupName, r.room].filter(Boolean).join(' • ').replace(/"/g, '""')}"`,
        `"${(r.regime || '').replace(/"/g, '""')}"`,
        `"${r.totalEnrollments}"`
      ]);
      const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Alunos_${activeInstitution.code || 'SIGAR'}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      success('Exportação Concluída', `${filteredRows.length} aluno(s) exportados em formato CSV/Excel.`);
    } catch {
      toastError('Falha ao Exportar', 'Não foi possível gerar o ficheiro CSV.');
    }
  };

  // Column definitions
  const columns: ColumnDef<StudentPeriodRow>[] = useMemo(() => [
    {
      key: 'fullName',
      header: 'Aluno Permanente',
      sortable: true,
      render: (r) => {
        const s = r.student;
        const isBlocked = ['Inativo', 'Suspenso', 'Baixado', 'Cancelado'].includes(s.status);
        const classBadge = CLASSIFICATION_BADGE[r.classification];
        return (
          <div className={`flex items-center gap-3 ${isBlocked ? 'opacity-70' : ''}`}>
            <img
              src={s.photoUrl}
              alt={s.fullName}
              className={`w-10 h-10 rounded-xl object-cover border shrink-0 ${isBlocked ? 'border-rose-500/60 grayscale' : 'border-slate-700'}`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`font-bold transition-colors truncate ${isBlocked ? 'text-rose-300' : 'text-white group-hover:text-blue-400'}`}>
                  {s.fullName}
                </span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${classBadge.className}`}>
                  {classBadge.label}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono block">
                {s.documentType || 'BI'}: {s.documentNumber || 'Sem BI informado'}
              </span>
              <span className="text-[9px] text-amber-400 font-mono font-bold block">
                {s.code} • {r.totalEnrollments} matrícula(s) no histórico
              </span>
            </div>
          </div>
        );
      }
    },
    {
      key: 'courseName',
      header: 'Matrícula / Curso & Turma',
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
              {r.academicYearLabel}
            </span>
            {r.classLevel && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                {r.classLevel}
              </span>
            )}
          </div>
          <span className="font-semibold text-slate-200 block truncate max-w-xs mt-1">
            {r.courseName}
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            {r.classGroupName}{r.room ? ` • ${r.room}` : ''} • {r.regime}
          </span>
        </div>
      )
    },
    {
      key: 'phone',
      header: 'Contactos',
      render: (r) => (
        <div className="space-y-0.5 text-[11px]">
          <span className="text-slate-300 font-mono block">{r.phone}</span>
          <span className="text-slate-400 truncate block max-w-[170px]">{r.email || '—'}</span>
        </div>
      )
    },
    {
      key: 'attendancePercentage',
      header: 'Frequência',
      sortable: true,
      align: 'center',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <span className={`font-bold ${r.attendancePercentage >= 75 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {r.attendancePercentage}%
          </span>
        </div>
      )
    },
    {
      key: 'enrollmentStatus',
      header: 'Estado da Matrícula',
      sortable: true,
      render: (r) => {
        if (r.enrollmentStatus === 'Sem Matrícula') {
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border bg-slate-800/80 text-slate-300 border-slate-700">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              <span>Sem Matrícula</span>
            </span>
          );
        }
        const badge = getEnrollmentStatusBadgeStyle(r.enrollmentStatus);
        return (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`} />
            <span>{r.enrollmentStatus}</span>
          </span>
        );
      }
    }
  ], []);

  // Quick Actions
  const quickActions: QuickAction<StudentPeriodRow>[] = useMemo(() => [
    {
      id: 'visualizar',
      label: 'Visualizar Ficha Rápida',
      icon: <Eye className="w-3.5 h-3.5 text-sky-400" />,
      onClick: (r) => setViewingStudent(r.student)
    },
    {
      id: 'perfil',
      label: 'Abrir Dossiê & Matrículas',
      icon: <ArrowUpRight className="w-3.5 h-3.5 text-blue-400" />,
      onClick: (r) => navigate('alunos_perfil', { id: r.student.id })
    },
    {
      id: 'editar',
      label: 'Editar Dados Permanentes',
      icon: <Edit className="w-3.5 h-3.5 text-amber-400" />,
      onClick: (r) => setEditingStudent(r.student)
    },
    {
      id: 'historico',
      label: 'Histórico & Auditoria',
      icon: <History className="w-3.5 h-3.5 text-purple-400" />,
      onClick: (r) => setHistoryStudent(r.student)
    },
    {
      id: 'convite_portal',
      label: 'Convidar para o Portal do Aluno',
      icon: <KeyRound className="w-3.5 h-3.5 text-indigo-400" />,
      onClick: (r) => setInvitingStudent(r.student)
    },
    {
      id: 'whatsapp',
      label: 'Contactar via WhatsApp',
      icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />,
      onClick: (r) => openWhatsAppMessage(r.student.phone, `Olá ${r.student.fullName}, contactamos da secretaria do ${activeInstitution.name}.`)
    },
    {
      id: 'pagamento',
      label: 'Registar Pagamento de Propinas',
      icon: <CreditCard className="w-3.5 h-3.5 text-amber-400" />,
      onClick: (r) => navigate('pagamentos', { studentId: r.student.id })
    },
    {
      id: 'certificado',
      label: 'Emitir Certificado (Novo Separador)',
      icon: <Award className="w-3.5 h-3.5 text-sky-400" />,
      href: (r) => `/emitir-certificado?studentId=${encodeURIComponent(r.student.id)}&inst=${encodeURIComponent(r.student.institutionId || activeInstitution.id)}`,
      target: '_blank'
    },
    {
      id: 'toggle_status',
      label: 'Ativar / Inativar Aluno',
      icon: <UserCheck className="w-3.5 h-3.5 text-amber-400" />,
      onClick: (r) => handleToggleActiveStatus(r.student)
    },
    {
      id: 'eliminar',
      label: 'Eliminar Aluno do Sistema',
      icon: <Trash2 className="w-3.5 h-3.5 text-rose-400" />,
      onClick: (r) => setDeletingStudent(r.student)
    }
  ], [navigate, openWhatsAppMessage, activeInstitution, handleToggleActiveStatus]);

  // Mobile Card Renderer
  const renderMobileCard = (r: StudentPeriodRow) => {
    const s = r.student;
    const isBlocked = ['Inativo', 'Suspenso', 'Baixado', 'Cancelado'].includes(s.status);
    const classBadge = CLASSIFICATION_BADGE[r.classification];
    const enrBadge =
      r.enrollmentStatus === 'Sem Matrícula'
        ? { bg: 'bg-slate-800/80', text: 'text-slate-300', border: 'border-slate-700', dotColor: 'bg-slate-400' }
        : getEnrollmentStatusBadgeStyle(r.enrollmentStatus);

    return (
      <div className={`rounded-2xl p-4 space-y-3 shadow-md transition-colors border ${
        isBlocked
          ? 'bg-rose-950/15 border-rose-500/40'
          : 'bg-[#0d1527] border-slate-800 active:bg-[#111c35]/80'
      }`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={s.photoUrl}
              alt={s.fullName}
              className={`w-12 h-12 rounded-xl object-cover border shrink-0 ${isBlocked ? 'border-rose-500/50 grayscale' : 'border-slate-700'}`}
            />
            <div className="min-w-0">
              <h4 className={`text-sm font-bold tracking-tight truncate ${isBlocked ? 'text-rose-200' : 'text-white'}`}>
                {s.fullName}
              </h4>
              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                <span className="text-[10px] text-amber-400 font-mono font-bold">{s.code}</span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${classBadge.className}`}>
                  {classBadge.label}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 block">
                {s.documentType || 'BI'}: {s.documentNumber || 'Sem BI'} • {r.totalEnrollments} matrícula(s)
              </span>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${enrBadge.bg} ${enrBadge.text} ${enrBadge.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${enrBadge.dotColor}`} />
            <span>{r.enrollmentStatus}</span>
          </span>
        </div>

        <div className="bg-[#090d16] p-2.5 rounded-xl border border-slate-800/80 text-xs flex items-center justify-between gap-2">
          <div className="truncate pr-2 min-w-0">
            <span className="text-[10px] text-slate-400 block uppercase font-semibold">
              {r.academicYearLabel} {r.classLevel ? `• ${r.classLevel}` : ''}
            </span>
            <span className="text-slate-200 font-medium truncate block">{r.courseName}</span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] text-slate-400 block uppercase font-semibold">Turma / Sala</span>
            <span className="text-sky-300 font-mono font-bold text-[11px]">
              {r.classGroupName}{r.room ? ` (${r.room})` : ''}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2" onClick={e => e.stopPropagation()}>
          <button
            onClick={() => setViewingStudent(s)}
            className="p-2 rounded-xl bg-[#111c35] text-sky-400 border border-slate-700/80 hover:bg-sky-600 hover:text-white transition-colors"
            title="Visualizar Detalhes"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            onClick={() => setEditingStudent(s)}
            className="p-2 rounded-xl bg-[#111c35] text-amber-400 border border-slate-700/80 hover:bg-amber-600 hover:text-white transition-colors"
            title="Editar Cadastro Permanente"
          >
            <Edit className="w-4 h-4" />
          </button>

          <button
            onClick={() => setHistoryStudent(s)}
            className="p-2 rounded-xl bg-[#111c35] text-purple-400 border border-slate-700/80 hover:bg-purple-600 hover:text-white transition-colors"
            title="Ver Histórico"
          >
            <History className="w-4 h-4" />
          </button>

          <button
            onClick={() => setInvitingStudent(s)}
            className="p-2 rounded-xl bg-[#111c35] text-indigo-400 border border-slate-700/80 hover:bg-indigo-600 hover:text-white transition-colors"
            title="Convidar para o Portal do Aluno"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          <button
            onClick={() => navigate('alunos_perfil', { id: s.id })}
            className="flex-1 py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <span>Dossiê</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => openWhatsAppMessage(s.phone, `Olá ${s.fullName}, contactamos da secretaria do ${activeInstitution.name}.`)}
            aria-label="Contactar via WhatsApp"
            className="p-2 rounded-xl bg-[#111c35] text-emerald-400 border border-slate-700/80 hover:bg-emerald-600 hover:text-white transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  const viewingFields: DetailField[] = viewingStudent ? [
    { label: 'Nome Completo', value: viewingStudent.fullName },
    { label: 'Código SIGAR (Permanente)', value: <span className="font-mono text-amber-400 font-bold">{viewingStudent.code}</span> },
    { label: 'Documento', value: `${viewingStudent.documentType || 'BI'}: ${viewingStudent.documentNumber || 'Não informado'}` },
    { label: 'Contacto Telefónico', value: viewingStudent.phone },
    { label: 'Correio Electrónico', value: viewingStudent.email || 'Não informado' },
    { label: 'Endereço', value: viewingStudent.address || 'Não informado', fullWidth: true },
    { label: 'Curso Atual / Recente', value: viewingStudent.courseName },
    { label: 'Turma Atribuída', value: `${viewingStudent.classGroupName} (${viewingStudent.regime})` },
    { label: 'Frequência de Aulas', value: `${viewingStudent.attendancePercentage}%` },
    { label: 'Média de Notas', value: viewingStudent.averageGrade > 0 ? `${viewingStudent.averageGrade.toFixed(1)} valores` : 'Sem avaliações' },
    { label: 'Data de Ingresso Inicial', value: viewingStudent.enrollmentDate },
    { label: 'Estado do Processo', value: viewingStudent.status }
  ] : [];

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-6 w-full max-w-[1600px] mx-auto min-w-0">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-blue-400 bg-blue-600/10 px-2.5 py-0.5 rounded-md border border-blue-500/20">
              {activeInstitution.code}
            </span>
            <span className="text-xs text-slate-400">Secretaria Académica • Cadastro Permanente &amp; Matrículas</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Gestão &amp; Cadastro de Alunos
          </h1>
          <p className="text-xs text-slate-400">
            Cada aluno aparece uma única vez na listagem com o estado da matrícula no período letivo selecionado.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportStudentsCsv}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold text-xs sm:text-sm cursor-pointer transition-all"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Exportar CSV / Excel</span>
          </button>
          <PermissionGate permission="alunos.create">
            <button
              onClick={() => navigate('alunos_cadastrar')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-900/30 cursor-pointer transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>+ Cadastrar / Matricular Aluno</span>
            </button>
          </PermissionGate>
        </div>
      </div>

      {/* Quick Status Counters (Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-[#0b1120] border border-slate-800 shadow-sm">
          <span className="text-[11px] text-slate-400 block font-medium">Alunos Permanentes</span>
          <span className="text-xl font-bold text-white">{allPermanentRows.length}</span>
          <span className="text-[10px] text-blue-400 mt-0.5 block">Cadastros únicos na instituição</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0b1120] border border-slate-800 shadow-sm">
          <span className="text-[11px] text-slate-400 block font-medium">Matrículas Ativas</span>
          <span className="text-xl font-bold text-emerald-400">{countActiveEnrollments}</span>
          <span className="text-[10px] text-emerald-500/80 mt-0.5 block">
            {selectedAcademicYear === 'all' ? 'Situação mais recente' : `No ano ${selectedAcademicYear}`}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0b1120] border border-slate-800 shadow-sm">
          <span className="text-[11px] text-slate-400 block font-medium">Novos vs Renovados</span>
          <span className="text-xl font-bold text-sky-400">{countNewStudents} / {countRenewed}</span>
          <span className="text-[10px] text-sky-400/80 mt-0.5 block">
            {countNewStudents} novos • {countRenewed} renovação(ões)
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0b1120] border border-slate-800 shadow-sm">
          <span className="text-[11px] text-slate-400 block font-medium">Sem Matrícula no Período</span>
          <span className="text-xl font-bold text-amber-400">{countWithoutEnrollment}</span>
          <span className="text-[10px] text-amber-500/80 mt-0.5 block">
            {selectedAcademicYear === 'all' ? 'Selecione um ano letivo' : `Sem vínculo em ${selectedAcademicYear}`}
          </span>
        </div>
      </div>

      {/* Filtros Multi-Critério de Cadastro Permanente e Matrículas */}
      <div className="p-4 rounded-2xl bg-[#0b1120] border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Filtros Académicos &amp; Matrícula por Período
            </span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Limpar Filtros</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {/* 1. Instituição */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-slate-500" />
              <span>Instituição</span>
            </label>
            {institutions.length > 1 ? (
              <select
                value={activeInstitution.id}
                onChange={(e) => {
                  const found = institutions.find(i => i.id === e.target.value);
                  if (found) setActiveInstitution(found);
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
              >
                {institutions.map(inst => (
                  <option key={inst.id} value={inst.id}>{inst.name}</option>
                ))}
              </select>
            ) : (
              <div className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 truncate">
                {activeInstitution.name}
              </div>
            )}
          </div>

          {/* 2. Ano Letivo / Período */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">Ano Letivo / Período</label>
            <select
              value={selectedAcademicYear}
              onChange={(e) => setSelectedAcademicYear(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-semibold focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todos os Períodos</option>
              {academicYearOptions.map(yr => (
                <option key={yr} value={yr}>Ano {yr}</option>
              ))}
            </select>
          </div>

          {/* 3. Estado da Matrícula */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">Estado da Matrícula</label>
            <select
              value={selectedEnrollmentStatus}
              onChange={(e) => setSelectedEnrollmentStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todos os Estados</option>
              {ALL_ENROLLMENT_STATUSES.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
              <option value="Sem Matrícula">Sem Matrícula</option>
            </select>
          </div>

          {/* 4. Curso */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">Curso</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todos os Cursos</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* 5. Classe / Ano */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">Classe / Ano</label>
            <select
              value={selectedClassLevel}
              onChange={(e) => setSelectedClassLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todas as Classes</option>
              {classLevelOptions.map(cl => (
                <option key={cl} value={cl}>{cl}</option>
              ))}
            </select>
          </div>

          {/* 6. Sala / Turma */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">Sala / Turma</label>
            <select
              value={selectedRoomOrClass}
              onChange={(e) => setSelectedRoomOrClass(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">Todas as Turmas/Salas</option>
              {roomAndClassOptions.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Professional Data Table */}
      <ProfessionalDataTable
        data={filteredRows}
        columns={columns}
        idAccessor={(r) => r.id}
        title="Quadro Geral de Discentes (Ficha Única)"
        subtitle={
          selectedAcademicYear === 'all'
            ? 'Cada aluno é listado uma única vez com a respetiva situação de matrícula.'
            : `Visualizando estado das matrículas referente ao ano letivo ${selectedAcademicYear}.`
        }
        searchPlaceholder="Buscar por nome, BI, código ou telefone..."
        searchKeys={['fullName', 'code', 'documentNumber', 'phone', 'email', 'courseName', 'classLevel']}
        quickActions={quickActions}
        exportFileName={`Alunos_${activeInstitution.code}`}
        renderMobileCard={renderMobileCard}
        onRowClick={(r) => navigate('alunos_perfil', { id: r.student.id })}
        defaultRowsPerPage={10}
        badgeContent={
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold">
            {filteredRows.length} de {allPermanentRows.length} Alunos
          </span>
        }
      />

      {/* Visualização Rápida de Detalhes do Aluno */}
      <RecordDetailsModal
        isOpen={!!viewingStudent}
        onClose={() => setViewingStudent(null)}
        title={viewingStudent?.fullName || ''}
        subtitle={viewingStudent ? `${viewingStudent.courseName} • ${viewingStudent.classGroupName}` : ''}
        code={viewingStudent?.code}
        imageUrl={viewingStudent?.photoUrl}
        statusBadge={
          viewingStudent && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-600/20 text-blue-400 border border-blue-500/30">
              {viewingStudent.status}
            </span>
          )
        }
        fields={viewingFields}
        onEdit={() => {
          const s = viewingStudent;
          setViewingStudent(null);
          setEditingStudent(s);
        }}
        onViewHistory={() => {
          const s = viewingStudent;
          setViewingStudent(null);
          setHistoryStudent(s);
        }}
        onDelete={() => {
          const s = viewingStudent;
          setViewingStudent(null);
          setDeletingStudent(s);
        }}
      />

      {/* Edição de Aluno */}
      <StudentEditModal
        isOpen={!!editingStudent}
        onClose={() => setEditingStudent(null)}
        student={editingStudent}
      />

      {/* Histórico & Auditoria do Aluno */}
      <RecordHistoryModal
        isOpen={!!historyStudent}
        onClose={() => setHistoryStudent(null)}
        entityName={historyStudent?.fullName || 'Aluno'}
        entityId={historyStudent?.id || ''}
        entityCode={historyStudent?.code}
      />

      {/* Confirmação de Exclusão Perigosa */}
      <ConfirmationModal
        isOpen={!!deletingStudent}
        onCancel={() => setDeletingStudent(null)}
        title="Eliminar Aluno do Sistema"
        message={`Tem a certeza de que pretende eliminar definitivamente o discente ${deletingStudent?.fullName} (Código SIGAR: ${deletingStudent?.code})? Esta operação é irreversível.`}
        confirmText="Sim, Eliminar Registo"
        cancelText="Voltar"
        variant="danger"
        requiredConfirmationWord="ELIMINAR"
        onConfirm={() => {
          if (deletingStudent) {
            deleteStudent(deletingStudent.id);
            success('Aluno Eliminado', `O processo de ${deletingStudent.fullName} foi removido com sucesso.`);
            setDeletingStudent(null);
          }
        }}
      />

      {/* Convite Único de Acesso ao Portal do Aluno */}
      {invitingStudent && (
        <StudentInvitationModal
          student={invitingStudent}
          institution={activeInstitution}
          isOpen={!!invitingStudent}
          onClose={() => setInvitingStudent(null)}
        />
      )}
    </div>
  );
};
