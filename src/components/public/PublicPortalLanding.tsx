import React, { useState, useMemo, useEffect } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Building2, 
  HelpCircle, 
  ArrowRight, 
  GraduationCap, 
  CheckCircle2, 
  Award, 
  CreditCard, 
  FileText, 
  Lock, 
  Globe, 
  ExternalLink, 
  ChevronRight,
  Sun,
  Moon,
  Clock,
  Filter,
  Users,
  School,
  MapPin,
  Tag,
  Check,
  KeyRound,
  BookOpen,
  X,
  Phone,
  Mail,
  Info,
  MessageCircle,
  Briefcase
} from 'lucide-react';
import { soundManager } from '../../utils/audio';
import { useApp } from '../../context/AppContext';
import { validateAndFormatInternationalPhone } from '../../views/public/PublicRegistrationView';
import {
  extractPublishedPublicCourses,
  PublishedPublicCourseItem,
  subscribePublicInstitutionsCatalog
} from '../../services/publicInstitutionService';
import { seedMoztechwaveCoursesAndVacancies } from '../../services/moztechwaveBootstrap';
import { bootstrapAndPublishCeuAzul } from '../../services/ceuAzulBootstrap';
import { useToast } from '../../context/ToastContext';
import { getRemainingVacancies, isCourseSoldOut } from '../../utils/registrationConfigUtils';
import { InstitutionLogoBadge } from '../common/InstitutionLogoBadge';
import { PublicInstitution, toCanonicalRole } from '../../types';
import { PORTAL_BACKDROPS, resolveCourseCoverImage } from '../../assets/institutionalMedia';

interface PublicPortalLandingProps {
  onOpenAuthModal: (mode?: 'google' | 'credentials') => void;
  onOpenPublicVerify: () => void;
  onOpenOnlineRegistration?: (courseName?: string, instSlug?: string) => void;
  onOpenJobsPortal?: () => void;
  onOpenRegisterInstitution: () => void;
  onOpenHelp: () => void;
}

type PublicCourseCardItem = PublishedPublicCourseItem & {
  image: string;
};

