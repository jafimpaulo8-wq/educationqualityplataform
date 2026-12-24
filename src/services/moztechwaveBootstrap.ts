import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Course, Institution, OnlineCourseConfig } from '../types';
import { toCanonicalRole } from '../types/rbac';
import {
  DEFAULT_ONLINE_REGISTRATION_CONFIG,
  INITIAL_INSTITUTIONS
} from '../data/mockData';
import {
  MOZTECHWAVE_COURSES,
  MOZTECHWAVE_INSTITUTION_ID,
  MOZTECHWAVE_ONLINE_COURSES,
  MOZTECHWAVE_PORTAL_SLUG,
  MOZTECHWAVE_TEST_JOB_VACANCIES
} from '../data/moztechwaveSeedData';
import { getCoursesByInstitution } from './firestoreService';
import {
  PUBLIC_INSTITUTIONS_COLLECTION,
  syncPublicInstitutionMetadata
} from './publicInstitutionService';
import {
  canActorManageJobVacancies,
  createOrUpdateJobVacancy,
  listInstitutionJobVacancies,
  RecruitmentActor
} from './jobRecruitmentService';
import { sanitizeFirestoreData } from '../utils/registrationConfigUtils';
import { OFFICIAL_INSTITUTION_LOGOS } from '../assets/institutionLogos';

export interface MoztechwaveSeedResult {
  ok: boolean;
  institution: Institution;
  coursesSeeded: number;
  vacanciesSeeded: number;
  portalPublished: boolean;
  localSyncedOnly?: boolean;
  portalError?: string;
  warnings: string[];
}

function mergeOnlineCourses(existingCourses?: OnlineCourseConfig[]): OnlineCourseConfig[] {
  const clampCourse = (item: OnlineCourseConfig): OnlineCourseConfig => ({
    ...item,
    requirements: Array.isArray(item.requirements) ? item.requirements.slice(0, 5) : [],
    regimes: Array.isArray(item.regimes) ? item.regimes.slice(0, 6) : ['Laboral', 'Pós-Laboral'],
    shifts: Array.isArray(item.shifts) ? item.shifts.slice(0, 5) : ['Manhã', 'Tarde', 'Noite'],
    ...(Array.isArray(item.documents) ? { documents: item.documents.slice(0, 5) } : {})
  });

  const byId = new Map<string, OnlineCourseConfig>();
  for (const c of MOZTECHWAVE_ONLINE_COURSES) {
    byId.set(c.courseId, clampCourse(c));
  }
  if (Array.isArray(existingCourses)) {
    for (const c of existingCourses) {
      if (!c?.courseId) continue;
      const existingMatch = byId.get(c.courseId);
      if (existingMatch) {
        // Preservar progresso real de vagas já ocupadas quando maior ou válido
        const safeFilled =
          typeof c.filledVacancies === 'number' && Number.isFinite(c.filledVacancies) && c.filledVacancies >= 0
            ? Math.min(c.filledVacancies, existingMatch.vacancies)
            : existingMatch.filledVacancies;
        byId.set(c.courseId, {
          ...existingMatch,
          filledVacancies: safeFilled
        });
      } else if (byId.size < 30) {
        byId.set(c.courseId, clampCourse(c));
      }
    }
  }
  return Array.from(byId.values()).slice(0, 30);
}

