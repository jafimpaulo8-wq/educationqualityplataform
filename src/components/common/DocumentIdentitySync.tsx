import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { resolveInstitutionIdentity } from '../../utils/institutionIdentity';
import {
  isPublicJobsPath,
  isPublicRegistrationPath
} from '../../services/publicInstitutionService';
import { resolveDefaultInstitutionLogo } from '../../assets/institutionalMedia';
import { AppRoute } from '../../types';

const SYSTEM_FAVICON_URL = '/sigar-logo.svg';
const SYSTEM_OG_IMAGE_PATH = '/og-sigar.jpg';

function detectFaviconMimeType(href: string): string | null {
  const lower = href.trim().toLowerCase();
  if (lower.startsWith('data:image/svg+xml') || /\.svg(\?|#|$)/.test(lower)) return 'image/svg+xml';
  if (lower.startsWith('data:image/png') || /\.png(\?|#|$)/.test(lower)) return 'image/png';
  if (lower.startsWith('data:image/jpeg') || lower.startsWith('data:image/jpg') || /\.(jpe?g)(\?|#|$)/.test(lower)) {
    return 'image/jpeg';
  }
  if (lower.startsWith('data:image/webp') || /\.webp(\?|#|$)/.test(lower)) return 'image/webp';
  if (lower.startsWith('data:image/gif') || /\.gif(\?|#|$)/.test(lower)) return 'image/gif';
  if (lower.startsWith('data:image/x-icon') || lower.startsWith('data:image/vnd.microsoft.icon') || /\.ico(\?|#|$)/.test(lower)) {
    return 'image/x-icon';
  }
  return null;
}

function setDocumentFavicon(href: string) {
  if (typeof document === 'undefined') return;
  const resolvedHref = href || SYSTEM_FAVICON_URL;
  const mimeType = detectFaviconMimeType(resolvedHref);
  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
  rels.forEach((rel) => {
    let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    if (rel === 'apple-touch-icon') {
      link.removeAttribute('type');
    } else if (mimeType) {
      if (link.type !== mimeType) link.type = mimeType;
    } else {
      link.removeAttribute('type');
    }
    if (link.getAttribute('href') !== resolvedHref) {
      link.href = resolvedHref;
    }
  });
}

function setMetaTag(selectorAttr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[${selectorAttr}="${key}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(selectorAttr, key);
    document.head.appendChild(meta);
  }
  if (meta.getAttribute('content') !== content) {
    meta.setAttribute('content', content);
  }
}

function syncShareMetadata(params: {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  siteName?: string;
}) {
  if (typeof document === 'undefined') return;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : origin;
  const absoluteImageUrl =
    params.imageUrl.startsWith('http://') || params.imageUrl.startsWith('https://')
      ? params.imageUrl
      : `${origin}${params.imageUrl.startsWith('/') ? '' : '/'}${params.imageUrl}`;

  setMetaTag('name', 'description', params.description);
  setMetaTag('property', 'og:type', 'website');
  setMetaTag('property', 'og:site_name', params.siteName || 'SIGAR PRO');
  setMetaTag('property', 'og:title', params.title);
  setMetaTag('property', 'og:description', params.description);
  setMetaTag('property', 'og:image', absoluteImageUrl);
  setMetaTag('property', 'og:image:alt', params.imageAlt);
  setMetaTag('property', 'og:url', currentUrl);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', params.title);
  setMetaTag('name', 'twitter:description', params.description);
  setMetaTag('name', 'twitter:image', absoluteImageUrl);
}

function isValidImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  );
}

function buildOgImageUrl(params: {
  slug?: string;
  institutionId?: string;
  explicitHttpLogo?: string;
}): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  if (params.slug) {
    return `${origin}/api/og-image?slug=${encodeURIComponent(params.slug)}`;
  }
  if (params.institutionId) {
    return `${origin}/api/og-image?inst=${encodeURIComponent(params.institutionId)}`;
  }
  if (params.explicitHttpLogo && /^https?:\/\//i.test(params.explicitHttpLogo)) {
    return params.explicitHttpLogo;
  }
  return `${origin}${SYSTEM_OG_IMAGE_PATH}`;
}

function getAuthenticatedRouteLabel(route: AppRoute): string {
  switch (route) {
    case 'centro_dashboard':
      return 'Painel Institucional';
    case 'cursos_gestao':
      return 'Gestão de Cursos';
    case 'vagas_gestao':
      return 'Vagas & Recrutamento';
    case 'candidatos_gestao':
      return 'Inscrições & Candidaturas';
    case 'inscricao_privada':
      return 'Inscrição Privada & Links';
    case 'alunos_list':
      return 'Alunos';
    case 'alunos_cadastrar':
      return 'Nova Matrícula';
    case 'alunos_perfil':
      return 'Perfil do Aluno';
    case 'turmas_gestao':
      return 'Turmas & Horários';
    case 'professores_gestao':
      return 'Professores';
    case 'avaliacoes':
    case 'pautas':
      return 'Pautas & Avaliações';
    case 'boletim':
      return 'Boletim do Aluno';
    case 'pagamentos':
    case 'financial_manager':
    case 'caixa_escolar':
    case 'financeiro_modulo29':
      return 'Finanças & Pagamentos';
    case 'studio':
    case 'studio_editor':
    case 'emitir_certificado':
      return 'Certificados & Documentos';
    case 'contratos':
    case 'contratos_editor':
      return 'Contratos';
    case 'portal_aluno':
      return 'Portal do Estudante';
    case 'portal_professor':
      return 'Portal do Professor';
    case 'experiencia_secretaria':
      return 'Portal da Secretaria';
    case 'experiencia_financeiro':
      return 'Portal Financeiro';
    case 'experiencia_porteiro':
      return 'Portal do Porteiro';
    case 'configuracoes_instituicao':
    case 'configuracoes_financeiras':
      return 'Definições Institucionais';
    default:
      return '';
  }
}

/**
 * Mantém o título da aba (`document.title`), o favicon (`<link rel="icon">`, `<link rel="apple-touch-icon">`)
 * e os metadados OpenGraph/Twitter (`og:image`, `og:title`, `og:description`) sincronizados com a instituição ativa,
 * portais públicos, verificador SIVEC, ativação de conta ou emissor de certificados,
 * revertendo de forma limpa para a identidade oficial SIGAR PRO em rotas neutras.
 */
export const DocumentIdentitySync: React.FC = () => {
  const { activeInstitution, currentRoute, firebaseUser, publicPortalIdentity } = useApp();

  useEffect(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const searchParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();

    const hasInstPrefix =
      pathname.includes('/instituicao') ||
      pathname.includes('/instituicoes') ||
      hash.includes('instituicao') ||
      hash.includes('instituicoes');

    const isPaymentPortalRoute =
      (hasInstPrefix && (pathname.includes('/pagamentos') || hash.includes('/pagamentos'))) ||
      currentRoute === 'portal_pagamentos';

    const isJobsPortalRoute =
      isPublicJobsPath(pathname, hash) ||
      currentRoute === 'vagas_publicas';

    const isRegistrationPortalRoute =
      isPublicRegistrationPath(pathname, hash) ||
      currentRoute === 'inscricao_publica';

    const isCertificateTabRoute =
      pathname.startsWith('/emitir-certificado') ||
      hash.includes('emitir-certificado') ||
      searchParams.get('route') === 'emitir_certificado' ||
      currentRoute === 'emitir_certificado';

    const isVerifyRoute =
      pathname.startsWith('/verify') ||
      currentRoute === 'public_verify' ||
      (currentRoute as string) === 'sivec_verify_public';

    const isActivateRoute =
      pathname.startsWith('/ativar-conta') ||
      hash.includes('ativar-conta') ||
      currentRoute === 'ativar_conta';

    // 1. Portal / separador com identidade institucional resolvida (Inscrições, Vagas, Pagamentos, Certificados, Verify, Convite)
    if (
      (isPaymentPortalRoute ||
        isJobsPortalRoute ||
        isRegistrationPortalRoute ||
        isCertificateTabRoute ||
        isVerifyRoute ||
        isActivateRoute) &&
      publicPortalIdentity?.officialName
    ) {
      let title = `${publicPortalIdentity.officialName} | SIGAR PRO`;
      let description = `${publicPortalIdentity.officialName} — Portal Oficial integrado no SIGAR PRO.`;

      if (isPaymentPortalRoute) {
        title = `Portal de Pagamentos — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Consulte propinas, referências e envie comprovativos de pagamento para ${publicPortalIdentity.officialName}.`;
      } else if (isJobsPortalRoute) {
        title = `Portal de Vagas — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Candidaturas, concursos e oportunidades de carreira em ${publicPortalIdentity.officialName}.`;
      } else if (isRegistrationPortalRoute) {
        title = `Inscrições Online — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Cursos, propinas e inscrição online oficial em ${publicPortalIdentity.officialName}.`;
      } else if (isCertificateTabRoute) {
        title = `Emissor de Certificados — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Emissão e registo oficial de certificados SIVEC de ${publicPortalIdentity.officialName}.`;
      } else if (isVerifyRoute) {
        title = `Verificação SIVEC — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Consulta pública de autenticidade de credenciais emitidas por ${publicPortalIdentity.officialName}.`;
      } else if (isActivateRoute) {
        title = `Activação de Conta — ${publicPortalIdentity.officialName} | SIGAR PRO`;
        description = `Activação de acesso institucional para ${publicPortalIdentity.officialName} no SIGAR PRO.`;
      }

      document.title = title;
      const iconCandidate =
        publicPortalIdentity.faviconUrl ||
        publicPortalIdentity.logoUrl ||
        publicPortalIdentity.emblemUrl ||
        resolveDefaultInstitutionLogo(publicPortalIdentity.institutionId || publicPortalIdentity.slug);
      setDocumentFavicon(isValidImageUrl(iconCandidate) ? iconCandidate! : SYSTEM_FAVICON_URL);
      syncShareMetadata({
        title,
        description,
        imageUrl: buildOgImageUrl({
          slug: publicPortalIdentity.slug,
          institutionId: publicPortalIdentity.institutionId,
          explicitHttpLogo: publicPortalIdentity.logoUrl || publicPortalIdentity.emblemUrl
        }),
        imageAlt: `Logótipo oficial de ${publicPortalIdentity.officialName}`,
        siteName: `${publicPortalIdentity.officialName} · SIGAR PRO`
      });
      return;
    }

    // 2. Separador de emissão de certificado sem publicPortalIdentity ainda publicado -> usar activeInstitution
    if (isCertificateTabRoute) {
      const identity = resolveInstitutionIdentity(activeInstitution);
      if (identity.hasInstitution && identity.officialName) {
        const title = `Emissor de Certificados — ${identity.officialName} | SIGAR PRO`;
        document.title = title;
        const iconCandidate = identity.faviconUrl || identity.logoUrl || identity.emblemUrl;
        setDocumentFavicon(isValidImageUrl(iconCandidate) ? iconCandidate : SYSTEM_FAVICON_URL);
        syncShareMetadata({
          title,
          description: `Emissão oficial de certificados e diplomas SIVEC — ${identity.officialName}.`,
          imageUrl: buildOgImageUrl({
            slug: activeInstitution?.slug,
            institutionId: identity.id,
            explicitHttpLogo: identity.logoUrl
          }),
          imageAlt: `Logótipo oficial de ${identity.officialName}`,
          siteName: `${identity.officialName} · SIGAR PRO`
        });
        return;
      }
    }

    // 3. Rotas públicas neutras (sem slug institucional) ou utilizador sem sessão autenticada
    if (
      !firebaseUser ||
      currentRoute === 'public_portal' ||
      isVerifyRoute ||
      isJobsPortalRoute ||
      isRegistrationPortalRoute ||
      isActivateRoute
    ) {
      let title = 'SIGAR PRO | Plataforma Integrada de Gestão Académica';
      let description =
        'SIGAR PRO — Sistema Integrado de Gestão Escolar e Académica (Matrículas, Pautas, Financeiro, Certificados, Portaria e Verificação SIVEC).';

      if (isVerifyRoute) {
        title = 'Verificação Pública SIVEC | SIGAR PRO';
        description = 'Validação pública de certificados, diplomas e carteirinhas estudantis via código QR e SIVEC.';
      } else if (isJobsPortalRoute) {
        title = 'Portal de Vagas & Recrutamento | SIGAR PRO';
        description = 'Consulte concursos públicos, vagas docentes e oportunidades administrativas nas instituições parceiras do SIGAR PRO.';
      } else if (isRegistrationPortalRoute) {
        title = 'Portais de Inscrição Online | SIGAR PRO';
        description = 'Aceda aos portais oficiais de inscrição online das instituições integradas no SIGAR PRO.';
      } else if (isActivateRoute) {
        title = 'Activação de Conta Institucional | SIGAR PRO';
        description = 'Active a sua conta convidada e aceda ao seu portal académico ou administrativo no SIGAR PRO.';
      }

      document.title = title;
      setDocumentFavicon(SYSTEM_FAVICON_URL);
      syncShareMetadata({
        title,
        description,
        imageUrl: SYSTEM_OG_IMAGE_PATH,
        imageAlt: 'SIGAR PRO — Plataforma Integrada de Gestão Académica & SIVEC',
        siteName: 'SIGAR PRO'
      });
      return;
    }

    // 4. Sessão autenticada com instituição ativa
    const identity = resolveInstitutionIdentity(activeInstitution);
    if (identity.hasInstitution && identity.officialName) {
      const routeLabel = getAuthenticatedRouteLabel(currentRoute);
      const title = routeLabel
        ? `${routeLabel} — ${identity.officialName} | SIGAR PRO`
        : `${identity.officialName} | SIGAR PRO`;
      document.title = title;
      const iconCandidate = identity.faviconUrl || identity.logoUrl || identity.emblemUrl;
      setDocumentFavicon(isValidImageUrl(iconCandidate) ? iconCandidate : SYSTEM_FAVICON_URL);
      syncShareMetadata({
        title,
        description: `${identity.officialName} — Gestão Escolar, Académica e Financeira no SIGAR PRO.`,
        imageUrl: buildOgImageUrl({
          slug: activeInstitution?.slug,
          institutionId: identity.id,
          explicitHttpLogo: identity.logoUrl
        }),
        imageAlt: `Logótipo oficial de ${identity.officialName}`,
        siteName: `${identity.officialName} · SIGAR PRO`
      });
      return;
    }

    // 5. Fallback neutro (ex: Super Admin antes de selecionar instituição)
    const adminTitle = 'SIGAR PRO | Administração Central';
    document.title = adminTitle;
    setDocumentFavicon(SYSTEM_FAVICON_URL);
    syncShareMetadata({
      title: adminTitle,
      description: 'Painel Central Multi-Institucional da Plataforma SIGAR PRO.',
      imageUrl: SYSTEM_OG_IMAGE_PATH,
      imageAlt: 'SIGAR PRO — Plataforma Integrada de Gestão Académica & SIVEC',
      siteName: 'SIGAR PRO'
    });
  }, [activeInstitution, currentRoute, firebaseUser, publicPortalIdentity]);

  return null;
};
