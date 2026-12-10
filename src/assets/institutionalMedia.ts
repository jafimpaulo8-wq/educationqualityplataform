import portalCampusHero from './images/portal_campus_hero_1795943247212.jpg';
import portalEnrollBackdrop from './images/portal_enroll_backdrop_1795943248030.jpg';
import courseTechHub from './images/course_tech_hub_1795943248632.jpg';
import courseVocationalLab from './images/course_vocational_lab_1795943249504.jpg';
import portalCareersBanner from './images/portal_careers_banner_1795943249494.jpg';

export const PORTAL_BACKDROPS = {
  campusHero: portalCampusHero,
  enrollBackdrop: portalEnrollBackdrop,
  techHub: courseTechHub,
  vocationalLab: courseVocationalLab,
  careersBanner: portalCareersBanner
} as const;

export const COURSE_COVER_PRESETS = [
  { id: 'campus', label: 'Campus & Biblioteca', src: portalCampusHero },
  { id: 'enroll', label: 'Colunata & Admissões', src: portalEnrollBackdrop },
  { id: 'tech', label: 'Laboratório de TI & Redes', src: courseTechHub },
  { id: 'vocational', label: 'Oficina Técnica & Engenharia', src: courseVocationalLab },
  { id: 'careers', label: 'Direção & Gestão', src: portalCareersBanner }
] as const;

/**
 * Resolves a local static asset cover image for a course or institutional program.
 * Never returns unverified external URLs (Unsplash, picsum, etc.).
 */
export function resolveCourseCoverImage(
  courseName?: string,
  category?: string,
  explicitUrl?: string
): string {
  const trimmed = (explicitUrl || '').trim();
  if (
    trimmed &&
    !trimmed.includes('unsplash.com') &&
    !trimmed.includes('picsum.photos') &&
    !trimmed.includes('placeholder.com')
  ) {
    return trimmed;
  }

  const hint = `${courseName || ''} ${category || ''}`.toLowerCase();
  if (
    hint.includes('informática') ||
    hint.includes('informatica') ||
    hint.includes('redes') ||
    hint.includes('ti') ||
    hint.includes('programação') ||
    hint.includes('software') ||
    hint.includes('cisco') ||
    hint.includes('digital')
  ) {
    return courseTechHub;
  }

  if (
    hint.includes('mecânica') ||
    hint.includes('mecanica') ||
    hint.includes('máquina') ||
    hint.includes('maquina') ||
    hint.includes('eletric') ||
    hint.includes('soldadura') ||
    hint.includes('serralharia') ||
    hint.includes('empilhadeira') ||
    hint.includes('retroescavadeira') ||
    hint.includes('reach stacker') ||
    hint.includes('motoniveladora') ||
    hint.includes('diesel') ||
    hint.includes('hsst') ||
    hint.includes('engenharia') ||
    hint.includes('oficina') ||
    hint.includes('portu') ||
    hint.includes('industrial')
  ) {
    return courseVocationalLab;
  }

  if (
    hint.includes('contabilidade') ||
    hint.includes('logística') ||
    hint.includes('logistica') ||
    hint.includes('gestão') ||
    hint.includes('gestao') ||
    hint.includes('aduaneir') ||
    hint.includes('direito') ||
    hint.includes('secretariado') ||
    hint.includes('administração') ||
    hint.includes('administracao')
  ) {
    return portalCareersBanner;
  }

  if (hint.includes('língua') || hint.includes('lingua') || hint.includes('inglês') || hint.includes('ingles')) {
    return portalEnrollBackdrop;
  }

  return portalCampusHero;
}

export {
  createInstitutionCrestDataUri,
  OFFICIAL_INSTITUTION_LOGOS,
  resolveDefaultInstitutionLogo
} from './institutionLogos';