export function buildMoztechwaveInstitutionModel(existingInst?: Institution | null): Institution {
  const baseMock = INITIAL_INSTITUTIONS.find((i) => i.id === MOZTECHWAVE_INSTITUTION_ID) as Institution;
  const mergedAliases = Array.from(
    new Set([
      ...(Array.isArray(existingInst?.slugAliases) ? existingInst.slugAliases : []),
      ...(Array.isArray(baseMock?.slugAliases) ? baseMock.slugAliases : []),
      MOZTECHWAVE_PORTAL_SLUG,
      'cftpm-moztechwave',
      'cftpm',
      'cftpm-nacala',
      'inst-1',
      'mtw-cf-0001'
    ])
  ).slice(0, 8);

  const existingCfg = existingInst?.onlineRegistrationConfig;
  const mergedCoursesCfg = mergeOnlineCourses(existingCfg?.coursesConfig);
  const safeBranches = Array.isArray(existingInst?.branches) && existingInst.branches.length > 0
    ? existingInst.branches.slice(0, 15)
    : (baseMock?.branches || []).slice(0, 15);

  return {
    ...baseMock,
    ...(existingInst || {}),
    id: MOZTECHWAVE_INSTITUTION_ID,
    slug: MOZTECHWAVE_PORTAL_SLUG,
    slugAliases: mergedAliases,
    phone: existingInst?.phone || baseMock.phone,
    phoneAlt: existingInst?.phoneAlt || baseMock.phoneAlt,
    whatsapp: existingInst?.whatsapp || baseMock.whatsapp,
    address: existingInst?.address || baseMock.address,
    city: existingInst?.city || baseMock.city,
    province: existingInst?.province || baseMock.province,
    logoUrl:
      existingInst?.logoUrl && !existingInst.logoUrl.includes('unsplash.com')
        ? existingInst.logoUrl
        : baseMock.logoUrl || OFFICIAL_INSTITUTION_LOGOS['inst-1'],
    emblemUrl:
      existingInst?.emblemUrl && !existingInst.emblemUrl.includes('unsplash.com')
        ? existingInst.emblemUrl
        : baseMock.emblemUrl || OFFICIAL_INSTITUTION_LOGOS['inst-1'],
    faviconUrl:
      existingInst?.faviconUrl && !existingInst.faviconUrl.includes('unsplash.com')
        ? existingInst.faviconUrl
        : baseMock.faviconUrl || OFFICIAL_INSTITUTION_LOGOS['inst-1'],
    branches: safeBranches,
    totalCourses: mergedCoursesCfg.length,
    status: 'Ativa',
    publicPortalPublished: true,
    onlineRegistrationConfig: {
      ...DEFAULT_ONLINE_REGISTRATION_CONFIG,
      ...(existingCfg || {}),
      institutionId: MOZTECHWAVE_INSTITUTION_ID,
      isOpen: true,
      title:
        existingCfg?.title && !existingCfg.title.includes('2º Semestre 2026')
          ? existingCfg.title
          : DEFAULT_ONLINE_REGISTRATION_CONFIG.title,
      description:
        existingCfg?.description && !existingCfg.description.includes('2º Semestre 2026')
          ? existingCfg.description
          : DEFAULT_ONLINE_REGISTRATION_CONFIG.description,
      academicYear:
        existingCfg?.academicYear && existingCfg.academicYear >= '2027'
          ? existingCfg.academicYear
          : DEFAULT_ONLINE_REGISTRATION_CONFIG.academicYear,
      semester:
        existingCfg?.semester && !existingCfg.semester.includes('2º Semestre')
          ? existingCfg.semester
          : DEFAULT_ONLINE_REGISTRATION_CONFIG.semester,
      contactPhone: existingCfg?.contactPhone || DEFAULT_ONLINE_REGISTRATION_CONFIG.contactPhone,
      contactWhatsapp: existingCfg?.contactWhatsapp || DEFAULT_ONLINE_REGISTRATION_CONFIG.contactWhatsapp,
      contactEmail: existingCfg?.contactEmail || DEFAULT_ONLINE_REGISTRATION_CONFIG.contactEmail,
      startDate: existingCfg?.startDate || DEFAULT_ONLINE_REGISTRATION_CONFIG.startDate,
      endDate:
        existingCfg?.endDate && existingCfg.endDate >= '2027-01-01'
          ? existingCfg.endDate
          : DEFAULT_ONLINE_REGISTRATION_CONFIG.endDate,
      coursesConfig: mergedCoursesCfg
    }
  };
}