export const PublicPortalLanding: React.FC<PublicPortalLandingProps> = ({
  onOpenAuthModal,
  onOpenPublicVerify,
  onOpenOnlineRegistration,
  onOpenJobsPortal,
  onOpenRegisterInstitution,
  onOpenHelp,
}) => {
  const [quickVerifyCode, setQuickVerifyCode] = useState('');
  const [selectedInstFilter, setSelectedInstFilter] = useState<string>('todas');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [selectedCourseDetails, setSelectedCourseDetails] = useState<PublicCourseCardItem | null>(null);
  const [publicInstitutionsList, setPublicInstitutionsList] = useState<PublicInstitution[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [expandedCenters, setExpandedCenters] = useState<Record<string, boolean>>({});

  const {
    themeMode,
    navigate,
    firebaseUser,
    activeInstitution,
    activeRole,
    authorizedRoles,
    userProfile,
    syncAllCoursesToOnlinePortal
  } = useApp();
  const { success: toastSuccess, error: toastError, warning: toastWarning } = useToast();
  const [isPublishingCatalog, setIsPublishingCatalog] = useState(false);

  const canStaffPublishFromLanding = useMemo(() => {
    if (!firebaseUser?.uid) return false;
    const rolesPool = [
      toCanonicalRole(activeRole),
      ...(authorizedRoles || []).map((r) => toCanonicalRole(r)),
      ...(userProfile?.role ? [toCanonicalRole(userProfile.role)] : [])
    ];
    return (
      (firebaseUser.emailVerified === true &&
        (firebaseUser.email?.toLowerCase() === 'moztechwavenacala8@gmail.com' ||
          firebaseUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com')) ||
      rolesPool.some((r) => ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(r))
    );
  }, [firebaseUser, activeRole, authorizedRoles, userProfile]);

  const handlePublishCatalogFromLanding = async () => {
    if (!firebaseUser?.uid || isPublishingCatalog) return;
    setIsPublishingCatalog(true);
    try {
      const isSuper =
        toCanonicalRole(activeRole) === 'SUPER_ADMIN' ||
        (firebaseUser.emailVerified === true &&
          firebaseUser.email?.toLowerCase() === 'moztechwavenacala8@gmail.com');
      const actor = {
        uid: firebaseUser.uid,
        name: userProfile?.name || firebaseUser.displayName || firebaseUser.email || 'Administração',
        role: String(activeRole || userProfile?.role || 'DIRETOR'),
        roles: Array.isArray((userProfile as any)?.roles)
          ? (userProfile as any).roles.map((r: any) => String(r))
          : [String(activeRole || 'DIRETOR')],
        institutionId: userProfile?.institutionId || activeInstitution?.id,
        institutionIds: Array.isArray(userProfile?.institutionIds) ? userProfile.institutionIds : undefined,
        ownedInstitutions: Array.isArray(userProfile?.ownedInstitutions) ? userProfile.ownedInstitutions : undefined,
        email: firebaseUser.email || undefined,
        emailVerified: firebaseUser.emailVerified === true,
        isSuperAdmin: isSuper
      };
      let publishedOk = false;
      let localOnly = false;
      let errMsg = '';

      if (isSuper || activeInstitution?.id === 'inst-1') {
        const res = await seedMoztechwaveCoursesAndVacancies(actor, { force: false });
        if (res.portalPublished) publishedOk = true;
        if (res.localSyncedOnly) localOnly = true;
        if (!res.portalPublished && (res.portalError || res.warnings[0])) {
          errMsg = res.portalError || res.warnings[0] || '';
        }
      }
      if (
        isSuper ||
        activeInstitution?.id === 'ceu-azul-nacala' ||
        (firebaseUser.emailVerified === true && firebaseUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com')
      ) {
        const res = await bootstrapAndPublishCeuAzul(firebaseUser.uid);
        if (res.portalPublished) publishedOk = true;
        if (res.localSyncedOnly) localOnly = true;
        if (!res.portalPublished && res.portalError && !errMsg) {
          errMsg = res.portalError;
        }
      }
      if (activeInstitution?.id && activeInstitution.id !== 'inst-1' && activeInstitution.id !== 'ceu-azul-nacala') {
        const res = await syncAllCoursesToOnlinePortal(activeInstitution.id);
        if (res.status === 'success') publishedOk = true;
        if (res.localSyncedOnly) localOnly = true;
        if (res.status !== 'success' && (res.error || res.reason) && !errMsg) {
          errMsg = res.error || res.reason || '';
        }
      }

      if (publishedOk && localOnly) {
        toastWarning(
          'Sincronizado Apenas no Catálogo Local',
          'Os cursos ficaram apenas no catálogo local porque o servidor Firestore bloqueou a escrita remota em publicInstitutions.'
        );
      } else if (publishedOk) {
        toastSuccess('Catálogo Publicado', 'Os cursos e o portal da instituição foram sincronizados com o portal público.');
      } else {
        toastError('Erro ao Publicar', errMsg || 'Não foi possível publicar os cursos no portal público.');
      }
    } catch (err: any) {
      toastError('Erro ao Publicar', err?.message || 'Não foi possível publicar os cursos no portal.');
    } finally {
      setIsPublishingCatalog(false);
    }
  };

  const isLight = themeMode === 'branco';

  // Carregamento estritamente público em tempo real via índice oficial publicInstitutions/_index + documentos por slug
  useEffect(() => {
    setIsLoadingCatalog(true);
    setCatalogError(null);

    const unsubscribe = subscribePublicInstitutionsCatalog(
      (loaded) => {
        setPublicInstitutionsList(loaded);
        setCatalogError(null);
        setIsLoadingCatalog(false);
      },
      (errMessage) => {
        setPublicInstitutionsList([]);
        setCatalogError(errMessage || 'Não foi possível carregar o catálogo público.');
        setIsLoadingCatalog(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const handleQuickVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickVerifyCode.trim()) {
      soundManager.playClick();
      window.location.href = `/verify/${encodeURIComponent(quickVerifyCode.trim())}`;
    }
  };

  // Cursos públicos extraídos estritamente das instituições públicas carregadas (com inscrições abertas e cursos activos)
  const combinedCourses: PublicCourseCardItem[] = useMemo(() => {
    return extractPublishedPublicCourses(publicInstitutionsList).map((c) => ({
      ...c,
      image: resolveCourseCoverImage(c.name, c.category)
    }));
  }, [publicInstitutionsList]);

  // Filtered courses
  const filteredCourses = useMemo(() => {
    return combinedCourses.filter((c) => {
      const matchInst = selectedInstFilter === 'todas' || c.institutionId === selectedInstFilter;
      const matchCat = selectedCategory === 'Todos' || c.category === selectedCategory ||
        (selectedCategory === 'Tecnologia' && (c.category?.includes('Tec') || c.category?.includes('Inf'))) ||
        (selectedCategory === 'Gestão' && (c.category?.includes('Gest') || c.category?.includes('Cont'))) ||
        (selectedCategory === 'Engenharia & Mecânica' && (c.category?.includes('Mec') || c.category?.includes('Elet') || c.category?.includes('Máq'))) ||
        (selectedCategory === 'Aduaneiras & Logística' && (c.category?.includes('Adu') || c.category?.includes('Log'))) ||
        (selectedCategory === 'Educação Infantil' && c.category?.toLowerCase().includes('infantil'));
      return matchInst && matchCat;
    });
  }, [combinedCourses, selectedInstFilter, selectedCategory]);

  const categories = [
    'Todos',
    'Tecnologia',
    'Gestão',
    'Engenharia & Mecânica',
    'Aduaneiras & Logística',
    'Educação Infantil'
  ];

  return (
    <div className={`flex flex-col min-h-screen font-sans transition-colors ${
      isLight ? 'bg-white text-slate-900 selection:bg-blue-600 selection:text-white' : 'bg-slate-950 text-slate-100 selection:bg-sky-500 selection:text-white'
    }`}>
      
      {/* Institutional Photographic Hero Section */}
      <section className="relative overflow-hidden py-16 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-slate-950 text-white">
        <img
          src={PORTAL_BACKDROPS.campusHero}
          alt="Campus Académico SIGAR PRO"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/75 to-slate-950/92"
        />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-sky-300 mb-4">
            Rede Institucional de Formação Técnica, Profissional e Superior
          </p>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight sm:leading-none max-w-4xl mx-auto text-white">
            SIGAR <span className="text-sky-400">PRO</span>
          </h1>

          <p className="text-base sm:text-lg max-w-3xl mx-auto mt-4 font-normal leading-relaxed text-slate-200">
            Plataforma Integrada de Gestão de Centros de Formação, Admissões Online, Cursos Profissionais e Emissão de Certificados SIVEC em Moçambique.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3.5 mt-8">
            {onOpenOnlineRegistration && (
              <button
                type="button"
                onClick={() => onOpenOnlineRegistration()}
                className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg transition-all cursor-pointer active:scale-95"
              >
                <GraduationCap className="w-5 h-5 text-white" />
                <span>Inscrição Online nos Cursos</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenAuthModal('google')}
              className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>Aceder à Gestão SIGAR</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenPublicVerify}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-sm border border-white/25 bg-slate-900/75 hover:bg-slate-800/90 text-white backdrop-blur-sm transition-all cursor-pointer"
            >
              <Search className="w-4 h-4 text-sky-400" />
              <span>Verificação SIVEC</span>
            </button>

            {onOpenJobsPortal && (
              <button
                type="button"
                onClick={onOpenJobsPortal}
                className="flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-sm border border-white/25 bg-slate-900/75 hover:bg-slate-800/90 text-white backdrop-blur-sm transition-all cursor-pointer"
              >
                <Briefcase className="w-4 h-4 text-sky-400" />
                <span>Vagas de Emprego</span>
              </button>
            )}
          </div>

          {/* Quick Certificate Verification Box */}
          <div className={`max-w-xl mx-auto mt-9 p-5 rounded-2xl border shadow-2xl ${
            isLight
              ? 'bg-white text-slate-900 border-slate-200'
              : 'bg-slate-900/95 text-slate-100 border-slate-700'
          }`}>
            <h3 className={`text-xs font-bold uppercase tracking-wider text-left mb-2.5 flex items-center gap-1.5 ${
              isLight ? 'text-slate-700' : 'text-slate-300'
            }`}>
              <Award className="w-4 h-4 text-amber-500" />
              <span>Verificação Rápida de Certificados &amp; Diplomas SIVEC</span>
            </h3>
            <form onSubmit={handleQuickVerifySubmit} className="flex gap-2">
              <input
                type="text"
                value={quickVerifyCode}
                onChange={(e) => setQuickVerifyCode(e.target.value)}
                placeholder="Insira o código SIVEC (Ex: SIVEC-2026-XXXX)"
                className={`flex-1 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-mono uppercase focus:outline-hidden transition-colors ${
                  isLight
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-sky-500'
                    : 'bg-slate-950 border-slate-700 text-white placeholder-slate-500 focus:border-sky-500'
                }`}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
              >
                Validar
              </button>
            </form>
            <p className={`text-[11px] text-left mt-2 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Validação pública de autenticidade criptográfica de documentos emitidos por instituições autorizadas.
            </p>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* SEÇÃO PRINCIPAL: CURSOS COM FOTOS DOS CENTROS CADASTRADOS                */}
      {/* ========================================================================= */}
      <section id="cursos-section" className={`py-16 sm:py-20 border-b ${
        isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/40 border-slate-800/80'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Header da Vitrine de Cursos */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-400 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Vitrine de Cursos &amp; Centros Credenciados</span>
              </p>
              <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${isLight ? 'text-slate-950' : 'text-white'}`}>
                Cursos Profissionais e Técnicos Disponíveis
              </h2>
              <p className={`text-xs sm:text-sm mt-1.5 max-w-2xl ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Formações acreditadas com aulas teóricas e práticas em oficinas, laboratórios e empresas parceiras. Selecione o curso para ver detalhes ou inscrever-se.
              </p>
            </div>

            {/* Filtro por Instituição / Centro */}
            <div className="flex flex-wrap items-center gap-2">
              <Building2 className={`w-4 h-4 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
              <select
                value={selectedInstFilter}
                onChange={(e) => setSelectedInstFilter(e.target.value)}
                className={`text-xs font-semibold px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                  isLight 
                    ? 'bg-white border-slate-300 text-slate-800 focus:border-sky-500' 
                    : 'bg-slate-900 border-slate-800 text-white focus:border-sky-500'
                }`}
              >
                <option value="todas">Todos os Centros de Formação</option>
                {publicInstitutionsList.map(inst => (
                  <option key={inst.institutionId} value={inst.institutionId}>
                    {inst.name} ({inst.city || inst.province})
                  </option>
                ))}
              </select>
              {selectedInstFilter !== 'todas' && (() => {
                const selectedInst = publicInstitutionsList.find(i => i.institutionId === selectedInstFilter);
                if (!selectedInst) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      if (onOpenOnlineRegistration) {
                        onOpenOnlineRegistration(undefined, selectedInst.slug);
                      } else {
                        navigate('inscricao_publica', { inst: selectedInst.slug });
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Portal (/i/{selectedInst.slug})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Filtro por Categoria */}
          <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategory === cat 
                    ? 'bg-sky-600 text-white shadow-md' 
                    : (isLight 
                        ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200' 
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800')
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grade de Cursos Publicados */}
          {isLoadingCatalog ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="public-courses-loading">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`rounded-3xl border overflow-hidden animate-pulse ${
                    isLight ? 'bg-white border-slate-200' : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className={`h-48 w-full ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
                  <div className="p-5 space-y-3">
                    <div className={`h-3 w-24 rounded ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
                    <div className={`h-5 w-3/4 rounded ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
                    <div className={`h-3 w-full rounded ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
                    <div className={`h-9 w-full rounded-xl mt-4 ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`} />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredCourses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map((c) => {
                const remainingVacancies = getRemainingVacancies(c);
                const soldOut = isCourseSoldOut(c);
                return (
                <div
                  key={c.id}
                  className={`group rounded-3xl border overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-xl ${
                    isLight 
                      ? 'bg-white border-slate-200 hover:border-slate-300 shadow-sm' 
                      : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Foto do Curso com Tags Sobrepostas */}
                  <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-100">
                    <img
                      src={c.image}
                      alt={c.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                    
                    {/* Badge do Centro / Instituição */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-white text-[11px] font-bold border border-white/20 truncate max-w-[215px]">
                        <InstitutionLogoBadge
                          institution={{
                            id: c.institutionId,
                            name: c.instName,
                            sigla: c.instCode,
                            logoUrl: c.instLogoUrl,
                            emblemUrl: c.instEmblemUrl,
                            institutionalColors: c.instPrimaryColor
                              ? { primary: c.instPrimaryColor }
                              : undefined
                          }}
                          size="xs"
                          rounded="lg"
                          className="!w-5 !h-5"
                        />
                        <span className="truncate">{c.instName}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/90 backdrop-blur-md text-white text-[10px] font-black tracking-wide uppercase">
                        <Award className="w-3 h-3" />
                        SIVEC
                      </span>
                    </div>

                    {/* Preço / Mensalidade no canto inferior da imagem */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-[11px] font-medium bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
                        {c.modality || 'Presencial'}
                      </span>
                      <div className="font-mono text-sm font-black text-emerald-300 drop-shadow-sm">
                        {c.monthlyFee > 0 ? (
                          `${c.monthlyFee.toLocaleString()} MT/mês`
                        ) : (
                          'Inscrições Abertas'
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Conteúdo do Card */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${
                          isLight ? 'text-sky-600' : 'text-sky-400'
                        }`}>
                          {c.category}
                        </span>
                        {c.instCode && (
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                            isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {c.instCode}
                          </span>
                        )}
                      </div>

                      <h3 className={`text-base font-bold line-clamp-1 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {c.name}
                      </h3>

                      <p className={`text-xs mt-1.5 line-clamp-2 leading-relaxed ${
                        isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}>
                        {c.description}
                      </p>

                      {/* Informações Rápidas */}
                      <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{c.duration || 'Consultar'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{c.instCity || 'Moçambique'}</span>
                        </div>
                        <div className="col-span-2 flex items-center justify-between pt-1">
                          <span className="text-slate-500 dark:text-slate-400">Vagas disponíveis:</span>
                          <span className={`font-bold ${
                            soldOut
                              ? 'text-rose-500'
                              : remainingVacancies !== null && remainingVacancies <= 5
                                ? 'text-amber-500'
                                : 'text-emerald-500'
                          }`}>
                            {soldOut
                              ? 'Esgotado (0 vagas)'
                              : remainingVacancies !== null
                                ? `${remainingVacancies} de ${c.vacancies} vagas`
                                : 'Vagas abertas'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Botões de Ação do Curso */}
                    <div className="flex flex-col gap-2 mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCourseDetails(c)}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                            isLight 
                              ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200' 
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                          }`}
                        >
                          Ver Detalhes
                        </button>

                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={() => {
                            if (soldOut) return;
                            if (onOpenOnlineRegistration) {
                              onOpenOnlineRegistration(c.name, c.instSlug);
                            } else {
                              navigate('inscricao_publica', { inst: c.instSlug });
                            }
                          }}
                          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold shadow-xs transition-all text-center flex items-center justify-center gap-1 ${
                            soldOut
                              ? 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                              : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                          }`}
                        >
                          <span>{soldOut ? 'Esgotado' : 'Inscrever-se'}</span>
                          {!soldOut && <ArrowRight className="w-3 h-3" />}
                        </button>
                      </div>

                      {/* Botão Saber mais via WhatsApp oficial da instituição do curso (oculto se sem número) */}
                      {(() => {
                        const instWhatsApp = validateAndFormatInternationalPhone(c.instWhatsapp || c.instPhone);
                        if (!instWhatsApp) return null;
                        const msg = encodeURIComponent(`Olá ${c.instName}! Gostaria de saber mais informações sobre o curso de "${c.name}".`);
                        return (
                          <a
                            href={`https://wa.me/${instWhatsApp}?text=${msg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                            title="Saber mais no WhatsApp institucional"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Saber mais</span>
                          </a>
                        );
                      })()}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          ) : catalogError ? (
            <div className={`p-12 text-center rounded-3xl border ${
              isLight ? 'bg-rose-50/70 border-rose-200' : 'bg-rose-950/20 border-rose-500/30'
            }`} data-testid="public-courses-error">
              <Info className="w-10 h-10 text-rose-500 mx-auto mb-3" />
              <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Catálogo público indisponível neste momento
              </h3>
              <p className={`text-xs mt-1 max-w-md mx-auto ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Não foi possível consultar as instituições e cursos publicados em publicInstitutions ({catalogError}).
              </p>
            </div>
          ) : (
            <div className={`p-12 text-center rounded-3xl border ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
            }`} data-testid="public-courses-empty">
              <BookOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {combinedCourses.length === 0
                  ? 'Nenhum curso publicado para inscrições neste momento'
                  : 'Nenhum curso encontrado nesta categoria'}
              </h3>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {combinedCourses.length === 0
                  ? 'As instituições estão a actualizar a oferta pública de inscrições online.'
                  : 'Tente selecionar outra categoria ou visualizar todos os centros de formação.'}
              </p>
              {combinedCourses.length === 0 && canStaffPublishFromLanding && (
                <button
                  type="button"
                  disabled={isPublishingCatalog}
                  onClick={() => void handlePublishCatalogFromLanding()}
                  className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {isPublishingCatalog ? 'A publicar cursos...' : 'Publicar Cursos no Portal Agora'}
                </button>
              )}
              {combinedCourses.length === 0 && !firebaseUser?.uid && (
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('google')}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer"
                >
                  Entrar (Direção / Secretaria) para Publicar
                </button>
              )}
              {combinedCourses.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setSelectedCategory('Todos'); setSelectedInstFilter('todas'); }}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer"
                >
                  Ver Todos os Cursos
                </button>
              )}
            </div>
          )}

        </div>
      </section>

      {/* ========================================================================= */}
      {/* SEÇÃO DOS CENTROS DE FORMAÇÃO CREDENCIADOS NO ECOSSISTEMA                */}
      {/* ========================================================================= */}
      <section className={`py-16 sm:py-20 border-b ${
        isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400 mb-1.5 inline-flex items-center gap-1.5">
              <School className="w-3.5 h-3.5" />
              <span>Rede de Instituições Conectadas</span>
            </p>
            <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${isLight ? 'text-slate-950' : 'text-white'}`}>
              Centros de Formação &amp; Instituições Credenciadas
            </h2>
            <p className={`text-xs sm:text-sm mt-2 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Instituições com ambientes autorizados no SIGAR para gestão de alunos, pautas e emissão de diplomas oficiais.
            </p>
          </div>

          {!isLoadingCatalog && publicInstitutionsList.length === 0 ? (
            <div className={`p-10 text-center rounded-3xl border ${
              catalogError
                ? (isLight ? 'bg-rose-50/70 border-rose-200' : 'bg-rose-950/20 border-rose-500/30')
                : (isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800')
            }`} data-testid="public-institutions-empty">
              <Building2 className="w-9 h-9 text-slate-400 mx-auto mb-2.5" />
              <h3 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {catalogError
                  ? 'Não foi possível carregar os centros públicos'
                  : 'Nenhuma instituição pública publicada neste momento'}
              </h3>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {catalogError
                  ? 'A leitura da colecção publicInstitutions foi recusada ou falhou.'
                  : 'As instituições aparecerão aqui após publicarem os seus perfis públicos.'}
              </p>
              {canStaffPublishFromLanding ? (
                <button
                  type="button"
                  disabled={isPublishingCatalog}
                  onClick={() => void handlePublishCatalogFromLanding()}
                  className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {isPublishingCatalog ? 'A publicar portais...' : 'Publicar Portais Agora'}
                </button>
              ) : !firebaseUser?.uid ? (
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('google')}
                  className="mt-4 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer"
                >
                  Entrar (Direção / Secretaria) para Publicar
                </button>
              ) : null}
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {publicInstitutionsList.map((inst) => {
              const centerCourses = combinedCourses.filter(c => c.institutionId === inst.institutionId);
              const isExpanded = Boolean(expandedCenters[inst.institutionId]);
              const visibleCenterCourses = isExpanded ? centerCourses : centerCourses.slice(0, 4);
              const isPortalOpen = inst.onlineRegistrationConfig?.isOpen !== false;

              return (
                <div
                  key={inst.institutionId}
                  className={`p-6 rounded-3xl border flex flex-col justify-between transition-all hover:shadow-lg ${
                    isLight ? 'bg-slate-50/70 border-slate-200 hover:border-slate-300' : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <InstitutionLogoBadge
                          institution={{
                            id: inst.institutionId,
                            name: inst.name,
                            sigla: inst.sigla,
                            logoUrl: inst.logoUrl,
                            emblemUrl: inst.emblemUrl,
                            institutionalColors: inst.primaryColor
                              ? { primary: inst.primaryColor, accent: inst.accentColor }
                              : undefined
                          }}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <h3 className={`text-sm font-bold leading-snug line-clamp-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                            {inst.name}
                          </h3>
                          <span className={`text-[11px] font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            {inst.code || `/i/${inst.slug}`}
                          </span>
                        </div>
                      </div>
                      <span className={`text-[11px] font-bold shrink-0 ${
                        isPortalOpen ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        {isPortalOpen ? 'Inscrições Abertas' : 'Brevemente'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{inst.city || 'Cidade'}, {inst.province || 'Moçambique'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className={isLight ? 'text-slate-700 font-semibold' : 'text-slate-200 font-semibold'}>
                          {centerCourses.length} {centerCourses.length === 1 ? 'curso publicado para inscrição' : 'cursos publicados para inscrição'}
                        </span>
                      </div>
                    </div>

                    {/* Cursos Publicados deste Centro */}
                    <div className={`rounded-2xl border p-3 space-y-2 ${
                      isLight ? 'bg-white border-slate-200' : 'bg-slate-950/60 border-slate-800'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${
                          isLight ? 'text-slate-600' : 'text-slate-400'
                        }`}>
                          Cursos deste Centro
                        </span>
                        <span className={`text-[10px] font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                          /i/{inst.slug}
                        </span>
                      </div>

                      {centerCourses.length === 0 ? (
                        <p className={`text-xs py-2 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          Nenhum curso aberto publicado neste centro neste momento.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {visibleCenterCourses.map((course) => {
                            const soldOut = isCourseSoldOut(course);
                            const remaining = getRemainingVacancies(course);
                            return (
                              <button
                                key={course.id}
                                type="button"
                                disabled={soldOut}
                                onClick={() => {
                                  if (soldOut) return;
                                  soundManager.playClick();
                                  if (onOpenOnlineRegistration) {
                                    onOpenOnlineRegistration(course.courseId, inst.slug);
                                  } else {
                                    navigate('inscricao_publica', { inst: inst.slug, course: course.courseId });
                                  }
                                }}
                                className={`w-full py-2 first:pt-1 last:pb-1 flex items-center justify-between gap-2 text-left transition-colors ${
                                  soldOut
                                    ? 'opacity-50 cursor-not-allowed'
                                    : 'cursor-pointer hover:text-sky-600 dark:hover:text-sky-400'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className={`text-xs font-semibold truncate ${
                                    isLight ? 'text-slate-800' : 'text-slate-100'
                                  }`}>
                                    {course.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {course.duration || 'Consultar'} •{' '}
                                    {course.monthlyFee > 0 ? `${course.monthlyFee.toLocaleString()} MT/mês` : 'Inscrição online'}
                                    {soldOut
                                      ? ' • Esgotado'
                                      : remaining !== null
                                        ? ` • ${remaining} vagas`
                                        : ''}
                                  </p>
                                </div>
                                {!soldOut && (
                                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0 flex items-center gap-0.5">
                                    <span>Inscrever</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {centerCourses.length > 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCenters((prev) => ({
                              ...prev,
                              [inst.institutionId]: !isExpanded
                            }))
                          }
                          className="w-full pt-1 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline text-left cursor-pointer"
                        >
                          {isExpanded
                            ? 'Mostrar menos cursos'
                            : `Ver mais +${centerCourses.length - 4} curso(s) deste centro`}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        if (onOpenOnlineRegistration) {
                          onOpenOnlineRegistration(undefined, inst.slug);
                        } else {
                          navigate('inscricao_publica', { inst: inst.slug });
                        }
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
                    >
                      <span>Portal de Inscrições (/i/{inst.slug})</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          navigate('vagas_publicas', { inst: inst.slug });
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                            : 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border-sky-500/30'
                        }`}
                      >
                        <Briefcase className="w-3.5 h-3.5 shrink-0" />
                        <span>Vagas</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          navigate('portal_pagamentos', { inst: inst.slug });
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                            : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>Pagamentos</span>
                      </button>
                    </div>

                    {centerCourses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInstFilter(inst.institutionId);
                          const el = document.getElementById('cursos-section');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                            : 'bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-slate-700'
                        }`}
                      >
                        <span>Filtrar {centerCourses.length} Curso(s) na Vitrine</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}

        </div>
      </section>

      {/* Modern SaaS Features Overview */}
      <section className={`py-16 sm:py-20 border-b ${
        isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800/60 bg-slate-900/30'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${
              isLight ? 'text-slate-950' : 'text-white'
            }`}>
              Tecnologia Completa para o Ensino Técnico e Universitário
            </h2>
            <p className={`text-xs sm:text-sm mt-2 ${
              isLight ? 'text-slate-600' : 'text-slate-400'
            }`}>
              Desenvolvido sob padrões rigorosos de segurança e soberania de dados.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className={`p-6 rounded-2xl border space-y-3 flex flex-col justify-between transition-shadow ${
              isLight ? 'bg-white border-slate-200 shadow-sm hover:shadow-md' : 'bg-slate-900/70 border-slate-800'
            }`}>
              <div className="space-y-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isLight ? 'bg-sky-50 border border-sky-200 text-sky-600' : 'bg-sky-500/10 border border-sky-500/20 text-sky-400'
                }`}>
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Inscrições &amp; Matrículas Digitais
                </h3>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Recepção e triagem de candidaturas online, envio de documentos e gestão de turmas com redução de filas.
                </p>
              </div>
              {onOpenOnlineRegistration && (
                <button
                  type="button"
                  onClick={() => onOpenOnlineRegistration()}
                  className={`mt-3 w-full py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    isLight
                      ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-700'
                      : 'bg-sky-500/10 hover:bg-sky-500/20 border-sky-500/30 text-sky-400 hover:text-sky-300'
                  }`}
                >
                  <span>Fazer Inscrição Agora</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className={`p-6 rounded-2xl border space-y-3 transition-shadow ${
              isLight ? 'bg-white border-slate-200 shadow-sm hover:shadow-md' : 'bg-slate-900/70 border-slate-800'
            }`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isLight ? 'bg-emerald-50 border border-emerald-200 text-emerald-600' : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
              }`}>
                <Award className="w-5 h-5" />
              </div>
              <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Certificados &amp; Selo SIVEC
              </h3>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Emissão segura de diplomas com hash criptográfico, código QR de validação e rastreamento oficial.
              </p>
            </div>

            <div className={`p-6 rounded-2xl border space-y-3 transition-shadow ${
              isLight ? 'bg-white border-slate-200 shadow-sm hover:shadow-md' : 'bg-slate-900/70 border-slate-800'
            }`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isLight ? 'bg-cyan-50 border border-cyan-200 text-cyan-600' : 'bg-cyan-500/10 border border-cyan-500/20 text-cyan-400'
              }`}>
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className={`text-base font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Pagamentos M-Pesa &amp; e-Mola
              </h3>
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Conciliação financeira de propinas e taxas escolares em tempo real com emissão imediata de recibos.
              </p>
            </div>

          </div>

          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => onOpenAuthModal('google')}
              className={`inline-flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer ${
                isLight ? 'text-sky-600 hover:text-sky-700' : 'text-sky-400 hover:text-sky-300'
              }`}
            >
              <span>Aceda ao seu painel institucional autorizado</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      </section>

      {/* Course Details Modal */}
      {selectedCourseDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className={`relative w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col ${
            isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
          }`}>
            {/* Header Image */}
            <div className="relative h-48 w-full overflow-hidden bg-slate-100 shrink-0">
              <img
                src={selectedCourseDetails.image}
                alt={selectedCourseDetails.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              
              <button
                type="button"
                onClick={() => setSelectedCourseDetails(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-4 left-5 right-5 text-white">
                <span className="px-2.5 py-1 rounded-md bg-sky-500 text-white text-[11px] font-black uppercase tracking-wider">
                  {selectedCourseDetails.category}
                </span>
                <h3 className="text-xl font-black mt-1 text-white">
                  {selectedCourseDetails.name}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-200 mt-1">
                  <InstitutionLogoBadge
                    institution={{
                      id: selectedCourseDetails.institutionId,
                      name: selectedCourseDetails.instName,
                      sigla: selectedCourseDetails.instCode,
                      logoUrl: selectedCourseDetails.instLogoUrl,
                      emblemUrl: selectedCourseDetails.instEmblemUrl,
                      institutionalColors: selectedCourseDetails.instPrimaryColor
                        ? { primary: selectedCourseDetails.instPrimaryColor }
                        : undefined
                    }}
                    size="xs"
                    rounded="lg"
                    className="!w-5 !h-5"
                  />
                  <span>
                    Oferecido por: <strong>{selectedCourseDetails.instName}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div>
                <h4 className="font-bold text-sm mb-1.5 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-sky-500" />
                  <span>Descrição Geral do Curso</span>
                </h4>
                <p className={`leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  {selectedCourseDetails.description || 'Formação profissional com módulos teóricos e práticos, materiais didáticos e certificação reconhecida.'}
                </p>
              </div>

              {/* Informações Estruturais */}
              <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
              }`}>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono">Duração</span>
                  <div className="font-bold text-sm mt-0.5">{selectedCourseDetails.duration || 'Consultar'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono">Inscrição</span>
                  <div className="font-bold text-sm mt-0.5">
                    {selectedCourseDetails.price > 0 ? `${selectedCourseDetails.price.toLocaleString()} MT` : 'Consultar'}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono">Modalidade</span>
                  <div className="font-bold text-sm mt-0.5">{selectedCourseDetails.modality || 'Presencial'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-mono">Mensalidade</span>
                  <div className="font-bold text-sm mt-0.5 text-emerald-600 dark:text-emerald-400">
                    {selectedCourseDetails.monthlyFee > 0
                      ? `${selectedCourseDetails.monthlyFee.toLocaleString()} MT`
                      : 'Consultar'}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Disponibilidade de Vagas:</span>
                  <span className={`font-bold ${
                    isCourseSoldOut(selectedCourseDetails) ? 'text-rose-500' : 'text-emerald-500'
                  }`}>
                    {isCourseSoldOut(selectedCourseDetails)
                      ? 'Esgotado (0 vagas disponíveis)'
                      : getRemainingVacancies(selectedCourseDetails) !== null
                        ? `${getRemainingVacancies(selectedCourseDetails)} de ${selectedCourseDetails.vacancies} vagas disponíveis`
                        : 'Vagas abertas'}
                  </span>
                </div>
              </div>

              {/* Requisitos */}
              {selectedCourseDetails.requirements && selectedCourseDetails.requirements.length > 0 && (
                <div>
                  <h4 className="font-bold text-sm mb-2">Requisitos de Ingresso:</h4>
                  <ul className="space-y-1.5">
                    {selectedCourseDetails.requirements.map((req, i) => (
                      <li key={i} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Certificação */}
              <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
                isLight ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950' : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
              }`}>
                <Award className="w-6 h-6 text-emerald-500 shrink-0" />
                <div>
                  <div className="font-bold text-xs">Certificação Oficial Acreditada:</div>
                  <div className="text-xs font-medium mt-0.5">{selectedCourseDetails.certificate || 'Certificado de Formação Profissional Acreditado pelo SIVEC'}</div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex items-center justify-between gap-3 shrink-0 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
            }`}>
              <button
                type="button"
                onClick={() => setSelectedCourseDetails(null)}
                className={`px-4 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  isLight ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Fechar
              </button>

              <div className="flex items-center gap-2">
                {(() => {
                  const modalWhatsApp = validateAndFormatInternationalPhone(
                    selectedCourseDetails.instWhatsapp || selectedCourseDetails.instPhone
                  );
                  if (!modalWhatsApp) return null;
                  const modalMsg = encodeURIComponent(`Olá ${selectedCourseDetails.instName}! Gostaria de saber mais informações sobre o curso de "${selectedCourseDetails.name}".`);
                  return (
                    <a
                      href={`https://wa.me/${modalWhatsApp}?text=${modalMsg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      title="Saber mais no WhatsApp institucional"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Saber mais</span>
                    </a>
                  );
                })()}

                <button
                  type="button"
                  disabled={isCourseSoldOut(selectedCourseDetails)}
                  onClick={() => {
                    if (isCourseSoldOut(selectedCourseDetails)) return;
                    const courseName = selectedCourseDetails.name;
                    const slug = selectedCourseDetails.instSlug;
                    setSelectedCourseDetails(null);
                    if (onOpenOnlineRegistration) {
                      onOpenOnlineRegistration(courseName, slug);
                    } else {
                      navigate('inscricao_publica', { inst: slug });
                    }
                  }}
                  className={`px-6 py-2.5 rounded-xl font-bold text-xs shadow-md transition flex items-center gap-2 ${
                    isCourseSoldOut(selectedCourseDetails)
                      ? 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                      : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white cursor-pointer'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>{isCourseSoldOut(selectedCourseDetails) ? 'Vagas Esgotadas' : 'Inscrever-se neste Curso'}</span>
                  {!isCourseSoldOut(selectedCourseDetails) && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className={`py-8 border-t text-xs ${
        isLight ? 'border-slate-200 bg-slate-50 text-slate-500' : 'border-slate-800/80 bg-slate-950 text-slate-400'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <GraduationCap className={`w-4 h-4 ${isLight ? 'text-sky-600' : 'text-sky-400'}`} />
            <span className={`font-bold font-mono ${isLight ? 'text-slate-900' : 'text-white'}`}>SIGAR PRO</span>
            <span className="text-slate-400">|</span>
            <span>Moztechwave Tecnologia</span>
          </div>

          <div className="flex items-center gap-6">
            {onOpenJobsPortal && (
              <button onClick={onOpenJobsPortal} className={`transition-colors cursor-pointer font-semibold ${isLight ? 'hover:text-slate-900' : 'hover:text-white'}`}>
                Vagas de Emprego
              </button>
            )}
            <button onClick={onOpenHelp} className={`transition-colors cursor-pointer ${isLight ? 'hover:text-slate-900' : 'hover:text-white'}`}>
              Ajuda
            </button>
            <button onClick={onOpenPublicVerify} className={`transition-colors cursor-pointer ${isLight ? 'hover:text-slate-900' : 'hover:text-white'}`}>
              Verificação
            </button>
            <button onClick={onOpenRegisterInstitution} className={`transition-colors cursor-pointer ${isLight ? 'hover:text-slate-900' : 'hover:text-white'}`}>
              Registar Instituição
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
};
