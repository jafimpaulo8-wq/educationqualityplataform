import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  Search,
  MapPin,
  Clock,
  Building2,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  AlertTriangle,
  Loader2,
  X,
  GraduationCap,
  RefreshCw,
  Award,
  Layers,
  CreditCard
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundManager } from '../../utils/audio';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import {
  Institution,
  JobApplicationStatus,
  JobApplicationTracking,
  JobConcursoNotice,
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
  getLocalInstitutionConcursos,
  getPublishedLocalConcursos,
  isVacancyWithinDeadline,
  listAllPublishedJobVacancies,
  LOCAL_RECRUITMENT_EVENT,
  lookupJobApplicationByToken,
  subscribePublishedJobVacancies
} from '../../services/jobRecruitmentService';
import {
  COLEGIO_CEU_AZUL_INSTITUTION,
  COLEGIO_CEU_AZUL_INSTITUTION_ID,
  getRoleSpecificQuestionnaire,
  getTodayMaputoDate,
  isConcursoOpenForApplications
} from '../../data/colegioCeuAzulRecruitmentData';
import { PORTAL_BACKDROPS, resolveDefaultInstitutionLogo } from '../../assets/institutionalMedia';
import { PublicJobApplicationWizardModal } from '../../components/recruitment/PublicJobApplicationWizardModal';

const STATUS_BADGE: Record<JobApplicationStatus, string> = {
  SUBMETIDA: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  RECEBIDA: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  'DOCUMENTAÇÃO INCOMPLETA': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'EM ANÁLISE': 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  'PRÉ-SELECCIONADA': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'AGUARDANDO ENTREVISTA': 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  'CONVOCADO PARA ENTREVISTA': 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  ENTREVISTA: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  APROVADO: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  APROVADA: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  'NÃO SELECCIONADO': 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  DESCLASSIFICADO: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  REJEITADA: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  ARQUIVADA: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600',
  RETIRADA: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600'
};

