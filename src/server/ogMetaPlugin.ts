import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import type { Plugin } from 'vite';
import { OFFICIAL_INSTITUTION_LOGOS, resolveDefaultInstitutionLogo } from '../assets/institutionLogos';

interface PublicOgMetadata {
  slug: string;
  institutionId: string;
  name: string;
  shortName: string;
  city: string;
  province: string;
  slogan: string;
  description: string;
  logoUrl: string;
  emblemUrl: string;
  faviconUrl: string;
}

interface CacheEntry {
  data: PublicOgMetadata | null;
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;
const metadataCache = new Map<string, CacheEntry>();

const SEED_METADATA_BY_KEY: Record<string, Omit<PublicOgMetadata, 'logoUrl' | 'emblemUrl' | 'faviconUrl'>> = {
  moztechwave: {
    slug: 'moztechwave',
    institutionId: 'inst-1',
    name: 'CFTPM Moztechwave',
    shortName: 'MTW',
    city: 'Nacala-Porto',
    province: 'Nampula',
    slogan: 'Formação que transforma! Cursos Técnico-Profissionais e Máquinas Pesadas',
    description: 'Portal Oficial do CFTPM Moztechwave — Inscrições Online, Vagas, Pagamentos e Certificação SIVEC.',
  },
  'inst-1': {
    slug: 'moztechwave',
    institutionId: 'inst-1',
    name: 'CFTPM Moztechwave',
    shortName: 'MTW',
    city: 'Nacala-Porto',
    province: 'Nampula',
    slogan: 'Formação que transforma! Cursos Técnico-Profissionais e Máquinas Pesadas',
    description: 'Portal Oficial do CFTPM Moztechwave — Inscrições Online, Vagas, Pagamentos e Certificação SIVEC.',
  },
  'ceu-azul-nacala': {
    slug: 'ceu-azul-nacala',
    institutionId: 'ceu-azul-nacala',
    name: 'Centro Infantil Céu Azul',
    shortName: 'CICA',
    city: 'Nacala-Porto',
    province: 'Nampula',
    slogan: 'Educação Infantil com Carinho, Segurança e Acompanhamento Pedagógico',
    description: 'Portal Oficial do Centro Infantil Céu Azul — Delegação de Nacala-Porto.',
  },
  'colegio-ceu-azul': {
    slug: 'colegio-ceu-azul',
    institutionId: 'colegio-ceu-azul-nacala',
    name: 'Colégio Céu Azul S.U. LDA',
    shortName: 'CCA',
    city: 'Nacala-Porto',
    province: 'Nampula',
    slogan: 'Excelência Académica e Formação Integral',
    description: 'Portal Oficial do Colégio Céu Azul S.U. LDA — Admissões, Concurso de Ingresso e Pagamentos.',
  },
  'colegio-ceu-azul-nacala': {
    slug: 'colegio-ceu-azul',
    institutionId: 'colegio-ceu-azul-nacala',
    name: 'Colégio Céu Azul S.U. LDA',
    shortName: 'CCA',
    city: 'Nacala-Porto',
    province: 'Nampula',
    slogan: 'Excelência Académica e Formação Integral',
    description: 'Portal Oficial do Colégio Céu Azul S.U. LDA — Admissões, Concurso de Ingresso e Pagamentos.',
  },
  ctim: {
    slug: 'ctim',
    institutionId: 'inst-2',
    name: 'Centro Técnico Industrial da Matola',
    shortName: 'CTIM',
    city: 'Matola',
    province: 'Maputo Província',
    slogan: 'Formação Industrial e Engenharia Aplicada',
    description: 'Portal Oficial do Centro Técnico Industrial da Matola no SIGAR PRO.',
  },
  'inst-2': {
    slug: 'ctim',
    institutionId: 'inst-2',
    name: 'Centro Técnico Industrial da Matola',
    shortName: 'CTIM',
    city: 'Matola',
    province: 'Maputo Província',
    slogan: 'Formação Industrial e Engenharia Aplicada',
    description: 'Portal Oficial do Centro Técnico Industrial da Matola no SIGAR PRO.',
  },
  ipcb: {
    slug: 'ipcb',
    institutionId: 'inst-3',
    name: 'Instituto Politécnico Central da Beira',
    shortName: 'IPCB',
    city: 'Beira',
    province: 'Sofala',
    slogan: 'Ensino Técnico e Politécnico de Referência',
    description: 'Portal Oficial do Instituto Politécnico Central da Beira no SIGAR PRO.',
  },
  'inst-3': {
    slug: 'ipcb',
    institutionId: 'inst-3',
    name: 'Instituto Politécnico Central da Beira',
    shortName: 'IPCB',
    city: 'Beira',
    province: 'Sofala',
    slogan: 'Ensino Técnico e Politécnico de Referência',
    description: 'Portal Oficial do Instituto Politécnico Central da Beira no SIGAR PRO.',
  },
  apn: {
    slug: 'apn',
    institutionId: 'inst-4',
    name: 'Academia Politécnica de Nampula',
    shortName: 'APN',
    city: 'Nampula',
    province: 'Nampula',
    slogan: 'Formação Superior e Profissional no Norte de Moçambique',
    description: 'Portal Oficial da Academia Politécnica de Nampula no SIGAR PRO.',
  },
  'inst-4': {
    slug: 'apn',
    institutionId: 'inst-4',
    name: 'Academia Politécnica de Nampula',
    shortName: 'APN',
    city: 'Nampula',
    province: 'Nampula',
    slogan: 'Formação Superior e Profissional no Norte de Moçambique',
    description: 'Portal Oficial da Academia Politécnica de Nampula no SIGAR PRO.',
  },
};

function readFirebaseConfig(): { projectId: string; databaseId: string } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        projectId: String(parsed?.projectId || 'siverc-94da3'),
        databaseId: String(parsed?.firestoreDatabaseId || '(default)'),
      };
    }
  } catch {
    // ignore
  }
  return { projectId: 'siverc-94da3', databaseId: '(default)' };
}

