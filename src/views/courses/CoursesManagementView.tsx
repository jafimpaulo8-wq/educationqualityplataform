import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { Course, CourseCategory, CourseModality, CoursePeriodType, CourseStatus, toCanonicalRole } from '../../types';
import { 
  GraduationCap, 
  Plus, 
  Search, 
  Filter, 
  BookOpen, 
  Clock, 
  Award, 
  DollarSign, 
  Layers, 
  CheckCircle2, 
  Edit, 
  Trash2, 
  Calendar, 
  ChevronRight,
  Sparkles,
  LayoutGrid,
  List,
  AlertCircle,
  Truck,
  Languages,
  Zap,
  Wrench,
  Anchor,
  FileCheck,
  Monitor,
  Download,
  Eye,
  History,
  FileSpreadsheet,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  RefreshCw,
  Briefcase,
  CreditCard
} from 'lucide-react';
import {
  extractPublishedPublicCourses,
  fetchPublishedPublicInstitutionStrict,
  getPublicJobsUrl,
  getPublicPaymentPortalUrl,
  getPublicRegistrationUrl,
  resolveInstitutionSlug
} from '../../services/publicInstitutionService';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { seedMoztechwaveCoursesAndVacancies } from '../../services/moztechwaveBootstrap';
import { bootstrapAndPublishCeuAzul } from '../../services/ceuAzulBootstrap';
import { MOZTECHWAVE_ONLINE_COURSES } from '../../data/moztechwaveSeedData';
import { CourseModal } from './CourseModal';
import { CourseCurriculumDrawer } from './CourseCurriculumDrawer';
import { RecordDetailsModal, DetailField } from '../../components/common/RecordDetailsModal';
import { RecordHistoryModal } from '../../components/common/RecordHistoryModal';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { EmptyState } from '../../components/common/EmptyState';

