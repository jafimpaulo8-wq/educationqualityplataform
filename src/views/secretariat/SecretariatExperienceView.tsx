import React, { useState } from 'react';
import {
  FileText,
  Users,
  UserPlus,
  Calendar,
  FolderOpen,
  FileCheck2,
  CreditCard,
  Award,
  Clock,
  Megaphone,
  DollarSign,
  CheckCircle2,
  Printer,
  Building2,
  IdCard,
  GraduationCap,
  BarChart3,
  BookOpen,
  Plus,
  Globe,
  Briefcase,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { resolveInstitutionIdentity } from '../../utils/institutionIdentity';

export const SecretariatExperienceView: React.FC = () => {
  const {
    activeInstitution,
    students,
    classes,
    courses,
    teachers,
    applications: appCandidates,
    firebaseUser,
    navigate
  } = useApp();

  const identity = resolveInstitutionIdentity(activeInstitution);

  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'cursos'
    | 'inscricoes'
    | 'alunos'
    | 'matriculas'
    | 'turmas'
    | 'documentos'
    | 'contratos'
    | 'carteirinhas'
    | 'declaracoes'
    | 'certificados'
    | 'frequencia'
    | 'comunicados'
    | 'pagamentos'
  >('dashboard');

  const [issuedDocFeedback, setIssuedDocFeedback] = useState<string | null>(null);

  const instStudents = identity.hasInstitution ? students.filter(s => s.institutionId === activeInstitution.id) : [];
  const instClasses = identity.hasInstitution ? classes.filter(c => c.institutionId === activeInstitution.id) : [];
  const instCourses = identity.hasInstitution ? courses.filter(c => c.institutionId === activeInstitution.id) : [];
  const instTeachers = identity.hasInstitution ? teachers.filter(t => t.institutionId === activeInstitution.id) : [];
  const instCandidates = identity.hasInstitution
    ? (appCandidates || []).filter(c => c.institutionId === activeInstitution.id)
    : [];

  const totalCourseVacancies = instCourses.reduce((acc, c) => acc + (Number(c.totalVacancies ?? 40) || 0), 0);
  const selectedStudentForDoc = instStudents[0] || null;

  const handleEmitDeclaration = (type: string) => {
    setIssuedDocFeedback(
      `Declaração de ${type} preparada para ${selectedStudentForDoc?.fullName || 'o estudante selecionado'}.`
    );
    setTimeout(() => setIssuedDocFeedback(null), 4000);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 pb-24 max-w-7xl mx-auto text-slate-900 dark:text-slate-100">
      {/* Institutional Header Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-7 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <InstitutionLogoBadge institution={activeInstitution} size="lg" rounded="xl" />
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Secretaria Académica {identity.code ? `· ${identity.code}` : ''}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Secretaria &amp; Atendimento ao Aluno
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-sm max-w-2xl leading-relaxed">
                Gestão de cursos e vagas, candidaturas online, matrículas, turmas, pautas e emissão de documentação oficial de {identity.officialName}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('cursos_gestao')}
              className="px-4 py-2.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-semibold text-xs transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar / Gerir Cursos</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('alunos_cadastrar')}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Nova Matrícula</span>
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 pb-1">
          {[
            { id: 'dashboard', label: 'Início', icon: <Building2 className="w-3.5 h-3.5" /> },
            { id: 'cursos', label: 'Cursos & Vagas', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'inscricoes', label: 'Inscrições', icon: <FileCheck2 className="w-3.5 h-3.5" /> },
            { id: 'alunos', label: 'Alunos', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'matriculas', label: 'Matrículas', icon: <UserPlus className="w-3.5 h-3.5" /> },
            { id: 'turmas', label: 'Turmas', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'documentos', label: 'Documentos', icon: <FolderOpen className="w-3.5 h-3.5" /> },
            { id: 'contratos', label: 'Contratos', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'carteirinhas', label: 'Carteirinhas', icon: <IdCard className="w-3.5 h-3.5" /> },
            { id: 'declaracoes', label: 'Declarações', icon: <Printer className="w-3.5 h-3.5" /> },
            { id: 'certificados', label: 'Certificados', icon: <Award className="w-3.5 h-3.5" /> },
            { id: 'frequencia', label: 'Frequência', icon: <Clock className="w-3.5 h-3.5" /> },
            { id: 'comunicados', label: 'Comunicados', icon: <Megaphone className="w-3.5 h-3.5" /> },
            { id: 'pagamentos', label: 'Taxas & Quitação', icon: <DollarSign className="w-3.5 h-3.5" /> }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-blue-800 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="shrink-0">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Alert */}
      {issuedDocFeedback && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-semibold text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{issuedDocFeedback}</span>
        </div>
      )}

      {/* TAB 0: DASHBOARD DA SECRETARIA */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* 4 KPI Cards (real scoped institutional numbers) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <button
              type="button"
              onClick={() => navigate('cursos_gestao')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left transition-colors cursor-pointer flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cursos &amp; Vagas</div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{instCourses.length}</div>
                <div className="text-xs text-blue-700 dark:text-blue-400 font-medium">{totalCourseVacancies} vagas totais</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('alunos')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left transition-colors cursor-pointer flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Alunos Matriculados</div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{instStudents.length}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{instClasses.length} turma(s) activa(s)</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('candidatos_gestao')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left transition-colors cursor-pointer flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Candidaturas</div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{instCandidates.length}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Inscrições online e presenciais</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('professores_gestao')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left transition-colors cursor-pointer flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Corpo Docente</div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{instTeachers.length}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Professores e formadores</div>
              </div>
            </button>
          </div>

          {/* Operational Grid: Quick Modules + Recent Courses */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white">
                    Cursos Cadastrados na Instituição
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Gira cursos, vagas disponíveis e sincronize com o portal público de inscrições.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('cursos_gestao')}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Abrir Módulo de Cursos</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {instCourses.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                  <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Nenhum curso cadastrado ainda nesta instituição
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cadastre os cursos, mensalidades e vagas para abrir inscrições online.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('cursos_gestao')}
                    className="px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Cadastrar Primeiro Curso</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {instCourses.slice(0, 5).map(course => (
                    <div key={course.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">{course.name}</div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {course.code || 'S/CÓD'} · {course.duration} · {course.totalVacancies ?? 40} vagas
                        </div>
                      </div>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                        {(course.monthlyFee || course.price || 0).toLocaleString()} MTn
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="font-bold text-base text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                Acesso Rápido da Secretaria
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('cursos_gestao')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Cadastrar Cursos</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Cursos, propinas e vagas</div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('configuracoes_instituicao')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <Globe className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Portal de Inscrições</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Publicar vagas e link público</div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('candidatos_gestao')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <FileCheck2 className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Candidaturas</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Aprovar e matricular</div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('vagas_gestao')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <Briefcase className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Vagas de Emprego</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Recrutamento RH</div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('pagamentos')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <CreditCard className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Pagamentos</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Propinas e recibos</div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('relatorios_academicos')}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <BarChart3 className="w-5 h-5 text-slate-700 dark:text-slate-300" />
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">Relatórios</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Pautas e estatísticas</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CURSOS & VAGAS */}
      {activeTab === 'cursos' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Oferta Formativa &amp; Cadastro de Cursos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                A Secretaria tem acesso completo para cadastrar cursos, definir vagas e atualizar valores de matrícula.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('cursos_gestao')}
              className="px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Abrir Gestão Completa de Cursos</span>
            </button>
          </div>

          {instCourses.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Ainda não há cursos registados para esta instituição. Clique no botão acima para cadastrar o primeiro curso.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {instCourses.map(course => (
                <div key={course.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-blue-700 dark:text-blue-400">{course.code || 'S/CÓD'}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">{course.totalVacancies ?? 40} vagas</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{course.name}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {course.category} · {course.duration}
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-slate-500">Matrícula: {(course.registrationFee || 0).toLocaleString()} MTn</span>
                    <button
                      type="button"
                      onClick={() => navigate('cursos_gestao')}
                      className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                    >
                      Editar →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1. INSCRIÇÕES */}
      {activeTab === 'inscricoes' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Candidaturas &amp; Inscrições
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Validação de documentos e admissão dos candidatos inscritos no portal oficial.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('candidatos_gestao')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Gerir Todas as Candidaturas →
            </button>
          </div>

          {instCandidates.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-2 text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Nenhuma candidatura registada no momento</p>
              <p className="text-slate-500 dark:text-slate-400">
                Quando os candidatos submeterem inscrições pelo portal público ou balcão, aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {instCandidates.slice(0, 6).map((cand) => (
                <div key={cand.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">{cand.fullName}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {cand.courseName} · {cand.status} · {cand.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('candidatos_gestao')}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 text-white font-semibold cursor-pointer self-start sm:self-auto"
                  >
                    Analisar Processo
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. ALUNOS */}
      {activeTab === 'alunos' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Dossiês dos Alunos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {instStudents.length} aluno(s) cadastrado(s) nesta instituição.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('alunos_list')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Listagem Geral de Alunos →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {instStudents.length === 0 ? (
              <div className="col-span-full p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500 text-center">
                Nenhum aluno registado ainda.
              </div>
            ) : (
              instStudents.slice(0, 6).map((student) => (
                <div key={student.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex justify-between items-start gap-2">
                    <strong className="text-slate-900 dark:text-white">{student.fullName}</strong>
                    <span className="font-mono text-blue-700 dark:text-blue-400 text-[11px] font-bold">
                      {student.code}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">BI: <span className="font-mono text-slate-700 dark:text-slate-200">{student.documentNumber}</span></div>
                  <div className="text-slate-500 dark:text-slate-400">Telefone: <span className="text-slate-700 dark:text-slate-200">{student.phone}</span></div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. MATRÍCULAS */}
      {activeTab === 'matriculas' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                Efetivação de Matrículas &amp; Reconfirmações
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Abertura de processo académico e geração do número de matrícula.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('alunos_cadastrar')}
              className="px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-semibold text-xs cursor-pointer"
            >
              + Nova Matrícula
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
            <span className="font-bold text-slate-900 dark:text-white block">Requisitos Documentais Padrão:</span>
            <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-300">
              <li>Cópia do BI, DIRE ou Cédula de Nascimento válida.</li>
              <li>Certificado de Habilitações Literárias ou Declaração da escola anterior.</li>
              <li>Duas fotografias tipo passe recentes.</li>
              <li>Comprovativo de liquidação da taxa de inscrição / matrícula.</li>
            </ul>
          </div>
        </div>
      )}

      {/* 4. TURMAS */}
      {activeTab === 'turmas' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Enturmação &amp; Lotação de Salas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Distribuição de alunos por turmas activas.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('turmas_gestao')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Gerir Turmas →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {instClasses.length === 0 ? (
              <div className="col-span-full p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500 text-center">
                Nenhuma turma registada para esta instituição.
              </div>
            ) : (
              instClasses.slice(0, 6).map((turma) => (
                <div key={turma.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 tabular-nums">
                  <strong className="text-slate-900 dark:text-white block text-sm">{turma.name}</strong>
                  <div className="text-slate-500 dark:text-slate-400">Código: <span className="font-mono text-slate-800 dark:text-slate-200">{(turma as any).code || turma.id}</span></div>
                  <div className="text-slate-500 dark:text-slate-400">Capacidade: <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{turma.capacity ? `${turma.capacity} vagas` : 'Activa'}</span></div>
                  <div className="text-slate-500 dark:text-slate-400">Turno: <span className="text-slate-800 dark:text-slate-200">{turma.shift}</span></div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. DOCUMENTOS */}
      {activeTab === 'documentos' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Arquivo Digital dos Estudantes
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Repositório documental associado aos processos individuais dos alunos.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <strong className="text-slate-900 dark:text-white block">Identificação Civil (BI/DIRE)</strong>
              <span className="text-slate-500 dark:text-slate-400">Conferência presencial e arquivo digital</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <strong className="text-slate-900 dark:text-white block">Certificados de Habilitação</strong>
              <span className="text-slate-500 dark:text-slate-400">Anexados aos dossiers académicos</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <strong className="text-slate-900 dark:text-white block">Fotografias Tipo Passe</strong>
              <span className="text-slate-500 dark:text-slate-400">Utilizadas nas carteirinhas estudantis</span>
            </div>
          </div>
        </div>
      )}

      {/* 6. CONTRATOS */}
      {activeTab === 'contratos' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Contratos &amp; Termos de Formação
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Emissão e arquivo de contratos pedagógicos.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('contratos')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Editor de Contratos →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              Contrato Padrão de Formação Profissional
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              Termo de Responsabilidade Financeira e Pagamento
            </div>
          </div>
        </div>
      )}

      {/* 7. CARTEIRINHAS */}
      {activeTab === 'carteirinhas' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <IdCard className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Carteirinhas de Estudante
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Emissão de cartão institucional com código QR verificável.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('carteirinhas')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Gerador de Carteirinhas →
            </button>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 max-w-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <InstitutionLogoBadge institution={activeInstitution} size="xs" rounded="lg" />
                <span className="font-bold text-slate-900 dark:text-white text-xs truncate">{identity.officialName}</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-500">{new Date().getFullYear()}</span>
            </div>
            <div className="text-xs space-y-0.5">
              <strong className="text-slate-900 dark:text-white block">{selectedStudentForDoc?.fullName || 'Estudante Exemplo'}</strong>
              <div className="text-slate-500 font-mono text-[11px]">Cód: {selectedStudentForDoc?.code || `${identity.code || 'INST'}-001`}</div>
            </div>
          </div>
        </div>
      )}

      {/* 8. DECLARAÇÕES */}
      {activeTab === 'declaracoes' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Printer className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              Emissão Rápida de Declarações
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Modelos oficiais da Secretaria Académica.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={() => handleEmitDeclaration('Matrícula e Frequência')}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1 transition-colors cursor-pointer"
            >
              <strong className="text-slate-900 dark:text-white block">Declaração de Matrícula</strong>
              <p className="text-slate-500 dark:text-slate-400">Comprova matrícula activa na instituição.</p>
            </button>
            <button
              type="button"
              onClick={() => handleEmitDeclaration('Frequência com Notas')}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1 transition-colors cursor-pointer"
            >
              <strong className="text-slate-900 dark:text-white block">Declaração com Notas</strong>
              <p className="text-slate-500 dark:text-slate-400">Histórico das disciplinas concluídas.</p>
            </button>
            <button
              type="button"
              onClick={() => handleEmitDeclaration('Fins Diversos')}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left space-y-1 transition-colors cursor-pointer"
            >
              <strong className="text-slate-900 dark:text-white block">Fins Bancários / Serviço Militar</strong>
              <p className="text-slate-500 dark:text-slate-400">Formato oficial para entidades externas.</p>
            </button>
          </div>
        </div>
      )}

      {/* 9. CERTIFICADOS */}
      {activeTab === 'certificados' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Dossiês de Conclusão &amp; Certificados
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Verificação de notas, estágios e taxas para outorga.</p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={`/emitir-certificado?inst=${encodeURIComponent(activeInstitution?.id || '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Emitir Certificado</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('studio')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Abrir Document Studio →
              </button>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1 text-slate-600 dark:text-slate-300">
            <div>· Média curricular aprovada em todas as disciplinas.</div>
            <div>· Assiduidade mínima validada no diário de frequência.</div>
            <div>· Quitação integral de propinas e emolumentos.</div>
          </div>
        </div>
      )}

      {/* 10. FREQUÊNCIA */}
      {activeTab === 'frequencia' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              Justificativas de Faltas &amp; Atestados
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Recepção de comprovativos médicos e dispensas laborais.</p>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            O formando deve apresentar o comprovativo original na Secretaria até 5 dias úteis após a ausência para registo junto do docente.
          </p>
        </div>
      )}

      {/* 11. COMUNICADOS */}
      {activeTab === 'comunicados' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                Comunicados Institucionais
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Envio de avisos sobre prazos de matrícula e calendário lectivo.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('comunicados')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Central de Comunicados →
            </button>
          </div>
        </div>
      )}

      {/* 12. PAGAMENTOS */}
      {activeTab === 'pagamentos' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                Consulta de Quitação &amp; Pagamentos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Verificação de regularidade financeira antes da emissão documental.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('pagamentos')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Abrir Módulo de Pagamentos →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
