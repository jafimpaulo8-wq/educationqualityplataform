import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  MapPin,
  Clock,
  Users,
  Download,
  ExternalLink,
  Copy,
  Check,
  Edit3,
  Eye,
  Send,
  Archive,
  AlertTriangle,
  Loader2,
  X,
  Lock,
  RefreshCw,
  Sparkles,
  PauseCircle,
  Calendar,
  Award,
  BarChart3,
  Printer,
  ShieldCheck,
  MessageSquare,
  GraduationCap,
  CreditCard
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import {
  getPublicPaymentPortalUrl,
  getPublicRegistrationUrl
} from '../../services/publicInstitutionService';
import {
  EvaluationRubric,
  JobApplication,
  JobApplicationStatus,
  JobConcursoNotice,
  JobContractType,
  JobVacancy,
  JobVacancyStatus,
  toCanonicalRole
} from '../../types';
import {
  buildWhatsAppCandidateUrl,
  buildWhatsAppInterviewMessage,
  canActorManageJobVacancies,
  canActorReviewJobApplications,
  changeJobVacancyStatus,
  createOrUpdateJobVacancy,
  exportApplicationsToCsv,
  formatRecruitmentErrorMessage,
  getInstitutionEvaluationRubric,
  getLocalInstitutionConcursos,
  JOB_APPLICATION_STATUS_ORDER,
  JobVacancyFormInput,
  listInstitutionJobApplications,
  listInstitutionJobVacancies,
  LOCAL_RECRUITMENT_EVENT,
  saveAndValidateColegioConcursoLocal,
  saveInstitutionEvaluationRubric,
  subscribeInstitutionJobApplications,
  subscribeInstitutionJobVacancies,
  validateJobVacancyInput
} from '../../services/jobRecruitmentService';
import {
  COLEGIO_CEU_AZUL_INSTITUTION_ID,
  COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS,
  computeConcursoDeadline,
  CONCURSO_EXPECTED_TOTAL_VACANCIES,
  createColegioCeuAzulConcursoDraft,
  isConcursoOpenForApplications,
  validateConcursoTotalVacancies
} from '../../data/colegioCeuAzulRecruitmentData';
import { getPublicJobsUrl, resolveInstitutionSlug } from '../../services/publicInstitutionService';
import { seedMoztechwaveCoursesAndVacancies } from '../../services/moztechwaveBootstrap';
import { CandidateEvaluationModal } from '../../components/recruitment/CandidateEvaluationModal';

const CONTRACT_TYPES: JobContractType[] = [
  'Tempo Inteiro',
  'Tempo Parcial',
  'Estágio Profissional',
  'Prestação de Serviços / Consultoria'
];

const VACANCY_STATUS_BADGES: Record<JobVacancyStatus, string> = {
  rascunho: 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  publicada: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  suspensa: 'bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-500/30',
  encerrada: 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
};

const APPLICATION_STATUS_BADGES: Record<JobApplicationStatus, string> = {
  SUBMETIDA: 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  RECEBIDA: 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
  'DOCUMENTAÇÃO INCOMPLETA': 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  'EM ANÁLISE': 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
  'PRÉ-SELECCIONADA': 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
  'AGUARDANDO ENTREVISTA': 'bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-200 dark:border-violet-500/30',
  'CONVOCADO PARA ENTREVISTA': 'bg-purple-50 dark:bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-500/30',
  ENTREVISTA: 'bg-purple-50 dark:bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-500/30',
  APROVADO: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  APROVADA: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
  'NÃO SELECCIONADO': 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
  DESCLASSIFICADO: 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
  REJEITADA: 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
  ARQUIVADA: 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600',
  RETIRADA: 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
};

