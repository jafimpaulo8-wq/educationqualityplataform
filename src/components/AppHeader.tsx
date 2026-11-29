import React from 'react';
import { 
  Menu, 
  Bell, 
  Building2, 
  User, 
  ExternalLink, 
  Plus, 
  ShieldCheck,
  Search,
  Sparkles,
  MapPin,
  LogIn,
  LogOut,
  KeyRound,
  Database,
  CloudCheck,
  Globe,
  Settings,
  DollarSign,
  Coins,
  Sun,
  Moon,
  Palette
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTranslation } from '../i18n/LanguageContext';
import { AppRoute } from '../types';
import { toCanonicalRole, ROLE_DEFINITIONS } from '../types/rbac';
import { resolveInstitutionIdentity } from '../utils/institutionIdentity';

interface AppHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenNotificationCenter: () => void;
  onOpenAuthModal?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ 
  onOpenMobileMenu, 
  onOpenNotificationCenter,
  onOpenAuthModal 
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
    openAppearanceModal,
    toggleThemeMode
  } = useApp();

  const { language, setLanguage, t } = useTranslation();
  const isLight = themeMode === 'branco';

  const canonicalActive = toCanonicalRole(activeRole);
  const isSuper = canonicalActive === 'SUPER_ADMIN';
  const identity = resolveInstitutionIdentity(activeInstitution);
  const instLabel = identity.hasInstitution ? identity.shortName : 'SIGAR PRO';
  const instCodeLabel = identity.hasInstitution ? (identity.code || identity.shortName) : 'SIGAR PRO';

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
      default:
        return identity.hasInstitution ? `${identity.officialName} • SIGAR PRO` : 'SIGAR PRO • Sistema Integrado';
    }
  };

  return (
    <header className={`sticky top-0 z-30 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between transition-colors ${
      isLight 
        ? 'bg-white/95 border-b border-slate-200 text-slate-800 shadow-xs' 
        : 'bg-[#090d16]/95 border-b border-slate-800 text-white'
    }`}>
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          aria-label="Abrir Menu de Navegação"
          className={`p-2 rounded-xl border lg:hidden cursor-pointer transition-colors ${
            isLight ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200' : 'bg-[#0d1527] border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`text-xs sm:text-sm font-semibold tracking-tight line-clamp-1 ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}>
            {getRouteBreadcrumb()}
          </span>
        </div>
      </div>

      {/* Center/Right: Filial Badge / Quick Selector & Firebase Status */}
      <div className="hidden md:flex items-center gap-3">
        {/* Firestore Status Badge */}
        <div 
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs border font-mono ${
            isFirebaseConnected 
              ? isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-400' 
              : isLight ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-amber-950/40 border-amber-800/60 text-amber-400'
          }`}
          title={isFirebaseConnected ? 'Banco Firestore sincronizado e ativo' : 'A ligar à Cloud...'}
        >
          <span className={`w-2 h-2 rounded-full ${isFirebaseConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span className="text-[10px] font-bold tracking-wider">FIRESTORE</span>
        </div>

        {currentRoute !== 'public_portal' && (
          <div className={`flex items-center gap-2 border px-2.5 py-1 rounded-xl ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0d1527] border-slate-800'
          }`}>
            <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className={`text-[11px] font-semibold ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Filial:</span>
            <select
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              aria-label="Selecionar Filial"
              className={`bg-transparent text-xs font-bold focus:outline-hidden cursor-pointer ${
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
      </div>

      {/* Right: Quick actions, notifications, auth indicator */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick action button based on context */}
        {currentRoute !== 'alunos_cadastrar' && currentRoute !== 'public_portal' && (
          <button
            onClick={() => navigate('alunos_cadastrar')}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm cursor-pointer transition-all active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Matricular Aluno</span>
          </button>
        )}

        {/* Public Portal Switcher */}
        {currentRoute !== 'public_portal' ? (
          <button
            onClick={() => navigate('public_portal')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
              isLight
                ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Portal Público</span>
          </button>
        ) : (
          <button
            onClick={() => {
              if (onOpenAuthModal) {
                onOpenAuthModal();
              } else {
                navigate('centro_dashboard');
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer transition-all"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Aceder Gestão</span>
          </button>
        )}

        {/* MOZCOIN Quick Balance Badge */}
        <button
          onClick={() => navigate('mozcoin_wallet')}
          title="Ver Carteira MOZCOIN"
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all cursor-pointer ${
            isLight
              ? 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
              : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
          }`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-500" />
          <span>{(activeInstitutionWallet?.balance ?? activeUserWallet?.balance ?? 0).toLocaleString()}</span>
          <span className="text-[10px] font-sans font-normal opacity-75">MOZ</span>
        </button>

        {/* MOZTECHWAVE ID Quick Button */}
        <button
          onClick={() => navigate('moztechwave_id')}
          title="Central MOZTECHWAVE ID"
          className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
            isLight
              ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
          }`}
        >
          <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>Perfil</span>
        </button>

        {/* Multi-Language Selector (PT / EN) */}
        <div className={`flex items-center rounded-xl border p-0.5 ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
        }`}>
          <button
            type="button"
            onClick={() => setLanguage('pt')}
            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              language === 'pt'
                ? 'bg-blue-700 text-white shadow-xs'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
            }`}
            title="Mudar idioma para Português (Padrão)"
          >
            <span className="hidden sm:inline">PT</span>
            <span className="sm:hidden">PT</span>
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              language === 'en'
                ? 'bg-blue-700 text-white shadow-xs'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
            }`}
            title="Switch language to English"
          >
            <span>EN</span>
          </button>
        </div>

        {/* Institution Settings Shortcut - Diretor, Admin e Secretaria (portal/inscrições) */}
        {(isSuper || canonicalActive === 'DIRETOR' || canonicalActive === 'ADMIN_INSTITUICAO' || canonicalActive === 'SECRETARIA') && (
          <button
            onClick={() => navigate('configuracoes_instituicao')}
            aria-label={t('institution.title', 'Configurações da Instituição')}
            className={`p-2 rounded-xl border cursor-pointer transition-all ${
              currentRoute === 'configuracoes_instituicao'
                ? 'bg-blue-700 text-white border-blue-700'
                : isLight
                  ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={t('institution.title', 'Configurações da Instituição & Portal de Inscrições')}
          >
            <Settings className={`w-4 h-4 ${currentRoute === 'configuracoes_instituicao' ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
          </button>
        )}

        {/* Financial Settings Shortcut - restricted to Diretor, Admin, and Financeiro */}
        {(isSuper || canonicalActive === 'DIRETOR' || canonicalActive === 'ADMIN_INSTITUICAO' || canonicalActive === 'FINANCEIRO') && (
          <button
            onClick={() => navigate('configuracoes_financeiras')}
            aria-label={t('finance.title', 'Configurações Financeiras')}
            className={`p-2 rounded-xl border cursor-pointer transition-all ${
              currentRoute === 'configuracoes_financeiras'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : isLight
                  ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={t('finance.title', 'Configurações Financeiras')}
          >
            <DollarSign className={`w-4 h-4 ${currentRoute === 'configuracoes_financeiras' ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />
          </button>
        )}

        {/* Interruptor Rápido Claro / Escuro suave / Escuro no Cabeçalho */}
        <div className={`hidden sm:flex items-center p-0.5 rounded-xl border ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
        }`} title="Interruptor Rápido de Tema (Claro / Escuro suave / Escuro)">
          <button
            type="button"
            onClick={() => setThemePreset('claro')}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              themePreset === 'claro'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Tema Claro Institucional"
          >
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden md:inline">Claro</span>
          </button>

          <button
            type="button"
            onClick={() => setThemePreset('escuro-suave')}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              themePreset === 'escuro-suave'
                ? 'bg-slate-800 text-sky-300 shadow-xs font-bold'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Tema Escuro Suave"
          >
            <Moon className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Suave</span>
          </button>

          <button
            type="button"
            onClick={() => setThemePreset('escuro')}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
              themePreset === 'escuro'
                ? 'bg-slate-950 text-blue-300 shadow-xs font-bold border border-slate-700'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Tema Escuro"
          >
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">Escuro</span>
          </button>
        </div>

        {/* Mobile Quick Switcher Toggle */}
        <button
          type="button"
          onClick={toggleThemeMode}
          aria-label="Alternar Tema"
          className={`sm:hidden p-2 rounded-xl border cursor-pointer transition-all flex items-center justify-center ${
            isLight
              ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
          }`}
          title={`Tema Atual: ${themePreset}. Clique para alternar.`}
        >
          {isLight ? <Sun className="w-4 h-4 text-amber-600" /> : <Moon className="w-4 h-4 text-sky-400" />}
        </button>

        {/* Botão de Acesso a Perfil > Aparência */}
        <button
          type="button"
          onClick={openAppearanceModal}
          aria-label="Personalizar Aparência"
          className={`p-2 rounded-xl border cursor-pointer transition-all flex items-center justify-center ${
            themePreset === 'personalizado'
              ? 'bg-blue-700 border-blue-700 text-white'
              : isLight
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
          }`}
          title="Personalizar Aparência e Cores"
        >
          <Palette className={`w-4 h-4 ${themePreset === 'personalizado' ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
        </button>

        {/* Notification Bell */}
        <button
          onClick={onOpenNotificationCenter}
          aria-label="Notificações"
          className={`relative p-2 rounded-xl border cursor-pointer transition-all ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
          }`}
          title="Central de Notificações"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white font-bold text-[10px] flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Authentication & Access Button - only shown when not authenticated */}
        {!firebaseUser && (
          <button
            onClick={() => {
              if (onOpenAuthModal) {
                onOpenAuthModal();
              } else {
                loginWithGoogle();
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer transition-all"
            title="Autenticação Segura SIGAR"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Entrar</span>
          </button>
        )}

        {/* Google Authentication / User Badge */}
        {firebaseUser ? (
          <div className={`flex items-center gap-2 pl-2 border-l ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
            {firebaseUser.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt="User"
                className="w-8 h-8 rounded-xl object-cover border border-slate-300 dark:border-slate-700"
              />
            ) : (
              <div className={`w-8 h-8 rounded-xl border flex items-center justify-center font-bold text-xs ${
                isLight ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-blue-950/60 border-blue-600/40 text-blue-400'
              }`}>
                <User className="w-4 h-4" />
              </div>
            )}
            <div className="hidden lg:block text-left text-[11px] leading-tight max-w-[130px]">
              <span className={`font-bold block truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {firebaseUser.displayName || firebaseUser.email?.split('@')[0]}
              </span>
              <button
                onClick={() => navigate('rbac_matrix')}
                title="Ver Matriz de Permissões RBAC"
                className={`font-mono text-[10px] font-semibold block uppercase hover:underline cursor-pointer ${
                  isLight ? 'text-blue-700' : 'text-amber-400'
                }`}
              >
                {toCanonicalRole(activeRole)}
              </button>
            </div>
            <button
              onClick={logout}
              title="Encerrar Sessão"
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-rose-50 border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700'
                  : 'bg-slate-900 hover:bg-rose-950/40 border-slate-800 hover:border-rose-800/40 text-slate-400 hover:text-rose-300'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={loginWithGoogle}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
              isLight
                ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
            }`}
            title="Conectar com conta Google"
          >
            <LogIn className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Google</span>
          </button>
        )}
      </div>
    </header>
  );
};