export async function seedMoztechwaveCoursesAndVacancies(
  actor: RecruitmentActor,
  options?: {
    force?: boolean;
    includeCourses?: boolean;
    includeVacancies?: boolean;
    currentInstitution?: Institution | null;
  }
): Promise<MoztechwaveSeedResult> {
  const force = options?.force === true;
  const includeCourses = options?.includeCourses !== false;
  const includeVacancies = options?.includeVacancies !== false;
  const warnings: string[] = [];

  const actorRoles = Array.from(
    new Set(
      [
        ...(actor.role ? [String(actor.role)] : []),
        ...(Array.isArray(actor.roles) ? actor.roles.map((r) => String(r)) : [])
      ].map((r) => toCanonicalRole(r))
    )
  );
  const isSuperAdmin =
    actorRoles.includes('SUPER_ADMIN') ||
    actor.isSuperAdmin === true ||
    actor.email?.toLowerCase() === 'moztechwavenacala8@gmail.com';
  const actorBelongsToMoz =
    isSuperAdmin ||
    actor.institutionId === MOZTECHWAVE_INSTITUTION_ID ||
    (Array.isArray(actor.institutionIds) && actor.institutionIds.includes(MOZTECHWAVE_INSTITUTION_ID)) ||
    (Array.isArray(actor.ownedInstitutions) && actor.ownedInstitutions.includes(MOZTECHWAVE_INSTITUTION_ID));

  if (!actorBelongsToMoz) {
    const boundInst = actor.institutionId || 'outra instituição';
    const msg = `A conta autenticada (${actor.email || actor.uid}) pertence a "${boundInst}" e não pode publicar no portal da Moztechwave (${MOZTECHWAVE_INSTITUTION_ID}).`;
    return {
      ok: false,
      institution: buildMoztechwaveInstitutionModel(options?.currentInstitution),
      coursesSeeded: 0,
      vacanciesSeeded: 0,
      portalPublished: false,
      portalError: msg,
      warnings: [msg]
    };
  }

  const isInstAdmin =
    isSuperAdmin ||
    actorRoles.some((r) => r === 'ADMIN_INSTITUICAO' || r === 'DIRETOR' || r === 'CEO');
  const isSecretaria = actorRoles.includes('SECRETARIA');

  let existingInst: Institution | null = options?.currentInstitution || null;
  let existingInstExistsInFirestore = false;
  try {
    const snap = await getDoc(doc(db, 'institutions', MOZTECHWAVE_INSTITUTION_ID));
    if (snap.exists()) {
      existingInst = { ...(snap.data() as Institution), id: snap.id };
      existingInstExistsInFirestore = true;
    }
  } catch (err) {
    console.warn('[MoztechwaveBootstrap] Leitura de institutions/inst-1 ignorada:', err);
  }

  // Preservar cursos já existentes em /courses (ex.: novos cursos criados pela Secretaria/Direção)
  let firestoreCourses: Course[] = [];
  try {
    firestoreCourses = await getCoursesByInstitution(MOZTECHWAVE_INSTITUTION_ID);
  } catch {
    firestoreCourses = [];
  }

  const extraOnlineFromCourses: OnlineCourseConfig[] = firestoreCourses
    .filter((c) => c.status !== 'Suspenso' && c.status !== 'Em Planejamento' && c.status !== 'Arquivado')
    .map((c) => ({
      courseId: c.id,
      courseName: c.name,
      category: c.category || 'Geral',
      active: true,
      price: c.registrationFee ?? 1500,
      monthlyFee: c.monthlyFee ?? c.feeMonthly ?? 1500,
      duration: c.duration || '6 Meses',
      requirements: (Array.isArray(c.requirements) ? c.requirements : []).slice(0, 5),
      vacancies: c.totalVacancies ?? 30,
      filledVacancies: c.filledVacancies ?? 0,
      regimes:
        c.modality === 'Online EAD'
          ? ['Online EAD']
          : c.modality === 'Híbrido'
          ? ['Híbrido', 'Laboral']
          : ['Laboral', 'Pós-Laboral'],
      shifts: ['Manhã', 'Tarde', 'Noite']
    }));

  const instSeedBase: Institution | null = existingInst
    ? {
        ...existingInst,
        onlineRegistrationConfig: {
          ...DEFAULT_ONLINE_REGISTRATION_CONFIG,
          ...(existingInst.onlineRegistrationConfig || {}),
          coursesConfig: [
            ...(Array.isArray(existingInst.onlineRegistrationConfig?.coursesConfig)
              ? existingInst.onlineRegistrationConfig!.coursesConfig
              : []),
            ...extraOnlineFromCourses
          ]
        }
      }
    : null;

  const instModel = buildMoztechwaveInstitutionModel(instSeedBase);

  // 1. Garantir documento privado institutions/inst-1 com slug e onlineRegistrationConfig atualizados
  try {
    const instRef = doc(db, 'institutions', MOZTECHWAVE_INSTITUTION_ID);
    if (!existingInstExistsInFirestore && isInstAdmin) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
          ...instModel,
          updatedAt: serverTimestamp()
        }),
        { merge: true }
      );
    } else if (existingInstExistsInFirestore && isInstAdmin) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
          slug: instModel.slug,
          slugAliases: instModel.slugAliases,
          status: 'Ativa',
          publicPortalPublished: true,
          totalCourses: instModel.totalCourses,
          onlineRegistrationConfig: instModel.onlineRegistrationConfig,
          updatedAt: serverTimestamp()
        }),
        { merge: true }
      );
    } else if (existingInstExistsInFirestore && isSecretaria) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
          slug: instModel.slug,
          onlineRegistrationConfig: instModel.onlineRegistrationConfig,
          publicPortalPublished: true,
          updatedAt: serverTimestamp()
        }),
        { merge: true }
      );
    }
  } catch (err: any) {
    warnings.push(`Instituição privada não atualizada (${err?.message || 'permissão insuficiente'}).`);
  }

  // 2. Todos os 15 Cursos & Vagas de Inscrição em /courses/{courseId}
  let coursesSeeded = 0;
  if (includeCourses) {
    let existingCourseIds = new Set<string>();
    try {
      const existingList = await getCoursesByInstitution(MOZTECHWAVE_INSTITUTION_ID);
      existingCourseIds = new Set(existingList.map((c) => c.id));
    } catch {
      existingCourseIds = new Set<string>();
    }

    for (const baseCourse of MOZTECHWAVE_COURSES) {
      if (!force && existingCourseIds.has(baseCourse.id)) continue;
      const onlineCfg = MOZTECHWAVE_ONLINE_COURSES.find((o) => o.courseId === baseCourse.id);
      const totalVacancies = onlineCfg?.vacancies ?? baseCourse.totalVacancies ?? 25;
      const filledVacancies =
        onlineCfg?.filledVacancies ??
        Math.min(baseCourse.filledVacancies ?? 6, Math.max(0, totalVacancies - 5));

      const coursePayload: Course = sanitizeFirestoreData({
        ...baseCourse,
        institutionId: MOZTECHWAVE_INSTITUTION_ID,
        status: 'Inscrições Abertas',
        totalVacancies,
        filledVacancies,
        updatedAt: new Date().toISOString()
      });

      try {
        await setDoc(doc(db, 'courses', baseCourse.id), coursePayload, { merge: true });
        coursesSeeded += 1;
      } catch (err: any) {
        warnings.push(`Curso "${baseCourse.name}": ${err?.message || 'sem permissão para gravar'}`);
      }
    }
  }

  // 3. Publicação no Portal Público /publicInstitutions/moztechwave e _index
  let portalPublished = false;
  let localSyncedOnly = false;
  let portalError: string | undefined;
  let shouldPublishPortal = force;

  if (!shouldPublishPortal) {
    try {
      const pubSnap = await getDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, MOZTECHWAVE_PORTAL_SLUG));
      if (!pubSnap.exists()) {
        shouldPublishPortal = true;
      } else {
        const pubData = pubSnap.data() as any;
        const pubCourses = Array.isArray(pubData?.onlineRegistrationConfig?.coursesConfig)
          ? pubData.onlineRegistrationConfig.coursesConfig
          : [];
        const pubCourseIds = new Set(pubCourses.map((c: any) => String(c?.courseId || '')));
        const missingFlyerCourse = MOZTECHWAVE_ONLINE_COURSES.some((mc) => !pubCourseIds.has(mc.courseId));
        if (
          missingFlyerCourse ||
          pubCourses.length < MOZTECHWAVE_ONLINE_COURSES.length ||
          !pubData?.onlineRegistrationConfig?.isOpen
        ) {
          shouldPublishPortal = true;
        } else {
          portalPublished = true;
        }
      }
    } catch {
      shouldPublishPortal = true;
    }
  }

  if (shouldPublishPortal) {
    const syncRes = await syncPublicInstitutionMetadata(instModel);
    if (syncRes.status === 'success') {
      portalPublished = true;
      localSyncedOnly = Boolean(syncRes.localSyncedOnly);
    } else {
      portalError = syncRes.error || syncRes.reason || 'Falha ao publicar portal público.';
      warnings.push(portalError);
    }
  }

  // 4. Vagas de Emprego em /institutions/inst-1/jobVacancies/{vacancyId}
  let vacanciesSeeded = 0;
  if (includeVacancies) {
    if (!canActorManageJobVacancies(actor, MOZTECHWAVE_INSTITUTION_ID)) {
      warnings.push(
        'Vagas de emprego não publicadas: utilizador actual sem permissão vagas.manage / Admin.'
      );
    } else {
      let existingVacancies: Awaited<ReturnType<typeof listInstitutionJobVacancies>> = [];
      try {
        existingVacancies = await listInstitutionJobVacancies(MOZTECHWAVE_INSTITUTION_ID);
      } catch {
        existingVacancies = [];
      }

      for (const item of MOZTECHWAVE_TEST_JOB_VACANCIES) {
        const existingMatch = existingVacancies.find((v) => v.id === item.id);
        if (!force && existingMatch) continue;
        try {
          await createOrUpdateJobVacancy(instModel, item.input, actor, existingMatch, item.id);
          vacanciesSeeded += 1;
        } catch (err: any) {
          warnings.push(`Vaga "${item.input.title}": ${err?.message || 'erro ao publicar'}`);
        }
      }
    }
  }

  return {
    ok: portalPublished,
    institution: instModel,
    coursesSeeded,
    vacanciesSeeded,
    portalPublished,
    ...(localSyncedOnly ? { localSyncedOnly: true } : {}),
    portalError,
    warnings
  };
}

