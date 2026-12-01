import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Course, Institution, OnlineCourseConfig } from '../types';
import { toCanonicalRole } from '../types/rbac';
import {
  COURSES_DATA,
  DEFAULT_ONLINE_REGISTRATION_CONFIG,
  INITIAL_INSTITUTIONS
} from '../data/mockData';
import {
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

export interface MoztechwaveSeedResult {
  ok: boolean;
  institution: Institution;
  coursesSeeded: number;
  vacanciesSeeded: number;
  portalPublished: boolean;
  portalError?: string;
  warnings: string[];
}

function mergeOnlineCourses(existingCourses?: OnlineCourseConfig[]): OnlineCourseConfig[] {
  const byId = new Map<string, OnlineCourseConfig>();
  for (const c of MOZTECHWAVE_ONLINE_COURSES) {
    byId.set(c.courseId, { ...c });
  }
  if (Array.isArray(existingCourses)) {
    for (const c of existingCourses) {
      if (!c?.courseId) continue;
      if (!byId.has(c.courseId)) {
        byId.set(c.courseId, c);
      }
    }
  }
  return Array.from(byId.values());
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
  );

  const existingCfg = existingInst?.onlineRegistrationConfig;
  const mergedCoursesCfg = mergeOnlineCourses(existingCfg?.coursesConfig);

  return {
    ...baseMock,
    ...(existingInst || {}),
    id: MOZTECHWAVE_INSTITUTION_ID,
    slug: MOZTECHWAVE_PORTAL_SLUG,
    slugAliases: mergedAliases,
    status: 'Ativa',
    publicPortalPublished: true,
    onlineRegistrationConfig: {
      ...DEFAULT_ONLINE_REGISTRATION_CONFIG,
      ...(existingCfg || {}),
      institutionId: MOZTECHWAVE_INSTITUTION_ID,
      isOpen: true,
      startDate: existingCfg?.startDate || DEFAULT_ONLINE_REGISTRATION_CONFIG.startDate,
      endDate:
        existingCfg?.endDate && existingCfg.endDate >= '2026-06-01'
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

  const canonicalRole = toCanonicalRole(actor.role);
  const isSuperAdmin =
    canonicalRole === 'SUPER_ADMIN' ||
    actor.isSuperAdmin === true ||
    actor.email?.toLowerCase() === 'moztechwavenacala8@gmail.com';
  const isInstAdmin =
    isSuperAdmin ||
    canonicalRole === 'ADMIN_INSTITUICAO' ||
    canonicalRole === 'DIRETOR' ||
    canonicalRole === 'CEO';

  let existingInst: Institution | null = options?.currentInstitution || null;
  try {
    const snap = await getDoc(doc(db, 'institutions', MOZTECHWAVE_INSTITUTION_ID));
    if (snap.exists()) {
      existingInst = { ...(snap.data() as Institution), id: snap.id };
    }
  } catch (err) {
    console.warn('[MoztechwaveBootstrap] Leitura de institutions/inst-1 ignorada:', err);
  }

  const instModel = buildMoztechwaveInstitutionModel(existingInst);

  // 1. Garantir documento privado institutions/inst-1 com slug e onlineRegistrationConfig atualizados
  try {
    const instRef = doc(db, 'institutions', MOZTECHWAVE_INSTITUTION_ID);
    if (!existingInst && isSuperAdmin) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
          ...instModel,
          updatedAt: serverTimestamp()
        }),
        { merge: true }
      );
    } else if (existingInst && isInstAdmin) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
          slug: instModel.slug,
          slugAliases: instModel.slugAliases,
          status: 'Ativa',
          publicPortalPublished: true,
          onlineRegistrationConfig: instModel.onlineRegistrationConfig,
          updatedAt: serverTimestamp()
        }),
        { merge: true }
      );
    } else if (existingInst) {
      await setDoc(
        instRef,
        sanitizeFirestoreData({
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

  // 2. Cursos & Vagas de Inscrição em /courses/{courseId}
  let coursesSeeded = 0;
  if (includeCourses) {
    const seedCourses = COURSES_DATA.filter((c) => c.institutionId === MOZTECHWAVE_INSTITUTION_ID);
    let existingCourseIds = new Set<string>();
    try {
      const existingList = await getCoursesByInstitution(MOZTECHWAVE_INSTITUTION_ID);
      existingCourseIds = new Set(existingList.map((c) => c.id));
    } catch {
      existingCourseIds = new Set<string>();
    }

    for (const baseCourse of seedCourses) {
      if (!force && existingCourseIds.has(baseCourse.id)) continue;
      const onlineCfg = MOZTECHWAVE_ONLINE_COURSES.find((o) => o.courseId === baseCourse.id);
      const totalVacancies = onlineCfg?.vacancies ?? baseCourse.totalVacancies ?? 25;
      const filledVacancies =
        onlineCfg?.filledVacancies ??
        Math.min(baseCourse.filledVacancies ?? 8, Math.max(0, totalVacancies - 5));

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
        if (pubCourses.length < MOZTECHWAVE_ONLINE_COURSES.length || !pubData?.onlineRegistrationConfig?.isOpen) {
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
    ok: portalPublished || coursesSeeded > 0 || vacanciesSeeded > 0,
    institution: instModel,
    coursesSeeded,
    vacanciesSeeded,
    portalPublished,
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
        portalReady = coursesList.length >= MOZTECHWAVE_ONLINE_COURSES.length;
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

    await seedMoztechwaveCoursesAndVacancies(actor, { force: false });
    moztechwaveBootstrapped = true;
    return true;
  } catch (err) {
    console.warn('[MoztechwaveBootstrap] Aviso no bootstrap automático:', err);
    return false;
  } finally {
    moztechwaveBootstrapping = false;
  }
}
