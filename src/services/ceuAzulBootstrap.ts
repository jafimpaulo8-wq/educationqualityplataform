/**
 * Bootstrap & Sync Service for Centro Infantil Céu Azul
 * Project: siverc-94da3
 */

import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { Course, Institution, OnlineCourseConfig } from '../types';
import {
  CEU_AZUL_INSTITUTION_ID,
  CEU_AZUL_INSTITUTION,
  CEU_AZUL_STUDENTS
} from '../data/ceuAzulData';
import { getCoursesByInstitution } from './firestoreService';
import {
  PUBLIC_INSTITUTIONS_COLLECTION,
  PUBLIC_INSTITUTIONS_INDEX_DOC_ID,
  syncPublicInstitutionMetadata
} from './publicInstitutionService';
import { sanitizeFirestoreData } from '../utils/registrationConfigUtils';

export interface CeuAzulBootstrapResult {
  ok: boolean;
  institution: Institution;
  coursesSeeded: number;
  portalPublished: boolean;
  localSyncedOnly?: boolean;
  portalError?: string;
}

let isBootstrapping = false;
let isBootstrapped = false;

const CEU_AZUL_PORTAL_SLUG = 'ceu-azul-nacala';

function buildCeuAzulBaseCourses(): Course[] {
  const cfgCourses = CEU_AZUL_INSTITUTION.onlineRegistrationConfig?.coursesConfig || [];
  return cfgCourses.map((c, idx) => ({
    id: c.courseId,
    institutionId: CEU_AZUL_INSTITUTION_ID,
    branchId: 'branch-ceu-azul-main',
    code: `CEU-${String(idx + 1).padStart(2, '0')}`,
    name: c.courseName,
    category: (c.category as Course['category']) || 'Educação Infantil',
    description: `${c.courseName} — ${CEU_AZUL_INSTITUTION.nomeCompleto}.`,
    modality: 'Presencial',
    periodType: 'anual',
    duration: c.duration || 'Ano Letivo 2026',
    workloadHours: 480,
    totalVacancies: c.vacancies ?? 20,
    filledVacancies: c.filledVacancies ?? 0,
    registrationFee: c.price ?? 1000,
    enrollmentFee: c.price ?? 1000,
    monthlyFee: c.monthlyFee ?? 3000,
    feeMonthly: c.monthlyFee ?? 3000,
    requirements: Array.isArray(c.requirements) ? c.requirements : [],
    modules: [],
    status: 'Inscrições Abertas',
    createdAt: '2026-01-01',
    updatedAt: new Date().toISOString()
  }));
}

function mergeCeuAzulInstitutionModel(
  existingInst?: Institution | null,
  cloudCourses?: Course[],
  forceOpen?: boolean
): Institution {
  const defaultCfg = CEU_AZUL_INSTITUTION.onlineRegistrationConfig!;
  const existingCfg = existingInst?.onlineRegistrationConfig;
  const byId = new Map<string, OnlineCourseConfig>();

  const seedOnlineCourses =
    Array.isArray(existingCfg?.coursesConfig) && existingCfg.coursesConfig.length > 0
      ? existingCfg.coursesConfig
      : defaultCfg.coursesConfig;

  for (const c of seedOnlineCourses) {
    if (!c?.courseId) continue;
    byId.set(c.courseId, c);
  }

  for (const c of cloudCourses || []) {
    if (!c?.id) continue;
    const isCourseOpen = c.status !== 'Suspenso' && c.status !== 'Em Planejamento' && c.status !== 'Arquivado';
    const prev = byId.get(c.id);
    byId.set(c.id, {
      courseId: c.id,
      courseName: c.name || prev?.courseName || c.id,
      category: c.category || prev?.category || 'Educação Infantil',
      active: isCourseOpen,
      price: c.registrationFee ?? prev?.price ?? 1000,
      monthlyFee: c.monthlyFee ?? c.feeMonthly ?? prev?.monthlyFee ?? 3000,
      duration: c.duration || prev?.duration || 'Ano Letivo 2026',
      requirements: (Array.isArray(c.requirements) && c.requirements.length > 0
        ? c.requirements
        : prev?.requirements || []
      ).slice(0, 5),
      vacancies: c.totalVacancies ?? prev?.vacancies ?? 20,
      filledVacancies: c.filledVacancies ?? prev?.filledVacancies ?? 0,
      regimes: (prev?.regimes && prev.regimes.length > 0
        ? prev.regimes
        : (['Laboral'] as OnlineCourseConfig['regimes'])
      ).slice(0, 6),
      shifts: (prev?.shifts && prev.shifts.length > 0 ? prev.shifts : ['Manhã', 'Tarde', 'Integral']).slice(0, 5),
      ...(Array.isArray(prev?.documents) ? { documents: prev.documents.slice(0, 5) } : {})
    });
  }

  const mergedAliases = Array.from(
    new Set([
      ...(Array.isArray(existingInst?.slugAliases) ? existingInst.slugAliases : []),
      ...(CEU_AZUL_INSTITUTION.slugAliases || []),
      CEU_AZUL_PORTAL_SLUG
    ])
  ).slice(0, 8);

  const mergedCoursesCfg = Array.from(byId.values()).slice(0, 30);

  return {
    ...(CEU_AZUL_INSTITUTION as Institution),
    ...(existingInst || {}),
    id: CEU_AZUL_INSTITUTION_ID,
    slug: CEU_AZUL_PORTAL_SLUG,
    slugAliases: mergedAliases,
    status: existingInst?.status || 'Ativa',
    publicPortalPublished: forceOpen ? true : existingInst?.publicPortalPublished !== false,
    totalCourses: Math.max(mergedCoursesCfg.length, existingInst?.totalCourses || 0),
    branches:
      Array.isArray(existingInst?.branches) && existingInst.branches.length > 0
        ? existingInst.branches
        : CEU_AZUL_INSTITUTION.branches,
    onlineRegistrationConfig: {
      ...defaultCfg,
      ...(existingCfg || {}),
      institutionId: CEU_AZUL_INSTITUTION_ID,
      isOpen: forceOpen ? true : existingCfg?.isOpen !== false,
      coursesConfig: mergedCoursesCfg
    }
  };
}

