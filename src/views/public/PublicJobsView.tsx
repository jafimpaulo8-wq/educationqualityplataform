import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  Search,
  MapPin,
  Clock,
  Building2,
  FileText,
  Upload,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  KeyRound,
  AlertTriangle,
  Loader2,
  X,
  GraduationCap,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';
import {
  Institution,
  JobApplication,
  JobApplicationAttachment,
  JobApplicationStatus,
  JobApplicationTracking,
  JobContractType,
  JobVacancy,
  PublicInstitution
} from '../../types';
import {
  buildPublicInstitutionFromModel,
  extractSlugFromLocation,
  normalizeSlug,
  resolveInstitutionSlug,
  resolvePublicInstitutionBySlug
} from '../../services/publicInstitutionService';
import {
  formatRecruitmentErrorMessage,
  isVacancyWithinDeadline,
  listAllPublishedJobVacancies,
  lookupJobApplicationByToken,
  readFileAsValidatedAttachment,
  submitPublicJobApplication,
  subscribePublishedJobVacancies
} from '../../services/jobRecruitmentService';
import { PORTAL_BACKDROPS } from '../../assets/institutionalMedia';

const STATUS_BADGE: Record<JobApplicationStatus, string> = {
  RECEBIDA: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  'EM ANÁLISE': 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  'PRÉ-SELECCIONADA': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  ENTREVISTA: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  APROVADA: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  REJEITADA: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  RETIRADA: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600'
};

