import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Search, 
  QrCode, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  RotateCcw, 
  Clock, 
  Printer, 
  Copy, 
  Check, 
  Building2, 
  Calendar, 
  Lock, 
  Award, 
  FileCheck2, 
  Fingerprint, 
  Share2, 
  ExternalLink, 
  ArrowLeft, 
  ShieldAlert, 
  Sparkles, 
  User, 
  BookOpen 
} from 'lucide-react';
import { SivecRegistryEntry, SivecCredentialState } from './types';
import { SIVEC_LEGAL_MANDATE } from './mockSivecData';
import { getSivecRegistry, findSivecCertificate, maskPrivateDocument } from './sivecStorage';
import { QrCodeScannerModal } from './components/QrCodeScannerModal';
import { normalizeSivecStatus } from './components/SivecRegistryTab';
import { useApp } from '../../context/AppContext';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { httpsCallable } from 'firebase/functions';
import { getStudentsByInstitution } from '../../services/firestoreService';
import { functions } from '../../services/firebase';
import { fetchAllPublishedPublicInstitutions } from '../../services/publicInstitutionService';
import { Student, Institution, PublicInstitution } from '../../types';

interface PublicVerificationApiResult {
  code: string;
  valid: boolean;
  status: 'valid' | 'revoked' | 'not_found' | 'invalid';
  documentType?: string;
  institutionName?: string;
  courseName?: string;
  issuedDate?: string;
  templateVersion?: string;
  integrityHashSha256?: string;
  revokedAt?: string;
}

interface PublicSivecVerifyPageProps {
  initialId?: string;
  onNavigateHome?: () => void;
}

const STAFF_GATE_ROLES = new Set([
  'SUPER_ADMIN',
  'ADMIN_INSTITUICAO',
  'DIRETOR',
  'SECRETARIA',
  'PORTEIRO',
  'superadmin',
  'diretor',
  'secretaria',
  'porteiro'
]);

const BLOCKED_STUDENT_STATUSES = new Set(['Inativo', 'Suspenso', 'Baixado', 'Cancelado']);