function getFirestoreStringField(fields: Record<string, any> | undefined, key: string): string {
  const field = fields?.[key];
  if (!field || typeof field !== 'object') return '';
  if (typeof field.stringValue === 'string') return field.stringValue.trim();
  return '';
}

function normalizeSlugKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

function getSeedMetadata(key: string): PublicOgMetadata | null {
  const clean = normalizeSlugKey(key);
  const seed = SEED_METADATA_BY_KEY[clean];
  if (!seed) return null;
  const crest =
    resolveDefaultInstitutionLogo(seed.institutionId) ||
    resolveDefaultInstitutionLogo(seed.slug) ||
    OFFICIAL_INSTITUTION_LOGOS[seed.institutionId] ||
    '';
  return {
    ...seed,
    logoUrl: crest,
    emblemUrl: crest,
    faviconUrl: crest,
  };
}

function resolveSlugAlias(rawKey: string): string {
  const clean = normalizeSlugKey(rawKey);
  if (!clean) return '';
  const seed = SEED_METADATA_BY_KEY[clean];
  return seed ? seed.slug : clean;
}

async function fetchPublicInstitutionMeta(rawKey: string): Promise<PublicOgMetadata | null> {
  const clean = normalizeSlugKey(rawKey);
  if (!clean || clean === '_index') return null;

  const cached = metadataCache.get(clean);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const targetSlug = resolveSlugAlias(clean);
  const seedFallback = getSeedMetadata(clean) || getSeedMetadata(targetSlug);
  const { projectId, databaseId } = readFirebaseConfig();

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/publicInstitutions/${encodeURIComponent(targetSlug)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timer);

    if (resp.ok) {
      const json = (await resp.json()) as { fields?: Record<string, any> };
      const fields = json?.fields;
      if (fields) {
        const instId = getFirestoreStringField(fields, 'institutionId') || seedFallback?.institutionId || targetSlug;
        const defaultCrest =
          resolveDefaultInstitutionLogo(instId) ||
          resolveDefaultInstitutionLogo(targetSlug) ||
          seedFallback?.logoUrl ||
          '';

        const rawLogo = getFirestoreStringField(fields, 'logoUrl');
        const rawEmblem = getFirestoreStringField(fields, 'emblemUrl');
        const rawFavicon = getFirestoreStringField(fields, 'faviconUrl');

        const isCustomLogo = rawLogo && rawLogo !== defaultCrest;
        const logoUrl = rawLogo || defaultCrest;
        const emblemUrl = rawEmblem || logoUrl || defaultCrest;
        const faviconUrl =
          rawFavicon && (rawFavicon !== defaultCrest || !isCustomLogo)
            ? rawFavicon
            : logoUrl || emblemUrl || defaultCrest;

        const onlineRegFields = fields?.onlineRegistrationConfig?.mapValue?.fields;
        const customDesc =
          getFirestoreStringField(onlineRegFields, 'description') ||
          getFirestoreStringField(fields, 'slogan') ||
          seedFallback?.description ||
          '';

        const name = getFirestoreStringField(fields, 'name') || seedFallback?.name || targetSlug;
        const merged: PublicOgMetadata = {
          slug: getFirestoreStringField(fields, 'slug') || targetSlug,
          institutionId: instId,
          name,
          shortName: getFirestoreStringField(fields, 'shortName') || getFirestoreStringField(fields, 'sigla') || seedFallback?.shortName || '',
          city: getFirestoreStringField(fields, 'city') || seedFallback?.city || '',
          province: getFirestoreStringField(fields, 'province') || seedFallback?.province || '',
          slogan: getFirestoreStringField(fields, 'slogan') || seedFallback?.slogan || '',
          description:
            customDesc ||
            `Portal Oficial de ${name} — Inscrições Online, Cursos, Vagas e Pagamentos no SIGAR PRO.`,
          logoUrl,
          emblemUrl,
          faviconUrl,
        };
        metadataCache.set(clean, { data: merged, expiresAt: Date.now() + CACHE_TTL_MS });
        return merged;
      }
    }
  } catch {
    // Fallback to seed metadata on timeout/network failure
  }

  metadataCache.set(clean, { data: seedFallback, expiresAt: Date.now() + CACHE_TTL_MS });
  return seedFallback;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractRouteContext(rawUrl: string): {
  slugOrInst: string;
  routeKind: 'registration' | 'jobs' | 'payments' | 'certificate' | 'verify' | 'activate' | 'neutral';
} {
  try {
    const parsed = new URL(rawUrl, 'https://sigar.local');
    const p = parsed.pathname;
    const sp = parsed.searchParams;

    let routeKind: 'registration' | 'jobs' | 'payments' | 'certificate' | 'verify' | 'activate' | 'neutral' = 'neutral';
    if (p.startsWith('/emitir-certificado') || sp.get('route') === 'emitir_certificado') {
      routeKind = 'certificate';
    } else if (p.startsWith('/verify')) {
      routeKind = 'verify';
    } else if (p.startsWith('/ativar-conta')) {
      routeKind = 'activate';
    } else if (/\/(vagas|empregos)(\/|$)/i.test(p) || sp.get('route') === 'vagas_publicas') {
      routeKind = 'jobs';
    } else if (/\/pagamentos?(\/|$)/i.test(p) || sp.get('route') === 'portal_pagamentos') {
      routeKind = 'payments';
    } else if (/^\/i\/[^/]+/i.test(p) || /^\/instituic(ao|oes)\/[^/]+/i.test(p) || sp.get('route') === 'inscricao_publica') {
      routeKind = 'registration';
    }

    const iMatch = p.match(/^\/i\/([^/?#]+)/i);
    const instMatch = p.match(/^\/instituic(?:ao|oes)\/([^/?#]+)/i);
    const queryInst = sp.get('slug') || sp.get('inst') || sp.get('institutionId') || sp.get('institution') || '';
    const slugOrInst = decodeURIComponent(iMatch?.[1] || instMatch?.[1] || queryInst || '').trim();

    return { slugOrInst, routeKind };
  } catch {
    return { slugOrInst: '', routeKind: 'neutral' };
  }
}

function getRequestOrigin(req: IncomingMessage): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${protoHeader}://${hostHeader}`;
}

function decodeDataImageUri(dataUri: string): { mime: string; buffer: Buffer } | null {
  const match = dataUri.match(/^data:(image\/[a-z0-9.+-]+)(?:;charset=[^;,]+|;utf8)?(;base64)?,([\s\S]+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || '';
  try {
    if (isBase64) {
      return { mime, buffer: Buffer.from(payload, 'base64') };
    }
    return { mime, buffer: Buffer.from(decodeURIComponent(payload), 'utf-8') };
  } catch {
    return null;
  }
}

function isRasterDataImage(dataUri: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif)/i.test(dataUri.trim());
}

async function handleOgImageApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const reqUrl = req.url || '';
  if (!reqUrl.startsWith('/api/og-image') && !reqUrl.startsWith('/api/og-favicon')) {
    return false;
  }

  const parsed = new URL(reqUrl, 'https://sigar.local');
  const key = parsed.searchParams.get('slug') || parsed.searchParams.get('inst') || '';
  const isFaviconMode = reqUrl.startsWith('/api/og-favicon');

  const meta = key ? await fetchPublicInstitutionMeta(key) : null;
  const candidate = isFaviconMode
    ? meta?.faviconUrl || meta?.logoUrl || meta?.emblemUrl || ''
    : meta?.logoUrl || meta?.emblemUrl || meta?.faviconUrl || '';

  if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
    res.statusCode = 302;
    res.setHeader('Location', candidate);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.end();
    return true;
  }

  if (candidate.startsWith('data:image/')) {
    const decoded = decodeDataImageUri(candidate);
    if (decoded) {
      res.statusCode = 200;
      res.setHeader('Content-Type', decoded.mime);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.end(decoded.buffer);
      return true;
    }
  }

  const fallbackRelative = isFaviconMode ? 'sigar-logo.svg' : 'og-sigar.jpg';
  const fallbackFile = path.resolve(process.cwd(), 'public', fallbackRelative);
  if (fs.existsSync(fallbackFile)) {
    res.statusCode = 200;
    res.setHeader('Content-Type', isFaviconMode ? 'image/svg+xml' : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=300');
    fs.createReadStream(fallbackFile).pipe(res);
    return true;
  }

  res.statusCode = 404;
  res.end('Not found');
  return true;
}

async function injectDynamicOgTags(html: string, req: IncomingMessage): Promise<string> {
  const reqUrl = req.url || '/';
  const origin = getRequestOrigin(req);
  const { slugOrInst, routeKind } = extractRouteContext(reqUrl);

  const meta = slugOrInst ? await fetchPublicInstitutionMeta(slugOrInst) : null;

  let title = 'SIGAR PRO | Plataforma Integrada de Gestão Académica';
  let description =
    'SIGAR PRO — Sistema Integrado de Gestão Escolar e Académica (Matrículas, Pautas, Financeiro, Certificados, Portaria e Verificação SIVEC).';
  let siteName = 'SIGAR PRO';
  let ogImagePrimary = `${origin}/og-sigar.jpg`;
  let ogImageSecondary = '';
  let ogImageAlt = 'SIGAR PRO — Plataforma Integrada de Gestão Académica & SIVEC';
  let faviconUrl = '/sigar-logo.svg';
  let faviconType = 'image/svg+xml';

  if (meta) {
    siteName = `${meta.name} · SIGAR PRO`;
    if (routeKind === 'payments') {
      title = `Portal de Pagamentos — ${meta.name} | SIGAR PRO`;
      description = `Consulte propinas e envie comprovativos de pagamento para ${meta.name}.`;
    } else if (routeKind === 'jobs') {
      title = `Portal de Vagas — ${meta.name} | SIGAR PRO`;
      description = `Vagas, concursos públicos e candidaturas em ${meta.name}.`;
    } else if (routeKind === 'certificate') {
      title = `Emissor de Certificados — ${meta.name} | SIGAR PRO`;
      description = `Emissão oficial de certificados SIVEC de ${meta.name}.`;
    } else if (routeKind === 'verify') {
      title = `Verificação SIVEC — ${meta.name} | SIGAR PRO`;
      description = `Verificação pública de autenticidade de credenciais de ${meta.name}.`;
    } else if (routeKind === 'activate') {
      title = `Activação de Conta — ${meta.name} | SIGAR PRO`;
      description = `Activação de conta institucional em ${meta.name} via SIGAR PRO.`;
    } else {
      title = `Inscrições Online — ${meta.name} | SIGAR PRO`;
      description = meta.description;
    }

    const bestLogo = meta.logoUrl || meta.emblemUrl || meta.faviconUrl;
    const isRasterOrExternal = /^https?:\/\//i.test(bestLogo) || isRasterDataImage(bestLogo);
    ogImagePrimary = `${origin}/api/og-image?slug=${encodeURIComponent(meta.slug)}`;
    if (!isRasterOrExternal) {
      // Crawlers like WhatsApp/Facebook prefer JPEG/PNG if an institution only uses SVG crest
      ogImageSecondary = `${origin}/og-sigar.jpg`;
    }
    ogImageAlt = `Logótipo oficial de ${meta.name}`;

    const bestFav = meta.faviconUrl || meta.logoUrl || meta.emblemUrl;
    if (bestFav) {
      faviconUrl = `${origin}/api/og-favicon?slug=${encodeURIComponent(meta.slug)}`;
      if (bestFav.startsWith('data:image/png') || /\.png/i.test(bestFav)) faviconType = 'image/png';
      else if (bestFav.startsWith('data:image/jpeg') || bestFav.startsWith('data:image/jpg') || /\.jpe?g/i.test(bestFav)) {
        faviconType = 'image/jpeg';
      } else if (bestFav.startsWith('data:image/webp') || /\.webp/i.test(bestFav)) faviconType = 'image/webp';
      else if (bestFav.startsWith('data:image/x-icon') || /\.ico/i.test(bestFav)) faviconType = 'image/x-icon';
      else if (bestFav.startsWith('data:image/svg+xml') || /\.svg/i.test(bestFav)) faviconType = 'image/svg+xml';
      else faviconType = '';
    }
  } else {
    if (routeKind === 'verify') {
      title = 'Verificação Pública SIVEC | SIGAR PRO';
      description = 'Validação pública de certificados, diplomas e carteirinhas estudantis via QR Code e SIVEC.';
    } else if (routeKind === 'jobs') {
      title = 'Portal de Vagas & Recrutamento | SIGAR PRO';
      description = 'Concursos públicos, oportunidades docentes e equipa administrativa nas instituições do SIGAR PRO.';
    } else if (routeKind === 'registration') {
      title = 'Portais de Inscrição Online | SIGAR PRO';
      description = 'Inscrições online oficiais nas instituições de ensino integradas no SIGAR PRO.';
    } else if (routeKind === 'activate') {
      title = 'Activação de Conta Institucional | SIGAR PRO';
      description = 'Active o seu acesso institucional convidado no SIGAR PRO.';
    }
  }

  const pageUrl = `${origin}${reqUrl}`;
  const ogTags = [
    `<title>${escapeHtml(title)}</title>`,
    faviconType
      ? `<link rel="icon" type="${escapeHtml(faviconType)}" href="${escapeHtml(faviconUrl)}" />`
      : `<link rel="icon" href="${escapeHtml(faviconUrl)}" />`,
    `<link rel="shortcut icon" href="${escapeHtml(faviconUrl)}" />`,
    `<link rel="apple-touch-icon" href="${escapeHtml(faviconUrl)}" />`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:locale" content="pt_MZ" />`,
    `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImagePrimary)}" />`,
    ...(ogImageSecondary ? [`<meta property="og:image" content="${escapeHtml(ogImageSecondary)}" />`] : []),
    `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageSecondary || ogImagePrimary)}" />`,
  ].join('\n    ');

  // Strip the static meta tags from index.html and inject resolved tags cleanly
  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi, '')
    .replace(/<meta[^>]+name=["']description["'][^>]*>/gi, '')
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>/gi, '')
    .replace(/<meta[^>]+name=["']twitter:[^"']+["'][^>]*>/gi, '');

  return cleaned.replace(/<head([^>]*)>/i, `<head$1>\n    ${ogTags}`);
}

export function sigarOgMetaPlugin(): Plugin {
  return {
    name: 'vite-plugin-sigar-og-meta',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          if (await handleOgImageApi(req, res)) return;
        } catch (err) {
          console.warn('[ogMetaPlugin] API error:', err);
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          if (await handleOgImageApi(req, res)) return;
          const reqUrl = req.url || '/';
          const accept = String(req.headers.accept || '');
          if (
            req.method === 'GET' &&
            accept.includes('text/html') &&
            !reqUrl.startsWith('/assets/') &&
            !reqUrl.startsWith('/api/')
          ) {
            const distHtmlPath = path.resolve(process.cwd(), 'dist', 'index.html');
            if (fs.existsSync(distHtmlPath)) {
              const rawHtml = fs.readFileSync(distHtmlPath, 'utf-8');
              const injected = await injectDynamicOgTags(rawHtml, req);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(injected);
              return;
            }
          }
        } catch (err) {
          console.warn('[ogMetaPlugin] preview error:', err);
        }
        next();
      });
    },
    async transformIndexHtml(html, ctx) {
      const req = (ctx as any)?.server && (ctx as any)?.originalUrl
        ? ({ url: (ctx as any).originalUrl, headers: { host: 'localhost:3000' } } as IncomingMessage)
        : undefined;
      if (!req) return html;
      return injectDynamicOgTags(html, req);
    },
  };
}
