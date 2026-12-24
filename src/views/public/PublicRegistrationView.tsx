import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  Clock,
  Calendar,
  FileText,
  CreditCard,
  ShieldCheck,
  Upload,
  ArrowRight,
  ArrowLeft,
  Check,
  Printer,
  MessageCircle,
  Search,
  RotateCcw,
  QrCode,
  AlertTriangle,
  School,
  User,
  HelpCircle,
  XCircle,
  BookOpen,
  Camera,
  HeartHandshake,
  Building2,
  MapPin,
  KeyRound,
  Briefcase,
  ChevronRight,
  Loader2
} from 'lucide-react';
import { PORTAL_BACKDROPS, resolveCourseCoverImage } from '../../assets/institutionalMedia';
import confetti from 'canvas-confetti';
import { RealQRCode } from '../../components/common/RealQRCode';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';
import { PROVINCES_MOZAMBIQUE } from '../../data/mockData';
import { doc, getDoc, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, handleFirestoreError, OperationType } from '../../services/firebase';
import {
  Institution,
  RegistrationApplication,
  PublicInstitution,
  OnlineCourseConfig,
  toCanonicalRole
} from '../../types';
import {
  extractPublishedPublicCourses,
  extractSlugFromLocation,
  fetchPublishedPublicInstitutionStrict,
  findMatchingOnlineCourseId,
  resolveInstitutionSlug,
  resolvePublicInstitutionStrictWithAliases,
  subscribePublicInstitutionsCatalog,
  compressImageToBase64,
  generateSecureInvitationToken,
  normalizeSlug
} from '../../services/publicInstitutionService';
import { seedMoztechwaveCoursesAndVacancies } from '../../services/moztechwaveBootstrap';
import { bootstrapAndPublishCeuAzul } from '../../services/ceuAzulBootstrap';
import {
  computeSha256Hex,
  createEmptyOnlineRegistrationConfig,
  getConfiguredDocuments,
  getRemainingVacancies,
  isCourseSoldOut,
  isQuestionVisible,
  normalizeFieldRequirement,
  NormalizedRequirement,
  sanitizeFirestoreData,
  validateAndFormatInternationalPhone,
  validateFullRegistration,
  validateRegistrationStep
} from '../../utils/registrationConfigUtils';
import {
  calculateApplicationAttachmentsByteSize,
  getUtf8Bytes,
  MAX_PUBLIC_DOC_IMAGE_RAW_BYTES,
  MAX_PUBLIC_DOC_PDF_BYTES,
  MAX_PUBLIC_DOCS_TOTAL_BYTES,
  readPdfFileAsValidatedDataUrl
} from '../../utils/documentPreviewUtils';

export { validateAndFormatInternationalPhone };

/**
 * Extrai o slug institucional a partir da URL (hash, pathname ou search query).
 */
function extractSlugFromBrowser(): string {
  if (typeof window === 'undefined') return '';
  return extractSlugFromLocation(
    window.location.pathname,
    window.location.hash,
    window.location.search
  );
}

/**
 * Oculta PII do candidato para consulta pública segura.
 * Mostra apenas as iniciais e o último apelido (ex.: "Ca•••••• Munguambe").
 */
export function maskCandidateName(fullName: string): string {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2) + '••••••';
  }
  const first = parts[0];
  const last = parts[parts.length - 1];
  return `${first.slice(0, 2)}•••••• ${last}`;
}

/**
 * Converte de forma segura Firestore Timestamp, string ou Date para texto legível.
 */
export function formatFirestoreTimestamp(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') {
    return val.toDate().toLocaleString('pt-MZ');
  }
  if (val.seconds !== undefined) {
    return new Date(val.seconds * 1000).toLocaleString('pt-MZ');
  }
  if (val instanceof Date) {
    return val.toLocaleString('pt-MZ');
  }
  return String(val);
}