export const RecruitmentManagerView: React.FC = () => {
  const {
    activeInstitution,
    allInstitutions,
    setActiveInstitution,
    activeRole,
    firebaseUser,
    userProfile,
    addNotification,
    themeMode
  } = useApp();
  const { success: toastSuccess, error: toastError } = useToast();

  const isLight = themeMode === 'branco';
  const [activeTab, setActiveTab] = useState<'vacancies' | 'applications' | 'interviews' | 'rubric' | 'reports'>('vacancies');
  const [vacancies, setVacancies] = useState<JobVacancy[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [applicationsLoadError, setApplicationsLoadError] = useState<string | null>(null);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [vacancyFilterId, setVacancyFilterId] = useState<string>('todas');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [docCompletenessFilter, setDocCompletenessFilter] = useState<'todos' | 'completas' | 'incompletas'>('todos');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [minScoreFilter, setMinScoreFilter] = useState<string>('');

  const [copiedLink, setCopiedLink] = useState(false);
  const [isSeedingVacancies, setIsSeedingVacancies] = useState(false);

  // Concurso Colégio Céu Azul Config State (Local Only)
  const [concursoNotice, setConcursoNotice] = useState<JobConcursoNotice>(() => createColegioCeuAzulConcursoDraft());
  const [concursoPubDate, setConcursoPubDate] = useState('');
  const [concursoValidated, setConcursoValidated] = useState(false);
  const [concursoStatus, setConcursoStatus] = useState<JobVacancyStatus>('rascunho');

  // Grelha de Avaliação Configurável
  const [rubric, setRubric] = useState<EvaluationRubric>(() =>
    getInstitutionEvaluationRubric(activeInstitution?.id || COLEGIO_CEU_AZUL_INSTITUTION_ID)
  );

  // Modal Criar/Editar Vaga
  const [vacancyModalOpen, setVacancyModalOpen] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState<JobVacancy | null>(null);
  const [isSavingVacancy, setIsSavingVacancy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formContractType, setFormContractType] = useState<JobContractType>('Tempo Inteiro');
  const [formSalaryRange, setFormSalaryRange] = useState('');
  const [formVacanciesCount, setFormVacanciesCount] = useState<number>(1);
  const [formDeadline, setFormDeadline] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formRequirementsText, setFormRequirementsText] = useState('');
  const [formQualifications, setFormQualifications] = useState('');
  const [formExperienceRequired, setFormExperienceRequired] = useState('');
  const [formRequiredAttachmentsText, setFormRequiredAttachmentsText] = useState('Currículo (CV), Carta de Apresentação');
  const [formStatus, setFormStatus] = useState<JobVacancyStatus>('publicada');

  // Modal Avaliação & Entrevistas
  const [selectedApplication, setSelectedApplication] = useState<JobApplication | null>(null);

  const actor = useMemo(() => {
    const resolvedRole = String(activeRole || userProfile?.role || 'VISITANTE');
    return {
      uid: firebaseUser?.uid || userProfile?.id || '',
      name: userProfile?.name || firebaseUser?.displayName || firebaseUser?.email || 'Gestor RH',
      role: resolvedRole,
      roles: Array.isArray((userProfile as any)?.roles)
        ? (userProfile as any).roles.map((r: any) => String(r))
        : [resolvedRole],
      institutionId: (userProfile as any)?.institutionId || undefined,
      institutionIds: Array.isArray((userProfile as any)?.institutionIds) ? (userProfile as any).institutionIds : undefined,
      ownedInstitutions: Array.isArray((userProfile as any)?.ownedInstitutions) ? (userProfile as any).ownedInstitutions : undefined,
      permissions: Array.isArray((userProfile as any)?.permissions) ? (userProfile as any).permissions : [],
      email: firebaseUser?.email || (userProfile as any)?.email || undefined,
      emailVerified: firebaseUser?.emailVerified === true,
      isSuperAdmin:
        firebaseUser?.emailVerified === true &&
        (firebaseUser?.email?.toLowerCase() === 'moztechwavenacala8@gmail.com' ||
          firebaseUser?.uid === '2dRLWqnY1zf1MlR9rZYhAKPvGbV2')
    };
  }, [firebaseUser, userProfile, activeRole]);

  const canonicalRole = toCanonicalRole(actor.role);
  const isVerifiedCeuAzulDir = Boolean(
    firebaseUser?.emailVerified === true &&
      firebaseUser?.email?.toLowerCase() === 'jafimpaulo8@gmail.com' &&
      (activeInstitution?.id === 'ceu-azul-nacala' || activeInstitution?.id === COLEGIO_CEU_AZUL_INSTITUTION_ID)
  );
  const isRouteRoleAuthorized = Boolean(
    firebaseUser &&
      (isVerifiedCeuAzulDir ||
        ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(canonicalRole))
  );

  const canManageVacancies = useMemo(
    () => Boolean(isRouteRoleAuthorized && activeInstitution?.id && canActorManageJobVacancies(actor, activeInstitution.id)),
    [isRouteRoleAuthorized, actor, activeInstitution?.id]
  );

  const canReviewApplications = useMemo(
    () => Boolean(isRouteRoleAuthorized && activeInstitution?.id && canActorReviewJobApplications(actor, activeInstitution.id)),
    [isRouteRoleAuthorized, actor, activeInstitution?.id]
  );

  const isColegioCeuAzul = activeInstitution?.id === COLEGIO_CEU_AZUL_INSTITUTION_ID;

  const syncLocalConcursoAndRubric = (instId: string) => {
    const localConcursos = getLocalInstitutionConcursos(instId);
    const activeNotice = localConcursos[0] || createColegioCeuAzulConcursoDraft();
    setConcursoNotice(activeNotice);
    setConcursoPubDate(activeNotice.publicationDate || '');
    setConcursoValidated(Boolean(activeNotice.validatedByInstitution));
    setConcursoStatus(activeNotice.status);
    setRubric(getInstitutionEvaluationRubric(instId));
  };

  const loadRecruitmentData = async () => {
    if (!isRouteRoleAuthorized || !activeInstitution?.id) {
      setVacancies([]);
      setApplications([]);
      setLoadError(null);
      setApplicationsLoadError(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    setApplicationsLoadError(null);
    syncLocalConcursoAndRubric(activeInstitution.id);

    const [vacRes, appRes] = await Promise.allSettled([
      canManageVacancies || canReviewApplications
        ? listInstitutionJobVacancies(activeInstitution.id)
        : Promise.resolve([] as JobVacancy[]),
      canReviewApplications
        ? listInstitutionJobApplications(activeInstitution.id)
        : Promise.resolve([] as JobApplication[])
    ]);

    if (vacRes.status === 'fulfilled') {
      setVacancies(vacRes.value);
    } else {
      const msg = formatRecruitmentErrorMessage(vacRes.reason, 'Erro de permissão ou ligação ao carregar vagas.');
      setVacancies([]);
      setLoadError(msg);
      toastError('Erro ao carregar vagas', msg);
    }

    if (appRes.status === 'fulfilled') {
      setApplications(appRes.value);
    } else {
      const msg = formatRecruitmentErrorMessage(appRes.reason, 'Erro de permissão ou ligação ao carregar candidaturas.');
      setApplications([]);
      setApplicationsLoadError(msg);
      toastError('Erro ao carregar candidaturas', msg);
    }

    setIsLoading(false);
  };

  useEffect(() => {
    setVacancies([]);
    setApplications([]);
    setSelectedApplication(null);
    setVacancyModalOpen(false);
    setModalError(null);
    setVacancyFilterId('todas');
    setLoadError(null);
    setApplicationsLoadError(null);

    if (!isRouteRoleAuthorized || !activeInstitution?.id) {
      setIsLoading(false);
      return;
    }

    syncLocalConcursoAndRubric(activeInstitution.id);
    const onLocalSync = () => syncLocalConcursoAndRubric(activeInstitution.id);
    window.addEventListener(LOCAL_RECRUITMENT_EVENT, onLocalSync);

    setIsLoading(true);
    let vacLoaded = false;
    let appLoaded = !canReviewApplications;
    const markReady = () => {
      if (vacLoaded && appLoaded) setIsLoading(false);
    };

    const unsubVacancies =
      canManageVacancies || canReviewApplications
        ? subscribeInstitutionJobVacancies(
            activeInstitution.id,
            (list) => {
              vacLoaded = true;
              setVacancies(list);
              setLoadError(null);
              markReady();
            },
            (err) => {
              vacLoaded = true;
              setLoadError(formatRecruitmentErrorMessage(err, 'Erro ao sincronizar vagas.'));
              markReady();
            }
          )
        : (() => {
            vacLoaded = true;
            markReady();
            return () => {};
          })();

    const unsubApps = canReviewApplications
      ? subscribeInstitutionJobApplications(
          activeInstitution.id,
          (list) => {
            appLoaded = true;
            setApplications(list);
            setApplicationsLoadError(null);
            markReady();
          },
          (err) => {
            appLoaded = true;
            setApplicationsLoadError(formatRecruitmentErrorMessage(err, 'Erro ao sincronizar candidaturas.'));
            markReady();
          }
        )
      : () => {};

    return () => {
      window.removeEventListener(LOCAL_RECRUITMENT_EVENT, onLocalSync);
      unsubVacancies();
      unsubApps();
    };
  }, [activeInstitution?.id, firebaseUser?.uid, canManageVacancies, canReviewApplications, isRouteRoleAuthorized]);

  const jobsPortalSlug = useMemo(() => resolveInstitutionSlug(activeInstitution), [activeInstitution]);
  const publicJobsUrl = useMemo(() => getPublicJobsUrl(activeInstitution), [activeInstitution]);

  const computedConcursoDeadline = useMemo(() => computeConcursoDeadline(concursoPubDate, 20), [concursoPubDate]);
  const baseCatalogValidation = useMemo(
    () =>
      validateConcursoTotalVacancies(
        vacancies.length === 20 ? vacancies : COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS
      ),
    [vacancies]
  );

  const handleSaveColegioConcurso = (targetStatus: JobVacancyStatus, targetValidated?: boolean) => {
    if (!canManageVacancies || !activeInstitution?.id) return;
    try {
      const effectiveValidated = targetValidated ?? concursoValidated;
      const res = saveAndValidateColegioConcursoLocal({
        actor,
        institutionId: activeInstitution.id,
        publicationDate: concursoPubDate,
        status: targetStatus,
        validatedByInstitution: effectiveValidated
      });
      setConcursoNotice(res.concurso);
      setConcursoStatus(res.concurso.status);
      setConcursoValidated(res.concurso.validatedByInstitution);
      setVacancies(res.vacancies);
      soundManager.playSuccess();
      toastSuccess(
        targetStatus === 'publicada'
          ? 'Concurso & 40 Vagas Publicados (Local)'
          : `Concurso guardado em "${targetStatus}"`,
        `Total validado: ${res.vacancies.reduce((s, v) => s + (v.vacanciesCount || 0), 0)} vagas`
      );
    } catch (err: any) {
      soundManager.playError();
      toastError('Validação do Concurso', formatRecruitmentErrorMessage(err, 'Verifique os dados do concurso.'));
    }
  };

  const handleCopyPublicLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(publicJobsUrl);
      setCopiedLink(true);
      soundManager.playClick();
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const openNewVacancyModal = () => {
    if (!canManageVacancies) {
      toastError('Sem permissão', 'Apenas Direção ou Secretaria vinculada a esta instituição pode criar vagas.');
      return;
    }
    const defaultDeadline = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
    setEditingVacancy(null);
    setModalError(null);
    setFormTitle('');
    setFormDepartment('');
    setFormLocation(activeInstitution.city || 'Nacala');
    setFormContractType('Tempo Inteiro');
    setFormSalaryRange('');
    setFormVacanciesCount(1);
    setFormDeadline(defaultDeadline);
    setFormDescription('');
    setFormRequirementsText('');
    setFormQualifications('');
    setFormExperienceRequired('');
    setFormRequiredAttachmentsText('Currículo (CV), Certificado de Habilitações');
    setFormStatus('publicada');
    setVacancyModalOpen(true);
  };

  const openEditVacancyModal = (vacancy: JobVacancy) => {
    if (!canManageVacancies) {
      toastError('Sem permissão', 'Apenas Direção ou Secretaria vinculada a esta instituição pode editar vagas.');
      return;
    }
    setEditingVacancy(vacancy);
    setModalError(null);
    setFormTitle(vacancy.title);
    setFormDepartment(vacancy.department || '');
    setFormLocation(vacancy.location);
    setFormContractType(vacancy.contractType);
    setFormSalaryRange(vacancy.salaryRange || '');
    setFormVacanciesCount(vacancy.vacanciesCount || 1);
    setFormDeadline(vacancy.deadline);
    setFormDescription(vacancy.description);
    setFormRequirementsText((vacancy.requirements || []).join('\n'));
    setFormQualifications(vacancy.qualifications || '');
    setFormExperienceRequired(vacancy.experienceRequired || '');
    setFormRequiredAttachmentsText((vacancy.requiredAttachments || ['Currículo (CV)']).join(', '));
    setFormStatus(vacancy.status);
    setVacancyModalOpen(true);
  };

  const handleSaveVacancy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInstitution?.id) return;

    const parsedCount = Math.max(1, Math.floor(Number(formVacanciesCount) || 1));
    const input: JobVacancyFormInput = {
      title: formTitle,
      department: formDepartment,
      location: formLocation,
      contractType: formContractType,
      salaryRange: formSalaryRange,
      vacanciesCount: parsedCount,
      deadline: formDeadline,
      description: formDescription,
      requirements: formRequirementsText.split('\n').map((l) => l.trim()).filter(Boolean),
      qualifications: formQualifications,
      experienceRequired: formExperienceRequired,
      requiredAttachments: formRequiredAttachmentsText.split(',').map((s) => s.trim()).filter(Boolean),
      status: formStatus
    };

    const validation = validateJobVacancyInput(activeInstitution.id, input);
    if (!validation.valid) {
      const errMsg = validation.error || 'Verifique os campos obrigatórios antes de guardar.';
      setModalError(errMsg);
      soundManager.playError();
      toastError('Dados da vaga incompletos', errMsg);
      return;
    }

    setModalError(null);
    setIsSavingVacancy(true);
    try {
      const saved = await createOrUpdateJobVacancy(activeInstitution, input, actor, editingVacancy);
      setVacancies((prev) => {
        const exists = prev.some((v) => v.id === saved.id);
        return exists ? prev.map((v) => (v.id === saved.id ? saved : v)) : [saved, ...prev];
      });
      setVacancyModalOpen(false);
      soundManager.playSuccess();
      toastSuccess(editingVacancy ? 'Vaga actualizada' : 'Vaga registada', `${saved.title} (${saved.status})`);
      addNotification({
        title: editingVacancy ? 'Vaga Actualizada' : 'Nova Vaga Registada',
        message: `${saved.title} em ${activeInstitution.name}`,
        type: 'system'
      });
    } catch (err: any) {
      const errMsg = formatRecruitmentErrorMessage(err, 'Verifique os campos obrigatórios e tente novamente.');
      setModalError(errMsg);
      soundManager.playError();
      toastError('Erro ao gravar vaga', errMsg);
    } finally {
      setIsSavingVacancy(false);
    }
  };

  const handleToggleVacancyStatus = async (vacancy: JobVacancy, nextStatus: JobVacancyStatus) => {
    if (!activeInstitution?.id) return;
    try {
      await changeJobVacancyStatus(activeInstitution.id, vacancy.id, nextStatus, actor);
      setVacancies((prev) =>
        prev.map((v) => (v.id === vacancy.id ? { ...v, status: nextStatus, updatedAt: new Date().toISOString() } : v))
      );
      soundManager.playClick();
      toastSuccess('Estado da vaga alterado', `${vacancy.title} agora está "${nextStatus}".`);
    } catch (err: any) {
      toastError('Erro ao alterar estado', formatRecruitmentErrorMessage(err, 'Tente novamente.'));
    }
  };

  const handleSaveRubric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInstitution?.id) return;
    try {
      const saved = saveInstitutionEvaluationRubric(activeInstitution.id, rubric, actor);
      setRubric(saved);
      soundManager.playSuccess();
      toastSuccess('Grelha de avaliação guardada', 'Critérios e ponderações actualizados localmente.');
    } catch (err: any) {
      soundManager.playError();
      toastError('Erro na grelha', formatRecruitmentErrorMessage(err, 'Verifique se a soma dos pesos é 100%.'));
    }
  };

  const handleExportCsv = () => {
    const csv = exportApplicationsToCsv(filteredApplications);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Candidaturas-${jobsPortalSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    soundManager.playClick();
  };

  const applicationsCountByVacancy = useMemo(() => {
    const map: Record<string, number> = {};
    applications.forEach((a) => {
      map[a.vacancyId] = (map[a.vacancyId] || 0) + 1;
    });
    return map;
  }, [applications]);

  const filteredVacancies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vacancies.filter((v) => {
      const matchSearch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        (v.department || '').toLowerCase().includes(q) ||
        (v.categoryGroup || '').toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'todos' || v.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [vacancies, searchTerm, statusFilter]);

  const filteredApplications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const minScore = minScoreFilter.trim() !== '' ? Number(minScoreFilter) : null;
    return applications.filter((a) => {
      const matchVac = vacancyFilterId === 'todas' || a.vacancyId === vacancyFilterId;
      const matchStatus = statusFilter === 'todos' || a.status === statusFilter;
      const matchDoc =
        docCompletenessFilter === 'todos' ||
        (docCompletenessFilter === 'completas' && a.documentsComplete !== false) ||
        (docCompletenessFilter === 'incompletas' && a.documentsComplete === false);
      const subDate = (a.submittedAt || '').slice(0, 10);
      const matchDateFrom = !dateFromFilter || (subDate && subDate >= dateFromFilter);
      const matchDateTo = !dateToFilter || (subDate && subDate <= dateToFilter);
      const matchScore =
        minScore === null ||
        Number.isNaN(minScore) ||
        (a.evaluation?.weightedScore20 ?? -1) >= minScore;
      const matchSearch =
        !q ||
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.biNumber || '').toLowerCase().includes(q) ||
        (a.nuitNumber || '').toLowerCase().includes(q) ||
        (a.phone || '').toLowerCase().includes(q) ||
        a.applicationCode.toLowerCase().includes(q) ||
        a.vacancyTitle.toLowerCase().includes(q);
      return matchVac && matchStatus && matchDoc && matchDateFrom && matchDateTo && matchScore && matchSearch;
    });
  }, [applications, vacancyFilterId, statusFilter, docCompletenessFilter, dateFromFilter, dateToFilter, minScoreFilter, searchTerm]);

  const interviewQueue = useMemo(
    () =>
      applications.filter(
        (a) =>
          Boolean(a.interviewSchedule?.scheduledDate) ||
          ['AGUARDANDO ENTREVISTA', 'CONVOCADO PARA ENTREVISTA', 'ENTREVISTA'].includes(a.status)
      ),
    [applications]
  );

  const stats = useMemo(
    () => ({
      totalVacancies: vacancies.length,
      totalOpenSlots: vacancies.reduce((s, v) => s + (v.vacanciesCount || 1), 0),
      publishedVacancies: vacancies.filter((v) => v.status === 'publicada').length,
      totalApplications: applications.length,
      incompleteDocs: applications.filter((a) => a.documentsComplete === false || a.status === 'DOCUMENTAÇÃO INCOMPLETA').length,
      interviewsCount: interviewQueue.length,
      approvedApplications: applications.filter((a) => ['APROVADO', 'APROVADA'].includes(a.status)).length
    }),
    [vacancies, applications, interviewQueue]
  );

  if (!isRouteRoleAuthorized) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold">Acesso Restrito à Gestão de Vagas</h2>
        <p className="text-xs text-slate-400">
          Apenas utilizadores autenticados com perfil autorizado (Super Admin, Administração/Direcção/CEO ou Secretaria) podem aceder à gestão privada de recrutamento.
        </p>
      </div>
    );
  }

  if (!activeInstitution?.id) {
    return (
      <div className="p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Seleccione uma Instituição</h2>
        <p className="text-xs text-slate-400 mt-1">
          A gestão de vagas e recrutamento é isolada por instituição.
        </p>
      </div>
    );
  }

  const hasColegioAvailableInPool = allInstitutions.some((i) => i.id === COLEGIO_CEU_AZUL_INSTITUTION_ID);
  const concursoOpenCheck = isConcursoOpenForApplications(concursoNotice);
  const totalRubricWeight = rubric.criteria.reduce((s, c) => s + Number(c.weightPercent || 0), 0);

  return (
    <div className="p-3 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto space-y-6 min-w-0">
      {/* Header */}
      <div
        className={`p-4 sm:p-6 rounded-2xl border flex flex-col xl:flex-row xl:items-center justify-between gap-4 min-w-0 ${
          isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/90 border-slate-800'
        }`}
      >
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-3 min-w-0">
            <InstitutionLogoBadge institution={activeInstitution} size="md" rounded="xl" className="shrink-0" />
            <div className="min-w-0 flex-1">
              <span className={`text-xs font-semibold block ${isLight ? 'text-blue-700' : 'text-sky-400'}`}>
                Recrutamento &amp; Concursos Institucionais
              </span>
              <h1 className={`text-lg sm:text-2xl font-bold tracking-tight break-words ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Vagas de Emprego, Triagem &amp; Entrevistas
              </h1>
            </div>
          </div>
          <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Instituição activa: <strong className={isLight ? 'text-slate-900' : 'text-white'}>{activeInstitution.name}</strong> · Isolamento multi-instituição activo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isColegioCeuAzul && hasColegioAvailableInPool && (actor.isSuperAdmin || isVerifiedCeuAzulDir) && (
            <button
              type="button"
              onClick={() => {
                const target = allInstitutions.find((i) => i.id === COLEGIO_CEU_AZUL_INSTITUTION_ID);
                if (target) setActiveInstitution(target);
              }}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'bg-sky-50 border-sky-300 text-sky-800 hover:bg-sky-100'
                  : 'bg-sky-500/15 border-sky-500/30 text-sky-300 hover:bg-sky-500/25'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Gerir Concurso Colégio Céu Azul</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadRecruitmentData()}
            disabled={isLoading}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap ${
              isLight
                ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sincronizar</span>
          </button>

          <div
            className={`inline-flex items-center rounded-xl border overflow-hidden ${
              isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-950/40 border-emerald-800/70'
            }`}
          >
            <a
              href={`/i/${jobsPortalSlug}/vagas`}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-3.5 py-2.5 text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                isLight ? 'text-emerald-700 hover:bg-emerald-100' : 'text-emerald-300 hover:bg-emerald-900/40'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Portal (/i/{jobsPortalSlug}/vagas)</span>
            </a>
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className={`px-2.5 py-2.5 border-l text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                isLight
                  ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'border-emerald-800/70 text-emerald-300 hover:bg-emerald-900/40'
              }`}
              title={`Copiar link: ${publicJobsUrl}`}
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <a
            href={getPublicRegistrationUrl(activeInstitution)}
            target="_blank"
            rel="noopener noreferrer"
            className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              isLight
                ? 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
                : 'bg-sky-950/40 border-sky-800/70 text-sky-300 hover:bg-sky-900/40'
            }`}
            title={`Abrir Portal de Inscrições de ${activeInstitution.name}`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Inscrições</span>
          </a>

          <a
            href={getPublicPaymentPortalUrl(activeInstitution)}
            target="_blank"
            rel="noopener noreferrer"
            className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              isLight
                ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                : 'bg-amber-950/40 border-amber-800/70 text-amber-300 hover:bg-amber-900/40'
            }`}
            title={`Abrir Portal de Pagamentos de ${activeInstitution.name}`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Pagamentos</span>
          </a>

          {canManageVacancies && (
            <div className="flex flex-wrap items-center gap-2">
              {activeInstitution.id === 'inst-1' && (
                <button
                  type="button"
                  disabled={isSeedingVacancies}
                  onClick={async () => {
                    if (isSeedingVacancies || !firebaseUser?.uid) return;
                    setIsSeedingVacancies(true);
                    try {
                      const res = await seedMoztechwaveCoursesAndVacancies(actor, {
                        force: true,
                        currentInstitution: activeInstitution
                      });
                      const updatedList = await listInstitutionJobVacancies(activeInstitution.id);
                      setVacancies(updatedList);
                      setActiveInstitution(res.institution);
                      if (res.vacanciesSeeded > 0) {
                        toastSuccess(
                          'Vagas de Teste Publicadas',
                          `${res.vacanciesSeeded} vaga(s) publicadas em /i/moztechwave/vagas.`
                        );
                        soundManager.playSuccess();
                      } else {
                        toastError('Sem Vagas Publicadas', res.warnings[0] || 'Verifique as permissões.');
                      }
                    } catch (err: any) {
                      toastError('Erro ao Publicar Vagas', formatRecruitmentErrorMessage(err, 'Falha ao publicar vagas.'));
                    } finally {
                      setIsSeedingVacancies(false);
                    }
                  }}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-60 whitespace-nowrap ${
                    isLight
                      ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  {isSeedingVacancies ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{isSeedingVacancies ? 'A publicar...' : 'Publicar Vagas de Teste (Moztechwave)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={openNewVacancyModal}
                className="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Vaga</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Painel Especial do Concurso de Ingresso – Colégio Céu Azul (Modo Local Autorizado) */}
      {isColegioCeuAzul && (
        <section
          className={`p-5 rounded-2xl border space-y-4 ${
            isLight ? 'bg-sky-50/70 border-sky-200' : 'bg-sky-950/30 border-sky-500/30'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Ambiente Local Autorizado (Sem Escrita Remota)
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                    VACANCY_STATUS_BADGES[concursoStatus]
                  }`}
                >
                  Estado do Concurso: {concursoStatus}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold">{concursoNotice.title}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Departamento: <strong>{concursoNotice.responsibleDepartment}</strong> · Local: <strong>{concursoNotice.location}</strong> · Soma Validada:{' '}
                <strong className="tabular-nums">
                  {baseCatalogValidation.total}/{CONCURSO_EXPECTED_TOTAL_VACANCIES} vagas
                </strong>{' '}
                (20 funções)
                {concursoNotice.dispatchDate ? ` · Despacho: ${concursoNotice.dispatchDate.split('-').reverse().join('/')}` : ''}
                {concursoNotice.contactPhone ? ` · Tel: ${concursoNotice.contactPhone}` : ''}
              </p>
              {concursoNotice.secretariaAddress && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Entrega presencial: {concursoNotice.secretariaAddress}
                  {concursoNotice.coordinatorName ? ` · ${concursoNotice.coordinatorRole || 'Coordenação'}: ${concursoNotice.coordinatorName}` : ''}
                </p>
              )}
            </div>

            <div
              className={`px-3.5 py-2 rounded-xl border text-xs ${
                concursoOpenCheck.open
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : isLight
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
              }`}
            >
              {concursoOpenCheck.open
                ? `Aberto ao público até ${concursoNotice.deadline}`
                : concursoOpenCheck.reason}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
            <div>
              <label className="block font-semibold mb-1">Data Efectiva de Publicação *</label>
              <input
                type="date"
                value={concursoPubDate}
                onChange={(e) => setConcursoPubDate(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border ${
                  isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Encerramento Automático (+20 dias)</label>
              <div
                className={`px-3 py-2 rounded-xl border font-mono tabular-nums ${
                  isLight ? 'bg-white border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                }`}
              >
                {computedConcursoDeadline || 'Defina a data de publicação'}
              </div>
            </div>

            <label
              className={`px-3 py-2 rounded-xl border flex items-center gap-2 cursor-pointer ${
                isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={concursoValidated}
                onChange={(e) => setConcursoValidated(e.target.checked)}
              />
              <span className="font-semibold">Validado pela Instituição</span>
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSaveColegioConcurso('rascunho')}
                className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer whitespace-nowrap ${
                  isLight ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                Guardar Rascunho
              </button>
              <button
                type="button"
                onClick={() => handleSaveColegioConcurso('publicada')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer whitespace-nowrap"
              >
                Publicar Concurso (40 Vagas)
              </button>
              {concursoStatus === 'publicada' && (
                <button
                  type="button"
                  onClick={() => handleSaveColegioConcurso('suspensa')}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer whitespace-nowrap"
                >
                  Suspender
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'}`}>
          <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Vagas / Posições</span>
          <div className="text-2xl font-bold tabular-nums mt-1">{stats.totalOpenSlots}</div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
            {stats.publishedVacancies}/{stats.totalVacancies} funções publicadas
          </span>
        </div>
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'}`}>
          <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Candidaturas</span>
          <div className="text-2xl font-bold tabular-nums mt-1">{stats.totalApplications}</div>
          <span className="text-[11px] text-blue-700 dark:text-sky-400 font-semibold">Recebidas na instituição</span>
        </div>
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'}`}>
          <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Docs Incompletos</span>
          <div className="text-2xl font-bold tabular-nums mt-1">{stats.incompleteDocs}</div>
          <span className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">Requerem regularização</span>
        </div>
        <div className={`p-4 rounded-2xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'}`}>
          <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Entrevistas</span>
          <div className="text-2xl font-bold tabular-nums mt-1">{stats.interviewsCount}</div>
          <span className="text-[11px] text-purple-700 dark:text-purple-400 font-semibold">Agendadas / Convocados</span>
        </div>
        <div className={`p-4 rounded-2xl border col-span-2 lg:col-span-1 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'}`}>
          <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Aprovados</span>
          <div className="text-2xl font-bold tabular-nums mt-1">{stats.approvedApplications}</div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">Homologação humana</span>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div
        className={`p-4 rounded-2xl border space-y-3 ${
          isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'vacancies', label: `Concurso & Vagas (${vacancies.length})`, icon: Briefcase },
            { id: 'applications', label: `Candidaturas (${applications.length})`, icon: Users },
            { id: 'interviews', label: `Entrevistas (${interviewQueue.length})`, icon: Calendar },
            { id: 'rubric', label: 'Grelha de Avaliação', icon: Award },
            { id: 'reports', label: 'Relatórios & Exportação', icon: BarChart3 }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as typeof activeTab);
                  setStatusFilter('todos');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-blue-700 text-white shadow-sm'
                    : isLight
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(activeTab === 'vacancies' || activeTab === 'applications') && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="lg:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={activeTab === 'vacancies' ? 'Pesquisar função, corpo...' : 'Nome, código, BI, NUIT, telefone...'}
                className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                }`}
              />
            </div>

            {activeTab === 'applications' && (
              <select
                value={vacancyFilterId}
                onChange={(e) => setVacancyFilterId(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                }`}
              >
                <option value="todas">Todas as Vagas</option>
                {vacancies.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
              }`}
            >
              <option value="todos">Todos os Estados</option>
              {activeTab === 'vacancies' ? (
                <>
                  <option value="publicada">Publicada</option>
                  <option value="rascunho">Rascunho</option>
                  <option value="suspensa">Suspensa</option>
                  <option value="encerrada">Encerrada</option>
                </>
              ) : (
                JOB_APPLICATION_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))
              )}
            </select>

            {activeTab === 'applications' && (
              <>
                <select
                  value={docCompletenessFilter}
                  onChange={(e) => setDocCompletenessFilter(e.target.value as any)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                >
                  <option value="todos">Docs: Todos</option>
                  <option value="completas">Docs Completos (5/5)</option>
                  <option value="incompletas">Docs Incompletos</option>
                </select>
                <div className="flex flex-wrap sm:flex-nowrap gap-1.5 min-w-0 sm:col-span-2 lg:col-span-1">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={minScoreFilter}
                    onChange={(e) => setMinScoreFilter(e.target.value)}
                    placeholder="Nota >="
                    className={`min-w-0 flex-1 px-2.5 py-2 rounded-xl border text-xs tabular-nums ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  />
                  <input
                    type="date"
                    value={dateFromFilter}
                    onChange={(e) => setDateFromFilter(e.target.value)}
                    title="Data inicial de submissão"
                    className={`min-w-0 flex-1 px-2 py-2 rounded-xl border text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  />
                  <input
                    type="date"
                    value={dateToFilter}
                    onChange={(e) => setDateToFilter(e.target.value)}
                    title="Data final de submissão"
                    className={`min-w-0 flex-1 px-2 py-2 rounded-xl border text-xs ${
                      isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="p-12 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 dark:text-sky-400 mx-auto mb-2" />
          <p className="text-xs text-slate-500 dark:text-slate-400">A carregar dados de recrutamento...</p>
        </div>
      ) : activeTab === 'vacancies' && loadError ? (
        <div className={`p-6 rounded-2xl border text-center space-y-3 ${isLight ? 'border-rose-200 bg-rose-50' : 'border-rose-500/40 bg-rose-500/10'}`}>
          <AlertTriangle className="w-9 h-9 text-rose-500 mx-auto" />
          <h3 className={`text-base font-bold ${isLight ? 'text-rose-900' : 'text-rose-200'}`}>Falha ao carregar vagas desta instituição</h3>
          <p className={`text-xs max-w-xl mx-auto font-mono break-words ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>{loadError}</p>
          <button
            type="button"
            onClick={() => void loadRecruitmentData()}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tentar Novamente
          </button>
        </div>
      ) : activeTab === 'vacancies' ? (
        filteredVacancies.length === 0 ? (
          <div className={`p-12 rounded-2xl border text-center space-y-3 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/60 border-slate-800'}`}>
            <Briefcase className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold">Nenhuma vaga registada</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {isColegioCeuAzul
                ? 'Configure a data efectiva de publicação acima e clique em "Guardar Rascunho" ou "Publicar Concurso (40 Vagas)" para registar as 20 funções oficiais.'
                : 'Crie a primeira vaga de recrutamento da sua instituição.'}
            </p>
            {canManageVacancies && !isColegioCeuAzul && (
              <button
                type="button"
                onClick={openNewVacancyModal}
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Criar Primeira Vaga
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredVacancies.map((vacancy) => {
              const candCount = applicationsCountByVacancy[vacancy.id] ?? vacancy.applicationsCount ?? 0;
              return (
                <div
                  key={vacancy.id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                    isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase border ${VACANCY_STATUS_BADGES[vacancy.status]}`}>
                            {vacancy.status}
                          </span>
                          {vacancy.categoryGroup && (
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {vacancy.categoryGroup}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold mt-2">{vacancy.title}</h3>
                        {vacancy.department && (
                          <p className="text-xs text-blue-700 dark:text-sky-400 font-semibold">{vacancy.department}</p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-mono px-2 py-1 rounded-lg border shrink-0 tabular-nums ${
                          isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {vacancy.vacanciesCount ?? 1} vaga{(vacancy.vacanciesCount ?? 1) > 1 ? 's' : ''}
                      </span>
                    </div>

                    <p className={`text-xs line-clamp-2 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {vacancy.description}
                    </p>

                    <div className={`flex flex-wrap gap-3 text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                        {vacancy.location}
                      </span>
                      <span className="flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        {vacancy.contractType}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Prazo: {vacancy.deadline || 'Por definir'}
                      </span>
                    </div>
                  </div>

                  <div className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800/60'}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setVacancyFilterId(vacancy.id);
                        setActiveTab('applications');
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        isLight
                          ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                          : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/30'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Candidatos ({candCount})
                    </button>

                    {canManageVacancies && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditVacancyModal(vacancy)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                            isLight
                              ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                              : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>

                        {vacancy.status !== 'publicada' && (
                          <button
                            type="button"
                            onClick={() => handleToggleVacancyStatus(vacancy, 'publicada')}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              isLight
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            <Send className="w-3.5 h-3.5" />
                            Publicar
                          </button>
                        )}
                        {vacancy.status === 'publicada' && (
                          <button
                            type="button"
                            onClick={() => handleToggleVacancyStatus(vacancy, 'suspensa')}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              isLight
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-amber-600/15 hover:bg-amber-600/25 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            Suspender
                          </button>
                        )}
                        {vacancy.status !== 'encerrada' && (
                          <button
                            type="button"
                            onClick={() => handleToggleVacancyStatus(vacancy, 'encerrada')}
                            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                              isLight
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                                : 'bg-rose-600/15 hover:bg-rose-600/25 text-rose-300 border-rose-500/30'
                            }`}
                          >
                            <Archive className="w-3.5 h-3.5" />
                            Encerrar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : activeTab === 'applications' ? (
        !canReviewApplications ? (
          <div className={`p-8 rounded-2xl border text-center space-y-2 ${isLight ? 'border-amber-200 bg-amber-50' : 'border-amber-500/30 bg-amber-500/10'}`}>
            <Lock className="w-8 h-8 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold">Sem permissão para rever candidaturas</h3>
          </div>
        ) : applicationsLoadError ? (
          <div className={`p-6 rounded-2xl border text-center space-y-3 ${isLight ? 'border-rose-200 bg-rose-50' : 'border-rose-500/40 bg-rose-500/10'}`}>
            <AlertTriangle className="w-9 h-9 text-rose-500 mx-auto" />
            <h3 className="text-base font-bold">Falha ao carregar candidaturas</h3>
            <p className="text-xs font-mono break-words">{applicationsLoadError}</p>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className={`p-12 rounded-2xl border text-center space-y-2 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/60 border-slate-800'}`}>
            <Users className="w-10 h-10 text-slate-500 mx-auto" />
            <h3 className="text-base font-bold">Sem candidaturas encontradas</h3>
            <p className="text-xs text-slate-400">
              Partilhe o link público <span className="font-mono text-sky-400">{publicJobsUrl}</span> para receber candidaturas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredApplications.map((app) => (
              <div
                key={app.id}
                className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">{app.applicationCode}</span>
                    <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${APPLICATION_STATUS_BADGES[app.status] || APPLICATION_STATUS_BADGES.RECEBIDA}`}>
                      {app.status}
                    </span>
                    {app.evaluation && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        {app.evaluation.weightedScore20}/20
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(app.submittedAt).toLocaleDateString('pt-MZ')}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm sm:text-base">{app.fullName}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Vaga: <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>{app.vacancyTitle}</strong> · {app.academicLevel}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>BI: {app.biNumber || '-'}</span>
                    <span>•</span>
                    <span>{app.whatsapp || app.phone}</span>
                    <span>•</span>
                    <span className={app.documentsComplete === false ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-emerald-600 dark:text-emerald-400 font-semibold'}>
                      {app.attachments?.length || 0} documento(s) {app.documentsComplete === false ? '(Incompleto)' : ''}
                    </span>
                    {app.questionnaireAnswers && (
                      <>
                        <span>•</span>
                        <span>{app.questionnaireAnswers.length} respostas</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedApplication(app)}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Analisar, Avaliar &amp; WhatsApp
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'interviews' ? (
        <div className={`p-5 rounded-2xl border space-y-4 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">Agenda de Entrevistas &amp; Candidatos Convocados</h3>
              <p className="text-xs text-slate-500">Entrevistas agendadas e envio manual de convocatória via WhatsApp.</p>
            </div>
          </div>

          {interviewQueue.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhuma entrevista agendada ainda. Abra uma candidatura na aba "Candidaturas" para agendar e convocar via WhatsApp.
            </div>
          ) : (
            <div className="space-y-3">
              {interviewQueue.map((app) => {
                const msg = buildWhatsAppInterviewMessage({
                  candidateName: app.fullName,
                  vacancyTitle: app.vacancyTitle,
                  date: app.interviewSchedule?.scheduledDate || '[DATA]',
                  time: app.interviewSchedule?.scheduledTime || '09:00',
                  location: app.interviewSchedule?.location || 'Colégio Céu Azul — Nacala'
                });
                const wa = buildWhatsAppCandidateUrl(app.whatsapp || app.phone, msg);
                return (
                  <div
                    key={app.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{app.applicationCode}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${APPLICATION_STATUS_BADGES[app.status]}`}>
                          {app.status}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm">{app.fullName} — {app.vacancyTitle}</h4>
                      <p className="text-slate-500">
                        {app.interviewSchedule
                          ? `${app.interviewSchedule.scheduledDate} às ${app.interviewSchedule.scheduledTime} · ${app.interviewSchedule.location} (${app.interviewSchedule.mode})`
                          : 'Data e hora por definir no dossier do candidato'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {wa && (
                        <a
                          href={wa.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          CONTACTAR PELO WHATSAPP
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedApplication(app)}
                        className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Gerir Entrevista
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'rubric' ? (
        <form
          onSubmit={handleSaveRubric}
          className={`p-5 rounded-2xl border space-y-4 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Grelha Configurável de Avaliação de Candidatos</h3>
              <p className="text-xs text-slate-500">
                Os pesos dos critérios devem somar exactamente 100%. As pontuações apoiam a decisão humana final da banca.
              </p>
            </div>
            <span
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold tabular-nums ${
                Math.round(totalRubricWeight) === 100
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-600'
              }`}
            >
              Soma dos Pesos: {totalRubricWeight}%
            </span>
          </div>

          <div className="space-y-3">
            {rubric.criteria.map((crit, idx) => (
              <div
                key={crit.id}
                className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="sm:col-span-5">
                  <label className="block font-semibold mb-1">Critério {idx + 1}</label>
                  <input
                    type="text"
                    value={crit.name}
                    onChange={(e) =>
                      setRubric((prev) => ({
                        ...prev,
                        criteria: prev.criteria.map((c) => (c.id === crit.id ? { ...c, name: e.target.value } : c))
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block font-semibold mb-1">Descrição</label>
                  <input
                    type="text"
                    value={crit.description}
                    onChange={(e) =>
                      setRubric((prev) => ({
                        ...prev,
                        criteria: prev.criteria.map((c) => (c.id === crit.id ? { ...c, description: e.target.value } : c))
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold mb-1">Peso (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={crit.weightPercent}
                    onChange={(e) =>
                      setRubric((prev) => ({
                        ...prev,
                        criteria: prev.criteria.map((c) =>
                          c.id === crit.id ? { ...c, weightPercent: Number(e.target.value) || 0 } : c
                        )
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border tabular-nums font-bold ${isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'}`}
                  />
                </div>
              </div>
            ))}
          </div>

          {canManageVacancies && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Guardar Grelha de Avaliação
              </button>
            </div>
          )}
        </form>
      ) : (
        /* Reports & Export Tab */
        <div className={`p-5 rounded-2xl border space-y-5 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Relatórios &amp; Exportação do Recrutamento</h3>
              <p className="text-xs text-slate-500">
                Exporte a pauta de candidatos filtrados em CSV ou imprima o relatório oficial para homologação.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV ({filteredApplications.length})
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className={`px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / PDF
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className={`border-b ${isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-400'}`}>
                  <th className="py-2.5 pr-3">Código</th>
                  <th className="py-2.5 pr-3">Candidato</th>
                  <th className="py-2.5 pr-3">Função / Vaga</th>
                  <th className="py-2.5 pr-3">Docs</th>
                  <th className="py-2.5 pr-3">Nota Grelha</th>
                  <th className="py-2.5 pr-3">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((app) => (
                  <tr key={app.id} className={`border-b ${isLight ? 'border-slate-100' : 'border-slate-800/60'}`}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-sky-600 dark:text-sky-400">{app.applicationCode}</td>
                    <td className="py-2.5 pr-3 font-semibold">{app.fullName}</td>
                    <td className="py-2.5 pr-3">{app.vacancyTitle}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{app.attachments?.length || 0}</td>
                    <td className="py-2.5 pr-3 tabular-nums font-bold">{app.evaluation ? `${app.evaluation.weightedScore20}/20` : '-'}</td>
                    <td className="py-2.5 pr-3 font-semibold">{app.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Vaga */}
      {vacancyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div
            className={`w-full max-w-2xl rounded-2xl border shadow-2xl max-h-[90vh] flex flex-col overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            <div className={`p-5 border-b flex items-center justify-between ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <h3 className="text-base font-bold">{editingVacancy ? 'Editar Vaga de Emprego' : 'Nova Vaga de Emprego'}</h3>
              </div>
              <button
                type="button"
                onClick={() => setVacancyModalOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVacancy} noValidate className="p-5 overflow-y-auto space-y-4 text-xs">
              {modalError && (
                <div className={`p-3 rounded-xl border font-semibold flex items-start gap-2 ${isLight ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'}`}>
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Título da Vaga *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => { setFormTitle(e.target.value); setModalError(null); }}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Departamento / Área</label>
                  <input
                    type="text"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Local de Trabalho *</label>
                  <input
                    type="text"
                    required
                    value={formLocation}
                    onChange={(e) => { setFormLocation(e.target.value); setModalError(null); }}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tipo de Contrato *</label>
                  <select
                    value={formContractType}
                    onChange={(e) => setFormContractType(e.target.value as JobContractType)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  >
                    {CONTRACT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Prazo de Candidatura *</label>
                  <input
                    type="date"
                    required
                    value={formDeadline}
                    onChange={(e) => { setFormDeadline(e.target.value); setModalError(null); }}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Nº de Vagas *</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={formVacanciesCount}
                    onChange={(e) => setFormVacanciesCount(Math.max(1, Number(e.target.value) || 1))}
                    className={`w-full px-3 py-2 rounded-xl border tabular-nums ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Faixa Salarial / Honorários</label>
                  <input
                    type="text"
                    value={formSalaryRange}
                    onChange={(e) => setFormSalaryRange(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Estado de Publicação *</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as JobVacancyStatus)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  >
                    <option value="publicada">Publicada (Visível ao público)</option>
                    <option value="rascunho">Rascunho (Apenas interno)</option>
                    <option value="suspensa">Suspensa</option>
                    <option value="encerrada">Encerrada</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Descrição da Função e Responsabilidades *</label>
                <textarea
                  rows={3}
                  required
                  value={formDescription}
                  onChange={(e) => { setFormDescription(e.target.value); setModalError(null); }}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Requisitos (um por linha)</label>
                <textarea
                  rows={3}
                  value={formRequirementsText}
                  onChange={(e) => setFormRequirementsText(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Habilitações Exigidas</label>
                  <input
                    type="text"
                    value={formQualifications}
                    onChange={(e) => setFormQualifications(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Experiência Mínima</label>
                  <input
                    type="text"
                    value={formExperienceRequired}
                    onChange={(e) => setFormExperienceRequired(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Documentos Exigidos (separados por vírgula)</label>
                <input
                  type="text"
                  value={formRequiredAttachmentsText}
                  onChange={(e) => setFormRequiredAttachmentsText(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'}`}
                />
              </div>

              <div className={`pt-3 border-t flex justify-end gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
                <button
                  type="button"
                  onClick={() => setVacancyModalOpen(false)}
                  className={`px-4 py-2 rounded-xl font-semibold cursor-pointer ${
                    isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingVacancy}
                  className="px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingVacancy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingVacancy ? 'Guardar Alterações' : 'Publicar / Guardar Vaga'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Completo de Análise, Grelha, Entrevista, WhatsApp e Auditoria */}
      {selectedApplication && (
        <CandidateEvaluationModal
          institutionId={activeInstitution.id}
          application={selectedApplication}
          rubric={rubric}
          actor={actor}
          canReviewApplications={canReviewApplications}
          isLight={isLight}
          statusBadgeClass={APPLICATION_STATUS_BADGES}
          onClose={() => setSelectedApplication(null)}
          onUpdated={(updated) => {
            setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setSelectedApplication(updated);
          }}
        />
      )}
    </div>
  );
};