function computeRemainingDays(deadline: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return null;
  const today = getTodayMaputoDate();
  const t1 = Date.parse(`${today}T00:00:00Z`);
  const t2 = Date.parse(`${deadline}T00:00:00Z`);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return null;
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

export const PublicJobsView: React.FC = () => {
  const { allInstitutions, firebaseUser, navigate, routeParams, setPublicPortalIdentity, themeMode } = useApp();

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
  const [concursos, setConcursos] = useState<JobConcursoNotice[]>([]);
  const [scopedConcursoState, setScopedConcursoState] = useState<JobConcursoNotice | null>(null);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [instFilter, setInstFilter] = useState<string>('todas');
  const [contractFilter, setContractFilter] = useState<string>('todos');
  const [categoryFilter, setCategoryFilter] = useState<string>('todas');

  // Modais de detalhe e candidatura 6 passos
  const [detailVacancy, setDetailVacancy] = useState<JobVacancy | null>(null);
  const [applyVacancy, setApplyVacancy] = useState<JobVacancy | null>(null);

  // Acompanhamento por token
  const [lookupToken, setLookupToken] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [trackingResult, setTrackingResult] = useState<JobApplicationTracking | null>(null);

  const syncLocalConcursos = (instId?: string) => {
    setConcursos(getPublishedLocalConcursos(instId));
    if (instId === COLEGIO_CEU_AZUL_INSTITUTION_ID) {
      const localList = getLocalInstitutionConcursos(COLEGIO_CEU_AZUL_INSTITUTION_ID);
      setScopedConcursoState(localList[0] || null);
    } else {
      setScopedConcursoState(null);
    }
  };

  useEffect(() => {
    const handler = () => syncLocalConcursos(scopedInstitution?.institutionId);
    handler();
    window.addEventListener(LOCAL_RECRUITMENT_EVENT, handler);
    return () => window.removeEventListener(LOCAL_RECRUITMENT_EVENT, handler);
  }, [scopedInstitution?.institutionId]);

  useEffect(() => {
    if (scopedInstitution && !slugNotFound && !loadError) {
      const fallbackLogo = resolveDefaultInstitutionLogo(
        scopedInstitution.institutionId || scopedInstitution.slug
      );
      setPublicPortalIdentity({
        officialName: scopedInstitution.name,
        logoUrl: scopedInstitution.logoUrl || fallbackLogo,
        emblemUrl: scopedInstitution.emblemUrl || scopedInstitution.logoUrl || fallbackLogo,
        faviconUrl:
          scopedInstitution.faviconUrl ||
          scopedInstitution.logoUrl ||
          scopedInstitution.emblemUrl ||
          fallbackLogo,
        institutionId: scopedInstitution.institutionId,
        slug: scopedInstitution.slug
      });
    } else {
      setPublicPortalIdentity(null);
    }
    return () => {
      setPublicPortalIdentity(null);
    };
  }, [scopedInstitution, slugNotFound, loadError, setPublicPortalIdentity]);

  const resolveScopedInstitutionForJobs = async (slug: string): Promise<PublicInstitution | null> => {
    if (
      ['colegio-ceu-azul', 'colegio-ceu-azul-nacala', 'cca-nacala', 'cca-su-001'].includes(slug)
    ) {
      return buildPublicInstitutionFromModel(COLEGIO_CEU_AZUL_INSTITUTION);
    }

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
      const defaultLogo = resolveDefaultInstitutionLogo(directCandidate.id);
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
            logoUrl: first.institutionLogoUrl || defaultLogo,
            emblemUrl: defaultLogo,
            faviconUrl: defaultLogo,
            slug: normalizeSlug(first.institutionSlug || slug) || slug
          } as Institution);
        }
      } catch {
        // Fallback below
      }
      return buildPublicInstitutionFromModel({
        id: directCandidate.id,
        name: directCandidate.name,
        code: slug,
        type: directCandidate.type,
        phone: '',
        email: '',
        address: '',
        city: 'Nacala',
        province: 'Nampula',
        logoUrl: defaultLogo,
        emblemUrl: defaultLogo,
        faviconUrl: defaultLogo,
        slug
      } as Institution);
    }

    const allPublished = await listAllPublishedJobVacancies();
    const matchedVac = allPublished.find((v) => {
      const candidates = [v.institutionSlug, v.institutionId, v.institutionName]
        .map((x) => normalizeSlug(String(x || '')))
        .filter(Boolean);
      return candidates.includes(slug);
    });
    if (matchedVac) {
      const matchedLogo = matchedVac.institutionLogoUrl || resolveDefaultInstitutionLogo(matchedVac.institutionId);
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
        logoUrl: matchedLogo,
        emblemUrl: matchedLogo,
        faviconUrl: matchedLogo,
        slug: normalizeSlug(matchedVac.institutionSlug || slug) || slug
      } as Institution);
    }

    if (firebaseUser && Array.isArray(allInstitutions) && allInstitutions.length > 0) {
      const localMatch = allInstitutions.find((inst) => {
        if (!inst?.id) return false;
        const st = String(inst.status || '').trim().toLowerCase();
        if (st === 'suspensa' || st === 'inativa') return false;
        const candidates = [inst.slug, inst.name, inst.code, inst.sigla, inst.id, ...(inst.slugAliases || [])]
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
        syncLocalConcursos(resolved.institutionId);
        const list = await listAllPublishedJobVacancies(resolved.institutionId);
        if (!cancelledCheck?.()) {
          setVacancies(list);
          setIsLoading(false);
        }
        return;
      }

      setScopedInstitution(null);
      syncLocalConcursos(undefined);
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
          syncLocalConcursos(undefined);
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
        syncLocalConcursos(resolved.institutionId);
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
    vacancies.forEach((v) => {
      if (v.institutionId && !map.has(v.institutionId)) {
        map.set(v.institutionId, v.institutionName || v.institutionId);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allInstitutions, vacancies]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    vacancies.forEach((v) => {
      if (v.categoryGroup) set.add(v.categoryGroup);
    });
    return Array.from(set);
  }, [vacancies]);

  const filteredVacancies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vacancies.filter((v) => {
      if (!isVacancyWithinDeadline(v)) return false;
      const matchInst = scopedInstitution
        ? v.institutionId === scopedInstitution.institutionId
        : instFilter === 'todas' || v.institutionId === instFilter;
      const matchContract = contractFilter === 'todos' || v.contractType === (contractFilter as JobContractType);
      const matchCategory = categoryFilter === 'todas' || v.categoryGroup === categoryFilter;
      const matchQuery =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        (v.department || '').toLowerCase().includes(q) ||
        (v.categoryGroup || '').toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q) ||
        v.institutionName.toLowerCase().includes(q);
      return matchInst && matchContract && matchCategory && matchQuery;
    });
  }, [vacancies, scopedInstitution, instFilter, contractFilter, categoryFilter, searchTerm]);

  const openApplyModal = (vacancy: JobVacancy) => {
    setDetailVacancy(null);
    setApplyVacancy(vacancy);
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
      <div
        className={`min-h-screen flex items-center justify-center p-6 text-center ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
        }`}
      >
        <div
          className={`max-w-md w-full rounded-3xl p-8 space-y-4 border shadow-lg ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className={`text-xl font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
            Portal de Vagas Não Encontrado
          </h2>
          <p
            className={`text-xs rounded-xl p-3 border ${
              isLight ? 'text-rose-700 bg-rose-50 border-rose-200' : 'text-rose-300 bg-rose-500/10 border-rose-500/20'
            }`}
          >
            Instituição não encontrada ou endereço inválido para o slug "{urlSlug}".
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate('vagas_publicas')}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Ver Todas as Vagas
            </button>
            <button
              type="button"
              onClick={() => navigate('public_portal')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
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

  const scopedClosedConcursoMessage = useMemo(() => {
    if (scopedInstitution?.institutionId !== COLEGIO_CEU_AZUL_INSTITUTION_ID) return null;
    if (!scopedConcursoState) {
      return 'O Concurso de Ingresso – Colégio Céu Azul ainda não foi publicado pela Administração e Finanças.';
    }
    const status = isConcursoOpenForApplications(scopedConcursoState);
    return status.open ? null : status.reason || 'Concurso indisponível neste momento.';
  }, [scopedInstitution?.institutionId, scopedConcursoState]);

  return (
    <div
      className={`min-h-screen font-sans ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Header */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md ${
          isLight ? 'bg-white/95 border-slate-200' : 'bg-slate-900/85 border-slate-800'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {scopedInstitution ? (
              <InstitutionLogoBadge
                institution={{
                  id: scopedInstitution.institutionId,
                  name: scopedInstitution.name,
                  sigla: scopedInstitution.sigla,
                  logoUrl: scopedInstitution.logoUrl,
                  emblemUrl: scopedInstitution.emblemUrl,
                  institutionalColors: scopedInstitution.primaryColor
                    ? { primary: scopedInstitution.primaryColor, accent: scopedInstitution.accentColor }
                    : undefined
                }}
                size="md"
                rounded="xl"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base truncate">
                {scopedInstitution
                  ? `Carreiras — ${scopedInstitution.name}`
                  : 'Portal de Vagas & Recrutamento SIGAR PRO'}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {scopedInstitution
                  ? `/i/${scopedInstitution.slug}/vagas · Recrutamento Oficial`
                  : 'Concursos públicos de ingresso, oportunidades docentes e equipa administrativa'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => setActiveTab('vagas')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap tabular-nums ${
                activeTab === 'vagas'
                  ? 'bg-sky-600 text-white'
                  : isLight
                    ? 'text-slate-600 hover:bg-slate-100'
                    : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Vagas ({filteredVacancies.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('acompanhar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                activeTab === 'acompanhar'
                  ? 'bg-sky-600 text-white'
                  : isLight
                    ? 'text-slate-600 hover:bg-slate-100'
                    : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Acompanhar
            </button>
            {scopedInstitution && (
              <>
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
                  className="flex px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Inscrições</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate('portal_pagamentos', {
                      inst: resolveInstitutionSlug({
                        id: scopedInstitution.institutionId,
                        slug: scopedInstitution.slug,
                        name: scopedInstitution.name
                      })
                    })
                  }
                  className="hidden sm:flex px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Pagamentos</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigate('public_portal')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                isLight
                  ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'border-slate-700 text-slate-300 hover:bg-slate-800'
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
            alt={
              scopedInstitution
                ? `Carreiras — ${scopedInstitution.name}`
                : 'Portal de Carreiras e Recrutamento Institucional'
            }
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/80 to-slate-950/55"
          />
          <div className="relative z-10 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-300">
                {scopedInstitution ? scopedInstitution.name : 'Rede de Instituições SIGAR PRO'} · Recrutamento Oficial
              </p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {scopedInstitution
                  ? `Oportunidades de Carreira — ${scopedInstitution.name}`
                  : 'Portal de Vagas de Emprego e Concursos Institucionais'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Consulte editais abertos para docência, direcção pedagógica, contabilidade, secretaria, nutrição, apoio administrativo e vendas com acompanhamento transparente por token.
              </p>
            </div>
            {scopedInstitution && (
              <div className="hidden sm:flex items-center gap-3 p-3.5 rounded-2xl bg-white/95 text-slate-900 border border-white/40 shadow-lg shrink-0 max-w-xs">
                <InstitutionLogoBadge
                  institution={{
                    id: scopedInstitution.institutionId,
                    name: scopedInstitution.name,
                    sigla: scopedInstitution.sigla,
                    logoUrl: scopedInstitution.logoUrl,
                    emblemUrl: scopedInstitution.emblemUrl,
                    institutionalColors: scopedInstitution.primaryColor
                      ? { primary: scopedInstitution.primaryColor, accent: scopedInstitution.accentColor }
                      : undefined
                  }}
                  size="md"
                  rounded="xl"
                />
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 block">
                    Recursos Humanos · /i/{scopedInstitution.slug}/vagas
                  </span>
                  <span className="text-xs font-bold text-slate-900 block truncate">
                    {scopedInstitution.name}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {activeTab === 'vagas' ? (
          <>
            {/* Editais de Concursos Abertos */}
            {concursos.map((concurso) => {
              const remainingDays = computeRemainingDays(concurso.deadline);
              return (
                <section
                  key={concurso.id}
                  className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
                    isLight
                      ? 'bg-white border-sky-200 shadow-xs'
                      : 'bg-slate-900/90 border-sky-500/30'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <InstitutionLogoBadge
                        institution={{
                          id: concurso.institutionId,
                          name: concurso.institutionName,
                          logoUrl:
                            scopedInstitution?.institutionId === concurso.institutionId
                              ? scopedInstitution.logoUrl
                              : resolveDefaultInstitutionLogo(concurso.institutionId)
                        }}
                        size="lg"
                        rounded="2xl"
                      />
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            Concurso Aberto
                          </span>
                          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                            {concurso.institutionName} · {concurso.responsibleDepartment}
                          </span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold">{concurso.title}</h3>
                        <p className={`text-xs leading-relaxed max-w-3xl ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                          {concurso.noticeSummary}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0">
                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                        <span className="text-[10px] uppercase text-slate-500 block">Total de Vagas</span>
                        <strong className="text-lg font-bold tabular-nums text-sky-600 dark:text-sky-400">
                          {concurso.totalVacancies} vagas
                        </strong>
                      </div>
                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                        <span className="text-[10px] uppercase text-slate-500 block">Publicação</span>
                        <strong className="text-xs font-mono tabular-nums">{concurso.publicationDate}</strong>
                      </div>
                      <div className={`p-3 rounded-xl border col-span-2 sm:col-span-1 ${isLight ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/10 border-amber-500/30'}`}>
                        <span className="text-[10px] uppercase text-amber-700 dark:text-amber-300 block">Encerramento (20 dias)</span>
                        <strong className="text-xs font-mono tabular-nums text-amber-800 dark:text-amber-200">
                          {concurso.deadline}
                          {remainingDays !== null ? ` (${remainingDays}d)` : ''}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className={`pt-3 border-t flex flex-wrap items-center gap-3 text-[11px] ${isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-300'}`}>
                    <span className="flex items-center gap-1 font-semibold">
                      <MapPin className="w-3.5 h-3.5 text-sky-500" />
                      {concurso.secretariaAddress || `Local: ${concurso.location}`}
                    </span>
                    {concurso.contactPhone && (
                      <span className="font-semibold">
                        Contacto: <strong className="tabular-nums">{concurso.contactPhone}</strong>
                      </span>
                    )}
                    <span className="flex items-center gap-1 font-semibold">
                      <Award className="w-3.5 h-3.5 text-emerald-500" />
                      Selecção: {concurso.selectionModalities.join(' · ')}
                    </span>
                    {concurso.coordinatorName && (
                      <span className="font-semibold">
                        {concurso.coordinatorRole || 'Coordenador Geral'}: <strong>{concurso.coordinatorName}</strong>
                      </span>
                    )}
                    {!scopedInstitution && (
                      <button
                        type="button"
                        onClick={() => navigate('vagas_publicas', { inst: 'colegio-ceu-azul' })}
                        className="ml-auto px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer whitespace-nowrap"
                      >
                        Abrir Portal Exclusivo Colégio Céu Azul
                      </button>
                    )}
                  </div>

                  {(concurso.generalRequirements?.length || concurso.requiredDocuments?.length) ? (
                    <div className={`pt-3 border-t grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] ${isLight ? 'border-slate-200 text-slate-600' : 'border-slate-800 text-slate-300'}`}>
                      {concurso.generalRequirements && concurso.generalRequirements.length > 0 && (
                        <div className="space-y-1">
                          <h4 className={`font-bold uppercase tracking-wider text-[10px] ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                            Requisitos Gerais
                          </h4>
                          <ul className="space-y-0.5 leading-relaxed">
                            {concurso.generalRequirements.map((req, idx) => (
                              <li key={idx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {concurso.requiredDocuments && concurso.requiredDocuments.length > 0 && (
                        <div className="space-y-1">
                          <h4 className={`font-bold uppercase tracking-wider text-[10px] ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                            Instrução do Pedido — Documentos Exigidos ({concurso.requiredDocuments.length})
                          </h4>
                          <ul className="space-y-0.5 leading-relaxed list-disc list-inside">
                            {concurso.requiredDocuments.map((docLabel, idx) => (
                              <li key={idx}>{docLabel}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : null}
                </section>
              );
            })}

            {/* Search & Filters */}
            <div
              className={`p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-4 gap-3 ${
                isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-slate-900/80 border-slate-800'
              }`}
            >
              <div className="md:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Procurar por função (ex: Português, Contabilista, Recepcionista)..."
                  className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-950 border-slate-700 text-white'
                  }`}
                />
              </div>

              {categoryOptions.length > 0 ? (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                >
                  <option value="todas">Todos os Corpos / Categorias</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              ) : !scopedInstitution ? (
                <select
                  value={instFilter}
                  onChange={(e) => setInstFilter(e.target.value)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                >
                  <option value="todas">Todas as Instituições</option>
                  {institutionOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('vagas_publicas')}
                  className="px-3 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400 text-xs font-bold cursor-pointer whitespace-nowrap"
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
              <div
                className={`p-8 rounded-3xl border text-center space-y-3 ${
                  isLight ? 'border-rose-200 bg-rose-50' : 'border-rose-500/40 bg-rose-500/10'
                }`}
              >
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
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tentar Novamente
                </button>
              </div>
            ) : filteredVacancies.length === 0 ? (
              <div
                className={`p-12 rounded-3xl border text-center space-y-3 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-slate-900/60 border-slate-800'
                }`}
              >
                <Briefcase className="w-10 h-10 text-slate-500 mx-auto" />
                <h2 className="text-lg font-bold">Sem vagas abertas no momento</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {scopedClosedConcursoMessage
                    ? scopedClosedConcursoMessage
                    : scopedInstitution
                      ? `A ${scopedInstitution.name} não possui vagas de emprego publicadas actualmente ou o prazo de candidatura já expirou.`
                      : 'Não existem vagas publicadas correspondentes aos filtros seleccionados.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredVacancies.map((vacancy) => (
                  <div
                    key={vacancy.id}
                    className={`p-6 rounded-2xl border flex flex-col justify-between gap-4 transition-all hover:shadow-lg ${
                      isLight ? 'bg-white border-slate-200 hover:border-sky-300' : 'bg-slate-900/80 border-slate-800 hover:border-sky-500/40'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <InstitutionLogoBadge
                            institution={{
                              id: vacancy.institutionId,
                              name: vacancy.institutionName,
                              logoUrl:
                                vacancy.institutionLogoUrl ||
                                resolveDefaultInstitutionLogo(vacancy.institutionId)
                            }}
                            size="md"
                            rounded="xl"
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                navigate('vagas_publicas', {
                                  inst:
                                    vacancy.institutionSlug ||
                                    resolveInstitutionSlug({
                                      id: vacancy.institutionId,
                                      name: vacancy.institutionName
                                    })
                                })
                              }
                              className={`text-[11px] font-bold truncate block text-left hover:underline cursor-pointer ${isLight ? 'text-sky-700' : 'text-sky-400'}`}
                              title={`Abrir portal de vagas de ${vacancy.institutionName}`}
                            >
                              {vacancy.institutionName}
                              {vacancy.categoryGroup ? ` · ${vacancy.categoryGroup}` : ''}
                            </button>
                            <h3 className={`text-base font-bold leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {vacancy.title}
                            </h3>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border shrink-0 tabular-nums ${
                            isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          }`}
                        >
                          {vacancy.vacanciesCount || 1} vaga{(vacancy.vacanciesCount || 1) > 1 ? 's' : ''}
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
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-amber-500" />
                          Até {vacancy.deadline}
                        </span>
                      </div>
                    </div>

                    <div className={`pt-3 border-t flex items-center gap-2 ${isLight ? 'border-slate-200' : 'border-slate-800/60'}`}>
                      <button
                        type="button"
                        onClick={() => setDetailVacancy(vacancy)}
                        className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          isLight
                            ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                            : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        Ver Requisitos
                      </button>
                      <button
                        type="button"
                        onClick={() => openApplyModal(vacancy)}
                        className="flex-1 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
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
          <div
            className={`max-w-2xl mx-auto p-6 sm:p-8 rounded-3xl border space-y-6 ${
              isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/85 border-slate-800'
            }`}
          >
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 font-mono">
                ACOMPANHAMENTO SEGURO SEM EXPOSIÇÃO DE DADOS PRIVADOS
              </span>
              <h2 className="text-xl font-bold">Consultar Estado da Candidatura de Emprego</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isLookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Consultar</span>
              </button>
            </form>

            {lookupAttempted &&
              !isLookingUp &&
              (trackingResult ? (
                <div
                  className={`p-5 rounded-2xl border space-y-4 ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
                      isLight ? 'border-slate-200' : 'border-slate-800/70'
                    }`}
                  >
                    <div>
                      <span className={`font-mono text-xs font-bold ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                        {trackingResult.applicationCode}
                      </span>
                      <h3 className="font-bold text-base mt-0.5">{trackingResult.vacancyTitle}</h3>
                      <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {trackingResult.institutionName} • Candidato: <strong>{trackingResult.maskedCandidateName}</strong>
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-md text-xs font-bold border ${STATUS_BADGE[trackingResult.status] || STATUS_BADGE.RECEBIDA}`}>
                      {trackingResult.status}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className={`text-xs font-bold uppercase ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      Linha Temporal da Candidatura
                    </h4>
                    {(trackingResult.publicHistory || []).map((item, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${
                          isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                        }`}
                      >
                        <div>
                          <span className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                            {item.status}
                          </span>
                          {item.summary && (
                            <p className={`mt-0.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{item.summary}</p>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">
                          {new Date(item.timestamp).toLocaleString('pt-MZ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  className={`p-4 rounded-xl border text-xs font-semibold ${
                    isLight
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}
                >
                  Nenhuma candidatura encontrada para o token fornecido. Confirme se copiou o token completo.
                </div>
              ))}
          </div>
        )}
      </main>

      {/* Modal Detalhes da Vaga */}
      {detailVacancy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div
            className={`w-full max-w-2xl rounded-2xl border shadow-2xl max-h-[90vh] flex flex-col overflow-hidden ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            <div className={`p-5 border-b flex items-center justify-between gap-3 ${isLight ? 'border-slate-200' : 'border-slate-800/70'}`}>
              <div className="flex items-center gap-3 min-w-0">
                <InstitutionLogoBadge
                  institution={{
                    id: detailVacancy.institutionId,
                    name: detailVacancy.institutionName,
                    logoUrl:
                      detailVacancy.institutionLogoUrl ||
                      resolveDefaultInstitutionLogo(detailVacancy.institutionId)
                  }}
                  size="sm"
                  rounded="xl"
                />
                <div className="min-w-0">
                  <span className={`text-[11px] font-bold block truncate ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                    {detailVacancy.institutionName}
                    {detailVacancy.categoryGroup ? ` · ${detailVacancy.categoryGroup}` : ''}
                  </span>
                  <h3 className="text-lg font-bold truncate">{detailVacancy.title}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailVacancy(null)}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap gap-2">
                <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>
                  {detailVacancy.location}
                </span>
                <span className={`px-2.5 py-1 rounded-lg ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>
                  {detailVacancy.contractType}
                </span>
                <span className={`px-2.5 py-1 rounded-lg tabular-nums ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'}`}>
                  {detailVacancy.vacanciesCount || 1} vaga{(detailVacancy.vacanciesCount || 1) > 1 ? 's' : ''}
                </span>
                <span className={`px-2.5 py-1 rounded-lg tabular-nums ${isLight ? 'bg-amber-50 text-amber-800' : 'bg-amber-500/15 text-amber-300'}`}>
                  Prazo: {detailVacancy.deadline}
                </span>
              </div>

              <div>
                <h4 className="font-bold text-sm mb-1">Descrição da Função</h4>
                <p className={`leading-relaxed whitespace-pre-line ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  {detailVacancy.description}
                </p>
              </div>

              {detailVacancy.responsibilities && detailVacancy.responsibilities.length > 0 && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Principais Responsabilidades</h4>
                  <ul className={`list-disc pl-5 space-y-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    {detailVacancy.responsibilities.map((resp, idx) => (
                      <li key={idx}>{resp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detailVacancy.requirements && detailVacancy.requirements.length > 0 && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Requisitos Académicos &amp; Perfil</h4>
                  <ul className={`list-disc pl-5 space-y-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    {detailVacancy.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detailVacancy.qualifications && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Habilitações Exigidas</h4>
                  <p className={isLight ? 'text-slate-700' : 'text-slate-300'}>{detailVacancy.qualifications}</p>
                </div>
              )}

              {detailVacancy.experienceRequired && (
                <div>
                  <h4 className="font-bold text-sm mb-1">Experiência</h4>
                  <p className={isLight ? 'text-slate-700' : 'text-slate-300'}>{detailVacancy.experienceRequired}</p>
                </div>
              )}

              <div>
                <h4 className="font-bold text-sm mb-1">Documentos Exigidos no Aviso</h4>
                <ul className={`list-disc pl-5 space-y-1 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                  {(detailVacancy.requiredAttachments || ['Currículo (CV)']).map((docName, idx) => (
                    <li key={idx}>{docName}</li>
                  ))}
                </ul>
              </div>

              <div className={`p-3 rounded-xl border flex items-center gap-2 ${isLight ? 'bg-sky-50 border-sky-200 text-sky-900' : 'bg-sky-500/10 border-sky-500/30 text-sky-200'}`}>
                <Layers className="w-4 h-4 shrink-0" />
                <span>
                  Inclui questionário técnico e situacional específico desta função com{' '}
                  <strong className="tabular-nums">{getRoleSpecificQuestionnaire(detailVacancy).length} questões</strong>.
                </span>
              </div>
            </div>

            <div className={`p-4 border-t flex justify-end gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800/70'}`}>
              <button
                type="button"
                onClick={() => setDetailVacancy(null)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  isLight ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => openApplyModal(detailVacancy)}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Candidatar-me Agora</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Wizard Submissão de Candidatura (6 Passos) */}
      {applyVacancy && (
        <PublicJobApplicationWizardModal
          vacancy={applyVacancy}
          isLight={isLight}
          onClose={() => setApplyVacancy(null)}
          onOpenTracking={(tk) => {
            setApplyVacancy(null);
            setActiveTab('acompanhar');
            setLookupToken(tk);
            void handleLookupToken(undefined, tk);
          }}
        />
      )}
    </div>
  );
};