export async function bootstrapAndPublishCeuAzul(
  _currentUid?: string,
  options?: { force?: boolean; currentInstitution?: Institution | null }
): Promise<CeuAzulBootstrapResult> {
  const force = options?.force === true;
  const fallbackModel = mergeCeuAzulInstitutionModel(options?.currentInstitution);

  if (isBootstrapping && !force) {
    return { ok: true, institution: fallbackModel, coursesSeeded: 0, portalPublished: isBootstrapped };
  }
  if (isBootstrapped && !force) {
    return { ok: true, institution: fallbackModel, coursesSeeded: 0, portalPublished: true };
  }

  isBootstrapping = true;

  try {
    // 1. Ler instituição existente (se houver) e cursos em /courses
    let existingInst: Institution | null = options?.currentInstitution || null;
    let existingInstExists = false;
    try {
      const instRef = doc(db, 'institutions', CEU_AZUL_INSTITUTION_ID);
      const instSnap = await getDoc(instRef);
      if (instSnap.exists()) {
        existingInst = { ...(instSnap.data() as Institution), id: instSnap.id };
        existingInstExists = true;
      }
    } catch (e) {
      console.warn('Bootstrap note - getDoc institutions/ceu-azul-nacala:', e);
    }

    let cloudCourses: Course[] = [];
    try {
      cloudCourses = await getCoursesByInstitution(CEU_AZUL_INSTITUTION_ID);
    } catch {
      cloudCourses = [];
    }

    // 2. Semear cursos do Centro Infantil Céu Azul em /courses se ainda não existirem
    let coursesSeeded = 0;
    const existingCourseIds = new Set(cloudCourses.map((c) => c.id));
    for (const baseCourse of buildCeuAzulBaseCourses()) {
      if (!force && existingCourseIds.has(baseCourse.id)) continue;
      try {
        await setDoc(doc(db, 'courses', baseCourse.id), sanitizeFirestoreData(baseCourse), {
          merge: true
        });
        coursesSeeded += 1;
        if (!existingCourseIds.has(baseCourse.id)) {
          cloudCourses.push(baseCourse);
          existingCourseIds.add(baseCourse.id);
        }
      } catch (err) {
        console.warn(`Bootstrap Ceu Azul course warning (${baseCourse.id}):`, err);
      }
    }

    const effectiveInst = mergeCeuAzulInstitutionModel(existingInst, cloudCourses, force);

    // 3. Garantir /institutions/ceu-azul-nacala com slug e onlineRegistrationConfig
    try {
      const instRef = doc(db, 'institutions', CEU_AZUL_INSTITUTION_ID);
      if (!existingInstExists) {
        await setDoc(
          instRef,
          sanitizeFirestoreData({
            ...effectiveInst,
            id: CEU_AZUL_INSTITUTION_ID,
            institutionId: CEU_AZUL_INSTITUTION_ID,
            nome: 'Centro Infantil Céu Azul',
            nomeCompleto: 'Centro Infantil Céu Azul — Delegação de Nacala-Porto',
            tipo: 'Centro de Educação Infantil',
            local: 'Nacala-Porto, Nampula, Moçambique',
            telefone1: '853 181 189',
            telefone2: '864 826 647',
            mpesa: '853 181 189',
            emola: '864 826 647',
            estado: 'activo',
            createdBy: 'jafimpaulo8@gmail.com',
            updatedAt: serverTimestamp()
          }),
          { merge: true }
        );
      } else {
        const missingCoursesCfg =
          !Array.isArray(existingInst?.onlineRegistrationConfig?.coursesConfig) ||
          existingInst!.onlineRegistrationConfig!.coursesConfig.length === 0;
        const missingSlug = !existingInst?.slug;
        if (force || missingCoursesCfg || missingSlug || existingInst?.publicPortalPublished === undefined) {
          await setDoc(
            instRef,
            sanitizeFirestoreData({
              slug: effectiveInst.slug,
              slugAliases: effectiveInst.slugAliases,
              publicPortalPublished: effectiveInst.publicPortalPublished !== false,
              totalCourses: effectiveInst.totalCourses,
              onlineRegistrationConfig: effectiveInst.onlineRegistrationConfig,
              updatedAt: serverTimestamp()
            }),
            { merge: true }
          );
        }
      }
    } catch (e) {
      console.warn('Bootstrap note - institutions:', e);
    }

    // 4. STUDENTS (22 Alunos Nº 41 a 62): /students/{studentId}
    for (const std of CEU_AZUL_STUDENTS) {
      try {
        await setDoc(
          doc(db, 'students', std.id),
          {
            id: std.id,
            numLista: (std as any).numLista,
            numAluno: (std as any).numAluno,
            code: (std as any).numAluno,
            nome: std.fullName || (std as any).nome || '',
            fullName: std.fullName || (std as any).nome || '',
            dataNascimento: (std as any).dataNascimento,
            birthDate: (std as any).dataNascimento,
            lugarNascimento: (std as any).lugarNascimento,
            contactos: (std as any).contactos,
            phone: std.phone,
            morada: null,
            address: std.address,
            institutionId: CEU_AZUL_INSTITUTION_ID,
            branchId: 'branch-ceu-azul-main',
            role: 'ALUNO',
            roles: ['ALUNO'],
            estado: 'activo',
            status: 'Ativo',
            courseName: 'Educação Pré-Escolar / Infantil',
            classGroupName: 'CEU AZUL-1',
            turma: 'CEU AZUL-1',
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      } catch {
        // silent catch
      }
    }

    // 5. Publicação automática no Portal Público (/publicInstitutions/ceu-azul-nacala + _index)
    let portalPublished = false;
    let portalError: string | undefined;
    let localSyncedOnly = false;
    const targetSlug = effectiveInst.slug || CEU_AZUL_PORTAL_SLUG;
    const shouldPublishPortal = force || effectiveInst.publicPortalPublished !== false;

    if (shouldPublishPortal) {
      let needsSync = force;
      if (!needsSync) {
        try {
          const [pubSnap, indexSnap] = await Promise.all([
            getDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, targetSlug)),
            getDoc(doc(db, PUBLIC_INSTITUTIONS_COLLECTION, PUBLIC_INSTITUTIONS_INDEX_DOC_ID))
          ]);
          const indexSlugs: string[] = indexSnap.exists() && Array.isArray(indexSnap.data()?.slugs)
            ? indexSnap.data()!.slugs
            : [];
          const pubCourses = pubSnap.exists() && Array.isArray(pubSnap.data()?.onlineRegistrationConfig?.coursesConfig)
            ? pubSnap.data()!.onlineRegistrationConfig.coursesConfig
            : [];
          const hasOpenCourse = pubCourses.some((c: any) => c?.active !== false);
          if (!pubSnap.exists() || !indexSlugs.includes(targetSlug) || !hasOpenCourse) {
            needsSync = true;
          } else {
            portalPublished = true;
          }
        } catch {
          needsSync = true;
        }
      }

      if (needsSync) {
        const syncRes = await syncPublicInstitutionMetadata(effectiveInst);
        if (syncRes.status === 'success') {
          portalPublished = true;
          localSyncedOnly = Boolean(syncRes.localSyncedOnly);
        } else {
          portalError = syncRes.error || syncRes.reason || 'Não foi possível publicar o portal da Céu Azul.';
          console.warn('[CeuAzulBootstrap] Aviso na publicação pública:', portalError);
        }
      }
    }

    isBootstrapped = portalPublished && !localSyncedOnly;
    return {
      ok: portalPublished,
      institution: effectiveInst,
      coursesSeeded,
      portalPublished,
      ...(localSyncedOnly ? { localSyncedOnly: true } : {}),
      portalError
    };
  } catch (err: any) {
    console.warn('Bootstrap Ceu Azul overall warning:', err);
    return {
      ok: false,
      institution: fallbackModel,
      coursesSeeded: 0,
      portalPublished: false,
      portalError: err?.message || String(err)
    };
  } finally {
    isBootstrapping = false;
  }
}

export async function bootstrapCeuAzul(currentUid?: string): Promise<boolean> {
  const res = await bootstrapAndPublishCeuAzul(currentUid);
  return res.portalPublished;
}

