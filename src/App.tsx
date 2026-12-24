/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { AppHeader } from './components/AppHeader';
import { NotificationCenter } from './components/NotificationCenter';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';

import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { DocumentIdentitySync } from './components/common/DocumentIdentitySync';
import { canAccessWorkspaceRoute } from './modules/workspaceManifest';
import { toCanonicalRole } from './types/rbac';

// Public Portal Views
import { HeroGallery } from './components/HeroGallery';
import { CertificateShowcase } from './components/CertificateShowcase';
import { CourseCatalog } from './components/CourseCatalog';
import { RegistrationWizard } from './components/RegistrationWizard';
import { PaymentIntegrationsView } from './components/PaymentIntegrationsView';
import { DigitalGatePass } from './components/DigitalGatePass';
import { ApplicationTracker } from './components/ApplicationTracker';

// Back-Office Views
import { MoztechwaveCoreView } from './views/admin/MoztechwaveCoreView';
import { SuperAdminDashboard } from './views/admin/SuperAdminDashboard';
import { InstitutionRegistrationWizard } from './views/admin/InstitutionRegistrationWizard';
import { CenterDashboard } from './views/center/CenterDashboard';
import { StudentsListView } from './views/students/StudentsListView';
import { StudentRegistrationForm } from './views/students/StudentRegistrationForm';
import { StudentProfileView } from './views/students/StudentProfileView';
import { StudentCardGeneratorView } from './views/students/StudentCardGeneratorView';
import { AssessmentsAndGradesView } from './views/academic/AssessmentsAndGradesView';
import { PautasManagerView } from './views/academic/PautasManagerView';
import { BoletimView } from './views/academic/BoletimView';
import { InternshipsView } from './views/internships/InternshipsView';
import { ContractsManagerView } from './views/contracts/ContractsManagerView';
import { DocumentStudioView } from './views/studio/DocumentStudioView';
import { SivecVerificationView } from './views/sivec/SivecVerificationView';
import { AutomationCenterView } from './views/communication/AutomationCenterView';
import { FinancialManagerView } from './views/finance/FinancialManagerView';
import { CashRegisterView } from './views/finance/CashRegisterView';
import { FinanceModuleView } from './views/finance/FinanceModuleView';
import { PaymentPortalView } from './views/finance/PaymentPortalView';
import { IndependentPaymentPortalView } from './views/finance/IndependentPaymentPortalView';
import { FinancialReportsView } from './views/finance/FinancialReportsView';
import { GateControlView } from './views/access/GateControlView';
import { StudentQRCodeView } from './views/access/StudentQRCodeView';
import { GateEntryControlPanel } from './views/access/GateEntryControlPanel';
import { ClassManagerView } from './views/classes/ClassManagerView';
import { ScheduleView } from './views/schedules/ScheduleView';
import { TeacherDiaryView } from './views/classes/TeacherDiaryView';
import { LessonsAndAttendanceView } from './views/academic/LessonsAndAttendanceView';
import { StudentPortalView } from './views/student_portal/StudentPortalView';
import { MoztechwaveAIView } from './views/ai/MoztechwaveAIView';
import { WhatsAppCenterView } from './views/communication/WhatsAppCenterView';
import { RBACMatrixView } from './views/admin/RBACMatrixView';
import { CandidatesManagementView } from './views/secretariat/CandidatesManagementView';
import { PrivateRegistrationView } from './views/secretariat/PrivateRegistrationView';
import { PublicRegistrationView } from './views/public/PublicRegistrationView';
import { PublicJobsView } from './views/public/PublicJobsView';
import { RecruitmentManagerView } from './views/recruitment/RecruitmentManagerView';
import { AtivarContaView } from './views/auth/AtivarContaView';
import { PublicSivecVerifyPage } from './views/sivec/PublicSivecVerifyPage';
import { CoursesManagementView } from './views/courses/CoursesManagementView';
import { TeachersManagementView } from './views/teachers/TeachersManagementView';
import { TeacherPortalView } from './views/teachers/TeacherPortalView';
import { TasksCenterView } from './views/tasks/TasksCenterView';
import { GeneralCalendarView } from './views/calendar/GeneralCalendarView';
import { AnnouncementsManagerView } from './views/communication/AnnouncementsManagerView';
import { AcademicReportsView } from './views/academic/AcademicReportsView';
import { AdministrativeReportsView } from './views/admin/AdministrativeReportsView';
import { StorageExplorerView } from './views/admin/StorageExplorerView';
import { BackupRecoveryView } from './views/admin/BackupRecoveryView';
import { InstitutionSettingsView } from './views/admin/InstitutionSettingsView';
import { FinancialSettingsView } from './views/finance/FinancialSettingsView';
import { PlanManagementView } from './views/admin/PlanManagementView';
import { FutureIntegrationsView } from './views/integrations/FutureIntegrationsView';
import { FundamentalPrinciplesView } from './views/admin/FundamentalPrinciplesView';
import { FolderStructureView } from './views/admin/FolderStructureView';
import { SuperiorityIntegrationView } from './views/integrations/SuperiorityIntegrationView';
import { GraduationWorkflowView } from './views/academic/GraduationWorkflowView';
import { PaymentWorkflowView } from './views/finance/PaymentWorkflowView';
import { SivecWorkflowView } from './views/sivec/SivecWorkflowView';
import { SuperAdminExperienceView } from './views/admin/SuperAdminExperienceView';
import { DirectorExperienceView } from './views/director/DirectorExperienceView';
import { SecretariatExperienceView } from './views/secretariat/SecretariatExperienceView';
import { FinanceExperienceView } from './views/finance/FinanceExperienceView';
import { TeacherExperienceView } from './views/teachers/TeacherExperienceView';
import { PorteiroExperienceView } from './views/porteiro/PorteiroExperienceView';
import { EmpresaExperienceView } from './views/empresa/EmpresaExperienceView';
import { MozcoinWalletView } from './views/mozcoin/MozcoinWalletView';
import { MozcoinBuyView } from './views/mozcoin/MozcoinBuyView';
import { MozcoinAdminApprovalView } from './views/mozcoin/MozcoinAdminApprovalView';
import { MoztechwaveIdPortalView } from './views/auth/MoztechwaveIdPortalView';
import { SigarAuthModal } from './components/common/SigarAuthModal';
import { AppearanceModal } from './components/theme/AppearanceModal';
import { LanguageProvider } from './i18n/LanguageContext';
import { PublicPortalLanding } from './components/public/PublicPortalLanding';
import { SigarOnboardingTour } from './components/onboarding/SigarOnboardingTour';
import { InstitutionOnboardingQuestionnaire } from './components/onboarding/InstitutionOnboardingQuestionnaire';
import { CertificateIssueTabView } from './views/academic/CertificateIssueTabView';
import { AccessDeniedView } from './components/security/AccessDeniedView';
import { isRouteAllowed, getDefaultRouteForRole } from './security/routeSecurity';
import { isPublicJobsPath, isPublicRegistrationPath } from './services/publicInstitutionService';
import { Loader2, Sparkles, Lock, ArrowLeft, LogOut } from 'lucide-react';