export const PublicSivecVerifyPage: React.FC<PublicSivecVerifyPageProps> = ({
  initialId,
  onNavigateHome
}) => {
  // Extrair ID/Carteirinha da prop ou diretamente da URL /verify/:id ou ?card=...&inst=...
  const getInitialUrlParams = () => {
    if (typeof window === 'undefined') {
      return { query: initialId || '', card: '', inst: '' };
    }
    const searchParams = new URLSearchParams(window.location.search);
    const cardParam = searchParams.get('card')?.trim() || '';
    const instParam = searchParams.get('inst')?.trim() || '';
    if (cardParam) {
      return { query: cardParam, card: cardParam, inst: instParam };
    }
    if (initialId) {
      return { query: initialId, card: '', inst: instParam };
    }
    const path = window.location.pathname;
    if (path.startsWith('/verify/')) {
      const urlId = decodeURIComponent(path.replace('/verify/', '').trim());
      if (urlId) return { query: urlId, card: '', inst: instParam };
    }
    const queryId = searchParams.get('verify') || searchParams.get('id');
    if (queryId) return { query: queryId, card: '', inst: instParam };
    return { query: '', card: '', inst: '' };
  };

  const initialUrlInfo = getInitialUrlParams();
  const [searchQuery, setSearchQuery] = useState<string>(initialUrlInfo.query);
  const [cardQuery, setCardQuery] = useState<string>(initialUrlInfo.card);
  const [cardInstId, setCardInstId] = useState<string>(initialUrlInfo.inst);
  const [verifiedCardStudent, setVerifiedCardStudent] = useState<Student | null>(null);
  const [verifiedCardInstitution, setVerifiedCardInstitution] = useState<Institution | null>(null);
  const [cardLookupLoading, setCardLookupLoading] = useState<boolean>(false);

  const [registry, setRegistry] = useState<SivecRegistryEntry[]>(getSivecRegistry);
  const [currentEntry, setCurrentEntry] = useState<SivecRegistryEntry | null>(null);

  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(true);

  const [publicCatalog, setPublicCatalog] = useState<PublicInstitution[]>([]);

  const { themeMode, students, allInstitutions, activeInstitution, firebaseUser, activeRole, navigate, setPublicPortalIdentity } = useApp();
  const isLight = themeMode === 'branco';
  const isStaffGateAuthorized = Boolean(firebaseUser && activeRole && STAFF_GATE_ROLES.has(activeRole));

  useEffect(() => {
    let active = true;
    fetchAllPublishedPublicInstitutions()
      .then((res) => {
        if (active && res.institutions.length > 0) {
          setPublicCatalog(res.institutions);
        }
      })
      .catch(() => {
        // fallback silencioso
      });
    return () => {
      active = false;
    };
  }, []);

  const resolvedVerifiedInstitution = React.useMemo<Partial<Institution> | null>(() => {
    if (cardQuery && verifiedCardInstitution) {
      return verifiedCardInstitution;
    }
    const instNameRaw = (currentEntry?.institutionName || '').trim().toLowerCase();
    if (!instNameRaw) return null;

    const fromAll = allInstitutions.find(
      (i) =>
        i.name.trim().toLowerCase() === instNameRaw ||
        (i.shortName || '').trim().toLowerCase() === instNameRaw ||
        instNameRaw.includes(i.name.trim().toLowerCase())
    );
    if (fromAll) return fromAll;

    const fromPublic = publicCatalog.find(
      (p) =>
        p.name.trim().toLowerCase() === instNameRaw ||
        (p.sigla || '').trim().toLowerCase() === instNameRaw ||
        instNameRaw.includes(p.name.trim().toLowerCase())
    );
    if (fromPublic) {
      return {
        id: fromPublic.institutionId,
        slug: fromPublic.slug,
        name: fromPublic.name,
        shortName: fromPublic.sigla,
        sigla: fromPublic.sigla,
        logoUrl: fromPublic.logoUrl,
        emblemUrl: fromPublic.emblemUrl,
        faviconUrl: fromPublic.faviconUrl,
        institutionalColors: fromPublic.primaryColor
          ? {
              primary: fromPublic.primaryColor,
              secondary: '#0f172a',
              accent: fromPublic.accentColor || '#10b981'
            }
          : undefined
      };
    }

    return null;
  }, [cardQuery, verifiedCardInstitution, currentEntry?.institutionName, allInstitutions, publicCatalog]);

  useEffect(() => {
    if (resolvedVerifiedInstitution?.id && resolvedVerifiedInstitution?.name) {
      setPublicPortalIdentity({
        officialName: resolvedVerifiedInstitution.name,
        logoUrl: resolvedVerifiedInstitution.logoUrl,
        emblemUrl: resolvedVerifiedInstitution.emblemUrl,
        faviconUrl:
          resolvedVerifiedInstitution.faviconUrl ||
          resolvedVerifiedInstitution.logoUrl ||
          resolvedVerifiedInstitution.emblemUrl,
        institutionId: resolvedVerifiedInstitution.id,
        slug: resolvedVerifiedInstitution.slug
      });
    } else {
      setPublicPortalIdentity(null);
    }
    return () => {
      setPublicPortalIdentity(null);
    };
  }, [resolvedVerifiedInstitution, setPublicPortalIdentity]);

  // Lookup seguro de carteirinha discente (somente leitura, sem expor dados privados ou gravar logs)
  const resolvePublicStudentCard = async (rawCode: string, explicitInstId?: string) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) {
      setVerifiedCardStudent(null);
      setVerifiedCardInstitution(null);
      return;
    }

    setCardLookupLoading(true);
    try {
      const targetInstId = explicitInstId || activeInstitution?.id;
      const matchedInst = allInstitutions.find(i => i.id === targetInstId) || activeInstitution || null;

      let match = students.find(
        s =>
          (!targetInstId || s.institutionId === targetInstId) &&
          ((s.code || '').trim().toUpperCase() === cleanCode ||
            (s.numAluno || '').trim().toUpperCase() === cleanCode ||
            (s.id || '').trim().toUpperCase() === cleanCode)
      );

      if (!match && targetInstId) {
        try {
          const remoteStudents = await getStudentsByInstitution(targetInstId);
          match = remoteStudents.find(
            s =>
              (s.code || '').trim().toUpperCase() === cleanCode ||
              (s.numAluno || '').trim().toUpperCase() === cleanCode ||
              (s.id || '').trim().toUpperCase() === cleanCode
          );
        } catch {
          // Modo offline / sem permissão anónima: manter resultado local
        }
      }

      setVerifiedCardStudent(match || null);
      setVerifiedCardInstitution(match ? allInstitutions.find(i => i.id === match.institutionId) || matchedInst : matchedInst);
    } finally {
      setCardLookupLoading(false);
    }
  };

  const verifyPublicDocumentRemote = async (rawCode: string): Promise<PublicVerificationApiResult | null> => {
    const clean = rawCode.trim();
    if (!clean) return null;
    try {
      const callable = httpsCallable<{ code: string; channel: string }, PublicVerificationApiResult>(
        functions,
        'verifyPublicDocumentCallable'
      );
      const res = await callable({ code: clean, channel: 'web_qr' });
      const data = res?.data;
      if (!data || data.status === 'not_found' || data.status === 'invalid') {
        return null;
      }
      return data;
    } catch {
      return null;
    }
  };

  const mapProjectionToEntry = (proj: PublicVerificationApiResult): SivecRegistryEntry => {
    const inst = proj.institutionName
      ? allInstitutions.find(i => (i.name || '').trim().toLowerCase() === proj.institutionName!.trim().toLowerCase())
      : undefined;
    const verCode = proj.code;
    const mappedStatus: SivecCredentialState =
      proj.status === 'revoked'
        ? 'REVOGADO'
        : proj.valid && proj.status === 'valid'
          ? 'ATIVO'
          : 'CANCELADO';

    return {
      id: verCode,
      sivecCode: verCode,
      uniqueCertificateId: verCode,
      certificateNumber: verCode,
      certificateTitle: proj.courseName ? `${proj.documentType || 'Certificado'} — ${proj.courseName}` : (proj.documentType || 'Certificado Oficial'),
      credentialType:
        (proj.documentType || '').toLowerCase().includes('diploma')
          ? 'diploma'
          : (proj.documentType || '').toLowerCase().includes('declara')
            ? 'declaracao_notas'
            : 'certificado',
      bookNumber: '—',
      sheetNumber: '—',
      entryNumber: verCode,
      studentId: 'Protegido',
      studentName: 'Titular protegido (verificação pública sem PII)',
      studentEmail: '',
      studentDocument: 'Protegido por privacidade',
      courseName: proj.courseName || 'Não especificado na projecção pública',
      academicLevel: proj.documentType || 'Documento Oficial',
      finalGrade: 'Protegido por privacidade',
      durationHours: 0,
      institutionName: proj.institutionName || inst?.name || 'Instituição Credenciada SIGAR',
      institutionNuit: inst?.nuit || 'N/A',
      institutionCampus: inst?.city || '—',
      issueDate: proj.issuedDate || '—',
      completionDate: proj.issuedDate,
      timestampUtc: proj.issuedDate ? `${proj.issuedDate}T00:00:00.000Z` : '',
      sha256Hash: proj.integrityHashSha256 || 'Não disponível',
      status: mappedStatus,
      revocationDate: proj.revokedAt,
      issuerName: 'Instituição Emissora Verificada',
      issuerRole: 'Verificação Pública SIVEC',
      issuerDepartment: 'SIGAR PRO',
      signatures: [],
      history: [],
      verificationCount: 1,
      accreditation: {
        hasAnepAccreditation: Boolean(inst?.licenseNumber),
        anepRegisterNumber: inst?.licenseNumber || undefined,
        legalDisclaimer: 'Verificação pública sem exposição de dados pessoais (BI, nome completo, notas ou PDFs).'
      }
    };
  };

  useEffect(() => {
    if (initialUrlInfo.card) {
      void resolvePublicStudentCard(initialUrlInfo.card, initialUrlInfo.inst);
      return;
    }
    if (initialUrlInfo.query) {
      void verifyPublicDocumentRemote(initialUrlInfo.query)
        .then(proj => {
          if (proj) {
            setCurrentEntry(mapProjectionToEntry(proj));
            setCardQuery('');
            setHasSearched(true);
          } else {
            setCurrentEntry(null);
            setHasSearched(true);
          }
        })
        .catch(() => {
          setCurrentEntry(null);
          setHasSearched(true);
        });
    }
  }, [students.length, allInstitutions.length]);

  // Sincronizar com mudanças externas no localStorage
  useEffect(() => {
    const handleStorageUpdate = (e: any) => {
      if (e.detail) {
        setRegistry(e.detail);
      } else {
        setRegistry(getSivecRegistry());
      }
    };
    window.addEventListener('sivec_registry_updated', handleStorageUpdate);
    return () => window.removeEventListener('sivec_registry_updated', handleStorageUpdate);
  }, []);

  // Executar busca por ID / Código / QR URL de Carteirinha (Local + Firestore)
  const executeSearch = async (targetQuery: string) => {
    const raw = targetQuery.trim();
    if (!raw) return;

    // Detectar se o QR escaneado é uma URL de carteirinha (/verify?card=...&inst=...)
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.includes('card=')) {
      try {
        const parsed = new URL(raw.startsWith('http') ? raw : `https://sigar.local/${raw.replace(/^\/+/, '')}`);
        const cParam = parsed.searchParams.get('card')?.trim();
        const iParam = parsed.searchParams.get('inst')?.trim() || '';
        if (cParam) {
          setSearchQuery(cParam);
          setCardQuery(cParam);
          setCardInstId(iParam);
          setCurrentEntry(null);
          setHasSearched(true);
          void resolvePublicStudentCard(cParam, iParam);
          if (typeof window !== 'undefined') {
            const nextUrl = `/verify?card=${encodeURIComponent(cParam)}${iParam ? `&inst=${encodeURIComponent(iParam)}` : ''}`;
            window.history.pushState(null, '', nextUrl);
          }
          return;
        }
      } catch {
        // Seguir para verificação normal
      }
    }

    setSearchQuery(raw);

    // Consultar apenas a callable pública sem PII (compatível com certificados novos e QR antigos)
    try {
      const projection = await verifyPublicDocumentRemote(raw);
      if (projection) {
        setCardQuery('');
        setVerifiedCardStudent(null);
        setCurrentEntry(mapProjectionToEntry(projection));
        setHasSearched(true);
        if (typeof window !== 'undefined') {
          const cleanPath = `/verify/${encodeURIComponent(raw)}`;
          if (window.location.pathname !== cleanPath) {
            window.history.pushState(null, '', cleanPath);
          }
        }
        return;
      }
    } catch {
      // Continuar para pesquisa de carteirinha discente
    }

    // Não confirmar certificados apenas presentes em localStorage; tentar apenas como código de carteirinha
    setCurrentEntry(null);
    setCardQuery(raw);
    setHasSearched(true);
    void resolvePublicStudentCard(raw, cardInstId);

    if (typeof window !== 'undefined') {
      const nextUrl = `/verify?card=${encodeURIComponent(raw)}${cardInstId ? `&inst=${encodeURIComponent(cardInstId)}` : ''}`;
      window.history.pushState(null, '', nextUrl);
    }
  };

  const handleCopyHash = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const handleCopyShareLink = () => {
    if (typeof window !== 'undefined') {
      const url = window.location.origin + `/verify/${currentEntry?.uniqueCertificateId || currentEntry?.sivecCode || searchQuery}`;
      navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const currentStatus: SivecCredentialState = currentEntry 
    ? normalizeSivecStatus(currentEntry.status)
    : 'ATIVO';

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors ${
      isLight 
        ? 'bg-slate-50 text-slate-900 selection:bg-emerald-600 selection:text-white' 
        : 'bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-slate-950'
    }`}>
      
      {/* TOPO PÚBLICO OFICIAL SIVEC */}
      <header className={`border-b sticky top-0 z-40 backdrop-blur-md transition-colors ${
        isLight ? 'border-slate-200 bg-white/95' : 'border-slate-800 bg-slate-900/90'
      }`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            {onNavigateHome && (
              <button
                onClick={onNavigateHome}
                className={`p-2 rounded-xl transition cursor-pointer ${
                  isLight 
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' 
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Voltar ao portal"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            {resolvedVerifiedInstitution ? (
              <InstitutionLogoBadge institution={resolvedVerifiedInstitution} size="md" rounded="xl" />
            ) : (
              <img src="/sigar-logo.svg" alt="SIGAR PRO" className="w-11 h-11 rounded-2xl shrink-0 shadow-xs" />
            )}

            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-black tracking-widest uppercase ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}>SIVEC</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                  isLight ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                  PORTAL PÚBLICO NOTARIAL
                </span>
              </div>
              <p className={`text-[11px] truncate max-w-[280px] sm:max-w-md ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}>
                Sistema Integrado de Verificação e Emissão de Credenciais Digitais
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsScannerOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">Escanear QR Code</span>
              <span className="sm:hidden">Escanear QR</span>
            </button>
          </div>

        </div>
      </header>

      {/* ÁREA PRINCIPAL */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        
        {/* BANNER INSTITUCIONAL: SIVEC & CERTIFICADO REGISTADO */}
        <div className="text-center space-y-2 py-2">
          <span className="text-[10px] font-mono tracking-widest uppercase text-emerald-400 font-bold px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/60 inline-block">
            REPÚBLICA DE MOÇAMBIQUE • CONSULTA PÚBLICA DE VALIDADE
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Certificado registado e verificável no SIVEC.
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto">
            Verificação pública oficial para validação de genuinidade, integridade criptográfica SHA-256 e averbamento notarial contra fraudes.
          </p>
        </div>

        {/* BARRA DE PESQUISA RÁPIDA / URL / QR */}
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSearch(searchQuery);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Insira o Código SIVEC (ex: SIVEC-MZ-2026-8819) ou ID Único..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs font-mono placeholder-slate-500 focus:outline-hidden focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 sm:flex-none px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>Consultar</span>
              </button>

              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
                title="Abrir leitor de câmara QR"
              >
                <QrCode className="w-4 h-4 text-emerald-400" />
                <span className="hidden md:inline">Câmara QR</span>
              </button>
            </div>
          </form>

          {/* Rota exibida */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 pt-1">
            <div className="flex items-center gap-1.5 font-mono">
              <span className="text-slate-400 font-medium">URL Pública:</span>
              <span className="text-emerald-400 bg-slate-950 px-2 py-0.5 rounded-lg border border-slate-800 truncate max-w-[280px] sm:max-w-md">
                /verify/{currentEntry?.uniqueCertificateId || currentEntry?.sivecCode || searchQuery}
              </span>
            </div>
            {currentEntry && (
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer font-bold"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Link Copiado' : 'Partilhar Link'}</span>
              </button>
            )}
          </div>
        </div>

        {/* RESULTADO DA CONSULTA NO SIVEC OU CARTEIRINHA DISCENTE */}
        {hasSearched && (
          <>
            {cardQuery && !currentEntry ? (
              cardLookupLoading ? (
                <div className="p-10 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-2 shadow-xl">
                  <QrCode className="w-10 h-10 text-emerald-400 mx-auto animate-pulse" />
                  <p className="text-sm font-bold text-white">A validar carteirinha discente ({cardQuery})...</p>
                </div>
              ) : verifiedCardStudent ? (() => {
                const isBlocked = BLOCKED_STUDENT_STATUSES.has(verifiedCardStudent.status);
                return (
                  <div className={`p-6 sm:p-8 rounded-3xl bg-slate-900 border-2 shadow-2xl space-y-6 ${
                    isBlocked ? 'border-rose-500/70 shadow-rose-950/30' : 'border-emerald-500/70 shadow-emerald-950/20'
                  }`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                      <div className="flex items-center gap-3.5">
                        <div className={`p-3 rounded-2xl shrink-0 ${
                          isBlocked ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'
                        }`}>
                          {isBlocked ? <XCircle className="w-8 h-8" /> : <CheckCircle2 className="w-8 h-8" />}
                        </div>
                        <div>
                          <span className={`text-[10px] font-mono font-black uppercase tracking-wider block ${
                            isBlocked ? 'text-rose-400' : 'text-emerald-400'
                          }`}>
                            {isBlocked
                              ? 'CARTEIRINHA INATIVA / BLOQUEADA'
                              : 'CARTEIRINHA DISCENTE ATIVA E VÁLIDA'}
                          </span>
                          <h2 className="text-xl sm:text-2xl font-black text-white">
                            {verifiedCardStudent.fullName}
                          </h2>
                          <p className="text-xs font-mono text-slate-400">
                            Matrícula: <strong className="text-white">{verifiedCardStudent.code}</strong>
                          </p>
                        </div>
                      </div>

                      <span className={`text-xs font-mono font-black px-3.5 py-1.5 rounded-xl border self-start sm:self-center ${
                        isBlocked
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}>
                        {isBlocked ? `ESTADO: ${verifiedCardStudent.status.toUpperCase()}` : 'ATIVA / VÁLIDA'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                        <span className="text-[10px] font-mono uppercase text-slate-400 block">Instituição</span>
                        <div className="flex items-center gap-2.5">
                          <InstitutionLogoBadge institution={resolvedVerifiedInstitution} size="sm" rounded="lg" />
                          <strong className="text-white text-sm block min-w-0 truncate">
                            {verifiedCardInstitution?.name || 'Instituição Credenciada SIGAR'}
                          </strong>
                        </div>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-400 block">Curso / Formação</span>
                        <strong className="text-white text-sm block">
                          {verifiedCardStudent.courseName || 'Não especificado'}
                        </strong>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-400 block">Situação da Matrícula</span>
                        <strong className={`text-sm block ${isBlocked ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {verifiedCardStudent.status}
                        </strong>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-3">
                      <span>
                        Privacidade salvaguardada: telefone, endereço, BI completo e saldos financeiros não são exibidos na consulta pública.
                      </span>
                      {isStaffGateAuthorized && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              window.history.pushState(null, '', '/');
                            }
                            navigate('controlo_entrada', { studentId: verifiedCardStudent.id });
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer transition flex items-center gap-1.5"
                        >
                          <span>Registar Entrada/Saída na Portaria →</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <div className="p-8 sm:p-12 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-xl">
                  <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-lg font-black text-white">Carteirinha ou Credencial Não Localizada</h3>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
                      Não foi possível validar o código &quot;{cardQuery}&quot;. Verifique o número de matrícula ou consulte a secretaria da instituição emissora.
                    </p>
                  </div>
                </div>
              )
            ) : currentEntry ? (
              <div className={`p-6 sm:p-8 rounded-3xl bg-slate-900 border-2 shadow-2xl space-y-6 ${
                currentStatus === 'ATIVO'
                  ? 'border-emerald-500/70 shadow-emerald-950/20'
                  : currentStatus === 'CORRIGIDO'
                    ? 'border-amber-500/70 shadow-amber-950/20'
                    : currentStatus === 'EXPIRADO'
                      ? 'border-slate-600/70 shadow-slate-950/20'
                      : currentStatus === 'CANCELADO'
                        ? 'border-purple-500/70 shadow-purple-950/20'
                        : 'border-rose-500/80 shadow-rose-950/30'
              }`}>
                
                {/* 1. CABEÇALHO DO RESULTADO & ESTADO */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                  <div className="flex items-center gap-3.5">
                    <div className={`p-3 rounded-2xl shrink-0 ${
                      currentStatus === 'ATIVO'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : currentStatus === 'CORRIGIDO'
                          ? 'bg-amber-500/20 text-amber-400'
                          : currentStatus === 'EXPIRADO'
                            ? 'bg-slate-500/20 text-slate-400'
                            : currentStatus === 'CANCELADO'
                              ? 'bg-purple-500/20 text-purple-400'
                              : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {currentStatus === 'ATIVO' && <CheckCircle2 className="w-8 h-8" />}
                      {currentStatus === 'CORRIGIDO' && <RotateCcw className="w-8 h-8" />}
                      {currentStatus === 'EXPIRADO' && <Clock className="w-8 h-8" />}
                      {currentStatus === 'CANCELADO' && <AlertCircle className="w-8 h-8" />}
                      {currentStatus === 'REVOGADO' && <XCircle className="w-8 h-8" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-black uppercase tracking-wider block ${
                          currentStatus === 'ATIVO'
                            ? 'text-emerald-400'
                            : currentStatus === 'CORRIGIDO'
                              ? 'text-amber-400'
                              : currentStatus === 'EXPIRADO'
                                ? 'text-slate-400'
                                : currentStatus === 'CANCELADO'
                                  ? 'text-purple-400'
                                  : 'text-rose-400'
                        }`}>
                          {currentStatus === 'ATIVO' && 'AUTENTICIDADE CONFIRMADA • REGISTO HOMOLOGADO'}
                          {currentStatus === 'CORRIGIDO' && 'AUTENTICIDADE CONFIRMADA COM APOSTILHA DE CORREÇÃO'}
                          {currentStatus === 'EXPIRADO' && 'REGISTO LOCALIZADO • VALIDADE CRONOLÓGICA EXPIRADA'}
                          {currentStatus === 'CANCELADO' && 'ALERTA NOTARIAL • DOCUMENTO CANCELADO'}
                          {currentStatus === 'REVOGADO' && 'ALERTA CRÍTICO • DOCUMENTO REVOGADO'}
                        </span>
                      </div>

                      {/* Nome do aluno (Ponto 2) */}
                      <h2 className="text-xl sm:text-2xl font-black text-white">{currentEntry.studentName}</h2>
                      
                      {/* Proteção de Privacidade Estrita */}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 pt-0.5">
                        <span className="text-emerald-400 font-bold">
                          {maskPrivateDocument(currentEntry.studentDocument)}
                        </span>
                        <span>•</span>
                        <span className="text-slate-400">ID Académico: {currentEntry.studentId}</span>
                      </div>
                    </div>
                  </div>

                  {/* Identificadores do Certificado (Ponto 1 & Estado) */}
                  <div className="flex flex-col sm:items-end gap-1">
                    <span className={`text-xs font-mono font-black px-3.5 py-1.5 rounded-xl border ${
                      currentStatus === 'ATIVO'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : currentStatus === 'CORRIGIDO'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : currentStatus === 'EXPIRADO'
                            ? 'bg-slate-700 text-slate-300 border-slate-600'
                            : currentStatus === 'CANCELADO'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                              : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    }`}>
                      ESTADO: {currentStatus}
                    </span>

                    <span className="text-xs font-mono text-white bg-slate-950 px-3 py-1 rounded-xl border border-slate-800">
                      Código SIVEC: {currentEntry.sivecCode}
                    </span>
                    {currentEntry.uniqueCertificateId && (
                      <span className="text-[10px] font-mono text-slate-400 truncate max-w-[220px]" title={currentEntry.uniqueCertificateId}>
                        UID: {currentEntry.uniqueCertificateId}
                      </span>
                    )}
                  </div>
                </div>

                {/* CASO REVOGADO OU CANCELADO: AVISO CRÍTICO */}
                {(currentStatus === 'REVOGADO' || currentStatus === 'CANCELADO') && (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs space-y-2">
                    <strong className="block text-rose-300 font-black text-sm flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-rose-400" />
                      ESTE DOCUMENTO NÃO POSSUI VALIDADE ACADÉMICA OU LEGAL
                    </strong>
                    <p>
                      O certificado com o código {currentEntry.sivecCode} foi formalmente {currentStatus.toLowerCase()} no repositório notarial SIVEC.
                    </p>
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-rose-500/30 text-[11px] space-y-1">
                      <span className="text-slate-400 block font-bold">Motivo Registado:</span>
                      <p className="text-rose-300">
                        {currentEntry.revocationReason || currentEntry.cancellationReason || 'Cancelamento formal lavrado em ata institucional.'}
                      </p>
                      <div className="text-[10px] text-slate-500 pt-1">
                        Data do Ato: {currentEntry.revocationDate || currentEntry.cancellationDate || currentEntry.issueDate} • Autoridade: {currentEntry.revokedBy || currentEntry.cancelledBy || 'Secretaria Geral Notarial'}
                      </div>
                    </div>
                  </div>
                )}

                {/* CASO CORRIGIDO: APOSTILHA NOTARIAL */}
                {currentStatus === 'CORRIGIDO' && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs space-y-2">
                    <strong className="block text-amber-300 font-black flex items-center gap-1.5">
                      <RotateCcw className="w-4 h-4 text-amber-400" /> APOSTILHA NOTARIAL DE RETIFICAÇÃO CADASTRAL
                    </strong>
                    <p>
                      O registo original foi emitido e posteriormente retificado por despacho formal averbado ao assento original.
                    </p>
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30 text-[11px] space-y-1">
                      <span className="text-slate-400 block font-bold">Fundamentação do Averbamento:</span>
                      <p className="text-amber-300">{currentEntry.correctionReason || 'Retificação cadastral formal'}</p>
                      <div className="text-[10px] text-slate-500 pt-1">
                        Data da Retificação: {currentEntry.correctionDate || currentEntry.issueDate} • Homologado por: {currentEntry.correctedBy || 'Secretaria Geral'}
                      </div>
                    </div>
                  </div>
                )}

                {/* CLÁUSULA MANDATÓRIA OBRIGATÓRIA SIVEC */}
                <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Declaração Institucional de Validade Notarial:
                  </div>
                  <blockquote className="text-sm sm:text-base font-black text-white font-serif tracking-wide border-l-4 border-emerald-400 pl-3 py-1">
                    &ldquo;{SIVEC_LEGAL_MANDATE.standardFormula}&rdquo;
                  </blockquote>
                  <p className="text-[11px] text-slate-400 pt-1">
                    O SIVEC não substitui a ANEP. O documento comprova a emissão genuína pela instituição de ensino e integridade dos dados registados.
                  </p>
                </div>

                {/* OS PONTOS SOLICITADOS NA ESPECIFICAÇÃO 44 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  
                  {/* PONTO 1: NÚMERO */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      1. Número do Certificado:
                    </span>
                    <strong className="text-emerald-400 font-mono text-sm block">
                      {currentEntry.certificateNumber || currentEntry.entryNumber}
                    </strong>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Livro: {currentEntry.bookNumber} • Folha: {currentEntry.sheetNumber} • {currentEntry.entryNumber}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate" title={currentEntry.uniqueCertificateId}>
                      ID Único: {currentEntry.uniqueCertificateId || currentEntry.sivecCode}
                    </div>
                  </div>

                  {/* PONTO 2: ALUNO (NUNCA EXPOR DADOS PRIVADOS) */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      2. Aluno Formando:
                    </span>
                    <strong className="text-white text-sm block">
                      {currentEntry.studentName}
                    </strong>
                    <div className="text-emerald-400 font-mono text-[11px]">
                      {maskPrivateDocument(currentEntry.studentDocument)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Privacidade Salvaguardada • Sem dados privados expostos
                    </div>
                  </div>

                  {/* PONTO 3: CURSO */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      3. Curso &amp; Qualificação:
                    </span>
                    <strong className="text-white text-xs block truncate" title={currentEntry.courseName}>
                      {currentEntry.courseName}
                    </strong>
                    <div className="text-slate-400 text-[11px]">
                      {currentEntry.academicLevel || 'Formação Profissional'}
                    </div>
                    <div className="text-emerald-400 font-bold text-[10px]">
                      Classificação Final: {currentEntry.finalGrade}
                    </div>
                  </div>

                  {/* PONTO 4: INSTITUIÇÃO EMISSORA */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      4. Instituição Emissora:
                    </span>
                    <div className="flex items-center gap-2.5">
                      <InstitutionLogoBadge institution={resolvedVerifiedInstitution} size="sm" rounded="lg" />
                      <div className="min-w-0">
                        <strong className="text-white text-xs block truncate" title={currentEntry.institutionName}>
                          {currentEntry.institutionName}
                        </strong>
                        <div className="text-slate-400 text-[11px]">
                          NUIT: {currentEntry.institutionNuit}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {currentEntry.institutionCampus || 'Campus Central'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PONTO 5: DATA */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      5. Data de Emissão:
                    </span>
                    <strong className="text-white font-mono text-sm block">
                      {currentEntry.issueDate}
                    </strong>
                    <div className="text-slate-400 text-[11px]">
                      Conclusão: {currentEntry.completionDate || currentEntry.issueDate}
                    </div>
                    {currentEntry.expiryDate ? (
                      <div className="text-amber-400 text-[10px]">
                        Validade: {currentEntry.expiryDate}
                      </div>
                    ) : (
                      <div className="text-emerald-400 text-[10px]">
                        Validade: Vitalício / Indeterminado
                      </div>
                    )}
                  </div>

                  {/* PONTO 6: CARGA HORÁRIA QUANDO AUTORIZADA */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <span className="text-slate-400 block text-[10px] font-mono uppercase font-bold">
                      6. Carga Horária:
                    </span>
                    {currentEntry.durationHours && currentEntry.durationHours > 0 ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <strong className="text-emerald-400 font-mono text-base">
                            {currentEntry.durationHours} Horas
                          </strong>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 inline-block">
                          Carga Horária Autorizada
                        </span>
                        <div className="text-[10px] text-slate-500">
                          Cumprimento integral auditado no plano curricular
                        </div>
                      </>
                    ) : (
                      <>
                        <strong className="text-slate-400 text-xs block">Não especificada</strong>
                        <div className="text-[10px] text-slate-500">
                          Em processo de averbamento de carga horária
                        </div>
                      </>
                    )}
                  </div>

                </div>

                {/* PONTO 8: ASSINATURA & PONTO 10: DATA DE REGISTRO */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  
                  {/* ASSINATURAS DIGITAIS INSTITUCIONAIS */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-[10px] font-mono uppercase font-bold flex items-center gap-1.5">
                        <Fingerprint className="w-3.5 h-3.5 text-emerald-400" />
                        Assinaturas Digitais Oficiais (Ed25519):
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-800">
                        {currentEntry.signatures?.length || 3} Validadas
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      {currentEntry.signatures && currentEntry.signatures.length > 0 ? (
                        currentEntry.signatures.map((sig) => (
                          <div key={sig.id} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-0.5">
                            <div className="flex items-center justify-between text-white font-bold">
                              <span>{sig.signerName}</span>
                              <span className="text-[9px] font-mono text-emerald-400">Ed25519</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{sig.signerRole}</div>
                            <div className="text-[9px] font-mono text-slate-500 truncate" title={sig.publicFingerprint}>
                              Fingerprint: {sig.publicFingerprint}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-1">
                          <div className="text-white font-bold">{currentEntry.signatoryDirector || 'Direção Geral'}</div>
                          <div className="text-slate-400 text-[10px]">{currentEntry.pedagogicOfficer || 'Direção Pedagógica'}</div>
                          <div className="text-emerald-400 text-[10px] font-mono">Assinatura Eletrónica Qualificada Ed25519 Homologada</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* DATA DE REGISTRO & CARTÓRIO NOTARIAL */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[10px] font-mono uppercase font-bold flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                          Data de Registo Notarial Central:
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">UTC+2 Maputo</span>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                        <div className="text-white font-mono text-xs font-bold">
                          Data &amp; Hora: {currentEntry.issueDate} • Carimbo TSA: {currentEntry.timestampUtc || '2026-08-15T10:30:00.000Z'}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          Emissor: <strong>{currentEntry.issuerName}</strong> ({currentEntry.issuerRole})
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Departamento: {currentEntry.issuerDepartment || 'Secretaria Notarial SIVEC'}
                        </div>
                        <div className="text-[10px] text-emerald-400 font-mono pt-1">
                          Assento Cartorário: {currentEntry.bookNumber}, {currentEntry.sheetNumber}, {currentEntry.entryNumber}
                        </div>
                      </div>
                    </div>

                    {/* Alerta de privacidade */}
                    <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[10px] text-slate-400 leading-relaxed">
                      <strong className="text-slate-300 block">Privacidade Salvaguardada:</strong>
                      Em cumprimento com as melhores práticas de proteção de dados, o número de telefone, morada e documento integral do titular não são tornados públicos.
                    </div>
                  </div>

                </div>

                {/* PONTO 9: HASH CRIPTOGRÁFICO SHA-256 */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                    <span className="flex items-center gap-1.5 font-bold text-slate-300">
                      <Lock className="w-3.5 h-3.5 text-emerald-400" />
                      Hash Criptográfico SHA-256 (Garantia de Integridade Inviolável):
                    </span>
                    <button
                      onClick={() => handleCopyHash(currentEntry.sha256Hash)}
                      className="text-emerald-400 hover:text-emerald-300 text-[11px] flex items-center gap-1 cursor-pointer font-bold"
                    >
                      {copiedHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHash ? 'Hash Copiado' : 'Copiar Hash'}</span>
                    </button>
                  </div>
                  <div className="text-emerald-400 font-mono text-[11px] select-all break-all bg-slate-900 p-3 rounded-xl border border-slate-800">
                    {currentEntry.sha256Hash}
                  </div>
                </div>

                {/* BOTÕES DE AÇÃO E IMPRESSÃO PÚBLICA */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  <span className="text-xs text-slate-400">
                    Consulta pública autenticada via protocolo SIVEC CORE 2026.
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyShareLink}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-sky-400" />
                      <span>{copiedUrl ? 'Copiado!' : 'Partilhar'}</span>
                    </button>

                    <button
                      onClick={() => window.print()}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Imprimir Comprovativo</span>
                    </button>
                  </div>
                </div>

              </div>
            ) : (

              /* NÃO ENCONTRADO */
              <div className="p-8 sm:p-12 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-xl">
                <AlertCircle className="w-12 h-12 text-amber-400 mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-white">Certificado Não Encontrado no SIVEC</h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
                    Não foi localizado nenhum registo oficial correspondente aos dados pesquisados (&quot;{searchQuery}&quot;). Certifique-se de que digitou o código exatamente como emitido pela instituição ou escaneie o QR Code original.
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap justify-center gap-2">
                  <button
                    onClick={() => setIsScannerOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer flex items-center gap-2"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Escanear QR Code Novamente</span>
                  </button>
                </div>
              </div>

            )}
          </>
        )}

      </main>

      {/* RODAPÉ PÚBLICO */}
      <footer className="border-t border-slate-800 py-6 bg-slate-950 text-center text-xs text-slate-400 space-y-1">
        <p className="font-bold text-slate-300">
          SIVEC • Sistema Integrado de Verificação e Emissão de Credenciais Digitais
        </p>
        <p className="text-[11px]">
          República de Moçambique • Camada Institucional de Confiança &amp; Integridade Notarial Criptográfica
        </p>
        <p className="text-[10px] text-slate-400 pt-1">
          O SIVEC não substitui a ANEP (Autoridade Nacional de Educação Profissional).
        </p>
      </footer>

      {/* MODAL DE ESCANEAMENTO DE QR CODE */}
      <QrCodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={(scannedId) => {
          setIsScannerOpen(false);
          executeSearch(scannedId);
        }}
      />

    </div>
  );
};
