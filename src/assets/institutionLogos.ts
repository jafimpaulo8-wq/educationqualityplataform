function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;
}

export function createInstitutionCrestDataUri(params: {
  sigla: string;
  primary: string;
  secondary: string;
  accent: string;
  motif: 'school' | 'child' | 'tech' | 'industry' | 'academic' | 'polytechnic';
}): string {
  const { sigla, primary, secondary, accent, motif } = params;
  const safeSigla = (sigla || 'IN').slice(0, 4).toUpperCase();

  let symbol = '';
  if (motif === 'school') {
    // Colégio Céu Azul: Rising star + open academic book inside crest
    symbol = `<path d="M32 14l2.4 5.2 5.6.7-4.1 3.9 1 5.6L32 26.7l-4.9 2.7 1-5.6-4.1-3.9 5.6-.7z" fill="${accent}"/><path d="M18 35c5-2.5 10-2.5 14 0 4-2.5 9-2.5 14 0v11c-5-2-10-2-14 0-4-2-9-2-14 0z" fill="#ffffff" fill-opacity="0.92"/>`;
  } else if (motif === 'child') {
    // Centro Infantil Céu Azul: Radiant sun + protective cloud/rainbow arc
    symbol = `<circle cx="32" cy="24" r="7" fill="${accent}"/><path d="M19 36c2.5-6 7.5-9 13-9s10.5 3 13 9" stroke="#ffffff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M23 41c2-3.5 5.2-5 9-5s7 1.5 9 5" stroke="${accent}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  } else if (motif === 'tech') {
    // CFTPM Moztechwave: Tech shield + wave/circuit node
    symbol = `<path d="M18 33c4-7 9-7 14 0s10 7 14 0" stroke="${accent}" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="22" cy="22" r="3" fill="#ffffff"/><circle cx="32" cy="18" r="3.5" fill="${accent}"/><circle cx="42" cy="22" r="3" fill="#ffffff"/>`;
  } else if (motif === 'industry') {
    // CTIM: Precision industrial gear ring
    symbol = `<circle cx="32" cy="28" r="10" stroke="#ffffff" stroke-width="4" fill="none"/><circle cx="32" cy="28" r="4" fill="${accent}"/><path d="M32 14v5M32 37v5M18 28h5M41 28h5" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>`;
  } else if (motif === 'academic') {
    // IPCB: Classical pediment & pillars
    symbol = `<path d="M18 23l14-8 14 8z" fill="${accent}"/><path d="M22 25v14M32 25v14M42 25v14" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/><rect x="18" y="40" width="28" height="3.5" rx="1.5" fill="#ffffff"/>`;
  } else {
    // APN: Flame torch & geometric horizon
    symbol = `<path d="M32 13c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z" fill="${accent}"/><rect x="29" y="29" width="6" height="13" rx="2" fill="#ffffff"/><path d="M21 43h22" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>`;
  }

  return encodeSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primary}"/><stop offset="100%" stop-color="${secondary}"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><rect x="3" y="3" width="58" height="58" rx="13" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>${symbol}<text x="32" y="56" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" font-weight="800" letter-spacing="0.8" fill="#ffffff">${safeSigla}</text></svg>`
  );
}

export const OFFICIAL_INSTITUTION_LOGOS: Record<string, string> = {
  'colegio-ceu-azul-nacala': createInstitutionCrestDataUri({
    sigla: 'CCA',
    primary: '#0284c7',
    secondary: '#0f172a',
    accent: '#38bdf8',
    motif: 'school'
  }),
  'ceu-azul-nacala': createInstitutionCrestDataUri({
    sigla: 'CICA',
    primary: '#0ea5e9',
    secondary: '#0369a1',
    accent: '#fbbf24',
    motif: 'child'
  }),
  'inst-1': createInstitutionCrestDataUri({
    sigla: 'MTW',
    primary: '#1d4ed8',
    secondary: '#0f172a',
    accent: '#22d3ee',
    motif: 'tech'
  }),
  'inst-2': createInstitutionCrestDataUri({
    sigla: 'CTIM',
    primary: '#059669',
    secondary: '#064e3b',
    accent: '#fbbf24',
    motif: 'industry'
  }),
  'inst-3': createInstitutionCrestDataUri({
    sigla: 'IPCB',
    primary: '#4338ca',
    secondary: '#1e1b4b',
    accent: '#f59e0b',
    motif: 'academic'
  }),
  'inst-4': createInstitutionCrestDataUri({
    sigla: 'APN',
    primary: '#b91c1c',
    secondary: '#1e293b',
    accent: '#fbbf24',
    motif: 'polytechnic'
  })
};

export function resolveDefaultInstitutionLogo(institutionIdOrSlug?: string): string {
  const key = (institutionIdOrSlug || '').trim().toLowerCase();
  if (!key) return '';
  if (key === 'colegio-ceu-azul' || key === 'colegio-ceu-azul-nacala' || key === 'cca-nacala' || key === 'cca-su-001') {
    return OFFICIAL_INSTITUTION_LOGOS['colegio-ceu-azul-nacala'];
  }
  if (key === 'ceu-azul' || key === 'ceu-azul-nacala' || key === 'centro-infantil-ceu-azul') {
    return OFFICIAL_INSTITUTION_LOGOS['ceu-azul-nacala'];
  }
  if (key === 'inst-1' || key === 'moztechwave' || key === 'cftpm' || key === 'cftpm-moztechwave' || key === 'cftpm-nacala') {
    return OFFICIAL_INSTITUTION_LOGOS['inst-1'];
  }
  if (key === 'inst-2' || key === 'ctim' || key === 'ctim-matola') {
    return OFFICIAL_INSTITUTION_LOGOS['inst-2'];
  }
  if (key === 'inst-3' || key === 'ipcb' || key === 'ipcb-beira') {
    return OFFICIAL_INSTITUTION_LOGOS['inst-3'];
  }
  if (key === 'inst-4' || key === 'apn' || key === 'apn-nampula') {
    return OFFICIAL_INSTITUTION_LOGOS['inst-4'];
  }
  return '';
}