let moztechwaveBootstrapping = false;
let moztechwaveBootstrapped = false;

export async function bootstrapMoztechwaveIfEmpty(actor: RecruitmentActor): Promise<boolean> {
  if (moztechwaveBootstrapping || moztechwaveBootstrapped) return true;
  if (!actor?.uid) return false;
  moztechwaveBootstrapping = true;

  try {
    let portalReady = false;
    try {
      const pubSnap = await getDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, MOZTECHWAVE_PORTAL_SLUG));
      if (pubSnap.exists()) {
        const data = pubSnap.data() as any;
        const coursesList = Array.isArray(data?.onlineRegistrationConfig?.coursesConfig)
          ? data.onlineRegistrationConfig.coursesConfig
          : [];
        const pubIds = new Set(coursesList.map((c: any) => String(c?.courseId || '')));
        const hasAllFlyerCourses = MOZTECHWAVE_ONLINE_COURSES.every((mc) => pubIds.has(mc.courseId));
        portalReady =
          hasAllFlyerCourses &&
          coursesList.length >= MOZTECHWAVE_ONLINE_COURSES.length &&
          data?.onlineRegistrationConfig?.isOpen === true;
      }
    } catch {
      portalReady = false;
    }

    let hasVacancies = false;
    try {
      const vacs = await listInstitutionJobVacancies(MOZTECHWAVE_INSTITUTION_ID);
      hasVacancies = vacs.some((v) => v.status === 'publicada');
    } catch {
      hasVacancies = false;
    }

    if (portalReady && hasVacancies) {
      moztechwaveBootstrapped = true;
      return true;
    }

    const res = await seedMoztechwaveCoursesAndVacancies(actor, { force: false });
    const remoteOk = res.portalPublished && !res.localSyncedOnly;
    moztechwaveBootstrapped = remoteOk;
    return remoteOk;
  } catch (err) {
    console.warn('[MoztechwaveBootstrap] Aviso no bootstrap automático:', err);
    return false;
  } finally {
    moztechwaveBootstrapping = false;
  }
}