export const CoursesManagementView: React.FC = () => {
  const { 
    courses, 
    activeInstitution,
    setActiveInstitution,
    firebaseUser,
    userProfile,
    activeRole,
    addCourse, 
    updateCourse, 
    deleteCourse,
    refreshInstitutionCourses,
    syncAllCoursesToOnlinePortal,
    addModuleToCourse,
    updateCourseModule,
    deleteCourseModule
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedModality, setSelectedModality] = useState<string>('todas');
  const [selectedPeriodType, setSelectedPeriodType] = useState<string>('todos');
  const [selectedStatus, setSelectedStatus] = useState<string>('todos');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modals state
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [courseToEdit, setCourseToEdit] = useState<Course | null>(null);
  const [selectedCourseForCurriculum, setSelectedCourseForCurriculum] = useState<Course | null>(null);

  const { success, error: toastError, info } = useToast();
  const [viewingCourse, setViewingCourse] = useState<Course | null>(null);
  const [historyCourse, setHistoryCourse] = useState<Course | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null);
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);
  const [isSeedingMoztechwave, setIsSeedingMoztechwave] = useState(false);
  const [isPublishingPortalCourses, setIsPublishingPortalCourses] = useState(false);
  const autoSeedCheckedInstsRef = useRef<Set<string>>(new Set());

  const portalSlug = resolveInstitutionSlug(activeInstitution);
  const publicPortalUrl = getPublicRegistrationUrl({ ...activeInstitution, slug: portalSlug });
  const isMoztechwaveInstitution = activeInstitution.id === 'inst-1' || portalSlug === 'moztechwave';

  const buildMoztechwaveActor = () => {
    const resolvedRole = String(activeRole || userProfile?.role || 'SECRETARIA');
    const profilePerms = Array.isArray((userProfile as any)?.permissions)
      ? (userProfile as any).permissions
      : [];
    return {
      uid: firebaseUser?.uid || '',
      name: userProfile?.name || firebaseUser?.displayName || firebaseUser?.email || 'Direção / Secretaria',
      role: resolvedRole,
      roles: Array.isArray((userProfile as any)?.roles)
        ? (userProfile as any).roles.map((r: any) => String(r))
        : [resolvedRole],
      institutionId: (userProfile as any)?.institutionId,
      institutionIds: Array.isArray((userProfile as any)?.institutionIds) ? (userProfile as any).institutionIds : undefined,
      ownedInstitutions: Array.isArray((userProfile as any)?.ownedInstitutions) ? (userProfile as any).ownedInstitutions : undefined,
      permissions: profilePerms,
      email: firebaseUser?.email || undefined,
      emailVerified: firebaseUser?.emailVerified === true,
      isSuperAdmin:
        firebaseUser?.emailVerified === true &&
        firebaseUser?.email?.toLowerCase() === 'moztechwavenacala8@gmail.com'
    };
  };

  useEffect(() => {
    const instId = activeInstitution?.id;
    if (!instId || !firebaseUser?.uid) return;

    const canonical = toCanonicalRole(String(activeRole || userProfile?.role || ''));
    if (!['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(canonical)) {
      return;
    }

    const normalizedStatus = String(activeInstitution.status || '').trim().toLowerCase();
    if (
      activeInstitution.publicPortalPublished === false ||
      ['suspensa', 'suspenso', 'inativa', 'inativo', 'inactiva', 'inactivo', 'bloqueada', 'bloqueado'].includes(normalizedStatus)
    ) {
      return;
    }

    const checkKey = `${instId}::${courses.length}`;
    if (autoSeedCheckedInstsRef.current.has(checkKey)) return;
    autoSeedCheckedInstsRef.current.add(checkKey);

    let cancelled = false;

    void (async () => {
      try {
        const pubRes = await fetchPublishedPublicInstitutionStrict(portalSlug);
        if (cancelled) return;
        const pubInst = pubRes.institution;
        const pubCourses = pubInst ? extractPublishedPublicCourses([pubInst]) : [];
        const pubIds = new Set(pubCourses.map((c) => c.courseId));

        if (isMoztechwaveInstitution) {
          const missingFlyerCourse = MOZTECHWAVE_ONLINE_COURSES.some((mc) => !pubIds.has(mc.courseId));
          const needsMozSync =
            courses.length === 0 ||
            !pubInst ||
            pubInst.onlineRegistrationConfig?.isOpen === false ||
            missingFlyerCourse ||
            pubCourses.length < MOZTECHWAVE_ONLINE_COURSES.length;

          if (!needsMozSync) return;

          setIsSeedingMoztechwave(true);
          const result = await seedMoztechwaveCoursesAndVacancies(buildMoztechwaveActor(), {
            force: false,
            currentInstitution: activeInstitution
          });
          if (cancelled) return;
          await refreshInstitutionCourses(instId);
          if (result.portalPublished) {
            setActiveInstitution(result.institution);
          } else if (result.portalError) {
            toastError('Publicação do Portal Pendente', result.portalError);
          }
          return;
        }

        if (instId === 'ceu-azul-nacala') {
          const needsCeuSync = courses.length === 0 || !pubInst || pubCourses.length === 0;
          if (!needsCeuSync) return;

          setIsPublishingPortalCourses(true);
          const res = await bootstrapAndPublishCeuAzul(firebaseUser.uid, {
            currentInstitution: activeInstitution
          });
          if (cancelled) return;
          await refreshInstitutionCourses(instId);
          if (res.portalPublished) {
            setActiveInstitution(res.institution);
          } else if (res.portalError) {
            toastError('Publicação do Portal Pendente', res.portalError);
          }
          return;
        }

        const openLocalCourses = courses.filter(
          (c) =>
            c.institutionId === instId &&
            c.status !== 'Suspenso' &&
            c.status !== 'Em Planejamento' &&
            c.status !== 'Arquivado'
        );
        const cfgCoursesCount = Array.isArray(activeInstitution.onlineRegistrationConfig?.coursesConfig)
          ? activeInstitution.onlineRegistrationConfig.coursesConfig.filter((c) => c.active !== false).length
          : 0;
        const hasMissingLocal = openLocalCourses.some((c) => !pubIds.has(c.id));
        const needsGenericSync =
          (openLocalCourses.length > 0 || cfgCoursesCount > 0) &&
          (!pubInst || pubInst.onlineRegistrationConfig?.isOpen === false || pubCourses.length === 0 || hasMissingLocal);

        if (needsGenericSync) {
          setIsPublishingPortalCourses(true);
          await syncAllCoursesToOnlinePortal(instId);
        }
      } catch (err) {
        console.warn('[CoursesManagementView] Aviso na sincronização automática do portal:', err);
      } finally {
        if (!cancelled) {
          setIsSeedingMoztechwave(false);
          setIsPublishingPortalCourses(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeInstitution?.id, portalSlug, isMoztechwaveInstitution, firebaseUser?.uid, courses.length, activeRole, userProfile?.role]);

  const handlePublishMoztechwaveTestData = async () => {
    if (isSeedingMoztechwave || !firebaseUser?.uid) return;
    setIsSeedingMoztechwave(true);
    try {
      const result = await seedMoztechwaveCoursesAndVacancies(buildMoztechwaveActor(), {
        force: true,
        currentInstitution: activeInstitution
      });
      await refreshInstitutionCourses(activeInstitution.id);
      if (result.portalPublished) {
        setActiveInstitution(result.institution);
        if (result.localSyncedOnly) {
          info(
            'Publicado Apenas no Catálogo Local',
            `Os cursos da Moztechwave ficaram disponíveis apenas no catálogo local; o servidor Firestore bloqueou a escrita remota em /publicInstitutions/${portalSlug}.`
          );
        } else {
          success(
            'Catálogo Moztechwave Publicado',
            `15 cursos oficiais publicados em /i/${portalSlug} e ${result.vacanciesSeeded} vaga(s) em /i/${portalSlug}/vagas.`
          );
        }
      } else {
        toastError(
          'Publicação Incompleta',
          result.portalError || result.warnings[0] || 'Não foi possível publicar os cursos em /publicInstitutions/moztechwave.'
        );
      }
    } catch (err: any) {
      toastError('Erro ao Publicar', err?.message || 'Não foi possível publicar os cursos e o portal.');
    } finally {
      setIsSeedingMoztechwave(false);
    }
  };

  const handlePublishCoursesToPortal = async () => {
    if (isPublishingPortalCourses) return;
    setIsPublishingPortalCourses(true);
    try {
      const res = await syncAllCoursesToOnlinePortal(activeInstitution.id);
      if (res.status === 'success') {
        if (res.localSyncedOnly) {
          info(
            'Publicado no Catálogo Local',
            `Os cursos ficaram disponíveis nesta sessão, mas o servidor Firestore bloqueou a escrita remota em publicInstitutions/${portalSlug}. Verifique as permissões do utilizador.`
          );
        } else {
          success(
            'Cursos Publicados no Portal',
            `Todos os cursos activos da ${activeInstitution.name} foram sincronizados para /i/${portalSlug}.`
          );
        }
      } else if (res.status === 'skipped_no_auth') {
        info('Sessão Necessária', res.reason || 'Autentique-se para publicar os cursos no portal público.');
      } else {
        toastError('Erro ao Publicar Cursos', res.error || 'Não foi possível publicar os cursos no portal.');
      }
    } catch (err: any) {
      toastError('Erro ao Publicar Cursos', err?.message || 'Falha na sincronização dos cursos.');
    } finally {
      setIsPublishingPortalCourses(false);
    }
  };

  // Category counts and filter items
  const categoryFilters = [
    { id: 'todos', label: 'Todos os Cursos' },
    { id: 'Máquinas Pesadas', label: 'Máquinas Pesadas' },
    { id: 'Eletricidade', label: 'Eletricidade' },
    { id: 'Informática', label: 'Informática' },
    { id: 'Línguas / Inglês', label: 'Inglês' },
    { id: 'Operações Portuárias', label: 'Operações Portuárias' },
    { id: 'Logística', label: 'Logística' },
    { id: 'Gestão', label: 'Contabilidade & Gestão' },
    { id: 'Mecânica', label: 'Mecânica Diesel' },
    { id: 'Técnico', label: 'Técnicos (HSST)' },
    { id: 'Profissional', label: 'Profissionais' },
    { id: 'Técnicas Aduaneiras', label: 'Técnicas Aduaneiras' },
    { id: 'Curta Duração', label: 'Curta Duração' },
  ];

  const handleExportCsv = () => {
    try {
      const headers = ['Código', 'Nome do Curso', 'Categoria', 'Modalidade', 'Regime', 'Carga Horária', 'Matrícula (MTn)', 'Mensalidade (MTn)', 'Módulos', 'Estado'];
      const rows = filteredCourses.map(c => [
        `"${c.code || ''}"`,
        `"${c.name.replace(/"/g, '""')}"`,
        `"${c.category}"`,
        `"${c.modality}"`,
        `"${c.periodType}"`,
        `"${c.workloadHours}h"`,
        `"${c.enrollmentFee || 0}"`,
        `"${c.monthlyFee || 0}"`,
        `"${c.modules?.length || 0}"`,
        `"${c.status}"`
      ]);
      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `Cursos_${activeInstitution.code}_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      success('Exportação Concluída', `${filteredCourses.length} cursos exportados com sucesso.`);
    } catch (err) {
      toastError('Falha na Exportação', 'Não foi possível gerar a folha CSV.');
    }
  };

  // Filtering logic
  const filteredCourses = courses.filter(c => {
    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = c.name.toLowerCase().includes(q);
      const matchCode = (c.code || '').toLowerCase().includes(q);
      const matchDesc = (c.description || '').toLowerCase().includes(q);
      const matchReq = (c.requirements || []).some(r => r.toLowerCase().includes(q));
      const matchMod = (c.modules || []).some(m => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q));
      if (!matchName && !matchCode && !matchDesc && !matchReq && !matchMod) {
        return false;
      }
    }

    // Category
    if (selectedCategory !== 'todos') {
      if (c.category !== selectedCategory) return false;
    }

    // Modality
    if (selectedModality !== 'todas') {
      if (c.modality !== selectedModality) return false;
    }

    // Period Type
    if (selectedPeriodType !== 'todos') {
      if (c.periodType !== selectedPeriodType) return false;
    }

    // Status
    if (selectedStatus !== 'todos') {
      if (c.status !== selectedStatus) return false;
    }

    return true;
  });

  // Top Metrics
  const totalWorkloadHours = courses.reduce((acc, c) => acc + (Number(c.workloadHours) || 0), 0);
  const totalModulesCount = courses.reduce((acc, c) => acc + (c.modules?.length || 0), 0);
  const activeCoursesCount = courses.filter(c => c.status === 'Ativo' || c.status === 'Inscrições Abertas').length;
  const totalCourseVacancies = courses.reduce((acc, c) => acc + (Number(c.totalVacancies ?? 40) || 0), 0);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Máquinas Pesadas': return <Truck className="h-4 w-4 text-amber-600" />;
      case 'Línguas / Inglês': return <Languages className="h-4 w-4 text-blue-600" />;
      case 'Eletricidade': return <Zap className="h-4 w-4 text-amber-500" />;
      case 'Mecânica': return <Wrench className="h-4 w-4 text-slate-600 dark:text-slate-300" />;
      case 'Operações Portuárias': return <Anchor className="h-4 w-4 text-cyan-600" />;
      case 'Técnicas Aduaneiras': return <FileCheck className="h-4 w-4 text-emerald-600" />;
      case 'Informática': return <Monitor className="h-4 w-4 text-indigo-600" />;
      default: return <GraduationCap className="h-4 w-4 text-blue-600" />;
    }
  };

  const getStatusBadge = (status?: CourseStatus) => {
    switch (status) {
      case 'Inscrições Abertas':
        return (
          <span className="inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap shrink-0">
            Inscrições Abertas
          </span>
        );
      case 'Ativo':
        return (
          <span className="inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap shrink-0">
            Ativo
          </span>
        );
      case 'Em Planejamento':
        return (
          <span className="inline-flex items-center rounded-md bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap shrink-0">
            Em Planeamento
          </span>
        );
      case 'Suspenso':
        return (
          <span className="inline-flex items-center rounded-md bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap shrink-0">
            Suspenso
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
            Ativo
          </span>
        );
    }
  };

  return (
    <div id="view-courses-management" className="p-3 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto space-y-6 min-w-0">
      
      {/* Header & Global Stats */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 min-w-0">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <InstitutionLogoBadge institution={activeInstitution} size="lg" rounded="xl" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Gestão Geral de Cursos</h1>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                · {courses.length} registado(s)
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Oferta formativa, definição de vagas e matriz curricular da{' '}
              <strong className="text-slate-700 dark:text-slate-200">{activeInstitution.name}</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2 min-w-0">
          <div className="inline-flex items-center rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 overflow-hidden shadow-2xs max-w-full">
            <a
              href={`/i/${portalSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition min-w-0"
              title={`Abrir Portal de Inscrições Público de ${activeInstitution.name}`}
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[180px] sm:max-w-none">Inscrições (/i/{portalSlug})</span>
            </a>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(publicPortalUrl);
                  setCopiedPortalLink(true);
                  success('Link Copiado', `Link de inscrições (${publicPortalUrl}) copiado.`);
                  setTimeout(() => setCopiedPortalLink(false), 2000);
                }
              }}
              className="px-2.5 py-2 border-l border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer transition"
              title="Copiar Link do Portal de Inscrições"
            >
              {copiedPortalLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>

          <a
            href={getPublicJobsUrl(activeInstitution)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/40 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition shadow-2xs"
            title={`Abrir Portal de Vagas Público de ${activeInstitution.name}`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Vagas</span>
          </a>

          <a
            href={getPublicPaymentPortalUrl(activeInstitution)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition shadow-2xs"
            title={`Abrir Portal de Pagamentos de ${activeInstitution.name}`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Pagamentos</span>
          </a>

          <button
            type="button"
            onClick={handlePublishCoursesToPortal}
            disabled={isPublishingPortalCourses}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2.5 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-60"
            title={`Sincronizar todos os cursos activos desta instituição para /i/${portalSlug}`}
          >
            {isPublishingPortalCourses ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{isPublishingPortalCourses ? 'A sincronizar...' : 'Publicar Cursos no Portal'}</span>
          </button>

          {isMoztechwaveInstitution && (
            <button
              type="button"
              onClick={handlePublishMoztechwaveTestData}
              disabled={isSeedingMoztechwave}
              className="flex items-center gap-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 px-3.5 py-2.5 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-60"
              title="Publicar os 15 cursos oficiais da Moztechwave e vagas de emprego nos seus respectivos portais"
            >
              {isSeedingMoztechwave ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{isSeedingMoztechwave ? 'A publicar...' : 'Carregar Pacote Moztechwave'}</span>
            </button>
          )}

          <button
            id="btn-export-courses"
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm font-semibold shadow-2xs transition active:scale-95 cursor-pointer"
            title="Exportar listagem de cursos para CSV"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            <span>Exportar CSV</span>
          </button>

          <button
            id="btn-new-course"
            type="button"
            onClick={() => {
              setCourseToEdit(null);
              setIsCourseModalOpen(true);
            }}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Novo Curso
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cursos Ativos</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">{activeCoursesCount}</p>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Disponíveis para inscrição</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Vagas Definidas</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">{totalCourseVacancies.toLocaleString()}</p>
          <span className="text-xs text-blue-700 dark:text-blue-400 font-medium">Capacidade total de admissão</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Disciplinas &amp; Módulos</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">{totalModulesCount}</p>
          <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Matrizes curriculares</span>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Carga Horária</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">{totalWorkloadHours.toLocaleString()}h</p>
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">Formação teórica e prática</span>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {categoryFilters.map(tab => {
          const isSelected = selectedCategory === tab.id;
          const count = tab.id === 'todos' 
            ? courses.length 
            : courses.filter(c => c.category === tab.id).length;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition shrink-0 whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-blue-800 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className={`tabular-nums text-[11px] font-bold ${
                isSelected ? 'text-blue-200' : 'text-slate-400'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="input-search-courses"
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por nome, código, módulo ou requisito..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 pl-10 pr-4 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 outline-hidden transition"
            />
          </div>

          {/* Secondary Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Modalidade */}
            <select
              id="select-filter-modality"
              value={selectedModality}
              onChange={e => setSelectedModality(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 outline-hidden"
            >
              <option value="todas">Todas as Modalidades</option>
              <option value="Presencial">Presencial</option>
              <option value="Prático em Oficina/Campo">Oficina / Campo</option>
              <option value="Semi-presencial">Semi-presencial</option>
              <option value="Online EAD">Online EAD</option>
              <option value="Híbrido">Híbrido</option>
            </select>

            {/* Periodicidade */}
            <select
              id="select-filter-period"
              value={selectedPeriodType}
              onChange={e => setSelectedPeriodType(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 outline-hidden"
            >
              <option value="todos">Todas Estruturas</option>
              <option value="trimestral">Trimestral</option>
              <option value="semestral">Semestral</option>
              <option value="anual">Anual</option>
              <option value="por_modulo">Por Módulo</option>
              <option value="por_etapa">Por Etapa</option>
              <option value="intensivo">Intensivo</option>
            </select>

            {/* Estado */}
            <select
              id="select-filter-status"
              value={selectedStatus}
              onChange={e => setSelectedStatus(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 outline-hidden"
            >
              <option value="todos">Todos os Estados</option>
              <option value="Ativo">Ativo</option>
              <option value="Inscrições Abertas">Inscrições Abertas</option>
              <option value="Em Planejamento">Em Planeamento</option>
              <option value="Suspenso">Suspenso</option>
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs' : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Visualização em Grade"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'table' ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs' : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Visualização em Tabela"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Course Cards / Grid */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.map(course => {
            const modulesCount = course.modules?.length || 0;
            const monthlyValue = course.monthlyFee ?? course.feeMonthly ?? 0;
            const hasMonthlyFee = monthlyValue > 0;

            return (
              <div
                key={course.id}
                className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs hover:shadow-md transition duration-200 overflow-hidden group"
              >
                {/* Card Top Banner */}
                <div className="p-5 flex-1">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                        {getCategoryIcon(course.category)}
                      </span>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                          {course.code || 'S/CÓD'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{course.category}</span>
                      </div>
                    </div>
                    {getStatusBadge(course.status)}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition line-clamp-1">
                    {course.name}
                  </h3>
                  
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 mb-3 leading-relaxed">
                    {course.description || 'Formação com foco em capacitação prática e inserção profissional no mercado.'}
                  </p>

                  {/* Clean Metadata Row */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mb-4 tabular-nums">
                    <span>{course.workloadHours || 120}h ({course.duration})</span>
                    <span aria-hidden="true">·</span>
                    <span>{course.modality || 'Presencial'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      {course.totalVacancies ?? 40} vagas
                    </span>
                  </div>

                  {/* Requirements preview */}
                  {course.requirements && course.requirements.length > 0 && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 mb-3">
                      <strong className="text-slate-800 dark:text-slate-200 text-[11px] block font-semibold mb-0.5">
                        Requisito de Ingresso
                      </strong>
                      <span className="line-clamp-1">
                        {course.requirements[0]}
                        {course.requirements.length > 1 && ` (+${course.requirements.length - 1})`}
                      </span>
                    </div>
                  )}

                  {/* Pricing Overview */}
                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Matrícula / Inscrição</span>
                      <strong className="text-slate-800 dark:text-slate-100 font-bold">
                        {(course.registrationFee || 0).toLocaleString()} MTn
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">
                        {hasMonthlyFee ? 'Mensalidade' : 'Preço Total'}
                      </span>
                      <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {hasMonthlyFee 
                          ? `${monthlyValue.toLocaleString()} MTn/mês` 
                          : `${(course.price || 0).toLocaleString()} MTn`}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3">
                  <button
                    id={`btn-curriculum-${course.id}`}
                    type="button"
                    onClick={() => setSelectedCourseForCurriculum(course)}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-700 hover:text-white transition cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Disciplinas ({modulesCount})
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingCourse(course)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                      title="Visualizar Ficha Completa do Curso"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      id={`btn-edit-course-${course.id}`}
                      type="button"
                      onClick={() => {
                        setCourseToEdit(course);
                        setIsCourseModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                      title="Editar Curso"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryCourse(course)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition cursor-pointer"
                      title="Histórico & Auditoria"
                    >
                      <History className="h-4 w-4" />
                    </button>
                    <button
                      id={`btn-delete-course-${course.id}`}
                      type="button"
                      onClick={() => setCourseToDelete(course)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      title="Excluir Curso"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Código &amp; Nome</th>
                  <th className="px-4 py-3.5">Categoria</th>
                  <th className="px-4 py-3.5">Modalidade</th>
                  <th className="px-4 py-3.5">Vagas</th>
                  <th className="px-4 py-3.5">Carga Horária</th>
                  <th className="px-4 py-3.5">Disciplinas</th>
                  <th className="px-4 py-3.5">Valores (MTn)</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {filteredCourses.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                          {c.code || 'S/CÓD'}
                        </span>
                        <strong className="text-slate-900 dark:text-white font-semibold">{c.name}</strong>
                      </div>
                      <span className="text-xs text-slate-400 block mt-0.5">{c.duration}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium">
                      {c.category}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {c.modality || 'Presencial'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold text-blue-700 dark:text-blue-400">
                      {c.totalVacancies ?? 40} vagas
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold">
                      {c.workloadHours || 0}h
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCourseForCurriculum(c)}
                        className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/50 px-2 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-700 hover:text-white transition cursor-pointer"
                      >
                        {c.modules?.length || 0} Módulos
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {(c.monthlyFee || c.feeMonthly || 0) > 0 ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          {(c.monthlyFee || c.feeMonthly).toLocaleString()} MT/mês
                        </span>
                      ) : (
                        <span className="text-slate-800 dark:text-slate-100 font-bold">
                          {(c.price || 0).toLocaleString()} MT Total
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {getStatusBadge(c.status)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingCourse(c)}
                          className="p-1 text-slate-400 hover:text-sky-600 transition cursor-pointer"
                          title="Visualizar Curso"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCourseToEdit(c);
                            setIsCourseModalOpen(true);
                          }}
                          className="p-1 text-slate-400 hover:text-blue-600 transition cursor-pointer"
                          title="Editar Curso"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryCourse(c)}
                          className="p-1 text-slate-400 hover:text-purple-600 transition cursor-pointer"
                          title="Histórico & Auditoria"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCourseToDelete(c)}
                          className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer"
                          title="Excluir Curso"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Empty State */}
      {filteredCourses.length === 0 && (
        <EmptyState
          title="Nenhum curso encontrado"
          description="Nenhum curso corresponde aos filtros e termos de busca selecionados. Tente ajustar os parâmetros ou cadastrar um novo curso na instituição."
          resetLabel="Limpar Todos os Filtros"
          onReset={() => {
            setSearchQuery('');
            setSelectedCategory('todos');
            setSelectedModality('todas');
            setSelectedPeriodType('todos');
            setSelectedStatus('todos');
          }}
          actionLabel="+ Novo Curso"
          onAction={() => {
            setCourseToEdit(null);
            setIsCourseModalOpen(true);
          }}
        />
      )}

      {/* Course Modal (Create & Edit) */}
      {isCourseModalOpen && (
        <CourseModal
          isOpen={isCourseModalOpen}
          onClose={() => setIsCourseModalOpen(false)}
          courseToEdit={courseToEdit}
          onSave={async (courseData) => {
            if (courseToEdit) {
              const syncRes = await updateCourse(courseToEdit.id, courseData);
              if (syncRes.status === 'success') {
                if (syncRes.localSyncedOnly) {
                  info(
                    'Actualizado Apenas no Catálogo Local',
                    `O curso "${courseData.name}" foi guardado em courses, mas ficou apenas no catálogo local (falha na escrita remota em publicInstitutions).`
                  );
                } else {
                  success('Curso Atualizado', `O curso "${courseData.name}" foi atualizado e sincronizado com sucesso.`);
                }
              } else if (syncRes.status === 'skipped_no_auth') {
                info('Sincronização Pública Ignorada', syncRes.reason || 'Sessão não autenticada para sincronizar o portal público.');
              } else {
                const msg = syncRes.error || 'Permissões insuficientes ou erro ao actualizar o curso.';
                toastError('Falha ao Actualizar Curso', msg);
                throw new Error(msg);
              }
            } else {
              const syncRes = await addCourse(courseData);
              if (syncRes.status === 'skipped_no_auth') {
                info('Sincronização Pública Pendente', syncRes.reason || 'Curso salvo localmente; autentique-se para publicar no portal público.');
              } else if (syncRes.status === 'error') {
                const msg = syncRes.error || 'Permissões insuficientes ou erro ao cadastrar o curso.';
                toastError('Falha ao Cadastrar Curso', msg);
                throw new Error(msg);
              }
            }
          }}
        />
      )}

      {/* Curriculum & Modules Drawer */}
      {selectedCourseForCurriculum && (
        <CourseCurriculumDrawer
          isOpen={!!selectedCourseForCurriculum}
          onClose={() => setSelectedCourseForCurriculum(null)}
          course={courses.find(c => c.id === selectedCourseForCurriculum.id) || selectedCourseForCurriculum}
          onAddModule={(courseId, moduleData) => {
            addModuleToCourse(courseId, moduleData);
            success('Disciplina Adicionada', `Módulo inserido na matriz do curso.`);
          }}
          onUpdateModule={(courseId, moduleId, updates) => {
            updateCourseModule(courseId, moduleId, updates);
            success('Disciplina Atualizada', `Módulo atualizado.`);
          }}
          onDeleteModule={(courseId, moduleId) => {
            deleteCourseModule(courseId, moduleId);
            success('Disciplina Removida', `Módulo removido da matriz.`);
          }}
        />
      )}

      {/* Detalhes do Curso Modal */}
      <RecordDetailsModal
        isOpen={!!viewingCourse}
        onClose={() => setViewingCourse(null)}
        title={viewingCourse?.name || 'Detalhes do Curso'}
        subtitle={viewingCourse ? `${viewingCourse.category} • ${viewingCourse.modality}` : ''}
        code={viewingCourse?.code}
        statusBadge={
          viewingCourse && (
            <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-blue-600/20 text-blue-400 border border-blue-500/30">
              {viewingCourse.status}
            </span>
          )
        }
        fields={viewingCourse ? [
          { label: 'Nome Oficial do Curso', value: viewingCourse.name },
          { label: 'Código SIGAR', value: <span className="font-mono text-amber-500 font-bold">{viewingCourse.code}</span> },
          { label: 'Área / Categoria', value: viewingCourse.category },
          { label: 'Modalidade de Ensino', value: viewingCourse.modality },
          { label: 'Estrutura Curricular', value: viewingCourse.periodType },
          { label: 'Carga Horária Total', value: `${viewingCourse.workloadHours} horas letivas` },
          { label: 'Taxa de Inscrição / Matrícula', value: `${(viewingCourse.enrollmentFee || 0).toLocaleString()} MTn` },
          { label: 'Propina Mensal', value: `${(viewingCourse.monthlyFee || viewingCourse.feeMonthly || 0).toLocaleString()} MTn` },
          { label: 'Total de Disciplinas / Módulos', value: `${viewingCourse.modules?.length || 0} módulos homologados` },
          { label: 'Situação Cadastral', value: viewingCourse.status },
          { label: 'Descrição & Perfil Profissional', value: viewingCourse.description || 'Descrição detalhada em fase de preenchimento curricular.', fullWidth: true },
          { label: 'Pré-requisitos de Admissão', value: viewingCourse.requirements?.join(', ') || 'Sem requisitos restritivos adicionais.', fullWidth: true }
        ] : []}
        onEdit={() => {
          const c = viewingCourse;
          setViewingCourse(null);
          setCourseToEdit(c);
          setIsCourseModalOpen(true);
        }}
        onViewHistory={() => {
          const c = viewingCourse;
          setViewingCourse(null);
          setHistoryCourse(c);
        }}
        onDelete={() => {
          const c = viewingCourse;
          setViewingCourse(null);
          setCourseToDelete(c);
        }}
      />

      {/* Histórico & Auditoria do Curso */}
      <RecordHistoryModal
        isOpen={!!historyCourse}
        onClose={() => setHistoryCourse(null)}
        entityName={historyCourse?.name || 'Curso'}
        entityId={historyCourse?.id || ''}
        entityCode={historyCourse?.code}
      />

      {/* Confirmação de Exclusão de Curso */}
      <ConfirmationModal
        isOpen={!!courseToDelete}
        onCancel={() => setCourseToDelete(null)}
        title="Remover Curso do Catálogo"
        message={`Tem certeza que deseja remover o curso "${courseToDelete?.name}"? Esta ação removerá sua estrutura curricular e afetará as turmas que não estiverem concluídas.`}
        confirmText="Sim, Remover Curso"
        cancelText="Cancelar"
        variant="danger"
        requiredConfirmationWord="ELIMINAR"
        onConfirm={async () => {
          if (courseToDelete) {
            const target = courseToDelete;
            setCourseToDelete(null);
            const syncRes = await deleteCourse(target.id);
            if (syncRes.status === 'success') {
              success('Curso Removido', `O curso "${target.name}" foi excluído e removido do catálogo público.`);
            }
          }
        }}
      />

    </div>
  );
};