import { 
  RegistrationApplication, 
  PaymentTransaction,
  LiveNotification
} from './types';

const MainAppContent: React.FC = () => {
  const { 
    currentRoute, 
    navigate, 
    notifications, 
    markAllNotificationsAsRead, 
    clearNotifications,
    addNotification,
    authLoadingPhase,
    onboardingCompleted,
    completeOnboarding,
    firebaseUser,
    activeRole,
    setActiveRole,
    hasSigarProfile,
    activeInstitution,
    setActiveInstitution,
    logout,
    refreshAuthSession,
    themeMode
  } = useApp();

  const [activeToast, setActiveToast] = useState<LiveNotification | null>(null);
  const dismissToast = () => setActiveToast(null);
  const clearAllNotifications = () => clearNotifications();
  const triggerSimulatedNotification = () => {
    addNotification({
      title: 'Notificação do Sistema',
      message: 'Atualização do SIGAR processada com sucesso.',
      type: 'system'
    });
  };

  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('sigar_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const handleToggleDesktopSidebar = () => {
    setDesktopSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('sigar_sidebar_collapsed', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'google' | 'credentials'>('google');
  const [authModalHelp, setAuthModalHelp] = useState(false);

  const handleOpenAuth = (mode: 'google' | 'credentials' = 'google') => {
    setAuthModalHelp(false);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleOpenHelp = () => {
    setAuthModalHelp(true);
    setAuthModalOpen(true);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Progressive Auth Loading Screen (PARTE 4)
  if (authLoadingPhase !== 'idle') {
    const loadingMessage = {
      verificando_sessao: 'Verificando sessão...',
      carregando_perfil: 'Carregando perfil...',
      carregando_instituicao: 'Carregando instituição...',
      carregando_dados: 'Carregando dados...'
    }[authLoadingPhase] || 'Carregando dados...';

    return (
      <div className={`min-h-screen flex flex-col items-center justify-center p-6 text-center select-none ${
        themeMode === 'branco' ? 'bg-[#F7F8FA] text-slate-900' : 'bg-[#0B1120] text-slate-100'
      }`}>
        <div className="mb-5">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${
            themeMode === 'branco'
              ? 'bg-white border-slate-200 shadow-xs'
              : 'bg-slate-900 border-slate-800'
          }`}>
            <Loader2 className={`w-7 h-7 animate-spin ${themeMode === 'branco' ? 'text-blue-700' : 'text-blue-400'}`} />
          </div>
        </div>

        <h2 className={`text-lg font-bold tracking-tight ${themeMode === 'branco' ? 'text-slate-900' : 'text-white'}`}>
          {loadingMessage}
        </h2>
        <p className={`text-xs mt-1.5 ${themeMode === 'branco' ? 'text-slate-500' : 'text-slate-400'}`}>
          SIGAR PRO · Autenticação Institucional
        </p>

        <div className={`w-48 h-1 rounded-full mt-5 overflow-hidden ${
          themeMode === 'branco' ? 'bg-slate-200' : 'bg-slate-800'
        }`}>
          <div className="bg-blue-700 h-full w-2/3 rounded-full" />
        </div>
      </div>
    );
  }

  // If browsing the dedicated public verification page (/verify/{id})
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const isVerifyUrl = pathname.startsWith('/verify');
  const verifyIdFromUrl = isVerifyUrl ? decodeURIComponent(pathname.replace(/^\/verify\/?/, '').trim()) : undefined;

  if (isVerifyUrl || currentRoute === 'public_verify' || (currentRoute as string) === 'sivec_verify_public') {
    return (
      <PublicSivecVerifyPage
        initialId={verifyIdFromUrl || undefined}
        onNavigateHome={() => {
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/verify')) {
            window.history.pushState(null, '', '/');
          }
          navigate('public_portal');
        }}
      />
    );
  }

  // Dedicated Account Activation Page (/ativar-conta?token=... or /ativar-conta/:token or #ativar-conta)
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const isActivateUrl = pathname.startsWith('/ativar-conta') || hash.includes('ativar-conta');
  if (isActivateUrl || currentRoute === 'ativar_conta') {
    return (
      <AtivarContaView 
        onActivated={(activatedRole) => {
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ativar-conta')) {
            window.history.pushState(null, '', '/');
          }
          navigate(activatedRole ? getDefaultRouteForRole(activatedRole) : 'centro_dashboard');
        }} 
      />
    );
  }

  // Emissão Oficial de Certificado em Novo Separador (/emitir-certificado?studentId=...&inst=...)
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isCertificateTabUrl =
    pathname.startsWith('/emitir-certificado') ||
    hash.includes('emitir-certificado') ||
    searchParams?.get('route') === 'emitir_certificado' ||
    currentRoute === 'emitir_certificado';

  const CERTIFICATE_ISSUER_ROLES = new Set([
    'SUPER_ADMIN', 'superadmin', 'Super Admin',
    'ADMIN_INSTITUICAO', 'admin_instituicao', 'Admin Instituição',
    'ADMIN', 'admin', 'Administrador',
    'DIRETOR', 'DIRECTOR', 'Diretor', 'Director', 'diretor', 'director',
    'DIRETOR_GERAL', 'DIRECTOR_GERAL', 'Diretor Geral', 'Director Geral',
    'CEO', 'ceo',
    'SECRETARIA', 'secretaria', 'Secretaria', 'Secretária',
    'SECRETARIA_ACADEMICA', 'secretaria_academica', 'Secretaria Académica', 'Secretária Académica'
  ]);

  const canAccessCertificateIssuer = Boolean(
    firebaseUser &&
    activeRole &&
    CERTIFICATE_ISSUER_ROLES.has(activeRole)
  );

  if (isCertificateTabUrl) {
    if (!canAccessCertificateIssuer) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
            <h2 className="text-xl font-black text-white">Acesso Não Autorizado</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              A emissão oficial de certificados é restrita à Secretaria Académica e Direção autenticadas. Formandos, encarregados e utilizadores anónimos não têm permissão para aceder a este módulo.
            </p>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.history.pushState(null, '', '/');
                navigate('portal_aluno');
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              Voltar
            </button>
          </div>
        </div>
      );
    }
    return <CertificateIssueTabView />;
  }

  // Portal Público de Vagas de Emprego (/vagas, /empregos, /i/:slug/vagas) — verificado ANTES de inscricao_publica
  const isPublicJobs =
    isPublicJobsPath(pathname, hash) ||
    currentRoute === 'vagas_publicas';

  if (isPublicJobs) {
    return <PublicJobsView />;
  }

  // If browsing the dedicated Online Registration Public Page (/i/:slug, #i/:slug, /instituicoes/:slug/inscricoes or #instituicoes/:slug/inscricoes)
  const isInstitutionInscricoes =
    isPublicRegistrationPath(pathname, hash) ||
    currentRoute === 'inscricao_publica';

  if (isInstitutionInscricoes) {
    return <PublicRegistrationView />;
  }

  // Independent Multi-Institutional Payments Portal (/instituicoes/:slug/pagamentos or #instituicoes/:slug/pagamentos)
  const isInstitutionPagamentos =
    ((pathname.includes('/instituicao') || pathname.includes('/instituicoes') || hash.includes('instituicao') || hash.includes('instituicoes')) &&
      (pathname.includes('/pagamentos') || hash.includes('/pagamentos') || pathname.includes('/pagamento') || hash.includes('/pagamento'))) ||
    currentRoute === 'portal_pagamentos';

  if (isInstitutionPagamentos) {
    return <IndependentPaymentPortalView />;
  }

  // If the user is browsing the Public Portal (PARTE 3 - ZERO DADOS PRIVADOS)
  if (currentRoute === 'public_portal') {
    return (
      <div className={`min-h-screen flex flex-col font-sans selection:bg-blue-700 selection:text-white ${
        themeMode === 'branco' ? 'bg-[#F7F8FA] text-slate-900' : 'bg-[#0B1120] text-slate-100'
      }`}>
        {/* Public Top Navbar strictly conforming to PARTE 3 */}
        <Navbar
          onNavigateToPlatform={(mode) => handleOpenAuth((mode as any) || 'google')}
          onOpenPublicVerify={() => navigate('public_verify')}
          onOpenOnlineRegistration={() => navigate('inscricao_publica')}
          onOpenJobsPortal={() => navigate('vagas_publicas')}
          onOpenRegisterInstitution={() => handleOpenAuth('new_inst' as any)}
          onOpenHelp={handleOpenHelp}
        />

        {/* Public Landing (Zero private data) */}
        <main className="flex-1">
          <PublicPortalLanding
            onOpenAuthModal={(mode) => handleOpenAuth(mode || 'google')}
            onOpenPublicVerify={() => navigate('public_verify')}
            onOpenOnlineRegistration={(courseName, instSlug) =>
            navigate('inscricao_publica', {
              ...(instSlug ? { inst: instSlug } : {}),
              ...(courseName ? { course: courseName } : {})
            })
          }
            onOpenJobsPortal={() => navigate('vagas_publicas')}
            onOpenRegisterInstitution={() => handleOpenAuth('new_inst' as any)}
            onOpenHelp={handleOpenHelp}
          />
        </main>

        {/* Secure Authentication & Access Gate Modal (PARTE 6, 7, 8) */}
        <SigarAuthModal
          isOpen={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthModalHelp(false);
          }}
          defaultMode={authModalMode}
          initialHelpOpen={authModalHelp}
        />
      </div>
    );
  }

  // Back-office Management & Enterprise Modules
  const renderActiveView = () => {
    // If authenticated user does not have a SIGAR profile assigned yet, present full institution onboarding questionnaire
    if (firebaseUser && hasSigarProfile === false) {
      return (
        <div className="min-h-screen bg-[#0B1120] text-slate-100 py-8 px-4 sm:px-6 overflow-y-auto">
          <div className="max-w-5xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3">
            <div className="text-xs text-slate-300">
              Sessão Google / Firebase autenticada: <strong className="text-sky-400">{firebaseUser.email}</strong>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('ativar_conta')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer transition-all"
              >
                Tenho um link de convite
              </button>
              <button
                type="button"
                onClick={() => navigate('public_portal')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Portal Público</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>
          </div>
          <InstitutionOnboardingQuestionnaire
            mode="self_service"
            userEmail={firebaseUser.email || ''}
            userName={firebaseUser.displayName || ''}
            userUid={firebaseUser.uid}
            emailVerified={firebaseUser.emailVerified}
            onCompleted={async () => {
              await refreshAuthSession();
              navigate('centro_dashboard');
            }}
            onCancel={logout}
          />
        </div>
      );
    }

    const isSuper = (activeRole as string) === 'SUPER_ADMIN' || (activeRole as string) === 'superadmin';

    // Explicit neutral state when authenticated non-superadmin user has no authorized institution assigned
    if (firebaseUser && !isSuper && !activeInstitution.id && currentRoute !== 'moztechwave_id') {
      return (
        <div className="min-h-[70vh] flex items-center justify-center p-6 text-center select-none">
          <div className="w-full max-w-md bg-slate-900/90 border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8 text-slate-300" />
            </div>
            <h2 className="text-xl font-bold text-white">Nenhuma Instituição Associada</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              A sua conta (<strong className="text-sky-400">{firebaseUser.email}</strong>) não tem nenhuma instituição ativa atribuída. Nenhum dado de outra escola é exibido.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => navigate('public_portal')}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Portal Público</span>
              </button>
              <button
                onClick={logout}
                className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const canonicalRoleForGuard = toCanonicalRole(activeRole);
    const isAllowed =
      isRouteAllowed(currentRoute, activeRole, isSuper) &&
      (isSuper || canAccessWorkspaceRoute(currentRoute, activeInstitution, canonicalRoleForGuard));

    if (!isAllowed) {
      return <AccessDeniedView attemptedRoute={currentRoute} />;
    }

    switch (currentRoute as string) {
      case 'moztechwave_core':
      case 'super_admin':
      case 'admin_dashboard':
      case 'admin_instituicoes':
        return <MoztechwaveCoreView />;
      case 'admin_cadastrar':
        return <InstitutionRegistrationWizard />;
      case 'centro_dashboard':
        return <CenterDashboard />;
      case 'alunos_list':
        return <StudentsListView />;
      case 'alunos_cadastrar':
        return <StudentRegistrationForm />;
      case 'alunos_perfil':
        return <StudentProfileView />;
      case 'carteirinhas':
        return <StudentCardGeneratorView />;
      case 'pautas':
        return <PautasManagerView />;
      case 'avaliacoes':
        return <AssessmentsAndGradesView />;
      case 'boletim':
        return <BoletimView />;
      case 'emitir_certificado':
        return canAccessCertificateIssuer ? (
          <CertificateIssueTabView />
        ) : (
          <div className="p-8 max-w-xl mx-auto my-12 bg-slate-900 border border-rose-500/40 rounded-3xl text-center space-y-3">
            <h2 className="text-lg font-black text-white">Acesso Não Autorizado</h2>
            <p className="text-xs text-slate-300">
              Apenas utilizadores autenticados com perfil de Direção ou Secretaria Académica podem aceder ao emissor de certificados.
            </p>
          </div>
        );
      case 'estagios':
        return <InternshipsView />;
      case 'contratos':
      case 'contratos_editor':
        return <ContractsManagerView />;
      case 'studio':
      case 'studio_editor':
        return <DocumentStudioView />;
      case 'sivec_verify':
      case 'sivec_connect':
      case 'sivec_pass':
      case 'sivec_studio':
        return <SivecVerificationView />;
      case 'automacoes':
        return <AutomationCenterView />;
      case 'financial_manager':
        return <FinancialManagerView />;
      case 'financeiro':
      case 'financeiro_modulo29':
        return <FinanceModuleView />;
      case 'pagamentos':
        return <PaymentPortalView />;
      case 'portal_pagamentos':
        return <IndependentPaymentPortalView />;
      case 'caixa_escolar':
        return <CashRegisterView />;
      case 'relatorios_financeiros':
        return <FinancialReportsView />;
      case 'portaria_acesso':
        return <GateControlView />;
      case 'aluno_qrcode':
        return <StudentQRCodeView />;
      case 'controlo_entrada':
        return <GateEntryControlPanel />;
      case 'turmas_gestao':
        return <ClassManagerView />;
      case 'horarios_calendario':
        return <ScheduleView />;
      case 'professores_gestao':
        return <TeachersManagementView />;
      case 'portal_professor':
        return <TeacherPortalView />;
      case 'diario_professor':
      case 'aulas_frequencia':
        return <LessonsAndAttendanceView />;
      case 'portal_aluno':
      case 'experiencia_aluno':
        return <StudentPortalView />;
      case 'moztechwave_ai':
        return <MoztechwaveAIView />;
      case 'whatsapp_center':
        return <WhatsAppCenterView />;
      case 'tarefas':
      case 'tarefas_gestao':
        return <TasksCenterView />;
      case 'calendario':
      case 'calendario_geral':
        return <GeneralCalendarView />;
      case 'comunicados':
        return <AnnouncementsManagerView />;
      case 'relatorios_academicos':
        return <AcademicReportsView />;
      case 'relatorios_administrativos':
      case 'relatorios_admin':
        return <AdministrativeReportsView />;
      case 'storage_gestao':
        return <StorageExplorerView />;
      case 'backup_recuperacao':
        return <BackupRecoveryView />;
      case 'rbac_matrix':
        return <RBACMatrixView />;
      case 'candidatos_gestao':
        return <CandidatesManagementView />;
      case 'vagas_gestao':
        return <RecruitmentManagerView />;
      case 'vagas_publicas':
        return <PublicJobsView />;
      case 'cursos_gestao':
        return <CoursesManagementView />;
      case 'inscricao_publica':
        return <PublicRegistrationView />;
      case 'ativar_conta':
        return (
          <AtivarContaView
            onActivated={(activatedRole) =>
              navigate(activatedRole ? getDefaultRouteForRole(activatedRole) : 'centro_dashboard')
            }
          />
        );
      case 'inscricao_privada':
        return <PrivateRegistrationView />;
      case 'configuracoes_instituicao':
        return <InstitutionSettingsView />;
      case 'configuracoes_financeiras':
        return <FinancialSettingsView />;
      case 'sistema_planos':
      case 'planos_gestao':
        return <PlanManagementView />;
      case 'integracoes_futuras':
      case 'integracoes_hub':
        return <FutureIntegrationsView />;
      case 'principio_fundamental':
      case 'sistema_arquitetura':
      case 'arquitetura_sistema':
        return <FundamentalPrinciplesView />;
      case 'estrutura_pastas':
      case 'estrutura_arquitetura':
        return <FolderStructureView />;
      case 'superioridade_integrada':
      case 'regras_desenvolvimento':
      case 'migracao_dados':
        return <SuperiorityIntegrationView />;
      case 'fluxo_conclusao':
        return <GraduationWorkflowView />;
      case 'fluxo_pagamento':
        return <PaymentWorkflowView />;
      case 'fluxo_sivec':
        return <SivecWorkflowView />;
      case 'experiencia_superadmin':
        return <SuperAdminExperienceView />;
      case 'experiencia_diretor':
        return <DirectorExperienceView />;
      case 'experiencia_secretaria':
        return <SecretariatExperienceView />;
      case 'experiencia_financeiro':
        return <FinanceExperienceView />;
      case 'experiencia_professor':
        return <TeacherPortalView />;
      case 'experiencia_porteiro':
        return <PorteiroExperienceView />;
      case 'experiencia_empresa':
        return <EmpresaExperienceView />;
      case 'mozcoin_wallet':
        return <MozcoinWalletView />;
      case 'mozcoin_comprar':
        return <MozcoinBuyView />;
      case 'mozcoin_aprovacao':
        return <MozcoinAdminApprovalView />;
      case 'moztechwave_id':
        return <MoztechwaveIdPortalView />;
      default:
        return <CenterDashboard />;
    }
  };

  return (
    <div className={`min-h-screen flex font-sans selection:bg-blue-700 selection:text-white ${
      themeMode === 'branco' ? 'bg-[#F7F8FA] text-slate-900' : 'bg-[#0B1120] text-slate-100'
    }`}>
      {/* Enterprise Left Sidebar */}
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        collapsed={desktopSidebarCollapsed}
        onToggleCollapse={handleToggleDesktopSidebar}
      />

      {/* Main Administrative Container */}
      <div
        className={`flex-1 flex flex-col min-w-0 overflow-x-clip transition-[padding] duration-300 ${
          desktopSidebarCollapsed ? 'xl:pl-20' : 'xl:pl-72'
        }`}
      >
        <AppHeader
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onOpenNotificationCenter={() => setNotificationCenterOpen(!notificationCenterOpen)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          desktopSidebarCollapsed={desktopSidebarCollapsed}
          onToggleDesktopSidebar={handleToggleDesktopSidebar}
        />

        {/* Dynamic Route View (with safe bottom padding for MobileBottomNav on mobile) */}
        <main className={`flex-1 min-w-0 overflow-y-auto overflow-x-clip pb-20 md:pb-6 ${
          themeMode === 'branco' ? 'bg-[#F7F8FA] text-slate-900' : 'bg-[#0B1120] text-slate-100'
        }`}>
          {renderActiveView()}
        </main>
      </div>

      {/* Institutional Mobile Bottom Navigation */}
      <MobileBottomNav
        onOpenMobileMenu={() => setMobileSidebarOpen(true)}
      />

      {/* Onboarding Guided Tour (PARTE 14 & 15) */}
      <SigarOnboardingTour
        isOpen={!onboardingCompleted && !!firebaseUser}
        role={activeRole}
        userName={firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Utilizador'}
        onComplete={completeOnboarding}
        onSkip={completeOnboarding}
      />

      {/* Secure Authentication & Access Gate Modal */}
      <SigarAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authModalMode}
      />

      {/* Real-Time Notification Center Drawer */}
      <NotificationCenter
        isOpen={notificationCenterOpen}
        onClose={() => setNotificationCenterOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={markAllNotificationsAsRead}
        onClearAll={clearAllNotifications}
        onTriggerSimulatedNotification={triggerSimulatedNotification}
        activeToast={activeToast}
        onDismissToast={dismissToast}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <ToastProvider>
          <AppProvider>
            <DocumentIdentitySync />
            <MainAppContent />
          </AppProvider>
        </ToastProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