export const PublicJobsView: React.FC = () => {
  const { allInstitutions, firebaseUser, navigate, routeParams, themeMode } = useApp();
  const { success: toastSuccess, error: toastError } = useToast();

  const isLight = themeMode === 'branco';
  const [activeTab, setActiveTab] = useState<'vagas' | 'acompanhar'>('vagas');

  // Detectar slug institucional opcional (/i/<slug>/vagas) sincronizado dinamicamente
  const routeParamSlug = normalizeSlug(String(routeParams?.inst || ''));
  const readBrowserSlug = () =>
    typeof window !== 'undefined'
      ? extractSlugFromLocation(window.location.pathname, window.location.hash, window.location.search)
      : '';
  const [urlSlug, setUrlSlug] = useState<string>(() => readBrowserSlug() || routeParamSlug);

  useEffect(() => {
    const syncSlug = () => {
      setUrlSlug(readBrowserSlug() || routeParamSlug);
    };
    syncSlug();
    window.addEventListener('hashchange', syncSlug);
    window.addEventListener('popstate', syncSlug);
    return () => {
      window.removeEventListener('hashchange', syncSlug);
      window.removeEventListener('popstate', syncSlug);
    };
  }, [routeParamSlug]);

  const [scopedInstitution, setScopedInstitution] = useState<PublicInstitution | null>(null);
  const [slugNotFound, setSlugNotFound] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [vacancies, setVacancies] = useState<JobVacancy[]>([]);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [instFilter, setInstFilter] = useState<string>('todas');
  const [contractFilter, setContractFilter] = useState<string>('todos');

  // Modais de detalhe e candidatura
  const [detailVacancy, setDetailVacancy] = useState<JobVacancy | null>(null);
  const [applyVacancy, setApplyVacancy] = useState<JobVacancy | null>(null);

  // Formulário de Candidatura
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [academicLevel, setAcademicLevel] = useState('');
  const [experienceSummary, setExperienceSummary] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [cvAttachment, setCvAttachment] = useState<JobApplicationAttachment | null>(null);
  const [extraAttachment, setExtraAttachment] = useState<JobApplicationAttachment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    application: JobApplication;
    trackingToken: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Acompanhamento por token
  const [lookupToken, setLookupToken] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [trackingResult, setTrackingResult] = useState<JobApplicationTracking | null>(null);

  const resolveScopedInstitutionForJobs = async (slug: string): Promise<PublicInstitution | null> => {
    const strictResolved = await resolvePublicInstitutionBySlug(slug, allInstitutions);
    if (strictResolved) return strictResolved;

    const canonicalSlugToInstId: Record<string, { id: string; name: string; type: Institution['type'] }> = {
      moztechwave: { id: 'inst-1', name: 'CFTPM Moztechwave', type: 'centro_formacao' },
      cftpm: { id: 'inst-1', name: 'CFTPM Moztechwave', type: 'centro_formacao' },
      'cftpm-moztechwave': { id: 'inst-1', name: 'CFTPM Moztechwave', type: 'centro_formacao' },
      'cftpm-nacala': { id: 'inst-1', name: 'CFTPM Moztechwave', type: 'centro_formacao' },
      'inst-1': { id: 'inst-1', name: 'CFTPM Moztechwave', type: 'centro_formacao' },
      'ceu-azul-nacala': { id: 'ceu-azul-nacala', name: 'Centro Infantil Céu Azul', type: 'centro_infantil' },
      'ceu-azul': { id: 'ceu-azul-nacala', name: 'Centro Infantil Céu Azul', type: 'centro_infantil' },
      'centro-infantil-ceu-azul': { id: 'ceu-azul-nacala', name: 'Centro Infantil Céu Azul', type: 'centro_infantil' }
    };

    const directCandidate = canonicalSlugToInstId[slug];
    if (directCandidate) {
      try {
        const directVacancies = await listAllPublishedJobVacancies(directCandidate.id);
        if (directVacancies.length > 0) {
          const first = directVacancies[0];
          return buildPublicInstitutionFromModel({
            id: directCandidate.id,
            name: first.institutionName || directCandidate.name,
            code: first.institutionSlug || slug,
            type: directCandidate.type,
            phone: '',
            email: '',
            address: '',
            city: first.location || '',
            province: '',
            logoUrl: first.institutionLogoUrl || '',
            slug: normalizeSlug(first.institutionSlug || slug) || slug
          } as Institution);
        }
      } catch {
        // Fallback below
      }
    }

    // Fallback seguro: caso a instituição já tenha vagas publicadas mesmo antes de publicar o portal de cursos
    const allPublished = await listAllPublishedJobVacancies();
    const matchedVac = allPublished.find((v) => {
      const candidates = [
        v.institutionSlug,
        v.institutionId,
        v.institutionName
      ]
        .map((x) => normalizeSlug(String(x || '')))
        .filter(Boolean);
      return candidates.includes(slug);
    });
    if (matchedVac) {
      return buildPublicInstitutionFromModel({
        id: matchedVac.institutionId,
        name: matchedVac.institutionName || slug,
        code: matchedVac.institutionSlug || slug,
        type: 'centro_formacao',
        phone: '',
        email: '',
        address: '',
        city: matchedVac.location || '',
        province: '',
        logoUrl: matchedVac.institutionLogoUrl || '',
        slug: normalizeSlug(matchedVac.institutionSlug || slug) || slug
      } as Institution);
    }

    // Caso o utilizador esteja autenticado na instituição e esta ainda não tenha vagas nem portal de cursos publicado
    if (firebaseUser && Array.isArray(allInstitutions) && allInstitutions.length > 0) {
      const localMatch = allInstitutions.find((inst) => {
        if (!inst?.id) return false;
        const st = String(inst.status || '').trim().toLowerCase();
        if (st === 'suspensa' || st === 'inativa') return false;
        const candidates = [
          inst.slug,
          inst.name,
          inst.code,
          inst.sigla,
          inst.id,
          ...(inst.slugAliases || [])
        ]
          .map((x) => normalizeSlug(String(x || '')))
          .filter(Boolean);
        return candidates.includes(slug);
      });
      if (localMatch) {
        return buildPublicInstitutionFromModel(localMatch);
      }
    }

    return null;
  };

  const loadPublicVacancies = async (cancelledCheck?: () => boolean) => {
    setIsLoading(true);
    setSlugNotFound(false);
    setLoadError(null);

    try {
      if (urlSlug) {
        const resolved = await resolveScopedInstitutionForJobs(urlSlug);
        if (cancelledCheck?.()) return;
        if (!resolved) {
          setScopedInstitution(null);
          setSlugNotFound(true);
          setVacancies([]);
          setIsLoading(false);
          return;
        }
        setScopedInstitution(resolved);
        const list = await listAllPublishedJobVacancies(resolved.institutionId);
        if (!cancelledCheck?.()) {
          setVacancies(list);
          setIsLoading(false);
        }
        return;
      }

      setScopedInstitution(null);
      const list = await listAllPublishedJobVacancies();
      if (!cancelledCheck?.()) {
        setVacancies(list);
        setIsLoading(false);
      }
    } catch (err: any) {
      if (!cancelledCheck?.()) {
        setVacancies([]);
        setLoadError(
          formatRecruitmentErrorMessage(err, 'Não foi possível consultar as vagas publicadas neste momento.')
        );
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    let unsubVacancies: (() => void) | null = null;

    const run = async () => {
      setIsLoading(true);
      setSlugNotFound(false);
      setLoadError(null);

      try {
        if (!urlSlug) {
          setScopedInstitution(null);
          unsubVacancies = subscribePublishedJobVacancies(
            undefined,
            (list) => {
              if (cancelled) return;
              setVacancies(list);
              setLoadError(null);
              setIsLoading(false);
            },
            (err) => {
              if (cancelled) return;
              setLoadError(
                formatRecruitmentErrorMessage(err, 'Não foi possível consultar as vagas publicadas neste momento.')
              );
              setIsLoading(false);
            }
          );
          return;
        }

        const resolved = await resolveScopedInstitutionForJobs(urlSlug);
        if (cancelled) return;
        if (!resolved) {
          setScopedInstitution(null);
          setSlugNotFound(true);
          setVacancies([]);
          setIsLoading(false);
          return;
        }
        setScopedInstitution(resolved);
        unsubVacancies = subscribePublishedJobVacancies(
          resolved.institutionId,
          (list) => {
            if (cancelled) return;
            setVacancies(list);
            setLoadError(null);
            setIsLoading(false);
          },
          (err) => {
            if (cancelled) return;
            setLoadError(
              formatRecruitmentErrorMessage(err, 'Não foi possível consultar as vagas publicadas neste momento.')
            );
            setIsLoading(false);
          }
        );
      } catch (err: any) {
        if (!cancelled) {
          setVacancies([]);
          setLoadError(
            formatRecruitmentErrorMessage(err, 'Não foi possível consultar as vagas publicadas neste momento.')
          );
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
      unsubVacancies?.();
    };
  }, [urlSlug, allInstitutions, firebaseUser]);

  const institutionOptions = useMemo(() => {
    const map = new Map<string, string>();
    (allInstitutions || []).forEach((inst: Institution) => {
      const st = String(inst?.status || '').trim().toLowerCase();
      if (inst?.id && st !== 'suspensa' && st !== 'inativa') {
        map.set(inst.id, inst.name);
      }
    });
    vacancies.forEach(v => {
      if (v.institutionId && !map.has(v.institutionId)) {
        map.set(v.institutionId, v.institutionName || v.institutionId);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allInstitutions, vacancies]);

  const filteredVacancies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vacancies.filter(v => {
      if (!isVacancyWithinDeadline(v)) return false;
      const matchInst = scopedInstitution
        ? v.institutionId === scopedInstitution.institutionId
        : instFilter === 'todas' || v.institutionId === instFilter;
      const matchContract = contractFilter === 'todos' || v.contractType === (contractFilter as JobContractType);
      const matchQuery =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        (v.department || '').toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q) ||
        v.institutionName.toLowerCase().includes(q);
      return matchInst && matchContract && matchQuery;
    });
  }, [vacancies, scopedInstitution, instFilter, contractFilter, searchTerm]);

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>, isPrimary: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await readFileAsValidatedAttachment(file, isPrimary ? 'Currículo (CV)' : 'Documento Adicional');
      if (isPrimary) {
        setCvAttachment(att);
      } else {
        setExtraAttachment(att);
      }
      soundManager.playClick();
    } catch (err: any) {
      soundManager.playError();
      toastError('Ficheiro inválido', err?.message || 'Anexe PDF, DOC ou DOCX com até 450 KB.');
    } finally {
      e.target.value = '';
    }
  };

  const openApplyModal = (vacancy: JobVacancy) => {
    setDetailVacancy(null);
    setApplyVacancy(vacancy);
    setSubmissionResult(null);
    setSubmitError(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setAcademicLevel('');
    setExperienceSummary('');
    setCoverLetter('');
    setCvAttachment(null);
    setExtraAttachment(null);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyVacancy || isSubmitting) return;

    const attachments: JobApplicationAttachment[] = [];
    if (cvAttachment) attachments.push(cvAttachment);
    if (extraAttachment) attachments.push(extraAttachment);

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitPublicJobApplication(applyVacancy, {
        fullName,
        email,
        phone,
        academicLevel,
        experienceSummary,
        coverLetter,
        attachments
      });
      setSubmissionResult(res);
      soundManager.playSuccess();
      toastSuccess('Candidatura submetida!', `Código: ${res.application.applicationCode}`);
    } catch (err: any) {
      const msg = formatRecruitmentErrorMessage(err, 'Verifique os dados e o anexo do currículo.');
      setSubmitError(msg);
      soundManager.playError();
      toastError('Não foi possível submeter', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookupToken = async (e?: React.FormEvent, explicitToken?: string) => {
    e?.preventDefault();
    const token = (explicitToken ?? lookupToken).trim();
    if (!token) return;
    setIsLookingUp(true);
    setLookupAttempted(true);
    try {
      const result = await lookupJobApplicationByToken(token);
      setTrackingResult(result);
      if (result) {
        soundManager.playSuccess();
      } else {
        soundManager.playNotification();
      }
    } finally {
      setIsLookingUp(false);
    }
  };

  if (urlSlug && slugNotFound && !isLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 text-center ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}>
        <div className={`max-w-md w-full rounded-3xl p-8 space-y-4 border shadow-lg ${
          isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className={`text-xl font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>Portal de Vagas Não Encontrado</h2>
          <p className={`text-xs rounded-xl p-3 border ${
            isLight ? 'text-rose-700 bg-rose-50 border-rose-200' : 'text-rose-300 bg-rose-500/10 border-rose-500/20'
          }`}>
            Instituição não encontrada ou endereço inválido para o slug "{urlSlug}".
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate('vagas_publicas')}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              Ver Todas as Vagas
            </button>
            <button
              type="button"
              onClick={() => navigate('public_portal')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              Portal Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-sans ${
      isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
    }`}>
      {/* Header */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md ${
        isLight ? 'bg-white/95 border-slate-200' : 'bg-slate-900/85 border-slate-800'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base truncate">
                {scopedInstitution ? `Carreiras — ${scopedInstitution.name}` : 'Portal de Vagas & Recrutamento SIGAR PRO'}
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                Oportunidades de emprego e estágios profissionais por instituição
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('vagas')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'vagas'
                  ? 'bg-sky-600 text-white'
                  : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Vagas ({vacancies.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('acompanhar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === 'acompanhar'
                  ? 'bg-sky-600 text-white'
                  : isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Acompanhar
            </button>
            {scopedInstitution && (
              <button
                type="button"
                onClick={() =>
                  navigate('inscricao_publica', {
                    inst: resolveInstitutionSlug({
                      id: scopedInstitution.institutionId,
                      slug: scopedInstitution.slug,
                      name: scopedInstitution.name
                    })
                  })
                }
                className="flex px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-bold items-center gap-1 cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Cursos</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('public_portal')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                isLight ? 'border-slate-300 text-slate-700 hover:bg-slate-100' : 'border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal SIGAR</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Institutional Careers Photographic Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white shadow-lg">
          <img
            src={PORTAL_BACKDROPS.careersBanner}
            alt={scopedInstitution ? `Carreiras — ${scopedInstitution.name}` : 'Portal de Carreiras e Recrutamento Institucional'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/80 to-slate-950/55"
          />
          <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-300">
              {scopedInstitution ? scopedInstitution.name : 'Rede de Instituições SIGAR PRO'} · Recrutamento Oficial
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {scopedInstitution
                ? `Oportunidades de Carreira na ${scopedInstitution.name}`
                : 'Portal de Vagas de Emprego e Estágios Profissionais'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Consulte editais abertos para docência, gestão académica, administração e estágios curriculares com acompanhamento transparente por token.
            </p>
          </div>
        </section>

        {activeTab === 'vagas' ? (
          <>
            {/* Search & Filters */}
            <div className={`p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-4 gap-3 ${
              isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-slate-800'
            }`}>
              <div className="md:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Procurar por cargo, área, localização ou escola..."
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              {!scopedInstitution ? (
                <select
                  value={instFilter}
                  onChange={(e) => setInstFilter(e.target.value)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                >
                  <option value="todas">Todas as Instituições</option>
                  {institutionOptions.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.name}</option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('vagas_publicas')}
                  className="px-3 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400 text-xs font-bold cursor-pointer"
                >
                  Ver Todas as Instituições
                </button>
              )}

              <select
                value={contractFilter}
                onChange={(e) => setContractFilter(e.target.value)}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                }`}
              >
                <option value="todos">Todos os Contratos</option>
                <option value="Tempo Inteiro">Tempo Inteiro</option>
                <option value="Tempo Parcial">Tempo Parcial</option>
                <option value="Estágio Profissional">Estágio Profissional</option>
                <option value="Prestação de Serviços / Consultoria">Prestação de Serviços / Consultoria</option>
              </select>
            </div>

            {isLoading ? (
              <div className="p-12 text-center">
                <Loader2 className="w-8 h-8 animate-spin text-sky-400 mx-auto mb-2" />
                <p className="text-xs text-slate-400">A carregar oportunidades publicadas...</p>
              </div>
            ) : loadError ? (
              <div className={`p-8 rounded-3xl border text-center space-y-3 ${
                isLight ? 'border-rose-200 bg-rose-50' : 'border-rose-500/40 bg-rose-500/10'
              }`}>
                <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
                <h2 className={`text-lg font-bold ${isLight ? 'text-rose-900' : 'text-rose-200'}`}>
                  Não foi possível carregar as vagas publicadas
                </h2>
                <p className={`text-xs max-w-xl mx-auto font-mono break-words ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPublicVacancies()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tentar Novamente
                </button>
              </div>
            ) : filteredVacancies.length === 0 ? (
              <div className={`p-12 rounded-3xl border text-center space-y-3 ${
                isLight ? 'bg-white border-slate-200' : 'bg-slate-900/60 border-slate-800'
              }`}>
                <Briefcase className="w-10 h-10 text-slate-500 mx-auto" />
                <h2 className="text-lg font-bold">Sem vagas abertas no momento</h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {scopedInstitution
                    ? `A ${scopedInstitution.name} não possui vagas de emprego publicadas actualmente.`
                    : 'Não existem vagas publicadas correspondentes aos filtros seleccionados.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredVacancies.map(vacancy => (
                  <div
                    key={vacancy.id}
                    className={`p-6 rounded-3xl border flex flex-col justify-between gap-4 transition-all hover:shadow-lg ${
                      isLight ? 'bg-white border-slate-200 hover:border-sky-300' : 'bg-slate-900/80 border-slate-800 hover:border-sky-500/40'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0 overflow-hidden">
                            {vacancy.institutionLogoUrl ? (
                              <img src={vacancy.institutionLogoUrl} alt={vacancy.institutionName} className="w-full h-full object-cover" />
                            ) : (
                              <Building2 className="w-5 h-5 text-sky-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className={`text-[11px] font-bold truncate block ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                              {vacancy.institutionName}
                            </span>
                            <h3 className={`text-base font-bold leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {vacancy.title}
                            </h3>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        }`}>
                          Aberta
                        </span>
                      </div>

                      <p className={`text-xs line-clamp-3 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                        {vacancy.description}
                      </p>

                      <div className={`flex flex-wrap gap-3 text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-sky-500" />
                          {vacancy.location}
                        </span>
                        <span className="flex items-center gap-1">
                          <Briefcase className="w-3.5 h-3.5 text-emerald-500" />
                          {vacancy.contractType}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-amber-500" />
                          Até {vacancy.deadline}
                        </span>
                      </div>
                    </div>

                    <div className={`pt-3 border-t flex items-center gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800/60'}`}>
                      <button
                        type="button"
                        onClick={() => setDetailVacancy(vacancy)}
                        className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        Ver Requisitos
                      </button>
                      <button
                        type="button"
                        onClick={() => openApplyModal(vacancy)}
                        className="flex-1 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Candidatar-me</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          /* Tracking Tab */
          <div className={`max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl border space-y-6 ${
            isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/85 border-slate-800'
          }`}>
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 font-mono">
                ACOMPANHAMENTO SEGURO SEM EXPOSIÇÃO DE DADOS PRIVADOS
              </span>
              <h2 className="text-xl font-bold">Consultar Estado da Candidatura de Emprego</h2>
              <p className="text-xs text-slate-400">
                Introduza o <strong>Token de Acompanhamento</strong> gerado após a submissão da sua candidatura.
              </p>
            </div>

            <form onSubmit={(e) => handleLookupToken(e)} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={lookupToken}
                  onChange={(e) => setLookupToken(e.target.value)}
                  placeholder="Cole aqui o seu Token de Acompanhamento (48 caracteres)"
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs font-mono ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={isLookingUp}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isLookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Consultar</span>
              </button>
            </form>

            {lookupAttempted && !isLookingUp && (
              trackingResult ? (
                <div className={`p-5 rounded-2xl border space-y-4 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}>
                  <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
                    isLight ? 'border-slate-200' : 'border-slate-800/70'
                  }`}>
                    <div>
                      <span className={`font-mono text-xs font-bold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>{trackingResult.applicationCode}</span>
                      <h3 className="font-bold text-base mt-0.5">{trackingResult.vacancyTitle}</h3>
                      <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {trackingResult.institutionName} • Candidato: <strong>{trackingResult.maskedCandidateName}</strong>
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_BADGE[trackingResult.status]}`}>
                      {trackingResult.status}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className={`text-xs font-bold uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      Linha Temporal da Candidatura
                    </h4>
                    {(trackingResult.publicHistory || []).map((item, idx) => (
                      <div key={idx} className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${
                        isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                      }`}>
                        <div>
                          <span className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>{item.status}</span>
                          {item.summary && <p className={`mt-0.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{item.summary}</p>}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">
                          {new Date(item.timestamp).toLocaleString('pt-MZ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={`p-4 rounded-xl border text-xs font-semibold ${
                  isLight ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}>
                  Nenhuma candidatura encontrada para o token fornecido. Confirme se copiou o token completo.
                </div>
              )
            )}
          </div>
        )}
      </main>

      {/* Modal Detalhes da Vaga */}
      {detailVacancy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className={`w-full max-w-2xl rounded-3xl border shadow-2xl max-h-[90vh] flex flex-col overflow-hidden ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
          }`}>
            <div className={`p-5 border-b flex items-center justify-between ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
              <div>
                <span className={`text-[11px] font-bold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>{detailVacancy.institutionName}</span>
                <h3 className="text-lg font-bold">{detailVacancy.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailVacancy(null)}
                className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap gap-2">
                <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>{detailVacancy.location}</span>
                <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>{detailVacancy.contractType}</span>
                <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>Prazo: {detailVacancy.deadline}</span>
                {detailVacancy.salaryRange && (
                  <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-emerald-50 text-emerald-800' : 'bg-emerald-500/15 text-emerald-300'}`}>{detailVacancy.salaryRange}</span>
                )}
              </div>

              <div>
                <h4 className="font-bold text-sm mb-1">Descrição da Função</h4>
                <p className={`leading-relaxed whitespace-pre-line ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{detailVacancy.description}</p>
              </div>

              {detailVacancy.requirements && detailVacancy.requirements.length > 0 && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Requisitos</h4>
                  <ul className={`list-disc pl-5 space-y-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    {detailVacancy.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detailVacancy.qualifications && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Habilitações</h4>
                  <p className={isLight ? 'text-slate-700' : 'text-slate-300'}>{detailVacancy.qualifications}</p>
                </div>
              )}

              <div>
                <h4 className="font-bold text-sm mb-1">Anexos Exigidos</h4>
                <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>{(detailVacancy.requiredAttachments || ['Currículo (CV)']).join(', ')}</p>
              </div>
            </div>

            <div className={`p-4 border-t flex justify-end gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800/70'}`}>
              <button
                type="button"
                onClick={() => setDetailVacancy(null)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  isLight ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => openApplyModal(detailVacancy)}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <span>Candidatar-me Agora</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Submissão de Candidatura */}
      {applyVacancy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className={`w-full max-w-2xl rounded-3xl border shadow-2xl max-h-[92vh] flex flex-col overflow-hidden ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
          }`}>
            <div className={`p-5 border-b flex items-center justify-between ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
              <div>
                <span className={`text-[11px] font-bold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>{applyVacancy.institutionName}</span>
                <h3 className="text-lg font-bold">Candidatura: {applyVacancy.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyVacancy(null)}
                className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submissionResult ? (
              <div className="p-6 sm:p-8 space-y-5 text-center overflow-y-auto">
                <div className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto ${
                  isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                }`}>
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xl font-bold">Candidatura Enviada com Sucesso!</h4>
                  <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Código de Registo: <strong className={`font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>{submissionResult.application.applicationCode}</strong>
                  </p>
                </div>

                <div className={`p-4 rounded-2xl border text-left space-y-2 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}>
                  <span className={`text-[10px] font-bold uppercase block ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                    Token Seguro de Acompanhamento (Guarde este token!)
                  </span>
                  <div className="flex items-center gap-2">
                    <code className={`flex-1 text-xs font-mono break-all select-all ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                      {submissionResult.trackingToken}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(submissionResult.trackingToken);
                          setCopiedToken(true);
                          setTimeout(() => setCopiedToken(false), 2500);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                        isLight ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700' : 'bg-slate-800 hover:bg-slate-700'
                      }`}
                    >
                      {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedToken ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const tk = submissionResult.trackingToken;
                      setApplyVacancy(null);
                      setActiveTab('acompanhar');
                      setLookupToken(tk);
                      void handleLookupToken(undefined, tk);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Acompanhar Estado Agora
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyVacancy(null)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication} className="p-5 overflow-y-auto space-y-4 text-xs">
                {submitError && (
                  <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Nome Completo *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nome completo do candidato"
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">E-mail de Contacto *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="candidato@email.com"
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Telefone / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+258 84 000 0000"
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Nível Académico / Formação *</label>
                    <input
                      type="text"
                      required
                      value={academicLevel}
                      onChange={(e) => setAcademicLevel(e.target.value)}
                      placeholder="Ex: Licenciatura em Informática / Médio Técnico"
                      className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Resumo da Experiência Profissional / Académica *</label>
                  <textarea
                    rows={3}
                    required
                    value={experienceSummary}
                    onChange={(e) => setExperienceSummary(e.target.value)}
                    placeholder="Resuma brevemente a sua experiência relevante para esta vaga..."
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Carta de Apresentação / Motivação</label>
                  <textarea
                    rows={2}
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    placeholder="Opcional..."
                    className={`w-full px-3 py-2 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'}`}
                  />
                </div>

                {/* Upload CV Obrigatório */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={`p-3 rounded-2xl border space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                    <span className="font-bold block">Currículo (CV) * <span className="text-[10px] text-slate-400">(PDF/DOC/DOCX até 450 KB)</span></span>
                    <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-sky-500/50 text-sky-400 font-semibold cursor-pointer hover:bg-sky-500/10">
                      <Upload className="w-4 h-4" />
                      <span>{cvAttachment ? cvAttachment.fileName : 'Seleccionar Currículo'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={(e) => handleCvUpload(e, true)}
                        className="hidden"
                      />
                    </label>
                    {cvAttachment && (
                      <div className="flex items-center justify-between text-[11px] text-emerald-400">
                        <span className="flex items-center gap-1 truncate">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          {Math.round(cvAttachment.sizeBytes / 1024)} KB válido
                        </span>
                        <button type="button" onClick={() => setCvAttachment(null)} className="text-rose-400 cursor-pointer">
                          Remover
                        </button>
                      </div>
                    )}
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                    <span className="font-bold block">Certificado / Anexo Extra <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>(Opcional)</span></span>
                    <label className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed font-semibold cursor-pointer ${
                      isLight
                        ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'border-slate-600 text-slate-300 hover:bg-slate-800'
                    }`}>
                      <Upload className="w-4 h-4" />
                      <span>{extraAttachment ? extraAttachment.fileName : 'Anexar Certificado'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={(e) => handleCvUpload(e, false)}
                        className="hidden"
                      />
                    </label>
                    {extraAttachment && (
                      <div className={`flex items-center justify-between text-[11px] ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        <span>{Math.round(extraAttachment.sizeBytes / 1024)} KB</span>
                        <button type="button" onClick={() => setExtraAttachment(null)} className="text-rose-500 cursor-pointer">
                          Remover
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className={`pt-3 border-t flex justify-end gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
                  <button
                    type="button"
                    onClick={() => setApplyVacancy(null)}
                    className={`px-4 py-2 rounded-xl font-semibold cursor-pointer ${
                      isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Submeter Candidatura</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