export const PublicRegistrationView: React.FC = () => {
  const {
    allInstitutions,
    activeInstitution,
    activeRole,
    authorizedRoles,
    userProfile,
    addApplication,
    firebaseUser,
    loginWithGoogle,
    syncAllCoursesToOnlinePortal,
    navigate,
    routeParams,
    openWhatsAppMessage,
    setPublicPortalIdentity,
    themeMode
  } = useApp();
  const { success: toastSuccess, error: toastError, warning: toastWarning } = useToast();
  const [isPublishingFromPortal, setIsPublishingFromPortal] = useState(false);

  const isLight = themeMode === 'branco';

  // URL slug sincronizado dinamicamente com hash/popstate/routeParams
  const routeParamSlug = normalizeSlug(String(routeParams?.inst || routeParams?.slug || ''));
  const [urlSlug, setUrlSlug] = useState<string>(() => extractSlugFromBrowser() || routeParamSlug);
  const [isPreviewModeParam, setIsPreviewModeParam] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'true';
  });

  const routeParamCourse = String(routeParams?.course || routeParams?.courseId || '').trim();
  const [requestedCourseParam, setRequestedCourseParam] = useState<string>(() => {
    if (routeParamCourse) return routeParamCourse;
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('course') || params.get('courseId') || '').trim();
  });

  useEffect(() => {
    const syncSlug = () => {
      const next = extractSlugFromBrowser() || routeParamSlug;
      setUrlSlug(next);
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        setIsPreviewModeParam(params.get('preview') === 'true');
        const nextCourse = routeParamCourse || (params.get('course') || params.get('courseId') || '').trim();
        setRequestedCourseParam(nextCourse);
      } else if (routeParamCourse) {
        setRequestedCourseParam(routeParamCourse);
      }
    };
    syncSlug();
    window.addEventListener('hashchange', syncSlug);
    window.addEventListener('popstate', syncSlug);
    return () => {
      window.removeEventListener('hashchange', syncSlug);
      window.removeEventListener('popstate', syncSlug);
    };
  }, [routeParamSlug, routeParamCourse]);

  // Resolução Assíncrona e Isolada da Instituição Pública
  const [resolvedPublicInst, setResolvedPublicInst] = useState<PublicInstitution | null>(null);
  const [isPortalPublishedRemotely, setIsPortalPublishedRemotely] = useState<boolean>(true);
  const [isLoadingInst, setIsLoadingInst] = useState<boolean>(true);
  const [slugNotFound, setSlugNotFound] = useState<boolean>(false);
  const [instLoadError, setInstLoadError] = useState<string | null>(null);
  const [noSlugDirectoryMode, setNoSlugDirectoryMode] = useState<boolean>(false);
  const [directoryInstitutions, setDirectoryInstitutions] = useState<PublicInstitution[]>([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState<boolean>(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [expandedDirectoryInsts, setExpandedDirectoryInsts] = useState<Record<string, boolean>>({});

  // Active Main View Tab & Step State
  const [activeTab, setActiveTab] = useState<'formulario' | 'consultar'>('formulario');
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedCandidate, setSubmittedCandidate] = useState<RegistrationApplication | null>(null);
  const [stepErrors, setStepErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Limpar todo o estado do formulário ao mudar de slug/instituição (zero contaminação cruzada)
  useEffect(() => {
    setSubmittedCandidate(null);
    setCurrentStep(1);
    setSelectedCourseId('');
    setFullName('');
    setDocumentNumber('');
    setNuit('');
    setBirthDate('');
    setGender('');
    setPhone('');
    setGuardianPhone('');
    setEmail('');
    setProvince('');
    setCity('');
    setAddress('');
    setGuardianName('');
    setGuardianRelationship('');
    setAuthorizedPickupPersons('');
    setPreviousSchool('');
    setCandidatePhotoUrl('');
    setCustomAnswers({});
    setUploadedDocs({});
    setPaymentTxCode('');
    setMpesaNumber('');
    setPaymentReferenceSubmitted(false);
    setTermsAccepted(false);
    setPrivacyAccepted(false);
    setStepErrors([]);
    setFieldErrors({});
    setLookedUpApplication(null);
    setLookupAttempted(false);
    setSearchCode('');
    setCourseCategoryFilter('todos');
  }, [urlSlug]);

  // Efeito de resolução estrita via publicInstitutions/{slug} e _index
  // Pré-visualização administrativa (?preview=true) exige utilizador autenticado COM papel administrativo autorizado para a instituição alvo
  const authorizedPreviewPool = useMemo(() => {
    if (!isPreviewModeParam || !firebaseUser) return [];
    const canonicalActive = toCanonicalRole(activeRole);
    const allUserRoles = [
      canonicalActive,
      ...(authorizedRoles || []).map((r) => toCanonicalRole(r)),
      ...(userProfile?.role ? [toCanonicalRole(userProfile.role)] : []),
      ...(Array.isArray(userProfile?.roles) ? userProfile.roles.map((r) => toCanonicalRole(r)) : [])
    ];
    const isSuperAdmin =
      allUserRoles.includes('SUPER_ADMIN') ||
      (firebaseUser.emailVerified === true &&
        firebaseUser.email?.toLowerCase() === 'moztechwavenacala8@gmail.com');

    if (isSuperAdmin) {
      return allInstitutions;
    }

    const adminPreviewRoles = new Set(['ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA', 'FINANCEIRO']);
    const hasAdminRole = allUserRoles.some((r) => adminPreviewRoles.has(r));
    if (!hasAdminRole) return [];

    const allowedInstIds = new Set<string>(
      [
        userProfile?.institutionId,
        activeInstitution?.id,
        ...(Array.isArray(userProfile?.institutionIds) ? userProfile.institutionIds : []),
        ...(Array.isArray(userProfile?.ownedInstitutions) ? userProfile.ownedInstitutions : [])
      ].filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    );

    return allInstitutions.filter((inst) => inst?.id && allowedInstIds.has(inst.id));
  }, [isPreviewModeParam, firebaseUser, activeRole, authorizedRoles, userProfile, activeInstitution?.id, allInstitutions]);

  const isPreviewAuthorized = isPreviewModeParam && Boolean(firebaseUser) && authorizedPreviewPool.length > 0;

  useEffect(() => {
    let isCancelled = false;

    if (!urlSlug) {
      setResolvedPublicInst(null);
      setSlugNotFound(false);
      setInstLoadError(null);
      setNoSlugDirectoryMode(true);
      setIsLoadingInst(false);
      setIsLoadingDirectory(true);
      setDirectoryError(null);

      const unsubscribe = subscribePublicInstitutionsCatalog(
        (list) => {
          if (isCancelled) return;
          setDirectoryInstitutions(list);
          setDirectoryError(null);
          setIsLoadingDirectory(false);
        },
        (errMessage) => {
          if (isCancelled) return;
          setDirectoryInstitutions([]);
          setDirectoryError(errMessage || 'Erro ao carregar catálogo de instituições públicas.');
          setIsLoadingDirectory(false);
        }
      );

      return () => {
        isCancelled = true;
        unsubscribe();
      };
    }

    setNoSlugDirectoryMode(false);
    setIsLoadingInst(true);
    setInstLoadError(null);
    resolvePublicInstitutionStrictWithAliases(urlSlug, {
      isPreviewMode: isPreviewAuthorized,
      previewPool: isPreviewAuthorized ? authorizedPreviewPool : undefined
    })
      .then(result => {
        if (isCancelled) return;
        if (result.error) {
          setResolvedPublicInst(null);
          setIsPortalPublishedRemotely(false);
          setSlugNotFound(false);
          setInstLoadError(result.error);
        } else if (result.institution) {
          setResolvedPublicInst(result.institution);
          setIsPortalPublishedRemotely(result.isRemote === true);
          setSlugNotFound(false);
          setInstLoadError(null);
        } else {
          setResolvedPublicInst(null);
          setIsPortalPublishedRemotely(false);
          setSlugNotFound(true);
          setInstLoadError(null);
        }
        setIsLoadingInst(false);
      })
      .catch(err => {
        console.warn('Erro ao resolver instituição pública:', err);
        if (!isCancelled) {
          setResolvedPublicInst(null);
          setSlugNotFound(false);
          setInstLoadError(err?.message || 'Erro ao consultar o portal público.');
          setIsLoadingInst(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [urlSlug, isPreviewAuthorized, authorizedPreviewPool]);

  const canAuthenticatedStaffPublishPortal = useMemo(() => {
    if (!firebaseUser?.uid) return false;
    const rolesPool = [
      toCanonicalRole(activeRole),
      ...(authorizedRoles || []).map((r) => toCanonicalRole(r)),
      ...(userProfile?.role ? [toCanonicalRole(userProfile.role)] : [])
    ];
    const isSuper =
      rolesPool.includes('SUPER_ADMIN') ||
      (firebaseUser.emailVerified === true &&
        firebaseUser.email?.toLowerCase() === 'moztechwavenacala8@gmail.com');
    const isVerifiedCeuAzulDir =
      firebaseUser.emailVerified === true &&
      firebaseUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com';
    const isStaffPublisher =
      isSuper ||
      isVerifiedCeuAzulDir ||
      rolesPool.some((r) => ['ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(r));
    if (!isStaffPublisher) return false;

    if (!urlSlug || isSuper) return true;

    if (urlSlug === 'ceu-azul-nacala' && isVerifiedCeuAzulDir) {
      return true;
    }

    const ownedPool = [
      activeInstitution,
      ...allInstitutions.filter((inst) => {
        const instId = inst?.id;
        if (!instId) return false;
        return (
          instId === userProfile?.institutionId ||
          instId === activeInstitution?.id ||
          (Array.isArray(userProfile?.institutionIds) && userProfile.institutionIds.includes(instId)) ||
          (Array.isArray(userProfile?.ownedInstitutions) && userProfile.ownedInstitutions.includes(instId))
        );
      })
    ].filter((inst) => Boolean(inst?.id));

    return ownedPool.some(
      (inst) =>
        resolveInstitutionSlug(inst) === urlSlug ||
        (Array.isArray(inst.slugAliases) && inst.slugAliases.some((a) => normalizeSlug(a) === urlSlug))
    );
  }, [firebaseUser, activeRole, authorizedRoles, userProfile, urlSlug, activeInstitution, allInstitutions]);

  const handlePublishPortalDirectly = async (targetSlugInput?: string) => {
    if (!firebaseUser?.uid || isPublishingFromPortal) return;
    setIsPublishingFromPortal(true);
    try {
      const targetSlug = normalizeSlug(targetSlugInput || urlSlug || '');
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

      const isCeuDir =
        firebaseUser.emailVerified === true &&
        firebaseUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com';

      let publishedOk = false;
      let localOnly = false;
      let errMsg = '';
      const mozSlugs = new Set(['moztechwave', 'cftpm', 'cftpm-moztechwave', 'cftpm-nacala', 'inst-1', 'mtw-cf-0001']);
      const ceuSlugs = new Set(['ceu-azul-nacala', 'ceu-azul', 'centro-infantil-ceu-azul']);

      if (targetSlug) {
        if (mozSlugs.has(targetSlug)) {
          const res = await seedMoztechwaveCoursesAndVacancies(actor, {
            force: false,
            currentInstitution: activeInstitution?.id === 'inst-1' ? activeInstitution : null
          });
          publishedOk = res.portalPublished;
          if (res.localSyncedOnly) localOnly = true;
          errMsg = res.portalError || res.warnings[0] || '';
        } else if (ceuSlugs.has(targetSlug)) {
          const res = await bootstrapAndPublishCeuAzul(firebaseUser.uid, {
            force: true,
            currentInstitution: activeInstitution?.id === 'ceu-azul-nacala' ? activeInstitution : null
          });
          publishedOk = res.portalPublished;
          if (res.localSyncedOnly) localOnly = true;
          errMsg = res.portalError || '';
        } else {
          const instPool = [activeInstitution, ...allInstitutions].filter((i): i is Institution => Boolean(i?.id));
          const matchedInst = instPool.find(
            (inst) =>
              resolveInstitutionSlug(inst) === targetSlug ||
              normalizeSlug(inst.id) === targetSlug ||
              (Array.isArray(inst.slugAliases) && inst.slugAliases.some((a) => normalizeSlug(a) === targetSlug))
          );
          const fallbackInstId = matchedInst?.id || resolvedPublicInst?.institutionId || activeInstitution?.id;
          if (fallbackInstId) {
            const res = await syncAllCoursesToOnlinePortal(fallbackInstId);
            publishedOk = res.status === 'success';
            if (res.localSyncedOnly) localOnly = true;
            errMsg = res.error || res.reason || '';
          }
        }
      } else {
        if (activeInstitution?.id === 'inst-1' || isSuper) {
          const res = await seedMoztechwaveCoursesAndVacancies(actor, {
            force: false,
            currentInstitution: activeInstitution?.id === 'inst-1' ? activeInstitution : null
          });
          publishedOk = res.portalPublished;
          if (res.localSyncedOnly) localOnly = true;
          errMsg = res.portalError || res.warnings[0] || '';
        }
        if (activeInstitution?.id === 'ceu-azul-nacala' || isCeuDir || isSuper) {
          const res = await bootstrapAndPublishCeuAzul(firebaseUser.uid, {
            force: true,
            currentInstitution: activeInstitution?.id === 'ceu-azul-nacala' ? activeInstitution : null
          });
          publishedOk = publishedOk || res.portalPublished;
          if (res.localSyncedOnly) localOnly = true;
          if (!res.portalPublished && res.portalError && !errMsg) errMsg = res.portalError;
        }
        if (activeInstitution?.id && activeInstitution.id !== 'inst-1' && activeInstitution.id !== 'ceu-azul-nacala') {
          const res = await syncAllCoursesToOnlinePortal(activeInstitution.id);
          publishedOk = publishedOk || res.status === 'success';
          if (res.localSyncedOnly) localOnly = true;
          if (res.status !== 'success' && (res.error || res.reason) && !errMsg) {
            errMsg = res.error || res.reason || '';
          }
        }
      }

      if (targetSlug) {
        const resolved = await resolvePublicInstitutionStrictWithAliases(targetSlug);
        if (resolved.institution) {
          setResolvedPublicInst(resolved.institution);
          setIsPortalPublishedRemotely(resolved.isRemote === true);
          setSlugNotFound(false);
          setInstLoadError(null);
          if (resolved.isRemote === true) {
            const refreshedCourses = extractPublishedPublicCourses([resolved.institution]);
            if (refreshedCourses.length > 0 || !errMsg) {
              publishedOk = true;
              localOnly = false;
            }
          }
        }
      }

      if (publishedOk && localOnly) {
        toastWarning(
          'Sincronizado Apenas no Catálogo Local',
          'O curso e o portal ficaram disponíveis apenas no catálogo local; a escrita remota em publicInstitutions foi bloqueada.'
        );
      } else if (publishedOk) {
        toastSuccess('Portal Publicado', 'O portal e os cursos foram publicados em publicInstitutions.');
      } else if (errMsg) {
        toastError('Falha ao Publicar Portal', errMsg);
      }
    } catch (err: any) {
      toastError('Erro ao Publicar Portal', err?.message || 'Não foi possível publicar o portal.');
    } finally {
      setIsPublishingFromPortal(false);
    }
  };

  const handleGoogleSignInAndPublish = async (targetSlugInput?: string) => {
    if (isPublishingFromPortal) return;
    setIsPublishingFromPortal(true);
    try {
      const signedUser = await loginWithGoogle();
      if (!signedUser?.uid) return;
      const targetSlug = normalizeSlug(targetSlugInput || urlSlug || '');
      const isSuper =
        signedUser.emailVerified === true &&
        signedUser.email?.toLowerCase() === 'moztechwavenacala8@gmail.com';
      const isCeuDir =
        signedUser.emailVerified === true &&
        signedUser.email?.toLowerCase() === 'jafimpaulo8@gmail.com';

      let publishedOk = false;
      let localOnly = false;
      let errMsg = '';

      if (isSuper || targetSlug === 'moztechwave') {
        const res = await seedMoztechwaveCoursesAndVacancies(
          {
            uid: signedUser.uid,
            name: signedUser.displayName || signedUser.email || 'Administração',
            role: isSuper ? 'SUPER_ADMIN' : 'DIRETOR',
            email: signedUser.email || undefined,
            emailVerified: signedUser.emailVerified === true,
            isSuperAdmin: isSuper
          },
          { force: false }
        );
        publishedOk = res.portalPublished;
        if (res.localSyncedOnly) localOnly = true;
        errMsg = res.portalError || res.warnings[0] || '';
      }

      if (isCeuDir || (isSuper && (!targetSlug || targetSlug === 'ceu-azul-nacala'))) {
        const res = await bootstrapAndPublishCeuAzul(signedUser.uid, { force: true });
        publishedOk = publishedOk || res.portalPublished;
        if (res.localSyncedOnly) localOnly = true;
        if (!res.portalPublished && res.portalError && !errMsg) errMsg = res.portalError;
      }

      if (targetSlug) {
        const resolved = await resolvePublicInstitutionStrictWithAliases(targetSlug);
        if (resolved.institution) {
          setResolvedPublicInst(resolved.institution);
          setIsPortalPublishedRemotely(resolved.isRemote === true);
          setSlugNotFound(false);
          setInstLoadError(null);
          if (resolved.isRemote === true) {
            publishedOk = true;
            localOnly = false;
          }
        }
      }

      if (publishedOk && localOnly) {
        toastWarning(
          'Sincronizado Apenas no Catálogo Local',
          'Sessão autenticada, mas os dados ficaram apenas no catálogo local por restrição de escrita remota em publicInstitutions.'
        );
      } else if (publishedOk) {
        toastSuccess('Portal Publicado', 'Sessão autenticada e portal publicado com sucesso.');
      } else if (errMsg) {
        toastError('Publicação Pendente', errMsg);
      }
    } catch (err: any) {
      toastError('Erro ao Autenticar/Publicar', err?.message || 'Não foi possível iniciar sessão e publicar.');
    } finally {
      setIsPublishingFromPortal(false);
    }
  };

  useEffect(() => {
    if (resolvedPublicInst && !slugNotFound && !instLoadError) {
      setPublicPortalIdentity({
        officialName: resolvedPublicInst.name,
        logoUrl: resolvedPublicInst.logoUrl,
        emblemUrl: resolvedPublicInst.emblemUrl,
        faviconUrl: resolvedPublicInst.faviconUrl || resolvedPublicInst.logoUrl || resolvedPublicInst.emblemUrl,
        institutionId: resolvedPublicInst.institutionId,
        slug: resolvedPublicInst.slug
      });
    } else {
      setPublicPortalIdentity(null);
    }
    return () => {
      setPublicPortalIdentity(null);
    };
  }, [resolvedPublicInst, slugNotFound, instLoadError, setPublicPortalIdentity]);

  useEffect(() => {
    if (!resolvedPublicInst?.institutionId || slugNotFound || instLoadError) {
      return;
    }

    const slugForLiveConfig = !isPreviewAuthorized ? resolvedPublicInst.slug : '';
    const unsubPublicInst = slugForLiveConfig
      ? onSnapshot(
          doc(db, 'publicInstitutions', slugForLiveConfig),
          (snap) => {
            if (!snap.exists()) return;
            const liveData = snap.data() as PublicInstitution;
            if ((liveData as any)?.published !== false && liveData?.institutionId === resolvedPublicInst.institutionId) {
              setIsPortalPublishedRemotely(true);
              setResolvedPublicInst((prev) => (prev ? { ...prev, ...liveData, slug: prev.slug } : liveData));
            }
          },
          () => {
            // Silent ignore if preview or rules block live snapshot
          }
        )
      : () => {};

    return () => {
      unsubPublicInst();
    };
  }, [resolvedPublicInst?.institutionId, resolvedPublicInst?.slug, slugNotFound, instLoadError, isPreviewAuthorized]);

  // Identificação do tipo institucional para rótulos contextuais
  const isChildCenter = useMemo(() => {
    if (!resolvedPublicInst) return false;
    const type = (resolvedPublicInst.type || '').toLowerCase();
    return type === 'centro_infantil';
  }, [resolvedPublicInst]);

  // Configuração efetiva estritamente da instituição resolvida (sem valores de outra instituição)
  const effectiveConfig = useMemo(() => {
    if (resolvedPublicInst?.onlineRegistrationConfig) {
      return resolvedPublicInst.onlineRegistrationConfig;
    }
    return createEmptyOnlineRegistrationConfig(
      resolvedPublicInst
        ? {
            id: resolvedPublicInst.institutionId,
            name: resolvedPublicInst.name,
            type: resolvedPublicInst.type as any,
            phone: resolvedPublicInst.phone,
            whatsapp: resolvedPublicInst.whatsapp,
            email: resolvedPublicInst.email
          }
        : null
    );
  }, [resolvedPublicInst]);

  // Número de WhatsApp validado e formatado internacionalmente (oculto se inexistente ou inválido)
  const validatedWhatsAppNumber = useMemo(() => {
    if (!resolvedPublicInst) return null;
    return (
      validateAndFormatInternationalPhone(effectiveConfig.contactWhatsapp) ||
      validateAndFormatInternationalPhone(resolvedPublicInst.whatsapp) ||
      validateAndFormatInternationalPhone(effectiveConfig.contactPhone) ||
      validateAndFormatInternationalPhone(resolvedPublicInst.phone)
    );
  }, [resolvedPublicInst, effectiveConfig]);

  // Helper de obrigatoriedade de campo (obrigatorio | opcional | oculto)
  const reqOf = (
    key: string,
    fallback: NormalizedRequirement = 'opcional'
  ): NormalizedRequirement => {
    return normalizeFieldRequirement(effectiveConfig.requiredFields?.[key], fallback);
  };

  // Modo Privado / Convite Direto
  const [isPrivateMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const search = window.location.search || '';
    const hash = window.location.hash || '';
    return search.includes('token=') || hash.includes('token=') || hash.includes('inscricao_privada');
  });

  const [privateTokenParam] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('token') || '';
  });

  // Termos e Privacidade
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  // Cursos / Salas ativos da instituição
  const activeCourses: OnlineCourseConfig[] = useMemo(() => {
    return (effectiveConfig.coursesConfig || []).filter(c => c.active !== false);
  }, [effectiveConfig]);

  const [courseCategoryFilter, setCourseCategoryFilter] = useState<string>('todos');

  const courseCategories = useMemo(() => {
    return Array.from(
      new Set(
        activeCourses
          .map(c => (c.category || '').trim())
          .filter(Boolean)
      )
    );
  }, [activeCourses]);

  const displayedCourses = useMemo(() => {
    if (courseCategoryFilter === 'todos') return activeCourses;
    return activeCourses.filter(c => (c.category || '').trim() === courseCategoryFilter);
  }, [activeCourses, courseCategoryFilter]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const lastAppliedRequestedCourseRef = useRef<string>('');

  useEffect(() => {
    const availableCourses = activeCourses.filter(c => !isCourseSoldOut(c));
    if (availableCourses.length === 0) {
      setSelectedCourseId('');
      return;
    }

    const requestedMatchId = findMatchingOnlineCourseId(availableCourses, requestedCourseParam);
    if (
      requestedMatchId &&
      (lastAppliedRequestedCourseRef.current !== `${urlSlug}::${requestedCourseParam}` ||
        !availableCourses.some(c => c.courseId === selectedCourseId))
    ) {
      lastAppliedRequestedCourseRef.current = `${urlSlug}::${requestedCourseParam}`;
      setSelectedCourseId(requestedMatchId);
      return;
    }

    if (!availableCourses.some(c => c.courseId === selectedCourseId)) {
      setSelectedCourseId(requestedMatchId || availableCourses[0].courseId);
    }
  }, [activeCourses, selectedCourseId, requestedCourseParam, urlSlug]);

  const selectedCourse = useMemo(() => {
    return activeCourses.find(c => c.courseId === selectedCourseId);
  }, [activeCourses, selectedCourseId]);

  const availableRegimes = useMemo(() => {
    if (selectedCourse?.regimes && selectedCourse.regimes.length > 0) {
      return selectedCourse.regimes;
    }
    return isChildCenter ? ['Laboral'] : ['Laboral', 'Pós-Laboral', 'Online'];
  }, [selectedCourse, isChildCenter]);

  const availableShifts = useMemo(() => {
    if (selectedCourse?.shifts && selectedCourse.shifts.length > 0) {
      return selectedCourse.shifts;
    }
    return isChildCenter ? ['Manhã', 'Tarde', 'Integral'] : ['Manhã', 'Tarde', 'Noite'];
  }, [selectedCourse, isChildCenter]);

  const [regime, setRegime] = useState<string>('Laboral');
  const [shift, setShift] = useState<string>('Manhã');

  useEffect(() => {
    if (availableRegimes.length > 0 && !availableRegimes.includes(regime as any)) {
      setRegime(availableRegimes[0]);
    }
    if (availableShifts.length > 0 && !availableShifts.includes(shift)) {
      setShift(availableShifts[0]);
    }
  }, [availableRegimes, availableShifts, regime, shift]);

  // Campos Pessoais (sem valores hardcoded falsos)
  const [fullName, setFullName] = useState('');
  const [documentType, setDocumentType] = useState<'BI' | 'Passaporte' | 'DIRE' | 'Cédula'>(() =>
    isChildCenter ? 'Cédula' : 'BI'
  );
  const [documentNumber, setDocumentNumber] = useState('');
  const [nuit, setNuit] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<string>('');
  const [phone, setPhone] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  // Encarregados & Pessoas autorizadas
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState('');
  const [authorizedPickupPersons, setAuthorizedPickupPersons] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');

  // Fotografia tipo passe (comprimida <= 150 KB)
  const [candidatePhotoUrl, setCandidatePhotoUrl] = useState<string>('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  // Questionário customizado
  const visibleQuestions = useMemo(() => {
    return (effectiveConfig.customQuestions || []).filter(isQuestionVisible);
  }, [effectiveConfig]);
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});

  // Documentos configurados pela instituição
  const configuredDocuments = useMemo(() => {
    return getConfiguredDocuments(effectiveConfig);
  }, [effectiveConfig]);

  const [uploadedDocs, setUploadedDocs] = useState<
    Record<string, { fileName: string; fileSize: string; mimeType?: string; dataUrl?: string; uploadedAt: string }>
  >({});
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const [pendingDocTitle, setPendingDocTitle] = useState<string | null>(null);

  // Pagamento
  const [paymentMethod, setPaymentMethod] = useState<'M-Pesa' | 'e-Mola' | 'BIM' | 'Presencial'>('M-Pesa');
  const [mpesaNumber, setMpesaNumber] = useState('');
  const [paymentTxCode, setPaymentTxCode] = useState('');
  const [paymentReferenceSubmitted, setPaymentReferenceSubmitted] = useState(false);

  // Status Lookup State
  const [searchCode, setSearchCode] = useState('');
  const [lookedUpApplication, setLookedUpApplication] = useState<RegistrationApplication | null>(null);
  const [lookupAttempted, setLookupAttempted] = useState(false);

  // Submission Mutex & Inline Step 5 Error Banner
  const submittingRef = useRef(false);
  const [submitErrorMsg, setSubmitErrorMsg] = useState<string | null>(null);

  const isOpen = effectiveConfig.isOpen !== false;
  const coursePrice = typeof selectedCourse?.price === 'number' ? selectedCourse.price : 0;

  const currentFormInput = {
    selectedCourseId: selectedCourse?.courseId || selectedCourseId,
    fullName,
    documentNumber,
    birthDate,
    gender,
    phone,
    email,
    province,
    city,
    address,
    guardianName,
    guardianPhone,
    guardianRelationship,
    authorizedPickupPersons,
    nuit,
    previousSchool,
    customAnswers,
    uploadedDocs,
    termsAccepted,
    privacyAccepted
  };

  const showStepValidationErrors = (errors: string[], fErrors: Record<string, string>) => {
    setStepErrors(errors);
    setFieldErrors(fErrors);
    soundManager.playNotification();
    if (errors.length > 0) {
      toastError('Verifique os dados obrigatórios', errors[0]);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 180, behavior: 'smooth' });
    }
  };

  const goToNextStep = (fromStep: number) => {
    const check = validateRegistrationStep(fromStep, currentFormInput, effectiveConfig, activeCourses);
    if (!check.valid) {
      showStepValidationErrors(check.errors, check.fieldErrors);
      return;
    }
    setStepErrors([]);
    setFieldErrors({});
    setCurrentStep(fromStep + 1);
    soundManager.playClick();
  };

  const handleStepperClick = (targetStep: number) => {
    if (targetStep <= currentStep) {
      setStepErrors([]);
      setCurrentStep(targetStep);
      return;
    }
    for (let s = currentStep; s < targetStep; s++) {
      const check = validateRegistrationStep(s, currentFormInput, effectiveConfig, activeCourses);
      if (!check.valid) {
        setCurrentStep(s);
        showStepValidationErrors(check.errors, check.fieldErrors);
        return;
      }
    }
    setStepErrors([]);
    setFieldErrors({});
    setCurrentStep(targetStep);
  };

  // Handler para upload e compressão da foto tipo passe (<= 150 KB)
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingPhoto(true);
      const compressedDataUrl = await compressImageToBase64(file, 150000);
      setCandidatePhotoUrl(compressedDataUrl);
      soundManager.playSuccess();
    } catch (err) {
      console.warn('Falha na compressão da imagem:', err);
      toastError('Erro na fotografia', 'Não foi possível processar a imagem. Tente uma foto JPG ou PNG menor.');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleAnswerChange = (qId: string, answer: string) => {
    setCustomAnswers(prev => ({ ...prev, [qId]: answer }));
    if (fieldErrors[`q_${qId}`]) {
      setFieldErrors(prev => {
        const copy = { ...prev };
        delete copy[`q_${qId}`];
        return copy;
      });
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleUploadDoc = (docTitle: string) => {
    soundManager.playClick();
    setPendingDocTitle(docTitle);
    if (docFileInputRef.current) {
      docFileInputRef.current.value = '';
      docFileInputRef.current.click();
    }
  };

  const handleDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetTitle = pendingDocTitle;
    setPendingDocTitle(null);
    if (!file || !targetTitle) return;

    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = allowedImageTypes.includes(file.type) || file.type.startsWith('image/');

    if (!isPdf && !isImage) {
      toastError('Formato inválido', 'Selecione apenas ficheiros PDF, JPG, PNG ou WEBP.');
      return;
    }

    let safeDataUrl: string | undefined;
    if (isPdf) {
      try {
        safeDataUrl = await readPdfFileAsValidatedDataUrl(file, MAX_PUBLIC_DOC_PDF_BYTES);
      } catch (err: any) {
        toastError('PDF não aceite', err?.message || 'Não foi possível validar o documento PDF.');
        return;
      }
    } else {
      if (file.size > MAX_PUBLIC_DOC_IMAGE_RAW_BYTES) {
        toastError('Ficheiro demasiado grande', 'A imagem excede o limite de 5 MB antes da compressão.');
        return;
      }
      try {
        safeDataUrl = await compressImageToBase64(file, 100000);
      } catch (err: any) {
        toastError('Erro ao processar imagem', err?.message || 'Não foi possível comprimir a imagem selecionada.');
        return;
      }
    }

    const nextEntry = {
      fileName: file.name,
      fileSize: formatFileSize(file.size),
      mimeType: isPdf ? 'application/pdf' : file.type || 'image/jpeg',
      dataUrl: safeDataUrl,
      uploadedAt: new Date().toISOString().split('T')[0]
    };

    const nextDocsPreview = {
      ...uploadedDocs,
      [targetTitle]: nextEntry
    };
    const totalBytes = calculateApplicationAttachmentsByteSize(candidatePhotoUrl, nextDocsPreview);
    if (totalBytes > MAX_PUBLIC_DOCS_TOTAL_BYTES) {
      toastError(
        'Limite de Anexos Atingido',
        `O conjunto de foto e documentos (${Math.round(totalBytes / 1024)} KB) excede o máximo de ${Math.round(MAX_PUBLIC_DOCS_TOTAL_BYTES / 1024)} KB para submissão segura. Reduza o tamanho dos PDFs ou envie fotografias comprimidas.`
      );
      return;
    }

    setUploadedDocs(nextDocsPreview);
    soundManager.playSuccess();
  };

  const handleRemoveDoc = (docTitle: string) => {
    setUploadedDocs(prev => {
      const copy = { ...prev };
      delete copy[docTitle];
      return copy;
    });
  };

  const handleSubmitPaymentReference = () => {
    const cleaned = paymentTxCode.trim();
    if (cleaned.length < 4) {
      toastError('Código inválido', 'Insira o código de confirmação da transação (mínimo 4 caracteres).');
      return;
    }
    soundManager.playSuccess();
    setPaymentReferenceSubmitted(true);
  };

  // Submissão Oficial com Prevenção Síncrona de Duplo Clique e Validação Estrita
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    if (!resolvedPublicInst) {
      toastError('Instituição inválida', 'Aceda através do endereço oficial da instituição.');
      return;
    }

    const fullValidation = validateFullRegistration(currentFormInput, effectiveConfig, activeCourses);
    if (!fullValidation.valid) {
      setCurrentStep(fullValidation.firstInvalidStep || 1);
      showStepValidationErrors(fullValidation.errors, fullValidation.fieldErrors);
      return;
    }

    submittingRef.current = true;
    setStepErrors([]);
    setFieldErrors({});
    setSubmitErrorMsg(null);
    setIsSubmitting(true);
    soundManager.playClick();

    try {
      const documentsList = (
        Object.entries(uploadedDocs) as [
          string,
          { fileName: string; fileSize: string; mimeType?: string; dataUrl?: string; uploadedAt: string }
        ][]
      ).map(([docType, fileInfo], idx) =>
        sanitizeFirestoreData({
          id: `cand-doc-${Date.now()}-${idx}`,
          name: docType,
          type: fileInfo.mimeType || docType,
          fileName: fileInfo.fileName,
          fileSize: fileInfo.fileSize,
          url: fileInfo.dataUrl || '',
          verified: false,
          uploadedAt: fileInfo.uploadedAt
        })
      );

      const customAnswersArray = visibleQuestions.map(q => ({
        questionId: q.id,
        question: q.question,
        answer: (customAnswers[q.id] || '').trim()
      }));

      // 3. Revalidação estrita em publicInstitutions/{slug} antes de gerar recibo/submeter
      const freshRes = await fetchPublishedPublicInstitutionStrict(resolvedPublicInst.slug);
      if (freshRes.error) {
        throw new Error(`Não foi possível validar o portal público no servidor: ${freshRes.error}`);
      }
      const remoteInst = freshRes.institution;
      if (remoteInst) {
        setResolvedPublicInst(remoteInst);
        setIsPortalPublishedRemotely(true);
      } else {
        setIsPortalPublishedRemotely(false);
      }

      const targetInst = remoteInst || resolvedPublicInst;
      const targetConfig = targetInst.onlineRegistrationConfig || effectiveConfig;
      const targetCourses = (targetConfig.coursesConfig || []).filter(c => c.active !== false);

      if (targetConfig.isOpen === false) {
        throw new Error('As inscrições online desta instituição estão encerradas.');
      }
      const targetCourse = targetCourses.find(c => c.courseId === selectedCourse!.courseId);
      if (!targetCourse) {
        throw new Error('O curso seleccionado já não está disponível para candidatura pública.');
      }
      if (isCourseSoldOut(targetCourse)) {
        throw new Error(`As vagas para "${targetCourse.courseName}" esgotaram. Seleccione outro curso.`);
      }

      if (remoteInst) {
        const serverValidation = validateFullRegistration(currentFormInput, targetConfig, targetCourses);
        if (!serverValidation.valid) {
          setCurrentStep(serverValidation.firstInvalidStep || 1);
          showStepValidationErrors(serverValidation.errors, serverValidation.fieldErrors);
          return;
        }
      }

      const targetReqOf = (
        key: string,
        fallback: NormalizedRequirement = 'opcional'
      ): NormalizedRequirement => normalizeFieldRequirement(targetConfig.requiredFields?.[key], fallback);

      const rawPrefix = (targetInst.code || 'CAND').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 24);
      const prefix = rawPrefix || 'CAND';
      const year = targetConfig.academicYear?.match(/\d{4}/)?.[0] || String(new Date().getFullYear());
      const randomTokenSuffix = Math.random().toString(36).substring(2, 8).toUpperCase().padEnd(6, 'X');
      const applicationCode = `${prefix}-${year}-${randomTokenSuffix}`;
      const trackingToken = generateSecureInvitationToken();
      const applicationId = `reg-${Date.now()}-${randomTokenSuffix.toLowerCase()}`;
      const portalSlug = targetInst.slug;
      const normalizedTxCode = paymentTxCode.trim().toUpperCase();
      const safeFullName = fullName.trim().slice(0, 200);
      const targetCoursePrice = typeof targetCourse.price === 'number' ? targetCourse.price : coursePrice;

      // Construir payload apenas com campos visíveis/fornecidos (sem valores fictícios nem undefined)
      const candidatePayload: any = sanitizeFirestoreData({
        id: applicationId,
        code: applicationCode,
        trackingToken,
        slug: portalSlug,
        institutionId: targetInst.institutionId,
        branchId: targetInst.branches?.[0]?.id || 'branch-main',
        status: 'submetida',
        origin: 'online_portal',
        fullName: safeFullName,
        documentType,
        ...(targetReqOf('documentNumber', 'opcional') !== 'oculto' && documentNumber.trim()
          ? { documentNumber: documentNumber.trim() }
          : { documentNumber: '' }),
        ...(targetReqOf('birthDate', 'opcional') !== 'oculto' && birthDate ? { birthDate } : { birthDate: '' }),
        ...(targetReqOf('gender', 'opcional') !== 'oculto' && gender ? { gender } : { gender: 'Outro' }),
        ...(targetReqOf('phone', 'obrigatorio') !== 'oculto' && phone.trim() ? { phone: phone.trim() } : { phone: '' }),
        ...(targetReqOf('email', 'opcional') !== 'oculto' && email.trim() ? { email: email.trim() } : { email: '' }),
        ...(targetReqOf('province', 'opcional') !== 'oculto' && province ? { province } : { province: '' }),
        ...(targetReqOf('city', 'opcional') !== 'oculto' && city.trim() ? { city: city.trim() } : { city: '' }),
        ...(targetReqOf('address', 'opcional') !== 'oculto' && address.trim() ? { address: address.trim() } : {}),
        ...(targetReqOf('guardianName', 'opcional') !== 'oculto' && guardianName.trim()
          ? { guardianName: guardianName.trim() }
          : {}),
        ...(targetReqOf('guardianPhone', 'opcional') !== 'oculto' && guardianPhone.trim()
          ? { guardianPhone: guardianPhone.trim() }
          : {}),
        ...(targetReqOf('guardianRelationship', 'oculto') !== 'oculto' && guardianRelationship
          ? { guardianRelationship }
          : {}),
        ...(targetReqOf('authorizedPickupPersons', 'oculto') !== 'oculto' && authorizedPickupPersons.trim()
          ? { authorizedPickupPersons: authorizedPickupPersons.trim() }
          : {}),
        ...(targetReqOf('nuit', 'opcional') !== 'oculto' && nuit.trim() ? { nuit: nuit.trim() } : {}),
        ...(targetReqOf('previousSchool', 'opcional') !== 'oculto' && previousSchool.trim()
          ? { previousSchool: previousSchool.trim() }
          : {}),
        courseId: targetCourse.courseId,
        courseName: targetCourse.courseName,
        regime,
        shift,
        photoUrl: candidatePhotoUrl || '',
        paymentStatus: 'Pendente',
        paymentAmount: targetCoursePrice,
        paymentMethod,
        paymentReference: normalizedTxCode || `PEND-${applicationCode}`,
        ...(mpesaNumber.trim() ? { payerPhone: mpesaNumber.trim() } : {}),
        documents: documentsList,
        customAnswers: customAnswersArray,
        termsAccepted: true,
        termsAcceptedAt: new Date().toISOString(),
        privacyAccepted: true,
        isPrivateApplication: !!isPrivateMode,
        ...(privateTokenParam ? { privateInviteToken: privateTokenParam } : {})
      });

      // Tracking seguro (sem PII) indexado por trackingToken de alta entropia
      const trackingPayload = sanitizeFirestoreData({
        token: trackingToken,
        code: applicationCode,
        applicationId,
        slug: portalSlug,
        institutionId: targetInst.institutionId,
        status: 'submetida',
        courseId: targetCourse.courseId,
        courseName: targetCourse.courseName,
        paymentStatus: 'Pendente',
        paymentAmount: targetCoursePrice,
        regime,
        shift,
        documentsCount: documentsList.length,
        maskedName: maskCandidateName(safeFullName)
      });

      const payloadByteSize = getUtf8Bytes(JSON.stringify(candidatePayload));
      if (payloadByteSize > 950_000) {
        const heavyMsg =
          'O tamanho total dos anexos excede o limite técnico de envio. Comprima os PDFs ou remova anexos repetidos.';
        setSubmitErrorMsg(heavyMsg);
        toastError('Candidatura demasiado pesada', heavyMsg);
        return;
      }

      // 4. Persistência atómica: prefere Cloud Function transaccional e usa writeBatch atómico com dedup SHA-256 quando indisponível
      let finalAppId = applicationId;
      let finalCode = applicationCode;
      let finalTrackingToken = trackingToken;
      let submittedViaServerCallable = false;

      try {
        const submitCallable = httpsCallable<
          Record<string, any>,
          { ok: boolean; applicationId: string; code: string; trackingToken: string }
        >(functions, 'submitPublicCourseApplicationCallable');
        const serverRes = await submitCallable(candidatePayload);
        if (serverRes.data?.ok) {
          submittedViaServerCallable = true;
          finalAppId = serverRes.data.applicationId || applicationId;
          finalCode = serverRes.data.code || applicationCode;
          finalTrackingToken = serverRes.data.trackingToken || trackingToken;
        }
      } catch (callableErr: any) {
        const rawCode = String(callableErr?.code || '').toLowerCase();
        const rawMsg = String(callableErr?.message || '').toLowerCase();
        const isCourseIdFormatMismatch =
          rawCode.includes('invalid-argument') && /courseid|identificador do curso/.test(rawMsg);
        const isTransportOrIamFallback =
          isCourseIdFormatMismatch ||
          /not-found|not found|404|failed to fetch|network|cors|unimplemented|unavailable|internal|deadline-exceeded/.test(
            `${rawCode} ${rawMsg}`
          ) ||
          (rawCode.includes('permission-denied') &&
            !/campo administrativo|slug.*não corresponde|vagas.*esgotad|encerrad|já existe|duplicad/.test(rawMsg));

        const isDomainRejection =
          !isTransportOrIamFallback &&
          (rawCode.includes('already-exists') ||
            rawCode.includes('failed-precondition') ||
            rawCode.includes('invalid-argument') ||
            rawCode.includes('permission-denied') ||
            /já existe|duplicad|esgotad|encerrad|obrigat|inválid|curso|portal/.test(rawMsg));

        if (isDomainRejection) {
          throw new Error(callableErr?.message || 'A candidatura foi recusada pelo servidor.');
        }
      }

      if (!submittedViaServerCallable) {
        const safeCourse = targetCourse.courseId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
        const normDoc = documentNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        const normEmail = email.trim().toLowerCase();
        const normPhone = phone.replace(/\D/g, '');
        const normNameKey = safeFullName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        const siblingScope = normDoc.length < 4 && normNameKey ? `|name:${normNameKey}` : '';
        const dedupEntries: Array<{ id: string; hash: string }> = [];

        if (normDoc.length >= 4) {
          const h = await computeSha256Hex(`${targetInst.institutionId}|${targetCourse.courseId}|doc:${normDoc}`);
          dedupEntries.push({ id: `doc_${safeCourse}_${h.slice(0, 32)}`, hash: h });
        }
        if (normEmail.length >= 5 && normEmail.includes('@')) {
          const h = await computeSha256Hex(
            `${targetInst.institutionId}|${targetCourse.courseId}|email:${normEmail}${siblingScope}`
          );
          dedupEntries.push({ id: `eml_${safeCourse}_${h.slice(0, 32)}`, hash: h });
        }
        if (normPhone.length >= 6) {
          const h = await computeSha256Hex(
            `${targetInst.institutionId}|${targetCourse.courseId}|phone:${normPhone}${siblingScope}`
          );
          dedupEntries.push({ id: `phn_${safeCourse}_${h.slice(0, 32)}`, hash: h });
        }

        const batch = writeBatch(db);
        const nowServer = serverTimestamp();
        const nowIso = new Date().toISOString();

        batch.set(
          doc(db, 'institutions', targetInst.institutionId, 'applications', finalAppId),
          { ...candidatePayload, id: finalAppId, code: finalCode, trackingToken: finalTrackingToken, submittedAt: nowIso, createdAt: nowServer }
        );
        batch.set(
          doc(db, 'applications', finalAppId),
          { ...candidatePayload, id: finalAppId, code: finalCode, trackingToken: finalTrackingToken, submittedAt: nowIso, createdAt: nowServer }
        );
        batch.set(
          doc(db, 'applicationTracking', finalTrackingToken),
          { ...trackingPayload, applicationId: finalAppId, code: finalCode, token: finalTrackingToken, submittedAt: nowIso, createdAt: nowServer }
        );
        batch.set(
          doc(db, 'applicationTracking', finalCode),
          { ...trackingPayload, applicationId: finalAppId, code: finalCode, token: finalTrackingToken, submittedAt: nowIso, createdAt: nowServer }
        );

        for (const entry of dedupEntries) {
          batch.set(
            doc(db, 'institutions', targetInst.institutionId, 'courseApplicationDedup', entry.id),
            {
              institutionId: targetInst.institutionId,
              courseId: targetCourse.courseId,
              dedupHash: entry.hash,
              createdAt: nowIso
            }
          );
        }

        try {
          await batch.commit();
        } catch (batchErr: any) {
          try {
            handleFirestoreError(batchErr, OperationType.CREATE, `applications/${finalAppId}`);
          } catch {
            // Diagnóstico estruturado registado sem interromper o tratamento amigável abaixo
          }
          if (batchErr?.code === 'permission-denied') {
            if (!remoteInst) {
              throw new Error(
                `O portal "/i/${targetInst.slug}" está visível no catálogo, mas as regras do servidor aguardam a publicação pela Secretaria ou activação da instituição.`
              );
            }
            throw new Error(
              'Não foi possível registar a candidatura: já existe uma inscrição para este curso com os mesmos dados ou as regras do portal recusaram o pedido.'
            );
          }
          throw batchErr;
        }
      }

      const submittedAtIso = new Date().toISOString();
      const createdLocal = addApplication({
        ...candidatePayload,
        id: finalAppId,
        code: finalCode,
        trackingToken: finalTrackingToken,
        origin: 'online_portal',
        submittedAt: submittedAtIso,
        createdAt: new Date().toLocaleString('pt-MZ'),
        skipFirestoreSync: true
      });
      setSubmittedCandidate(createdLocal);

      confetti({
        particleCount: 150,
        spread: 90,
        origin: { y: 0.6 }
      });
      soundManager.playSuccess();
    } catch (err: any) {
      console.error('Erro na submissão de candidatura:', err);
      const msg =
        err?.message || 'Verifique os campos obrigatórios configurados pela instituição e tente novamente.';
      setSubmitErrorMsg(msg);
      toastError('Não foi possível submeter a candidatura', msg);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Pesquisa de Candidatura estritamente via applicationTracking/{token|code} (zero fallback em AppContext)
  const handleSearchApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim() || !resolvedPublicInst) return;
    setLookupAttempted(true);

    const trimmedQuery = searchCode.trim();
    const candidateKeys = Array.from(new Set([trimmedQuery, trimmedQuery.toUpperCase()]));

    for (const lookupKey of candidateKeys) {
      try {
        const trackingRef = doc(db, 'applicationTracking', lookupKey);
        const trackingSnap = await getDoc(trackingRef);
        if (trackingSnap.exists()) {
          const trData = trackingSnap.data();
          if (trData.institutionId === resolvedPublicInst.institutionId || trData.slug === resolvedPublicInst.slug) {
            setLookedUpApplication({
              id: trData.applicationId || trData.token,
              code: trData.code || trData.token,
              trackingToken: trData.token,
              institutionId: trData.institutionId,
              slug: trData.slug,
              fullName: trData.maskedCandidateName || trData.maskedName || 'Candidato',
              documentType: 'BI',
              documentNumber: '••••••••',
              email: '••••••••',
              phone: '••••••••',
              province: '••••••••',
              city: '••••••••',
              birthDate: '••••••••',
              gender: 'Outro',
              courseId: trData.courseId || '',
              courseName: trData.courseName || '',
              regime: trData.regime || 'Regular',
              status: trData.status || 'submetida',
              photoUrl: '',
              createdAt: formatFirestoreTimestamp(trData.submittedAt || trData.createdAt),
              paymentStatus: trData.paymentStatus || 'Pendente',
              paymentReference: '••••••••',
              documents: []
            });
            soundManager.playSuccess();
            return;
          }
        }
      } catch (err: any) {
        console.warn('Consulta applicationTracking:', err);
        toastError('Erro na consulta', err?.message || 'Não foi possível consultar o estado no Firestore.');
        setLookedUpApplication(null);
        return;
      }
    }

    setLookedUpApplication(null);
    soundManager.playNotification();
  };

  // 1. Tela de Carregamento da Instituição
  if (isLoadingInst) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center p-6 text-center select-none font-sans ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-white'
        }`}
      >
        <div
          className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-4 ${
            isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-sky-500/10 border-sky-500/30 text-sky-400'
          }`}
        >
          <GraduationCap className="w-7 h-7" />
        </div>
        <h2 className="text-base font-bold">A carregar portal institucional...</h2>
        <p className={`text-xs mt-1 font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          SIGAR PRO • Inscrições Online
        </p>
      </div>
    );
  }

  // 1B. Selecção de Instituição estritamente via publicInstitutions/_index (quando nenhum slug foi especificado)
  if (noSlugDirectoryMode) {
    return (
      <div
        className={`min-h-screen font-sans pb-12 ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
        }`}
      >
        {/* Directory Photographic Campus Banner */}
        <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800 bg-slate-950 text-white">
          <img
            src={PORTAL_BACKDROPS.campusHero}
            alt="Rede de Instituições SIGAR PRO"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/82 to-slate-950/60"
          />
          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-[11px] font-bold text-emerald-300 uppercase tracking-[0.2em] font-mono">
                SIGAR PRO • INSCRIÇÕES ONLINE POR INSTITUIÇÃO
              </p>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                Escolha a Instituição de Ensino
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Cada centro ou escola possui o seu próprio portal institucional (<span className="font-mono text-emerald-300">/i/slug</span>) com cursos, vagas e taxas oficiais.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('public_portal')}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-white/25 bg-slate-900/80 hover:bg-slate-800 text-white backdrop-blur-sm cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar ao Portal
            </button>
          </div>
        </section>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
          {isLoadingDirectory ? (
            <div
              className={`p-8 rounded-3xl border text-center text-xs ${
                isLight ? 'border-slate-200 bg-white text-slate-500' : 'border-slate-800 bg-slate-900/70 text-slate-400'
              }`}
            >
              A consultar instituições publicadas em publicInstitutions...
            </div>
          ) : directoryError ? (
            <div
              className={`p-8 rounded-3xl border text-center space-y-2 ${
                isLight ? 'border-rose-200 bg-rose-50' : 'border-rose-500/30 bg-rose-950/20'
              }`}
            >
              <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
              <h3 className={`text-sm font-bold ${isLight ? 'text-rose-900' : 'text-white'}`}>
                Não foi possível consultar o catálogo público
              </h3>
              <p className={`text-xs ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>{directoryError}</p>
            </div>
          ) : directoryInstitutions.length === 0 ? (
            <div
              className={`p-8 rounded-3xl border text-center space-y-3 ${
                isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/70'
              }`}
            >
              <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Nenhuma instituição publicada neste momento
              </h3>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                Solicite o link directo da instituição ou tente novamente mais tarde.
              </p>
              {canAuthenticatedStaffPublishPortal ? (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={isPublishingFromPortal}
                    onClick={() => void handlePublishPortalDirectly()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isPublishingFromPortal ? 'A publicar portal...' : 'Publicar Meu Portal e Cursos Agora'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('cursos_gestao')}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      isLight ? 'border-slate-200 text-slate-700 hover:bg-slate-50' : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    Gerir Cursos
                  </button>
                </div>
              ) : !firebaseUser?.uid ? (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={isPublishingFromPortal}
                    onClick={() => void handleGoogleSignInAndPublish()}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isPublishingFromPortal ? 'A autenticar e publicar...' : 'Entrar (Direção / Secretaria) e Publicar'}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {directoryInstitutions.map((inst) => {
                const centerCourses = extractPublishedPublicCourses([inst]);
                const isExpanded = Boolean(expandedDirectoryInsts[inst.institutionId]);
                const visibleCourses = isExpanded ? centerCourses : centerCourses.slice(0, 5);
                const isPortalOpen = inst.onlineRegistrationConfig?.isOpen !== false;

                return (
                  <div
                    key={inst.institutionId}
                    className={`p-6 rounded-3xl border flex flex-col justify-between gap-4 transition-all ${
                      isLight
                        ? 'bg-white border-slate-200 hover:border-emerald-400 shadow-sm hover:shadow-md'
                        : 'bg-slate-900/90 border-slate-800 hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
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
                            rounded="2xl"
                          />
                          <div className="min-w-0">
                            <h3 className={`font-bold text-sm sm:text-base line-clamp-2 ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {inst.name}
                            </h3>
                            <div className={`flex flex-wrap items-center gap-2 mt-1 text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-sky-500" />
                                {inst.city || inst.province || 'Moçambique'}
                              </span>
                              <span
                                className={`font-mono text-[10px] px-2 py-0.5 rounded ${
                                  isLight ? 'bg-slate-100 text-emerald-700' : 'bg-slate-800 text-emerald-300'
                                }`}
                              >
                                /i/{inst.slug}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className={`text-[11px] font-bold shrink-0 ${
                          isPortalOpen ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}>
                          {isPortalOpen ? 'Inscrições Abertas' : 'Em Breve'}
                        </span>
                      </div>

                      {/* Cursos Publicados deste Centro */}
                      <div className={`rounded-2xl border p-3.5 space-y-2 ${
                        isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                      }`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                            isLight ? 'text-slate-700' : 'text-slate-300'
                          }`}>
                            <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>Cursos Publicados ({centerCourses.length})</span>
                          </span>
                          <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            Clique para inscrever-se
                          </span>
                        </div>

                        {centerCourses.length === 0 ? (
                          <p className={`text-xs py-2 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                            Nenhum curso com inscrições abertas publicado neste centro neste momento.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                            {visibleCourses.map((course) => {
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
                                    navigate('inscricao_publica', { inst: inst.slug, course: course.courseId });
                                  }}
                                  className={`w-full py-2 first:pt-1 last:pb-1 flex items-center justify-between gap-2 text-left transition-colors ${
                                    soldOut
                                      ? 'opacity-50 cursor-not-allowed'
                                      : 'cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-800' : 'text-slate-100'}`}>
                                      {course.name}
                                    </p>
                                    <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                                      {course.duration || 'Consultar'} •{' '}
                                      {course.monthlyFee > 0
                                        ? `${course.monthlyFee.toLocaleString()} MT/mês`
                                        : course.price > 0
                                          ? `Taxa: ${course.price.toLocaleString()} MT`
                                          : 'Inscrição online'}
                                      {soldOut
                                        ? ' • Esgotado'
                                        : remaining !== null
                                          ? ` • ${remaining} vaga(s)`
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

                        {centerCourses.length > 5 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDirectoryInsts((prev) => ({
                                ...prev,
                                [inst.institutionId]: !isExpanded
                              }))
                            }
                            className="w-full pt-1 text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline text-left cursor-pointer"
                          >
                            {isExpanded
                              ? 'Mostrar menos cursos'
                              : `Ver todos os ${centerCourses.length} cursos deste centro`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          navigate('inscricao_publica', { inst: inst.slug });
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>Inscrições (/i/{inst.slug})</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playClick();
                          navigate('vagas_publicas', { inst: inst.slug });
                        }}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                            : 'border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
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
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isLight
                            ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>Pagamentos</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. Tela de Erro ou Link Inválido (Zero fallback cruzado)
  if (instLoadError || slugNotFound || !resolvedPublicInst) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center p-6 text-center select-none font-sans ${
          isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
        }`}
      >
        <div
          className={`max-w-md w-full border rounded-3xl p-8 shadow-xl space-y-5 text-center ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900/95 border-slate-800'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl border flex items-center justify-center mx-auto ${
              isLight ? 'bg-sky-50 border-sky-200 text-sky-700' : 'bg-slate-800/80 border-slate-700 text-sky-400'
            }`}
          >
            <School className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <span
              className={`text-[10px] font-bold uppercase tracking-widest block font-mono ${
                isLight ? 'text-sky-700' : 'text-sky-400'
              }`}
            >
              SIGAR PRO • PLATAFORMA OFICIAL
            </span>
            <h2 className={`text-xl font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Portal de Candidaturas
            </h2>
          </div>

          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold leading-relaxed ${
              isLight ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
            }`}
          >
            {instLoadError
              ? `Erro ao consultar o portal público em publicInstitutions: ${instLoadError}`
              : 'Instituição não encontrada, despublicada ou inactiva. Solicite o link correcto (/i/slug) à sua instituição.'}
          </div>

          <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Cada instituição credenciada no SIGAR PRO possui um endereço próprio e isolado para recepção de candidaturas.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {canAuthenticatedStaffPublishPortal ? (
              <button
                type="button"
                disabled={isPublishingFromPortal}
                onClick={() => void handlePublishPortalDirectly(urlSlug)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-all disabled:opacity-60"
              >
                {isPublishingFromPortal ? 'A publicar portal...' : 'Publicar Portal Agora'}
              </button>
            ) : !firebaseUser?.uid ? (
              <button
                type="button"
                disabled={isPublishingFromPortal}
                onClick={() => void handleGoogleSignInAndPublish(urlSlug)}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer transition-all disabled:opacity-60"
              >
                {isPublishingFromPortal ? 'A autenticar e publicar...' : 'Entrar (Direção / Secretaria) e Publicar'}
              </button>
            ) : null}
            <button
              onClick={() => {
                if (typeof window !== 'undefined' && (window.location.hash || window.location.pathname !== '/')) {
                  window.history.pushState(null, '', '/');
                }
                navigate('public_portal');
              }}
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5 ${
                isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao Portal Principal</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showGuardianSection =
    reqOf('guardianName', 'opcional') !== 'oculto' ||
    reqOf('guardianPhone', 'opcional') !== 'oculto' ||
    reqOf('guardianRelationship', 'oculto') !== 'oculto' ||
    reqOf('authorizedPickupPersons', 'oculto') !== 'oculto';

  const resolvedTermsText =
    effectiveConfig.termsAndConditions ||
    resolvedPublicInst.termsAndConditions ||
    `1. A submissão da candidatura na ${resolvedPublicInst.name} constitui manifestação oficial de interesse e não assegura admissão automática sem parecer da secretaria.\n2. Os candidatos e encarregados comprometem-se com a veracidade dos dados submetidos.`;

  const resolvedPrivacyText =
    effectiveConfig.privacyPolicy ||
    resolvedPublicInst.privacyPolicy ||
    `Os dados recolhidos pela ${resolvedPublicInst.name} destinam-se estritamente à gestão académica oficial no SIGAR PRO.`;

  const sheetClass = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-lg'
    : 'bg-slate-900 border-slate-800 text-slate-100 shadow-2xl';
  const subPanelClass = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-slate-950 border-slate-800 text-slate-100';
  const fieldInputClass = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
    : 'bg-slate-950 border-slate-800 text-white placeholder-slate-500 focus:border-emerald-500';
  const nestedInputClass = isLight
    ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
    : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-emerald-500';
  const labelTextClass = isLight ? 'text-slate-700' : 'text-slate-300';
  const mutedTextClass = isLight ? 'text-slate-600' : 'text-slate-400';
  const headingTextClass = isLight ? 'text-slate-900' : 'text-white';
  const dividerBorderClass = isLight ? 'border-slate-200' : 'border-slate-800';

  // 3. Renderização Principal do Portal Institucional Isolado
  return (
    <div
      className={`min-h-screen font-sans transition-colors relative overflow-x-hidden ${
        isLight
          ? 'bg-slate-50 text-slate-900 selection:bg-emerald-600 selection:text-white'
          : 'bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-slate-950'
      }`}
    >
      {/* Subtle Top Institutional Campus Photography Strip (Behind Hero Framing) */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-[32rem] overflow-hidden z-0" aria-hidden="true">
        <img
          src={PORTAL_BACKDROPS.campusHero}
          alt=""
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover object-center ${isLight ? 'opacity-[0.14]' : 'opacity-[0.18]'}`}
        />
        <div
          className={`absolute inset-0 ${
            isLight
              ? 'bg-gradient-to-b from-slate-50/40 via-slate-50/80 to-slate-50'
              : 'bg-gradient-to-b from-slate-950/50 via-slate-950/85 to-slate-950'
          }`}
        />
      </div>

      {/* Top Portal Banner & Institution Branding */}
      <header
        className={`border-b sticky top-0 z-40 backdrop-blur-md transition-colors relative ${
          isLight ? 'border-slate-200 bg-white/95' : 'border-slate-800/80 bg-slate-900/90'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <InstitutionLogoBadge
              institution={{
                id: resolvedPublicInst.institutionId,
                name: resolvedPublicInst.name,
                sigla: resolvedPublicInst.sigla,
                logoUrl: resolvedPublicInst.logoUrl,
                emblemUrl: resolvedPublicInst.emblemUrl,
                institutionalColors: resolvedPublicInst.primaryColor
                  ? { primary: resolvedPublicInst.primaryColor, accent: resolvedPublicInst.accentColor }
                  : undefined
              }}
              size="md"
              rounded="xl"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1
                  className={`font-bold text-sm sm:text-base tracking-tight truncate max-w-[180px] sm:max-w-md ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {resolvedPublicInst.name}
                </h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  Portal Oficial
                </span>
              </div>
              <p className={`text-[11px] hidden sm:block ${mutedTextClass}`}>
                {resolvedPublicInst.city
                  ? `${resolvedPublicInst.city}${resolvedPublicInst.province ? `, ${resolvedPublicInst.province}` : ''}`
                  : 'Inscrições Online Oficiais'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => {
                setActiveTab('formulario');
                soundManager.playClick();
              }}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'formulario'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Cursos &amp; Inscrição
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('consultar');
                soundManager.playClick();
              }}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'consultar'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isLight
                  ? 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Consultar Estado</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('vagas_publicas', { inst: resolvedPublicInst.slug });
                soundManager.playClick();
              }}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                isLight
                  ? 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                  : 'border-sky-500/30 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
              }`}
              title="Abrir o Portal de Vagas de Emprego desta instituição"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Vagas</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('portal_pagamentos', { inst: resolvedPublicInst.slug });
                soundManager.playClick();
              }}
              className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
              title="Abrir o Portal Oficial de Pagamentos desta instituição"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Pagamentos</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Institutional Hero Backdrop Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white shadow-xl">
          <img
            src={PORTAL_BACKDROPS.enrollBackdrop}
            alt={`Portal de Inscrições — ${resolvedPublicInst.name}`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/82 to-slate-950/55"
          />

          <div className="relative z-10 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                <span
                  className={`px-3 py-1 rounded-full border font-bold ${
                    isOpen
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                      : 'bg-rose-500/25 text-rose-200 border-rose-400/50'
                  }`}
                >
                  {isOpen ? 'Inscrições Abertas' : 'Inscrições Encerradas'}
                </span>
                {(effectiveConfig.academicYear || effectiveConfig.semester) && (
                  <span className="px-3 py-1 rounded-full bg-slate-900/75 text-slate-200 border border-white/15 backdrop-blur-xs">
                    {[effectiveConfig.academicYear ? `Ano Letivo ${effectiveConfig.academicYear}` : '', effectiveConfig.semester]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>

              <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
                {effectiveConfig.title || `Inscrições Online — ${resolvedPublicInst.name}`}
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed max-w-xl">
                {effectiveConfig.description || `Portal oficial de candidaturas da instituição ${resolvedPublicInst.name}.`}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-200 pt-2">
                {(effectiveConfig.startDate || effectiveConfig.endDate) && (
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-emerald-400" />
                    <span>
                      Período: {effectiveConfig.startDate || 'Aberto'}
                      {effectiveConfig.endDate ? ` até ${effectiveConfig.endDate}` : ''}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-emerald-400" />
                  <span>
                    {activeCourses.length} {isChildCenter ? 'Salas/Grupos Disponíveis' : 'Cursos/Classes'}
                  </span>
                </div>
                {(effectiveConfig.contactPhone || resolvedPublicInst.phone) && (
                  <div className="flex items-center gap-1.5">
                    <PhoneCallBadge phone={effectiveConfig.contactPhone || resolvedPublicInst.phone} />
                  </div>
                )}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 p-3.5 rounded-2xl bg-white/95 text-slate-900 border border-white/40 shadow-lg shrink-0 max-w-xs">
              <InstitutionLogoBadge
                institution={{
                  id: resolvedPublicInst.institutionId,
                  name: resolvedPublicInst.name,
                  sigla: resolvedPublicInst.sigla,
                  logoUrl: resolvedPublicInst.logoUrl,
                  emblemUrl: resolvedPublicInst.emblemUrl,
                  institutionalColors: resolvedPublicInst.primaryColor
                    ? { primary: resolvedPublicInst.primaryColor, accent: resolvedPublicInst.accentColor }
                    : undefined
                }}
                size="md"
                rounded="xl"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Secretaria Académica · /i/{resolvedPublicInst.slug}
                </span>
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {resolvedPublicInst.name}
                </span>
              </div>
            </div>
          </div>
        </section>

        {activeTab === 'formulario' ? (
          submittedCandidate ? (
            /* Submission Success & Official Voucher */
            <div className={`p-6 sm:p-8 rounded-3xl border space-y-6 animate-in zoom-in-95 duration-300 ${sheetClass}`}>
              <div className="text-center space-y-2">
                <div
                  className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto ${
                    isLight
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                      : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  }`}
                >
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className={`text-2xl font-bold ${headingTextClass}`}>Inscrição Submetida com Sucesso!</h3>
                <p className={`text-xs max-w-md mx-auto ${mutedTextClass}`}>
                  {(effectiveConfig.confirmationMessageTemplate ||
                    `A candidatura foi registrada no sistema académico da ${resolvedPublicInst.name} e aguarda análise da secretaria.`)
                    .replace('{NOME}', submittedCandidate.fullName)
                    .replace('{CURSO}', submittedCandidate.courseName)
                    .replace('{CODIGO}', submittedCandidate.code)}
                </p>
              </div>

              {/* Official Voucher Printable Box */}
              <div id="comprovativo-voucher" className={`p-6 rounded-2xl border space-y-4 ${subPanelClass}`}>
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4 ${dividerBorderClass}`}>
                  <div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                      Comprovativo Oficial de Inscrição
                    </span>
                    <h4 className={`text-lg font-bold ${headingTextClass}`}>{submittedCandidate.fullName}</h4>
                    {submittedCandidate.documentNumber && (
                      <p className={`text-xs ${mutedTextClass}`}>
                        {submittedCandidate.documentType}: {submittedCandidate.documentNumber}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <span className={`text-xs block ${mutedTextClass}`}>Número da Inscrição</span>
                    <span className={`font-mono text-xl font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                      {submittedCandidate.code}
                    </span>
                    {submittedCandidate.trackingToken && (
                      <div className={`mt-1 flex flex-col sm:items-end gap-0.5 text-[10px] font-mono ${mutedTextClass}`}>
                        <span className="flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-sky-500 shrink-0" />
                          Token Seguro de Consulta:
                        </span>
                        <span className={`select-all break-all ${isLight ? 'text-sky-700' : 'text-sky-300'}`}>
                          {submittedCandidate.trackingToken}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs ${labelTextClass}`}>
                  <div>
                    <span className="text-slate-500 block text-[10px]">{isChildCenter ? 'Sala / Grupo' : 'Curso Solicitado'}</span>
                    <span className={`font-semibold ${headingTextClass}`}>{submittedCandidate.courseName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Turno &amp; Regime</span>
                    <span>
                      {submittedCandidate.regime} • {submittedCandidate.shift || 'Manhã'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Estado da Candidatura</span>
                    <span className={`font-semibold flex items-center gap-1 ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                      <Clock className="w-3 h-3" />
                      Pendente (Aguarda Aprovação)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Taxa de Inscrição</span>
                    <span className={`font-semibold ${headingTextClass}`}>
                      {(submittedCandidate.paymentAmount ?? 0) > 0
                        ? `${(submittedCandidate.paymentAmount ?? 0).toLocaleString()} MT (${submittedCandidate.paymentStatus})`
                        : `Isento / 0 MT`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Data da Submissão</span>
                    <span>{formatFirestoreTimestamp(submittedCandidate.createdAt)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Documentos Anexados</span>
                    <span>{submittedCandidate.documents?.length || 0} arquivos</span>
                  </div>
                </div>

                <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-4 ${dividerBorderClass}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 bg-white border border-slate-200 p-1 rounded-xl flex items-center justify-center shrink-0">
                      <RealQRCode
                        value={`${typeof window !== 'undefined' ? window.location.origin : ''}/verify/${encodeURIComponent(submittedCandidate.code)}`}
                        size={46}
                      />
                    </div>
                    <div>
                      <span className={`text-[10px] font-bold block ${mutedTextClass}`}>Autenticação Digital SIVEC</span>
                      <span className={`font-mono text-xs ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        SIVEC-CAND-{submittedCandidate.code.replace(/[^0-9]/g, '')}
                      </span>
                      <span className="text-[10px] text-slate-500 block">Válido para consulta institucional</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isLight
                          ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>
                    {validatedWhatsAppNumber && (
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppMessage(
                            validatedWhatsAppNumber,
                            `Olá ${resolvedPublicInst.name}! Acabei de submeter a candidatura:\n\nCandidato: ${submittedCandidate.fullName}\nCódigo: ${submittedCandidate.code}\nOpção: ${submittedCandidate.courseName}`
                          )
                        }
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isLight
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp Secretaria
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedCandidate(null);
                    setCurrentStep(1);
                  }}
                  className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  Fazer Nova Inscrição
                </button>
              </div>
            </div>
          ) : !isOpen ? (
            /* Registration Closed Screen */
            <div className={`p-12 rounded-3xl border text-center space-y-4 ${sheetClass}`}>
              <div
                className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto ${
                  isLight ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                }`}
              >
                <XCircle className="w-8 h-8" />
              </div>
              <h3 className={`text-xl font-bold ${headingTextClass}`}>Inscrições Online Encerradas</h3>
              <p className={`text-xs max-w-md mx-auto ${mutedTextClass}`}>
                O período de inscrições para este ciclo letivo está suspenso. Para esclarecimentos, contacte a secretaria da{' '}
                {resolvedPublicInst.name}.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('consultar')}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition-all shadow-sm"
                >
                  Consultar Inscrição Já Realizada
                </button>
              </div>
            </div>
          ) : (
            /* Interactive Registration Form */
            <form onSubmit={handleSubmit} noValidate className={`p-6 sm:p-8 rounded-3xl border space-y-8 ${sheetClass}`}>
              {/* Stepper Header */}
              <div className={`grid grid-cols-5 gap-2 border-b pb-6 ${dividerBorderClass}`}>
                {[
                  { step: 1, label: isChildCenter ? 'Sala' : 'Curso' },
                  { step: 2, label: 'Dados' },
                  { step: 3, label: 'Perguntas' },
                  { step: 4, label: 'Documentos' },
                  { step: 5, label: 'Pagamento' }
                ].map(item => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => handleStepperClick(item.step)}
                    className={`flex flex-col items-center text-center group cursor-pointer transition-all ${
                      currentStep === item.step
                        ? isLight
                          ? 'text-emerald-700 font-bold'
                          : 'text-emerald-400 font-bold'
                        : currentStep > item.step
                        ? isLight
                          ? 'text-slate-700 font-semibold'
                          : 'text-slate-300'
                        : isLight
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs mb-1.5 transition-all ${
                        currentStep === item.step
                          ? 'bg-emerald-600 text-white font-bold ring-4 ring-emerald-500/20'
                          : currentStep > item.step
                          ? isLight
                            ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : isLight
                          ? 'bg-slate-100 text-slate-500 border border-slate-300'
                          : 'bg-slate-800 text-slate-500 border border-slate-700'
                      }`}
                    >
                      {currentStep > item.step ? <Check className="w-4 h-4" /> : item.step}
                    </div>
                    <span className="text-[11px] truncate max-w-full">{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Validation Alert Banner */}
              {stepErrors.length > 0 && (
                <div
                  className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                    isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  <div className={`font-bold flex items-center gap-2 ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Corrija os seguintes pontos antes de prosseguir:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {stepErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* STEP 1: Curso / Sala */}
              {currentStep === 1 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${headingTextClass}`}>
                      <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      1. {isChildCenter ? 'Selecione a Sala / Grupo' : 'Selecione o Curso ou Classe Desejada'}
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedTextClass}`}>
                      {isChildCenter
                        ? 'Selecione o grupo pedagógico adequado à faixa etária da criança.'
                        : 'Confira os valores, requisitos de ingresso e vagas disponíveis desta instituição.'}
                    </p>
                  </div>

                  {!isLoadingInst && !isPortalPublishedRemotely && !isPreviewAuthorized && (
                    <div
                      role="status"
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          Este portal ainda aguarda publicação na base de dados em nuvem pela Secretaria ou Direção da {resolvedPublicInst.name}. Pode consultar os cursos, mas o envio de candidaturas online só ficará disponível após a publicação.
                        </p>
                      </div>
                      {canAuthenticatedStaffPublishPortal && (
                        <button
                          type="button"
                          disabled={isPublishingFromPortal}
                          onClick={() => void handlePublishPortalDirectly(resolvedPublicInst.slug)}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isPublishingFromPortal ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{isPublishingFromPortal ? 'A publicar...' : 'Publicar Portal Agora'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {activeCourses.length === 0 ? (
                    <div className={`p-8 rounded-2xl border text-center space-y-3 ${subPanelClass}`}>
                      <p className={`text-sm font-semibold ${headingTextClass}`}>
                        Nenhuma oferta formativa configurada neste momento
                      </p>
                      <p className={`text-xs ${mutedTextClass}`}>
                        A administração da {resolvedPublicInst.name} ainda não publicou cursos ou salas disponíveis para inscrição online.
                      </p>
                      {canAuthenticatedStaffPublishPortal && (
                        <div className="pt-2 flex justify-center">
                          <button
                            type="button"
                            disabled={isPublishingFromPortal}
                            onClick={() => void handlePublishPortalDirectly(resolvedPublicInst.slug)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {isPublishingFromPortal ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>{isPublishingFromPortal ? 'A sincronizar cursos...' : 'Publicar / Sincronizar Cursos Agora'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {courseCategories.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCourseCategoryFilter('todos')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              courseCategoryFilter === 'todos'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : isLight
                                ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                          >
                            Todos ({activeCourses.length})
                          </button>
                          {courseCategories.map(cat => {
                            const count = activeCourses.filter(c => (c.category || '').trim() === cat).length;
                            const isActiveCat = courseCategoryFilter === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setCourseCategoryFilter(cat)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  isActiveCat
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : isLight
                                    ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                                }`}
                              >
                                {cat} ({count})
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {displayedCourses.map(course => {
                          const isSelected = selectedCourseId === course.courseId;
                          const remainingVacancies = getRemainingVacancies(course);
                          const soldOut = isCourseSoldOut(course);
                          const filledPct = course.vacancies > 0
                            ? Math.min(100, Math.round(((course.filledVacancies || 0) / course.vacancies) * 100))
                            : 0;
                          const coverImg = resolveCourseCoverImage(course.courseName, course.category);

                          return (
                            <div
                              key={course.courseId}
                              onClick={() => {
                                if (!soldOut) {
                                  setSelectedCourseId(course.courseId);
                                }
                              }}
                              aria-disabled={soldOut}
                              className={`rounded-2xl border overflow-hidden transition-all relative flex flex-col justify-between ${
                                soldOut
                                  ? isLight
                                    ? 'bg-slate-100 border-rose-200 opacity-70 cursor-not-allowed'
                                    : 'bg-slate-950/40 border-rose-500/30 opacity-60 cursor-not-allowed'
                                  : isSelected
                                    ? isLight
                                      ? 'bg-emerald-50/40 border-emerald-600 ring-2 ring-emerald-500/20 shadow-md cursor-pointer'
                                      : 'bg-emerald-950/30 border-emerald-500 shadow-lg shadow-emerald-500/10 cursor-pointer'
                                    : isLight
                                      ? 'bg-white border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-md cursor-pointer'
                                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 cursor-pointer'
                              }`}
                            >
                              <div>
                                {/* Photographic Course Cover Header */}
                                <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                                  <img
                                    src={coverImg}
                                    alt={course.courseName}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
                                  />
                                  <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-slate-950/75 text-white uppercase tracking-wide backdrop-blur-xs">
                                      {course.category || (isChildCenter ? 'Educação Infantil' : 'Oferta Formativa')}
                                    </span>
                                    {soldOut ? (
                                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-rose-600 text-white uppercase">
                                        Esgotado
                                      </span>
                                    ) : isSelected ? (
                                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="absolute bottom-2.5 left-3 right-3">
                                    <h4 className="font-bold text-white text-sm leading-snug line-clamp-2 drop-shadow-xs">
                                      {course.courseName}
                                    </h4>
                                  </div>
                                </div>

                                <div className="p-4 space-y-3">
                                  {course.duration && (
                                    <p className={`text-xs ${mutedTextClass}`}>
                                      Duração / Faixa: <strong className={headingTextClass}>{course.duration}</strong>
                                    </p>
                                  )}

                                  <div className={`p-3 rounded-xl border space-y-1 text-xs ${subPanelClass}`}>
                                    <div className="flex justify-between">
                                      <span className={mutedTextClass}>Taxa de Inscrição:</span>
                                      <span className={`font-bold font-mono tabular-nums ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                                        {(course.price ?? 0) > 0 ? `${course.price.toLocaleString()} MT` : 'Gratuito'}
                                      </span>
                                    </div>
                                    {(course.monthlyFee ?? 0) > 0 && (
                                      <div className="flex justify-between">
                                        <span className={mutedTextClass}>Propina Mensal:</span>
                                        <span className={`font-medium font-mono tabular-nums ${headingTextClass}`}>
                                          {course.monthlyFee!.toLocaleString()} MT/mês
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {course.requirements && course.requirements.length > 0 && (
                                    <div className={`space-y-1 text-[11px] ${labelTextClass}`}>
                                      <span className="text-slate-500 block text-[10px] font-bold uppercase">Requisitos:</span>
                                      {course.requirements.map((req, rIdx) => (
                                        <div key={rIdx} className="flex items-center gap-1.5">
                                          <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                                          <span className="truncate">{req}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className={`px-4 pb-4 pt-3 border-t space-y-2 ${dividerBorderClass}`}>
                                <div className={`flex justify-between text-[11px] tabular-nums ${mutedTextClass}`}>
                                  <span>Vagas: {course.vacancies}</span>
                                  <span
                                    className={
                                      soldOut
                                        ? 'text-rose-600 dark:text-rose-400 font-bold'
                                        : filledPct > 85
                                        ? 'text-amber-600 dark:text-amber-400 font-bold'
                                        : 'text-emerald-700 dark:text-emerald-400 font-bold'
                                    }
                                  >
                                    {soldOut
                                      ? '0 disponíveis (Esgotado)'
                                      : remainingVacancies !== null
                                        ? `${remainingVacancies} de ${course.vacancies} disponíveis`
                                        : 'Vagas abertas'}
                                  </span>
                                </div>
                                <div className={`w-full h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${soldOut ? 'bg-rose-500' : filledPct > 85 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                    style={{ width: `${soldOut ? 100 : filledPct}%` }}
                                  ></div>
                                </div>
                                {validatedWhatsAppNumber && (
                                  <div className="pt-1.5 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        openWhatsAppMessage(
                                          validatedWhatsAppNumber,
                                          `Olá ${resolvedPublicInst.name}! Gostaria de saber mais informações sobre "${course.courseName}".`
                                        );
                                      }}
                                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                        isLight
                                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                                      }`}
                                    >
                                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                      <span>Saber mais</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className={`p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-4 ${subPanelClass}`}>
                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>Regime Pretendido</label>
                          <select
                            value={regime}
                            onChange={e => setRegime(e.target.value)}
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${nestedInputClass}`}
                          >
                            {availableRegimes.map(r => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>Turno de Preferência</label>
                          <select
                            value={shift}
                            onChange={e => setShift(e.target.value)}
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${nestedInputClass}`}
                          >
                            {availableShifts.map(s => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex justify-end pt-4">
                    <button
                      type="button"
                      disabled={activeCourses.length === 0 || !selectedCourse || isCourseSoldOut(selectedCourse)}
                      onClick={() => goToNextStep(1)}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {selectedCourse && isCourseSoldOut(selectedCourse)
                        ? 'Vagas Esgotadas'
                        : 'Avançar para Identificação'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Identificação Dinâmica (Obrigatório / Opcional / Oculto) */}
              {currentStep === 2 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${headingTextClass}`}>
                      <User className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      2. {isChildCenter ? 'Identificação da Criança e Encarregados' : 'Identificação do Candidato'}
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedTextClass}`}>
                      Campos assinalados com <span className="text-rose-500 font-bold">*</span> são exigidos pela instituição.
                    </p>
                  </div>

                  {/* Fotografia tipo passe */}
                  <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center gap-4 ${subPanelClass}`}>
                    <div
                      className={`w-20 h-20 rounded-2xl border flex items-center justify-center overflow-hidden shrink-0 relative ${
                        isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
                      }`}
                    >
                      {candidatePhotoUrl ? (
                        <img src={candidatePhotoUrl} alt="Foto" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-7 h-7 text-slate-400" />
                      )}
                      {isCompressingPhoto && (
                        <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center text-[10px] text-emerald-400 font-bold">
                          Ajustando...
                        </div>
                      )}
                    </div>
                    <div className="flex-1 text-center sm:text-left space-y-1">
                      <h4 className={`text-xs font-bold ${headingTextClass}`}>
                        {isChildCenter ? 'Fotografia tipo passe da Criança (Opcional)' : 'Fotografia tipo passe do Candidato (Opcional)'}
                      </h4>
                      <p className={`text-[11px] ${mutedTextClass}`}>
                        A imagem é comprimida automaticamente no seu navegador para até 150 KB.
                      </p>
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all border mt-1 ${
                          isLight
                            ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Carregar Fotografia</span>
                        <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Nome Completo */}
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className={`text-xs font-semibold ${labelTextClass}`}>
                        {isChildCenter ? 'Nome Completo da Criança' : 'Nome Completo do Candidato'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        placeholder={isChildCenter ? 'Nome completo da criança' : 'Nome completo conforme documento'}
                        className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                          fieldErrors.fullName ? '!border-rose-500' : ''
                        }`}
                      />
                    </div>

                    {/* Género */}
                    {reqOf('gender', 'opcional') !== 'oculto' && (
                      <div className="space-y-1.5">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          Género{' '}
                          {reqOf('gender', 'opcional') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <select
                          value={gender}
                          onChange={e => setGender(e.target.value)}
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${fieldInputClass} ${
                            fieldErrors.gender ? '!border-rose-500' : ''
                          }`}
                        >
                          <option value="">Selecionar...</option>
                          <option value="Masculino">Masculino</option>
                          <option value="Feminino">Feminino</option>
                          <option value="Outro">Outro</option>
                        </select>
                      </div>
                    )}

                    {/* Data de Nascimento */}
                    {reqOf('birthDate', 'opcional') !== 'oculto' && (
                      <div className="space-y-1.5">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          Data de Nascimento{' '}
                          {reqOf('birthDate', 'opcional') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <input
                          type="date"
                          value={birthDate}
                          onChange={e => setBirthDate(e.target.value)}
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                            fieldErrors.birthDate ? '!border-rose-500' : ''
                          }`}
                        />
                      </div>
                    )}

                    {/* Documento de Identificação */}
                    {reqOf('documentNumber', 'opcional') !== 'oculto' && (
                      <>
                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>
                            {isChildCenter ? 'Tipo de Registo / Documento' : 'Tipo de Documento'}
                          </label>
                          <select
                            value={documentType}
                            onChange={e => setDocumentType(e.target.value as any)}
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${fieldInputClass}`}
                          >
                            <option value="Cédula">Cédula de Nascimento</option>
                            <option value="BI">Bilhete de Identidade (BI)</option>
                            <option value="DIRE">DIRE</option>
                            <option value="Passaporte">Passaporte</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>
                            Número do Documento{' '}
                            {reqOf('documentNumber', 'opcional') === 'obrigatorio' ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-500 font-normal">(Opcional)</span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={documentNumber}
                            onChange={e => setDocumentNumber(e.target.value)}
                            placeholder="Número do BI / Cédula / Passaporte"
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none font-mono uppercase ${fieldInputClass} ${
                              fieldErrors.documentNumber ? '!border-rose-500' : ''
                            }`}
                          />
                        </div>
                      </>
                    )}

                    {/* Telefone Principal */}
                    {reqOf('phone', 'obrigatorio') !== 'oculto' && (
                      <div className="space-y-1.5">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          Contacto Telefónico / WhatsApp{' '}
                          {reqOf('phone', 'obrigatorio') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={e => setPhone(e.target.value)}
                          placeholder="+258 84 / 85 / 86 XXX XXXX"
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                            fieldErrors.phone ? '!border-rose-500' : ''
                          }`}
                        />
                      </div>
                    )}

                    {/* E-mail */}
                    {reqOf('email', 'opcional') !== 'oculto' && (
                      <div className="space-y-1.5">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          Endereço de E-mail{' '}
                          {reqOf('email', 'opcional') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="nome@exemplo.mz"
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                            fieldErrors.email ? '!border-rose-500' : ''
                          }`}
                        />
                      </div>
                    )}

                    {/* NUIT */}
                    {reqOf('nuit', 'opcional') !== 'oculto' && (
                      <div className="space-y-1.5">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          NUIT{' '}
                          {reqOf('nuit', 'opcional') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={nuit}
                          onChange={e => setNuit(e.target.value)}
                          placeholder="9 dígitos do NUIT"
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none font-mono ${fieldInputClass} ${
                            fieldErrors.nuit ? '!border-rose-500' : ''
                          }`}
                        />
                      </div>
                    )}

                    {/* Escola Anterior */}
                    {reqOf('previousSchool', 'opcional') !== 'oculto' && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <label className={`text-xs font-semibold ${labelTextClass}`}>
                          Escola ou Habilitações Anteriores{' '}
                          {reqOf('previousSchool', 'opcional') === 'obrigatorio' ? (
                            <span className="text-rose-500">*</span>
                          ) : (
                            <span className="text-slate-500 font-normal">(Opcional)</span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={previousSchool}
                          onChange={e => setPreviousSchool(e.target.value)}
                          placeholder="Estabelecimento frequentado anteriormente"
                          className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                            fieldErrors.previousSchool ? '!border-rose-500' : ''
                          }`}
                        />
                      </div>
                    )}
                  </div>

                  {/* SEÇÃO: Encarregados de Educação (conforme campos visíveis) */}
                  {showGuardianSection && (
                    <div
                      className={`p-5 rounded-2xl border space-y-4 ${
                        isLight ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-950 border-emerald-500/30'
                      }`}
                    >
                      <div className={`flex items-center gap-2 border-b pb-3 ${dividerBorderClass}`}>
                        <HeartHandshake className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h4 className={`text-xs font-bold uppercase tracking-wider ${headingTextClass}`}>
                          Dados do Encarregado de Educação
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {reqOf('guardianName', 'opcional') !== 'oculto' && (
                          <div className="space-y-1.5 sm:col-span-2">
                            <label className={`text-xs font-semibold ${labelTextClass}`}>
                              Nome do Pai / Mãe / Tutor(a){' '}
                              {reqOf('guardianName', 'opcional') === 'obrigatorio' ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                <span className="text-slate-500 font-normal">(Opcional)</span>
                              )}
                            </label>
                            <input
                              type="text"
                              value={guardianName}
                              onChange={e => setGuardianName(e.target.value)}
                              placeholder="Nome Completo do Encarregado"
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${nestedInputClass} ${
                                fieldErrors.guardianName ? '!border-rose-500' : ''
                              }`}
                            />
                          </div>
                        )}

                        {reqOf('guardianRelationship', 'oculto') !== 'oculto' && (
                          <div className="space-y-1.5">
                            <label className={`text-xs font-semibold ${labelTextClass}`}>
                              Grau de Parentesco{' '}
                              {reqOf('guardianRelationship', 'oculto') === 'obrigatorio' ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                <span className="text-slate-500 font-normal">(Opcional)</span>
                              )}
                            </label>
                            <select
                              value={guardianRelationship}
                              onChange={e => setGuardianRelationship(e.target.value)}
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${nestedInputClass} ${
                                fieldErrors.guardianRelationship ? '!border-rose-500' : ''
                              }`}
                            >
                              <option value="">Selecionar...</option>
                              <option value="Mãe">Mãe</option>
                              <option value="Pai">Pai</option>
                              <option value="Avó/Avô">Avó / Avô</option>
                              <option value="Tutor Legal">Tutor(a) Legal</option>
                              <option value="Tio/Tia">Tio / Tia</option>
                              <option value="Outro">Outro Responsável</option>
                            </select>
                          </div>
                        )}

                        {reqOf('guardianPhone', 'opcional') !== 'oculto' && (
                          <div className="space-y-1.5">
                            <label className={`text-xs font-semibold ${labelTextClass}`}>
                              Telefone do Encarregado{' '}
                              {reqOf('guardianPhone', 'opcional') === 'obrigatorio' ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                <span className="text-slate-500 font-normal">(Opcional)</span>
                              )}
                            </label>
                            <input
                              type="tel"
                              value={guardianPhone}
                              onChange={e => setGuardianPhone(e.target.value)}
                              placeholder="+258 82 / 84 / 86 XXX XXXX"
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${nestedInputClass} ${
                                fieldErrors.guardianPhone ? '!border-rose-500' : ''
                              }`}
                            />
                          </div>
                        )}

                        {reqOf('authorizedPickupPersons', 'oculto') !== 'oculto' && (
                          <div className="sm:col-span-3 space-y-1.5">
                            <label className={`text-xs font-semibold ${labelTextClass}`}>
                              Pessoas Autorizadas a Buscar a Criança{' '}
                              {reqOf('authorizedPickupPersons', 'oculto') === 'obrigatorio' ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                <span className="text-slate-500 font-normal">(Opcional)</span>
                              )}
                            </label>
                            <input
                              type="text"
                              value={authorizedPickupPersons}
                              onChange={e => setAuthorizedPickupPersons(e.target.value)}
                              placeholder="Nomes completos das pessoas autorizadas e contactos"
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${nestedInputClass} ${
                                fieldErrors.authorizedPickupPersons ? '!border-rose-500' : ''
                              }`}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Localização & Endereço */}
                  {(reqOf('province', 'opcional') !== 'oculto' ||
                    reqOf('city', 'opcional') !== 'oculto' ||
                    reqOf('address', 'opcional') !== 'oculto') && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {reqOf('province', 'opcional') !== 'oculto' && (
                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>
                            Província{' '}
                            {reqOf('province', 'opcional') === 'obrigatorio' ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-500 font-normal">(Opcional)</span>
                            )}
                          </label>
                          <select
                            value={province}
                            onChange={e => setProvince(e.target.value)}
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${fieldInputClass} ${
                              fieldErrors.province ? '!border-rose-500' : ''
                            }`}
                          >
                            <option value="">Selecionar província...</option>
                            {PROVINCES_MOZAMBIQUE.map(p => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {reqOf('city', 'opcional') !== 'oculto' && (
                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>
                            Cidade / Distrito{' '}
                            {reqOf('city', 'opcional') === 'obrigatorio' ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-500 font-normal">(Opcional)</span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={city}
                            onChange={e => setCity(e.target.value)}
                            placeholder="Cidade ou distrito de residência"
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                              fieldErrors.city ? '!border-rose-500' : ''
                            }`}
                          />
                        </div>
                      )}

                      {reqOf('address', 'opcional') !== 'oculto' && (
                        <div className="space-y-1.5">
                          <label className={`text-xs font-semibold ${labelTextClass}`}>
                            Bairro / Rua{' '}
                            {reqOf('address', 'opcional') === 'obrigatorio' ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-500 font-normal">(Opcional)</span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={address}
                            onChange={e => setAddress(e.target.value)}
                            placeholder="Bairro, quarteirão ou avenida"
                            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${fieldInputClass} ${
                              fieldErrors.address ? '!border-rose-500' : ''
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className={`flex items-center justify-between pt-4 border-t ${dividerBorderClass}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStepErrors([]);
                        setCurrentStep(1);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar à {isChildCenter ? 'Sala' : 'Opção'}
                    </button>
                    <button
                      type="button"
                      onClick={() => goToNextStep(2)}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                    >
                      Avançar para Questionário
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Questionário de Admissão */}
              {currentStep === 3 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${headingTextClass}`}>
                      <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      3. Questionário de Admissão
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedTextClass}`}>
                      Responda às questões configuradas pela direção da {resolvedPublicInst.name}.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {visibleQuestions.length > 0 ? (
                      visibleQuestions.map(q => (
                        <div
                          key={q.id}
                          className={`p-4 rounded-2xl border space-y-2 ${subPanelClass} ${
                            fieldErrors[`q_${q.id}`] ? '!border-rose-500' : ''
                          }`}
                        >
                          <label className={`text-xs font-semibold block ${headingTextClass}`}>
                            {q.question} {q.required && <span className="text-rose-500">*</span>}
                          </label>

                          {q.type === 'text' && (
                            <input
                              type="text"
                              value={customAnswers[q.id] || ''}
                              onChange={e => handleAnswerChange(q.id, e.target.value)}
                              placeholder="Digite a sua resposta..."
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none ${nestedInputClass}`}
                            />
                          )}

                          {q.type === 'boolean' && (
                            <div className="flex items-center gap-4">
                              <label className={`flex items-center gap-2 text-xs cursor-pointer ${labelTextClass}`}>
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  value="Sim"
                                  checked={customAnswers[q.id] === 'Sim'}
                                  onChange={() => handleAnswerChange(q.id, 'Sim')}
                                  className="text-emerald-600 focus:ring-0"
                                />
                                Sim
                              </label>
                              <label className={`flex items-center gap-2 text-xs cursor-pointer ${labelTextClass}`}>
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  value="Não"
                                  checked={customAnswers[q.id] === 'Não'}
                                  onChange={() => handleAnswerChange(q.id, 'Não')}
                                  className="text-emerald-600 focus:ring-0"
                                />
                                Não
                              </label>
                            </div>
                          )}

                          {q.type === 'select' && (
                            <select
                              value={customAnswers[q.id] || ''}
                              onChange={e => handleAnswerChange(q.id, e.target.value)}
                              className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none cursor-pointer ${nestedInputClass}`}
                            >
                              <option value="">Selecione uma opção...</option>
                              {(q.options || []).map(opt => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className={`p-8 text-center text-xs ${mutedTextClass}`}>
                        Não há perguntas adicionais configuradas para esta instituição.
                      </div>
                    )}
                  </div>

                  <div className={`flex items-center justify-between pt-4 border-t ${dividerBorderClass}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStepErrors([]);
                        setCurrentStep(2);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar aos Dados
                    </button>
                    <button
                      type="button"
                      onClick={() => goToNextStep(3)}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                    >
                      Avançar para Documentos
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: Documentos Digitais */}
              {currentStep === 4 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${headingTextClass}`}>
                      <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      4. Documentos da Candidatura
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedTextClass}`}>
                      Submeta cópias legíveis: PDF (máx. 450 KB) ou imagem JPG/PNG/WEBP (até 5 MB, comprimida automaticamente), conforme definido pela {resolvedPublicInst.name}.
                    </p>
                    <input
                      ref={docFileInputRef}
                      type="file"
                      accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                      onChange={handleDocFileChange}
                      className="hidden"
                    />
                  </div>

                  {configuredDocuments.length === 0 ? (
                    <div className={`p-8 rounded-2xl border text-center text-xs ${subPanelClass} ${mutedTextClass}`}>
                      Esta instituição não exige anexo digital de documentos nesta etapa. Pode avançar para finalizar a candidatura.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {configuredDocuments.map(docItem => {
                        const isUploaded = !!uploadedDocs[docItem.name];
                        const isDocRequired = docItem.requirement === 'obrigatorio';

                        return (
                          <div
                            key={docItem.name}
                            className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              isUploaded
                                ? isLight
                                  ? 'bg-emerald-50/70 border-emerald-300'
                                  : 'bg-emerald-950/20 border-emerald-500/40'
                                : fieldErrors[`doc_${docItem.name}`]
                                ? isLight
                                  ? 'bg-rose-50 border-rose-500'
                                  : 'bg-rose-950/20 border-rose-500'
                                : subPanelClass
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                  isUploaded
                                    ? isLight
                                      ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                      : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                    : isLight
                                    ? 'bg-white text-slate-500 border-slate-300'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                {isUploaded ? <CheckCircle2 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                              </div>
                              <div className="min-w-0">
                                <p className={`font-semibold text-xs truncate ${headingTextClass}`}>
                                  {docItem.name} {isDocRequired && <span className="text-rose-500">*</span>}
                                </p>
                                {isUploaded ? (
                                  <p className={`text-[11px] font-mono mt-0.5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                                    {uploadedDocs[docItem.name].fileName} ({uploadedDocs[docItem.name].fileSize})
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {isDocRequired ? 'Obrigatório' : 'Opcional'} • PDF (até 450 KB), JPG ou PNG
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {isUploaded ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDoc(docItem.name)}
                                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                                    isLight
                                      ? 'bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border-slate-300'
                                      : 'bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border-slate-700'
                                  }`}
                                >
                                  Remover
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleUploadDoc(docItem.name)}
                                  className={`px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                    isLight
                                      ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                                  }`}
                                >
                                  <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  Carregar Arquivo
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${dividerBorderClass}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStepErrors([]);
                        setCurrentStep(3);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar ao Questionário
                    </button>
                    <button
                      type="button"
                      onClick={() => goToNextStep(4)}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-sm"
                    >
                      Avançar para Pagamento
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5: Pagamento e Finalização */}
              {currentStep === 5 && (
                <div className="space-y-6 animate-in fade-in duration-200">
                  <div>
                    <h3 className={`text-lg font-bold flex items-center gap-2 ${headingTextClass}`}>
                      <CreditCard className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      5. Taxa de Candidatura &amp; Submissão Oficial
                    </h3>
                    <p className={`text-xs mt-0.5 ${mutedTextClass}`}>
                      {coursePrice > 0 ? (
                        <>
                          Taxa de inscrição configurada:{' '}
                          <strong className={`font-mono ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                            {coursePrice.toLocaleString()} MT
                          </strong>.
                        </>
                      ) : (
                        'Este curso/sala não possui taxa de inscrição online configurada.'
                      )}
                    </p>
                  </div>

                  {/* Payment Method Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { id: 'M-Pesa', label: 'M-Pesa', desc: 'Carteira Móvel Vodacom' },
                      { id: 'e-Mola', label: 'e-Mola', desc: 'Carteira Móvel Movitel' },
                      {
                        id: 'BIM',
                        label: 'Transferência Bancária',
                        desc: resolvedPublicInst.paymentMethods?.bankName || 'Via Bancária Institucional'
                      },
                      { id: 'Presencial', label: 'Secretaria', desc: 'Presencial no balcão' }
                    ].map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPaymentMethod(item.id as any)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          paymentMethod === item.id
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/20'
                              : 'bg-emerald-500/10 border-emerald-500 text-white'
                            : isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <span className={`font-bold text-xs block ${headingTextClass}`}>{item.label}</span>
                        <span className="text-[10px] text-slate-500 block mt-0.5 truncate">{item.desc}</span>
                      </button>
                    ))}
                  </div>

                  {/* Payment Box */}
                  <div className={`p-5 rounded-2xl border space-y-4 ${subPanelClass}`}>
                    {(paymentMethod === 'M-Pesa' || paymentMethod === 'e-Mola') && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-semibold ${headingTextClass}`}>Instruções {paymentMethod} Oficial</span>
                          <span className={`text-[11px] font-mono ${isLight ? 'text-emerald-700 font-bold' : 'text-emerald-400'}`}>
                            Taxa: {coursePrice > 0 ? `${coursePrice.toLocaleString()} MT` : 'Gratuito'}
                          </span>
                        </div>
                        <p className={`text-xs ${mutedTextClass}`}>
                          Por segurança, as contas de recebimento M-Pesa/e-Mola são consultadas directamente na secretaria da{' '}
                          {resolvedPublicInst.name}
                          {resolvedPublicInst.phone ? ` (${resolvedPublicInst.phone})` : ''} ou após autenticação no Portal de Pagamentos.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl">
                          <input
                            type="tel"
                            value={mpesaNumber}
                            onChange={e => setMpesaNumber(e.target.value)}
                            placeholder="Seu nº telemóvel (ex: 84/86 XXX XXXX)"
                            className={`px-3 py-2 border rounded-xl text-xs focus:outline-none font-mono ${nestedInputClass}`}
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={paymentTxCode}
                              onChange={e => {
                                setPaymentTxCode(e.target.value);
                                setPaymentReferenceSubmitted(false);
                              }}
                              placeholder="Código da Transação (opcional)"
                              className={`flex-1 px-3 py-2 border rounded-xl text-xs focus:outline-none font-mono uppercase ${nestedInputClass}`}
                            />
                            <button
                              type="button"
                              onClick={handleSubmitPaymentReference}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                                paymentReferenceSubmitted
                                  ? isLight
                                    ? 'bg-amber-50 text-amber-800 border border-amber-300'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              {paymentReferenceSubmitted ? 'Ref. Registada' : 'Registar Ref.'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {paymentMethod === 'BIM' && (
                      <div className={`space-y-3 text-xs ${labelTextClass}`}>
                        <p className={`font-semibold ${headingTextClass}`}>Instruções de Pagamento Bancário:</p>
                        <div
                          className={`p-3 rounded-xl text-[11px] space-y-1 border ${
                            isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          {resolvedPublicInst.paymentMethods?.bankName && (
                            <p>
                              Banco: <strong className={headingTextClass}>{resolvedPublicInst.paymentMethods.bankName}</strong>
                            </p>
                          )}
                          <p>
                            Beneficiário: <strong className={headingTextClass}>{resolvedPublicInst.name}</strong>
                          </p>
                          <p className={mutedTextClass}>Consulte o NIB/IBAN oficial com a secretaria ou no Portal de Pagamentos.</p>
                        </div>
                        <input
                          type="text"
                          value={paymentTxCode}
                          onChange={e => setPaymentTxCode(e.target.value)}
                          placeholder="Referência do talão / transferência (opcional)"
                          className={`w-full max-w-md px-3 py-2 border rounded-xl text-xs focus:outline-none font-mono uppercase ${nestedInputClass}`}
                        />
                      </div>
                    )}

                    {paymentMethod === 'Presencial' && (
                      <div className={`text-xs space-y-1 ${labelTextClass}`}>
                        <p className={`font-semibold ${headingTextClass}`}>Pagamento Direto na Secretaria:</p>
                        <p className={mutedTextClass}>
                          Poderá efectuar o pagamento presencialmente na secretaria da {resolvedPublicInst.name} no ato de conferência documental.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Pré-visualização e Conferência Final antes de Submeter */}
                  <div
                    id="review-summary-card"
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/90 border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 border-slate-200 dark:border-slate-800">
                      <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${headingTextClass}`}>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        Resumo da Candidatura antes de Submeter
                      </h4>
                      <span className={`text-[11px] font-medium ${mutedTextClass}`}>
                        Verifique os dados antes da confirmação final
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase ${mutedTextClass}`}>1. Curso &amp; Horário</span>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(1)}
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                        <p className={`font-bold truncate ${headingTextClass}`}>{selectedCourse?.courseName || '—'}</p>
                        <p className={`text-[11px] mt-0.5 ${mutedTextClass}`}>
                          Regime: {regime} • Turno: {shift}
                        </p>
                      </div>

                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase ${mutedTextClass}`}>2. Candidato &amp; Contacto</span>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(2)}
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                        <p className={`font-bold truncate ${headingTextClass}`}>{fullName.trim() || '—'}</p>
                        <p className={`text-[11px] mt-0.5 truncate ${mutedTextClass}`}>
                          {documentNumber.trim() ? `${documentType}: ${documentNumber.trim()} • ` : ''}
                          {phone.trim() || guardianPhone.trim() || email.trim() || 'Sem contacto'}
                        </p>
                      </div>

                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase ${mutedTextClass}`}>3. Questionário</span>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(3)}
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                        <p className={`text-[11px] font-semibold ${headingTextClass}`}>
                          {visibleQuestions.length === 0
                            ? 'Sem perguntas adicionais exigidas'
                            : `${visibleQuestions.filter((q) => (customAnswers[q.id] || '').trim()).length} de ${visibleQuestions.length} pergunta(s) respondida(s)`}
                        </p>
                      </div>

                      <div className={`p-3 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase ${mutedTextClass}`}>4. Documentos &amp; Taxa</span>
                          <button
                            type="button"
                            onClick={() => setCurrentStep(4)}
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                        <p className={`text-[11px] font-semibold ${headingTextClass}`}>
                          {Object.keys(uploadedDocs).length} anexo(s) • {paymentMethod} ({coursePrice > 0 ? `${coursePrice.toLocaleString()} MT` : 'Gratuito'})
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Regulamento e Privacidade */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${subPanelClass}`}>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={e => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 rounded text-emerald-600 focus:ring-0"
                      />
                      <span className={`text-xs ${labelTextClass}`}>
                        Declaro que li e aceito o{' '}
                        <button
                          type="button"
                          onClick={() => setShowTermsModal(true)}
                          className="text-emerald-700 dark:text-emerald-400 underline hover:opacity-80 font-semibold cursor-pointer"
                        >
                          Regulamento de Candidaturas
                        </button>{' '}
                        da {resolvedPublicInst.name}.
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacyAccepted}
                        onChange={e => setPrivacyAccepted(e.target.checked)}
                        className="mt-0.5 rounded text-emerald-600 focus:ring-0"
                      />
                      <span className={`text-xs ${labelTextClass}`}>
                        Concordo com o tratamento dos dados pessoais submetidos em conformidade com a{' '}
                        <button
                          type="button"
                          onClick={() => setShowPrivacyModal(true)}
                          className="text-emerald-700 dark:text-emerald-400 underline hover:opacity-80 font-semibold cursor-pointer"
                        >
                          Política de Privacidade
                        </button>
                        .
                      </span>
                    </label>
                  </div>

                  {!isLoadingInst && !isPortalPublishedRemotely && !isPreviewAuthorized && !submitErrorMsg && (
                    <div
                      role="status"
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          O portal "/i/{resolvedPublicInst.slug}" ainda não está publicado na nuvem. Peça à Secretaria ou Direção da instituição para publicar o portal antes de submeter a candidatura.
                        </p>
                      </div>
                      {canAuthenticatedStaffPublishPortal && (
                        <button
                          type="button"
                          disabled={isPublishingFromPortal}
                          onClick={() => void handlePublishPortalDirectly(resolvedPublicInst.slug)}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isPublishingFromPortal ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{isPublishingFromPortal ? 'A publicar...' : 'Publicar / Sincronizar Portal Agora'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {submitErrorMsg && (
                    <div
                      role="alert"
                      className={`p-4 rounded-2xl border flex items-start justify-between gap-3 text-xs ${
                        isLight ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-2">
                          <div>
                            <p className="font-bold">Erro ao submeter candidatura</p>
                            <p className="mt-0.5 leading-relaxed">{submitErrorMsg}</p>
                          </div>
                          {canAuthenticatedStaffPublishPortal && !isPortalPublishedRemotely && (
                            <button
                              type="button"
                              disabled={isPublishingFromPortal}
                              onClick={() => void handlePublishPortalDirectly(resolvedPublicInst.slug)}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {isPublishingFromPortal ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>{isPublishingFromPortal ? 'A publicar...' : 'Publicar / Sincronizar Portal Agora'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubmitErrorMsg(null)}
                        aria-label="Fechar aviso"
                        className="text-rose-500 hover:text-rose-400 shrink-0 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${dividerBorderClass}`}>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setStepErrors([]);
                        setSubmitErrorMsg(null);
                        setCurrentStep(4);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar aos Documentos
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 sm:px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                          <span>Processando Candidatura...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Finalizar e Submeter Candidatura</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )
        ) : (
          /* TAB 2: CONSULTA PÚBLICA DE ESTADO (RASTREAMENTO SEGURO COM ANONIMIZAÇÃO PII) */
          <div className={`p-6 sm:p-8 rounded-3xl border space-y-6 ${sheetClass}`}>
            <div>
              <h3 className={`text-xl font-bold flex items-center gap-2 ${headingTextClass}`}>
                <Search className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Consulta Pública de Candidatura
              </h3>
              <p className={`text-xs mt-1 ${mutedTextClass}`}>
                Acompanhe o estado da sua inscrição na {resolvedPublicInst.name} inserindo o código da candidatura.
              </p>
            </div>

            <form onSubmit={handleSearchApplication} className="flex gap-2 max-w-xl">
              <input
                type="text"
                value={searchCode}
                onChange={e => setSearchCode(e.target.value)}
                placeholder={`Ex: ${(resolvedPublicInst.code || 'CAND').replace(/[^a-zA-Z0-9]/g, '')}-${new Date().getFullYear()}-1042`}
                className={`flex-1 px-4 py-2.5 border rounded-xl text-xs focus:outline-none font-mono ${fieldInputClass}`}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
              >
                <Search className="w-4 h-4" />
                Pesquisar
              </button>
            </form>

            {lookupAttempted &&
              (lookedUpApplication ? (
                <div className={`max-w-2xl p-6 rounded-2xl border space-y-4 animate-in fade-in duration-200 ${subPanelClass}`}>
                  <div className={`flex items-center justify-between border-b pb-3 ${dividerBorderClass}`}>
                    <div>
                      <span className={`font-mono text-xs font-bold block ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                        {lookedUpApplication.code}
                      </span>
                      <h4 className={`text-base font-bold mt-0.5 ${headingTextClass}`}>
                        {maskCandidateName(lookedUpApplication.fullName)}
                      </h4>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        lookedUpApplication.status === 'Aprovada'
                          ? isLight
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : lookedUpApplication.status === 'Matriculado'
                          ? isLight
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                          : lookedUpApplication.status === 'Rejeitada'
                          ? isLight
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : isLight
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {lookedUpApplication.status === 'submetida' || lookedUpApplication.status === 'Pendente'
                        ? 'Pendente'
                        : lookedUpApplication.status}
                    </span>
                  </div>

                  <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs ${labelTextClass}`}>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{isChildCenter ? 'Sala / Grupo' : 'Curso'}</span>
                      <span className={`font-semibold ${headingTextClass}`}>{lookedUpApplication.courseName}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Data de Submissão</span>
                      <span>{formatFirestoreTimestamp(lookedUpApplication.createdAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Taxa de Inscrição</span>
                      <span>{lookedUpApplication.paymentStatus}</span>
                    </div>
                  </div>

                  <div className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${dividerBorderClass}`}>
                    <span className={`text-[11px] ${mutedTextClass}`}>Dúvidas sobre o seu processo?</span>
                    {validatedWhatsAppNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          openWhatsAppMessage(
                            validatedWhatsAppNumber,
                            `Olá Secretaria da ${resolvedPublicInst.name}! Gostaria de informações sobre a candidatura #${lookedUpApplication.code}.`
                          );
                        }}
                        className={`px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isLight
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Falar com a Secretaria no WhatsApp</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className={`text-center py-8 text-xs ${mutedTextClass}`}>
                  Nenhuma candidatura encontrada na {resolvedPublicInst.name} com os dados informados.
                </div>
              ))}
          </div>
        )}
      </main>

      {/* Modal Termos e Condições */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in">
          <div className={`w-full max-w-lg border rounded-3xl p-6 shadow-2xl space-y-4 ${sheetClass}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${dividerBorderClass}`}>
              <h4 className={`text-sm font-bold flex items-center gap-2 ${headingTextClass}`}>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Regulamento de Candidaturas • {resolvedPublicInst.name}
              </h4>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className={`text-xs font-bold cursor-pointer ${mutedTextClass}`}
              >
                Fechar
              </button>
            </div>
            <div className={`text-xs space-y-2 max-h-60 overflow-y-auto leading-relaxed whitespace-pre-line ${labelTextClass}`}>
              {resolvedTermsText}
            </div>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                Aceitar Regulamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Política de Privacidade */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in">
          <div className={`w-full max-w-lg border rounded-3xl p-6 shadow-2xl space-y-4 ${sheetClass}`}>
            <div className={`flex items-center justify-between border-b pb-3 ${dividerBorderClass}`}>
              <h4 className={`text-sm font-bold flex items-center gap-2 ${headingTextClass}`}>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Política de Privacidade • {resolvedPublicInst.name}
              </h4>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className={`text-xs font-bold cursor-pointer ${mutedTextClass}`}
              >
                Fechar
              </button>
            </div>
            <div className={`text-xs space-y-2 max-h-60 overflow-y-auto leading-relaxed whitespace-pre-line ${labelTextClass}`}>
              {resolvedPrivacyText}
            </div>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => {
                  setPrivacyAccepted(true);
                  setShowPrivacyModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                Aceitar Privacidade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PhoneCallBadge: React.FC<{ phone: string }> = ({ phone }) => (
  <span className="inline-flex items-center gap-1">
    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
    <span>Contacto: {phone}</span>
  </span>
);
