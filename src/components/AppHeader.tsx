import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Bell,
  User,
  ExternalLink,
  Plus,
  ShieldCheck,
  MapPin,
  LogIn,
  LogOut,
  KeyRound,
  Globe,
  Settings,
  DollarSign,
  Coins,
  Sun,
  Moon,
  Palette,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n/LanguageContext';
import { toCanonicalRole } from '../types/rbac';
import { resolveInstitutionIdentity } from '../utils/institutionIdentity';
import { InstitutionLogoBadge } from './common/InstitutionLogoBadge';

interface AppHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenNotificationCenter: () => void;
  onOpenAuthModal?: () => void;
  desktopSidebarCollapsed?: boolean;
  onToggleDesktopSidebar?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  onOpenMobileMenu,
  onOpenNotificationCenter,
  onOpenAuthModal,
  desktopSidebarCollapsed = false,
  onToggleDesktopSidebar
}) => {
  const {
    currentRoute,
    navigate,
    activeInstitution,
    unreadCount,
    activeRole,
    activeBranchId,
    setActiveBranchId,
    firebaseUser,
    isFirebaseConnected,
    loginWithGoogle,
    logout,
    activeInstitutionWallet,
    activeUserWallet,
    themeMode,
    themePreset,
    setThemePreset,
    openAppearanceModal
  } = useApp();

  const { language, setLanguage, t } = useTranslation();
  const isLight = themeMode === 'branco';

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileMenuOpen]);

  const canonicalActive = toCanonicalRole(activeRole);
  const isSuper = canonicalActive === 'SUPER_ADMIN';
  const identity = resolveInstitutionIdentity(activeInstitution);
  const instCodeLabel = identity.hasInstitution ? (identity.code || identity.shortName) : 'SIGAR PRO';
  const walletBalance = activeInstitutionWallet?.balance ?? activeUserWallet?.balance ?? 0;

  const getRouteBreadcrumb = () => {
    switch (currentRoute) {
      case 'public_portal':
        return 'Portal Público • Inscrições & Consulta';
      case 'admin_dashboard':
      case 'moztechwave_core':
        return 'SIGAR PRO • Administração Central';
      case 'admin_cadastrar':
        return 'SIGAR PRO • Cadastrar Nova Instituição';
      case 'admin_instituicoes':
        return 'SIGAR PRO • Diretório de Instituições';
      case 'centro_dashboard':
        return identity.hasInstitution ? `${identity.officialName} • Dashboard` : 'SIGAR PRO • Dashboard';
      case 'alunos_list':
        return `${instCodeLabel} • Gestão Completa de Alunos`;
      case 'alunos_cadastrar':
        return `${instCodeLabel} • Nova Matrícula de Aluno`;
      case 'alunos_perfil':
        return `${instCodeLabel} • Dossiê / Perfil Acadêmico`;
      case 'avaliacoes':
      case 'pautas':
        return `${instCodeLabel} • Pautas & Avaliações`;
      case 'contratos':
      case 'contratos_editor':
        return `${instCodeLabel} • Editor de Contratos & Termos`;
      case 'studio':
      case 'studio_editor':
        return `${instCodeLabel} • Document Studio & Assinaturas`;
      case 'sivec_verify':
      case 'sivec_connect':
      case 'sivec_pass':
        return 'SIGAR PRO • Verificação SIVEC';
      case 'automacoes':
        return `${instCodeLabel} • Automação & WhatsApp`;
      case 'candidatos_gestao':
        return `${instCodeLabel} • Gestão de Candidatos & Inscrições`;
      case 'inscricao_publica':
        return identity.hasInstitution ? `${identity.officialName} • Portal de Inscrições` : 'SIGAR PRO • Portal de Inscrições';
      case 'vagas_publicas':
        return 'SIGAR PRO • Portal de Vagas & Recrutamento';
      case 'cursos_gestao':
        return `${instCodeLabel} • Gestão de Cursos`;
      case 'vagas_gestao':
        return `${instCodeLabel} • Vagas & Recrutamento`;
      case 'inscricao_privada':
        return `${instCodeLabel} • Inscrição Privada & Links`;
      case 'turmas_gestao':
        return `${instCodeLabel} • Turmas & Horários`;
      case 'professores_gestao':
        return `${instCodeLabel} • Corpo Docente`;
      case 'pagamentos':
      case 'financial_manager':
      case 'caixa_escolar':
      case 'financeiro_modulo29':
        return `${instCodeLabel} • Finanças & Pagamentos`;
      case 'portal_aluno':
        return `${instCodeLabel} • Portal do Estudante`;
      case 'portal_professor':
        return `${instCodeLabel} • Portal do Professor`;
      case 'experiencia_secretaria':
        return `${instCodeLabel} • Portal da Secretaria`;
      case 'experiencia_financeiro':
        return `${instCodeLabel} • Portal Financeiro`;
      case 'experiencia_porteiro':
        return `${instCodeLabel} • Portal do Porteiro`;
      case 'configuracoes_instituicao':
      case 'configuracoes_financeiras':
        return `${instCodeLabel} • Definições Institucionais`;
      default:
        return identity.hasInstitution ? `${identity.officialName} • SIGAR PRO` : 'SIGAR PRO • Sistema Integrado';
    }
  };

  const canAccessInstitutionSettings =
    isSuper ||
    canonicalActive === 'DIRETOR' ||
    canonicalActive === 'ADMIN_INSTITUICAO' ||
    canonicalActive === 'SECRETARIA';

  const canAccessFinancialSettings =
    isSuper ||
    canonicalActive === 'DIRETOR' ||
    canonicalActive === 'ADMIN_INSTITUICAO' ||
    canonicalActive === 'FINANCEIRO';

  const handleNavigateAndClose = (route: Parameters<typeof navigate>[0]) => {
    setIsProfileMenuOpen(false);
    navigate(route);
  };

  return (
    <header
      className={`sticky top-0 z-30 backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 transition-colors ${
        isLight
          ? 'bg-white/95 border-b border-slate-200 text-slate-800 shadow-xs'
          : 'bg-[#090d16]/95 border-b border-slate-800 text-white'
      }`}
    >
      {/* Left: Drawer Toggle (<1280px) + Desktop Collapse Toggle (>=1280px) + Institutional Identity Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir Menu de Navegação"
          className={`p-2 rounded-xl border xl:hidden shrink-0 cursor-pointer transition-colors ${
            isLight
              ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              : 'bg-[#0d1527] border-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <Menu className="w-5 h-5" />
        </button>

        {onToggleDesktopSidebar && (
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            aria-label={desktopSidebarCollapsed ? 'Expandir Barra Lateral' : 'Recolher Barra Lateral'}
            title={desktopSidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            className={`hidden xl:inline-flex p-2 rounded-xl border shrink-0 cursor-pointer transition-colors ${
              isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                : 'bg-[#0d1527] border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {desktopSidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0 flex-1">
          {identity.hasInstitution ? (
            <InstitutionLogoBadge institution={activeInstitution} size="xs" rounded="lg" className="shrink-0" />
          ) : (
            <img src="/sigar-logo.svg" alt="SIGAR PRO" className="w-7 h-7 rounded-lg shrink-0" />
          )}
          <span
            className={`text-xs sm:text-sm font-semibold tracking-tight truncate block ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
            title={getRouteBreadcrumb()}
          >
            {getRouteBreadcrumb()}
          </span>
        </div>
      </div>

      {/* Right: Essential Controls Only (Filial Selector, Notifications, Profile Dropdown) */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Institution / Filial Selector (visible sm+; also inside profile menu on narrow mobile) */}
        {currentRoute !== 'public_portal' && (
          <div
            className={`hidden sm:flex items-center gap-1.5 border px-2.5 py-1.5 rounded-xl max-w-[230px] ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1527] border-slate-800'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className={`text-[11px] font-semibold hidden md:inline shrink-0 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Filial:
            </span>
            <select
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              aria-label="Selecionar Filial"
              className={`bg-transparent text-xs font-bold focus:outline-hidden cursor-pointer truncate max-w-[160px] ${
                isLight ? 'text-slate-800' : 'text-amber-400'
              }`}
            >
              <option value="todas" className={isLight ? 'bg-white text-slate-900' : 'bg-[#090d16] text-white'}>
                Todas ({activeInstitution.branches?.length || 0})
              </option>
              {activeInstitution.branches?.map((b) => (
                <option key={b.id} value={b.id} className={isLight ? 'bg-white text-slate-900' : 'bg-[#090d16] text-white'}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Notifications Bell */}
        <button
          type="button"
          onClick={onOpenNotificationCenter}
          aria-label="Notificações"
          className={`relative p-2 rounded-xl border cursor-pointer transition-all shrink-0 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
          }`}
          title="Central de Notificações"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white font-bold text-[10px] flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* User Profile Dropdown Menu (Houses secondary controls cleanly) */}
        <div className="relative" ref={profileMenuRef}>
          <button
            type="button"
            onClick={() => setIsProfileMenuOpen((prev) => !prev)}
            aria-expanded={isProfileMenuOpen}
            aria-haspopup="menu"
            aria-label="Menu do Perfil e Configurações"
            className={`flex items-center gap-2 pl-1.5 pr-2 sm:pr-2.5 py-1 rounded-xl border cursor-pointer transition-all ${
              isProfileMenuOpen
                ? isLight
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-slate-800 border-blue-500/50 text-white'
                : isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
            }`}
          >
            {firebaseUser?.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt="Perfil"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center font-bold text-xs shrink-0 ${
                  isLight ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-blue-950/60 border-blue-600/40 text-blue-400'
                }`}
              >
                <User className="w-4 h-4" />
              </div>
            )}

            <div className="hidden md:block text-left text-[11px] leading-tight max-w-[130px]">
              <span className={`font-bold block truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {firebaseUser
                  ? firebaseUser.displayName || firebaseUser.email?.split('@')[0]
                  : 'Acesso / Perfil'}
              </span>
              <span className={`font-mono text-[10px] font-semibold block uppercase truncate ${isLight ? 'text-blue-700' : 'text-amber-400'}`}>
                {canonicalActive}
              </span>
            </div>

            <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isProfileMenuOpen && (
            <div
              role="menu"
              className={`absolute right-0 top-full mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border shadow-2xl z-50 overflow-hidden ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-800'
                  : 'bg-[#0b1120] border-slate-800 text-slate-100'
              }`}
            >
              {/* Identity Header inside Dropdown */}
              <div className={`px-4 py-3 border-b ${isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#0d1527] border-slate-800'}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      {firebaseUser
                        ? firebaseUser.displayName || firebaseUser.email?.split('@')[0]
                        : 'Sessão de Visitante / Demo'}
                    </p>
                    {firebaseUser?.email && (
                      <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        {firebaseUser.email}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                      isFirebaseConnected
                        ? isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : isLight
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                    title={isFirebaseConnected ? 'Banco Firestore sincronizado' : 'A sincronizar'}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isFirebaseConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    {isFirebaseConnected ? 'Cloud' : 'Sync'}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md ${
                    isLight ? 'bg-blue-100 text-blue-800' : 'bg-blue-500/15 text-blue-300'
                  }`}>
                    {canonicalActive}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleNavigateAndClose('rbac_matrix')}
                    className={`text-[11px] font-semibold flex items-center gap-1 hover:underline cursor-pointer ${
                      isLight ? 'text-blue-700' : 'text-amber-400'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    Matriz RBAC
                  </button>
                </div>
              </div>

              {/* Mobile Filial Selector */}
              {currentRoute !== 'public_portal' && (
                <div className={`sm:hidden px-4 py-2.5 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
                  <label className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Filial Activa
                  </label>
                  <select
                    value={activeBranchId}
                    onChange={(e) => setActiveBranchId(e.target.value)}
                    aria-label="Selecionar Filial Mobile"
                    className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-700 text-amber-400'
                    }`}
                  >
                    <option value="todas">Todas ({activeInstitution.branches?.length || 0})</option>
                    {activeInstitution.branches?.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Quick Actions & Shortcuts */}
              <div className="p-2 space-y-1">
                {currentRoute !== 'alunos_cadastrar' && currentRoute !== 'public_portal' && (
                  <button
                    type="button"
                    onClick={() => handleNavigateAndClose('alunos_cadastrar')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-blue-50 text-blue-700' : 'hover:bg-blue-500/10 text-blue-300'
                    }`}
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>Matricular Aluno</span>
                  </button>
                )}

                {currentRoute !== 'public_portal' ? (
                  <button
                    type="button"
                    onClick={() => handleNavigateAndClose('public_portal')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <ExternalLink className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>Abrir Portal Público</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      if (onOpenAuthModal) {
                        onOpenAuthModal();
                      } else {
                        navigate('centro_dashboard');
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-blue-50 text-blue-700' : 'hover:bg-blue-500/10 text-blue-300'
                    }`}
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>Aceder Gestão</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleNavigateAndClose('moztechwave_id')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <User className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>Perfil MOZTECHWAVE ID</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigateAndClose('mozcoin_wallet')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    isLight ? 'hover:bg-amber-50 text-slate-700' : 'hover:bg-amber-500/10 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Carteira MOZCOIN</span>
                  </span>
                  <span className="font-mono font-bold text-amber-500">{walletBalance.toLocaleString()} MOZ</span>
                </button>

                {canAccessInstitutionSettings && (
                  <button
                    type="button"
                    onClick={() => handleNavigateAndClose('configuracoes_instituicao')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <Settings className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>{t('institution.title', 'Configurações da Instituição')}</span>
                  </button>
                )}

                {canAccessFinancialSettings && (
                  <button
                    type="button"
                    onClick={() => handleNavigateAndClose('configuracoes_financeiras')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <DollarSign className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{t('finance.title', 'Configurações Financeiras')}</span>
                  </button>
                )}
              </div>

              {/* Language & Theme Controls */}
              <div className={`px-3 py-2.5 border-t space-y-2.5 ${isLight ? 'border-slate-200 bg-slate-50/50' : 'border-slate-800 bg-slate-950/40'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    <Globe className="w-3.5 h-3.5" />
                    Idioma
                  </span>
                  <div className={`flex items-center rounded-lg border p-0.5 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                    <button
                      type="button"
                      onClick={() => setLanguage('pt')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                        language === 'pt' ? 'bg-blue-700 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      PT
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                        language === 'en' ? 'bg-blue-700 text-white' : isLight ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className={`text-[11px] font-semibold block ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    Tema da Interface
                  </span>
                  <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                    <button
                      type="button"
                      onClick={() => setThemePreset('claro')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                        themePreset === 'claro'
                          ? 'bg-blue-600 text-white font-bold'
                          : isLight
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Sun className="w-3 h-3" />
                      <span>Claro</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemePreset('escuro-suave')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                        themePreset === 'escuro-suave'
                          ? 'bg-slate-800 text-sky-300 font-bold'
                          : isLight
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Moon className="w-3 h-3 text-sky-400" />
                      <span>Suave</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemePreset('escuro')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                        themePreset === 'escuro'
                          ? 'bg-slate-950 text-blue-300 font-bold border border-slate-700'
                          : isLight
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Moon className="w-3 h-3 text-indigo-400" />
                      <span>Escuro</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      openAppearanceModal();
                    }}
                    className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                      themePreset === 'personalizado'
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5 text-blue-500" />
                    <span>Personalizar Aparência e Cores</span>
                  </button>
                </div>
              </div>

              {/* Auth Actions */}
              <div className={`p-2 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
                {firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      logout();
                    }}
                    className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      isLight
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                        : 'bg-rose-950/40 hover:bg-rose-950/70 text-rose-300 border border-rose-800/40'
                    }`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Terminar Sessão</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        if (onOpenAuthModal) {
                          onOpenAuthModal();
                        } else {
                          loginWithGoogle();
                        }
                      }}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Entrar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        loginWithGoogle();
                      }}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                        isLight
                          ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5 text-blue-500" />
                      <span>Google</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
