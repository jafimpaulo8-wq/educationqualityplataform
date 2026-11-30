import React, { useMemo, useState } from 'react';
import {
  Award,
  Baby,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck,
  Globe,
  GraduationCap,
  Landmark,
  Layers,
  Loader2,
  LogOut,
  MapPin,
  QrCode,
  School,
  ShieldCheck,
  Sliders,
  Sparkles
} from 'lucide-react';
import {
  CertificateCurricularStructure,
  CertificateSidedness,
  Course,
  Institution,
  InstitutionCertificateConfig,
  InstitutionCertificateType,
  InstitutionFeatureModules,
  InstitutionType,
  StudentPortalPermissions,
  TeacherPortalPermissions
} from '../../types';
import { PROVINCES_MOZAMBIQUE } from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { normalizeSlug } from '../../services/publicInstitutionService';
import { provisionSelfServiceInstitution } from '../../services/inviteAuthService';
import { createEmptyOnlineRegistrationConfig } from '../../utils/registrationConfigUtils';
import { getDefaultRouteForRole } from '../../security/routeSecurity';
import { soundManager } from '../../utils/audio';

interface InstitutionOnboardingQuestionnaireProps {
  mode?: 'self_service' | 'super_admin';
  userEmail?: string;
  userName?: string;
  userUid?: string;
  emailVerified?: boolean;
  onCompleted?: (result: { institution: Institution; slug: string }) => void;
  onCancel?: () => void;
}

const CERTIFICATE_TYPE_OPTIONS: Array<{
  id: InstitutionCertificateType;
  label: string;
  desc: string;
}> = [
  {
    id: 'certificado_profissional',
    label: 'Certificado de Formação Profissional',
    desc: 'Para cursos técnicos, capacitação e formação vocacional.'
  },
  {
    id: 'diploma_tecnico',
    label: 'Diploma Técnico / Graduação',
    desc: 'Para cursos médios, superiores e formação técnica longa.'
  },
  {
    id: 'certificado_modular',
    label: 'Certificado Modular',
    desc: 'Emissão por conclusão de módulo ou unidade de competência.'
  },
  {
    id: 'certificado_academico',
    label: 'Certificado Académico / Escolar',
    desc: 'Para ensino secundário, colégios e instituições escolares.'
  },
  {
    id: 'declaracao_com_notas',
    label: 'Declaração Oficial com Notas',
    desc: 'Comprovativo detalhado de aproveitamento e frequência.'
  }
];

export const InstitutionOnboardingQuestionnaire: React.FC<InstitutionOnboardingQuestionnaireProps> = ({
  mode = 'self_service',
  userEmail,
  userName,
  userUid,
  emailVerified = true,
  onCompleted,
  onCancel
}) => {
  const {
    firebaseUser,
    addInstitution,
    addCourse,
    navigate,
    refreshAuthSession,
    setHasSigarProfile,
    setActiveInstitution,
    logout
  } = useApp();
  const { success, error: toastError } = useToast();

  const effectiveEmail = userEmail || firebaseUser?.email || '';
  const effectiveUid = userUid || firebaseUser?.uid || '';
  const effectiveName = userName || firebaseUser?.displayName || '';
  const isVerified = emailVerified && (firebaseUser ? firebaseUser.emailVerified : true);

  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  // 1. Tipo & Identidade
  const [instType, setInstType] = useState<InstitutionType>('centro_formacao');
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [nuit, setNuit] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [representativeName, setRepresentativeName] = useState(effectiveName);
  const [representativeRole, setRepresentativeRole] = useState('Diretor Geral');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState(effectiveEmail);
  const [province, setProvince] = useState('Maputo Cidade');
  const [city, setCity] = useState('Maputo');
  const [address, setAddress] = useState('');
  const [connectedSystem, setConnectedSystem] = useState<'SIGAR' | 'SoftGenial' | 'Outro' | 'Nenhum'>('SIGAR');

  // 2. Portal de Inscrições & Primeiro Curso
  const [enableOnlinePortal, setEnableOnlinePortal] = useState(true);
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [createInitialCourse, setCreateInitialCourse] = useState(true);
  const [firstCourseName, setFirstCourseName] = useState('Informática e Gestão Aplicada');
  const [firstCourseCategory, setFirstCourseCategory] = useState('Tecnologia & Gestão');
  const [firstCourseDuration, setFirstCourseDuration] = useState('6 Meses');
  const [firstCourseModality, setFirstCourseModality] = useState<'Presencial' | 'Online EAD' | 'Híbrido'>('Presencial');
  const [firstCourseRegFee, setFirstCourseRegFee] = useState(1500);
  const [firstCourseMonthlyFee, setFirstCourseMonthlyFee] = useState(3500);
  const [firstCourseVacancies, setFirstCourseVacancies] = useState(40);
  const [firstCourseWorkload, setFirstCourseWorkload] = useState(240);

  // 3. Módulos & Permissões
  const [enabledModules, setEnabledModules] = useState<InstitutionFeatureModules>({
    secretaria: true,
    portal_aluno: true,
    portal_professor: true,
    portaria: true,
    financeiro: true,
    pedagogico: true,
    certificados: true,
    estagios: true,
    comunicados: true,
    relatorios_academicos: true,
    relatorios_administrativos: true,
    auditoria: true
  });

  const [teacherPermissions, setTeacherPermissions] = useState<TeacherPortalPermissions>({
    verNotas: true,
    lancarNotas: true,
    fazerChamada: true,
    verPautas: true,
    gerarRelatorios: true,
    verFinanceiro: false
  });

  const [studentPermissions, setStudentPermissions] = useState<StudentPortalPermissions>({
    verPerfil: true,
    verNotas: true,
    verHorario: true,
    verFinanceiro: true,
    solicitarDocumentos: true,
    verAulasOnline: true,
    verEstagio: true,
    carteirinhaDigital: true
  });

  // 4. Financeiro
  const [dueDay, setDueDay] = useState(10);
  const [toleranceDays, setToleranceDays] = useState(5);
  const [finePercentage, setFinePercentage] = useState(10);
  const [requireCashRegisterOpen, setRequireCashRegisterOpen] = useState(false);
  const [bankInfo, setBankInfo] = useState('Millennium BIM');
  const [mpesaNumber, setMpesaNumber] = useState('');
  const [emolaNumber, setEmolaNumber] = useState('');

  // 5. Certificados SIVEC
  const [certificateType, setCertificateType] =
    useState<InstitutionCertificateType>('certificado_profissional');
  const [sidedness, setSidedness] = useState<CertificateSidedness>('frente_e_verso');
  const [curricularStructure, setCurricularStructure] =
    useState<CertificateCurricularStructure>('modulos');
  const [showGradesOnBackOrTable, setShowGradesOnBackOrTable] = useState(true);
  const [showWorkloadHours, setShowWorkloadHours] = useState(true);
  const [includeQrVerification, setIncludeQrVerification] = useState(true);
  const [includeBookAndSheet, setIncludeBookAndSheet] = useState(true);
  const [officialModel, setOfficialModel] = useState('certificado_diploma_nacional');

  // 6. Plano
  const [plan, setPlan] = useState<'Starter' | 'Profissional' | 'Enterprise Multi-Campus'>(
    'Profissional'
  );

  const previewSlug = useMemo(() => {
    const base = customSlug.trim() || shortName.trim() || name.trim() || 'minha-instituicao';
    return normalizeSlug(base) || 'minha-instituicao';
  }, [customSlug, shortName, name]);

  const stepsMeta = [
    { id: 1, title: 'Identidade & Local', icon: Building2 },
    { id: 2, title: 'Portal & Cursos', icon: Globe },
    { id: 3, title: 'Módulos & Portais', icon: Sliders },
    { id: 4, title: 'Financeiro & Taxas', icon: CreditCard },
    { id: 5, title: 'Certificados SIVEC', icon: Award },
    { id: 6, title: 'Plano & Activação', icon: Sparkles }
  ];

  const handleNextStep = () => {
    if (step === 1) {
      if (name.trim().length < 3) {
        toastError('Nome Obrigatório', 'Informe o nome oficial da instituição (mínimo 3 caracteres).');
        return;
      }
      if (!nuit.trim()) {
        toastError('NUIT Obrigatório', 'Informe o NUIT institucional para faturas e certificados.');
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) {
      toastError('Dados Incompletos', 'Informe o nome oficial da instituição.');
      setStep(1);
      return;
    }

    setSubmitting(true);
    soundManager.playClick();

    const certConfig: InstitutionCertificateConfig = {
      certificateType,
      sidedness,
      curricularStructure,
      showGradesOnBackOrTable,
      showWorkloadHours,
      includeQrVerification,
      includeBookAndSheet,
      officialModel
    };

    const instPayloadBase: Omit<Institution, 'id' | 'code' | 'createdAt'> = {
      name: name.trim(),
      shortName: shortName.trim() || undefined,
      sigla: shortName.trim() || undefined,
      slug: previewSlug,
      type: instType,
      nuit: nuit.trim() || '400000000',
      licenseNumber: licenseNumber.trim() || 'ALV-MEC-2026',
      representativeName: representativeName.trim() || effectiveName || 'Diretor Geral',
      representativeRole: representativeRole.trim() || 'Diretor Geral',
      phone: phone.trim() || '+258 84 000 0000',
      whatsapp: whatsapp.trim() || phone.trim() || '+258 84 000 0000',
      email: email.trim() || effectiveEmail || 'secretaria@instituicao.co.mz',
      province,
      city: city.trim() || 'Maputo',
      address: address.trim() || 'Sede Institucional',
      plan,
      status: 'Ativa',
      connectedSystem,
      sivecEnabled: true,
      totalStudents: 0,
      totalTeachers: 0,
      totalCourses: createInitialCourse && firstCourseName.trim() ? 1 : 0,
      enabledModules,
      teacherPermissions,
      studentPermissions,
      publicPortalPublished: enableOnlinePortal,
      requireCashRegisterOpen,
      certificateConfig: certConfig,
      officialModels: {
        defaultContractModel: 'modelo_padrao_formacao',
        defaultDeclarationModel: 'declaracao_com_notas_siverc',
        defaultCertificateModel: officialModel
      },
      financialSettings: {
        fineAmount: 250,
        finePercentage,
        interestRateDaily: 0.5,
        toleranceDays,
        bankInfo: bankInfo.trim() || 'Conta Bancária Institucional',
        pixKey: mpesaNumber.trim() || phone.trim() || '',
        dueDay,
        mpesaNumber: mpesaNumber.trim() || undefined,
        emolaNumber: emolaNumber.trim() || undefined
      }
    };

    const initialCoursePayload: Omit<Course, 'id' | 'institutionId'> | null =
      createInitialCourse && firstCourseName.trim()
        ? {
            name: firstCourseName.trim(),
            code: (shortName.trim() || name.trim().slice(0, 4)).toUpperCase().replace(/[^A-Z0-9]/g, '') + '-01',
            category: firstCourseCategory.trim() || 'Geral',
            level: 'Profissional',
            modality: firstCourseModality,
            duration: firstCourseDuration.trim() || '6 Meses',
            workloadHours: Number(firstCourseWorkload) || 240,
            registrationFee: Number(firstCourseRegFee) || 0,
            monthlyFee: Number(firstCourseMonthlyFee) || 0,
            feeMonthly: Number(firstCourseMonthlyFee) || 0,
            totalVacancies: Number(firstCourseVacancies) || 40,
            filledVacancies: 0,
            status: 'Inscrições Abertas',
            description: `Formação oficial em ${firstCourseName.trim()} com certificação ${sidedness === 'frente_e_verso' ? 'Frente e Verso' : 'Frente Única'} e selo QR SIVEC.`,
            modules: [
              {
                id: 'mod-init-1',
                code: 'MOD-01',
                name: 'Módulo I — Fundamentos e Prática Aplicada',
                type: 'modulo',
                period: 'Módulo 1',
                workloadHours: Math.max(40, Math.round((Number(firstCourseWorkload) || 240) / 2)),
                teacherName: representativeName.trim() || 'Docente Titular',
                minGrade: 10,
                minAttendance: 75,
                evaluationType: 'avaliacao_continua',
                order: 1
              },
              {
                id: 'mod-init-2',
                code: 'MOD-02',
                name: 'Módulo II — Projeto Final e Avaliação',
                type: 'modulo',
                period: 'Módulo 2',
                workloadHours: Math.max(40, Math.round((Number(firstCourseWorkload) || 240) / 2)),
                teacherName: representativeName.trim() || 'Docente Titular',
                minGrade: 10,
                minAttendance: 75,
                evaluationType: 'projeto_pratico',
                order: 2
              }
            ]
          }
        : null;

    try {
      if (mode === 'super_admin') {
        const tempInst = {
          ...instPayloadBase,
          id: `inst-temp`,
          code: 'TEMP',
          createdAt: new Date().toISOString().split('T')[0]
        } as Institution;
        const baseCfg = createEmptyOnlineRegistrationConfig(tempInst);
        const createdInst = addInstitution({
          ...instPayloadBase,
          onlineRegistrationConfig: {
            ...baseCfg,
            isOpen: enableOnlinePortal,
            academicYear
          }
        });
        if (initialCoursePayload) {
          await addCourse(initialCoursePayload);
        }
        soundManager.playSuccess();
        success(
          'Instituição Cadastrada!',
          `${createdInst.name} foi provisionada e o portal /i/${createdInst.slug} está activo.`
        );
        if (onCompleted) {
          onCompleted({ institution: createdInst, slug: createdInst.slug || previewSlug });
        } else {
          navigate('centro_dashboard', { centerId: createdInst.code });
        }
        return;
      }

      // Self-service Google/Firebase onboarding
      if (!effectiveUid || !effectiveEmail) {
        throw new Error('Sessão autenticada não encontrada. Inicie sessão com Google primeiro.');
      }
      if (!isVerified) {
        throw new Error('Confirme o seu e-mail antes de provisionar a instituição.');
      }

      const provisioned = await provisionSelfServiceInstitution({
        uid: effectiveUid,
        email: effectiveEmail,
        emailVerified: isVerified,
        institutionData: instPayloadBase,
        initialCourse: initialCoursePayload
      });

      setHasSigarProfile(true);
      await refreshAuthSession();
      setActiveInstitution(provisioned.institution);
      soundManager.playSuccess();
      success(
        'Instituição Provisionada!',
        `Bem-vindo(a) à ${provisioned.institution.name}! Portal /i/${provisioned.slug} publicado.`
      );

      if (onCompleted) {
        onCompleted({ institution: provisioned.institution, slug: provisioned.slug });
      } else {
        navigate(getDefaultRouteForRole('ADMIN_INSTITUICAO'));
      }
    } catch (err: any) {
      console.error('[OnboardingQuestionnaire] Erro:', err);
      soundManager.playError();
      toastError('Erro ao Cadastrar Instituição', err?.message || 'Não foi possível concluir o registo.');
    } finally {
      setSubmitting(false);
    }
  };

  const instTypes: { id: InstitutionType; title: string; icon: React.ReactNode }[] = [
    { id: 'centro_formacao', title: 'Centro de Formação', icon: <School className="w-5 h-5 text-sky-500" /> },
    { id: 'instituicao_ensino', title: 'Ensino Médio / Superior', icon: <GraduationCap className="w-5 h-5 text-indigo-500" /> },
    { id: 'centro_infantil', title: 'Centro Infantil / Creche', icon: <Baby className="w-5 h-5 text-pink-500" /> },
    { id: 'empresa', title: 'Empresa Formadora', icon: <Briefcase className="w-5 h-5 text-emerald-500" /> },
    { id: 'outra', title: 'ONG / Instituto / Governo', icon: <Landmark className="w-5 h-5 text-amber-500" /> }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {mode === 'super_admin'
                  ? 'Cadastro Completo de Instituição (Core HQ)'
                  : `Conta Google Autenticada: ${effectiveEmail}`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Questionário Completo de Configuração Institucional — SIGAR PRO
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Responda às etapas abaixo para activar o seu portal, cursos/vagas, finanças e modelo oficial de certificados.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                Voltar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => logout()}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            )}
          </div>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {stepsMeta.map((item) => {
            const Icon = item.icon;
            const active = step === item.id;
            const done = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => item.id <= step && setStep(item.id)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-700 text-white border-blue-600 shadow-md'
                    : done
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono font-bold">PASSO {item.id}</span>
                  {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                </div>
                <div className="text-xs font-bold leading-tight">{item.title}</div>
              </button>
            );
          })}
        </div>

        {/* Main Card */}
        <form
          onSubmit={handleFinish}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          {/* PASSO 1 */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-500" />
                  1. Qual é a Natureza, Identidade e Localização da Instituição?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Estes dados identificam os documentos oficiais, pautas, recibos e certificados SIVEC.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  Tipo de Instituição
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {instTypes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInstType(t.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        instType === t.id
                          ? 'bg-blue-600/10 border-blue-500 text-slate-900 dark:text-white ring-1 ring-blue-500'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.icon}
                      <span className="text-xs font-bold leading-tight">{t.title}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Nome Oficial da Instituição *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Instituto Técnico Profissional Horizonte de Maputo"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Sigla / Nome Curto</label>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Ex: ITPHM"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Endereço do Portal de Inscrições (/i/slug)
                  </label>
                  <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3">
                    <span className="text-[11px] font-mono text-slate-400">/i/</span>
                    <input
                      type="text"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      placeholder={previewSlug}
                      className="flex-1 py-2.5 px-1.5 bg-transparent text-xs font-mono focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">NUIT *</label>
                  <input
                    type="text"
                    required
                    value={nuit}
                    onChange={(e) => setNuit(e.target.value)}
                    placeholder="Ex: 400192841"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Alvará / Registo Ministerial</label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="Ex: ALV-MEC-2026/084"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Diretor Geral / Responsável Legal *</label>
                  <input
                    type="text"
                    required
                    value={representativeName}
                    onChange={(e) => setRepresentativeName(e.target.value)}
                    placeholder="Nome completo do diretor"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Cargo / Título</label>
                  <input
                    type="text"
                    value={representativeRole}
                    onChange={(e) => setRepresentativeRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Província</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    {PROVINCES_MOZAMBIQUE.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Cidade / Distrito</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Telefone / WhatsApp Institucional</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (!whatsapp) setWhatsapp(e.target.value);
                    }}
                    placeholder="+258 84 000 0000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">E-mail da Secretaria</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Endereço Físico Completo</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Av. / Bairro / Número"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Sistema Anterior Utilizado (Integração SIVEC Connect)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['SIGAR', 'SoftGenial', 'Outro', 'Nenhum'] as const).map((sys) => (
                      <button
                        key={sys}
                        type="button"
                        onClick={() => setConnectedSystem(sys)}
                        className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          connectedSystem === sys
                            ? 'bg-blue-600/15 border-blue-500 text-blue-600 dark:text-blue-400'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        {sys}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PASSO 2 */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-5 h-5 text-emerald-500" />
                  2. Portal Público de Inscrições, Cursos e Vagas Iniciais
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Defina se a sua instituição já abre inscrições públicas online e cadastre o primeiro curso com vagas.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Link Exclusivo do Seu Portal de Inscrições:
                  </div>
                  <div className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    /i/{previewSlug}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableOnlinePortal}
                    onChange={(e) => setEnableOnlinePortal(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span>Publicar Portal Online Imediatamente</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Ano Lectivo / Formativo</label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createInitialCourse}
                      onChange={(e) => setCreateInitialCourse(e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span>Publicar já 1 Curso Inicial com Vagas no Portal</span>
                  </label>
                </div>
              </div>

              {createInitialCourse && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Nome do Primeiro Curso</label>
                    <input
                      type="text"
                      value={firstCourseName}
                      onChange={(e) => setFirstCourseName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Categoria / Área</label>
                    <input
                      type="text"
                      value={firstCourseCategory}
                      onChange={(e) => setFirstCourseCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Modalidade</label>
                    <select
                      value={firstCourseModality}
                      onChange={(e) => setFirstCourseModality(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <option value="Presencial">Presencial</option>
                      <option value="Híbrido">Híbrido</option>
                      <option value="Online EAD">Online EAD</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Duração</label>
                    <input
                      type="text"
                      value={firstCourseDuration}
                      onChange={(e) => setFirstCourseDuration(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Carga Horária (Horas)</label>
                    <input
                      type="number"
                      min={10}
                      value={firstCourseWorkload}
                      onChange={(e) => setFirstCourseWorkload(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Taxa de Inscrição (MT)</label>
                    <input
                      type="number"
                      min={0}
                      value={firstCourseRegFee}
                      onChange={(e) => setFirstCourseRegFee(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Mensalidade / Propina (MT)</label>
                    <input
                      type="number"
                      min={0}
                      value={firstCourseMonthlyFee}
                      onChange={(e) => setFirstCourseMonthlyFee(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Total de Vagas Abertas</label>
                    <input
                      type="number"
                      min={1}
                      value={firstCourseVacancies}
                      onChange={(e) => setFirstCourseVacancies(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PASSO 3 */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-amber-500" />
                  3. Quais Módulos e Portais o Sistema Deve Activar?
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Seleccione as funcionalidades da gestão interna e o que Docentes e Alunos podem fazer nos seus portais.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Módulos Principais do Sistema
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    { key: 'secretaria', label: 'Secretaria Académica', desc: 'Candidaturas, matrículas e turmas' },
                    { key: 'portal_aluno', label: 'Portal do Aluno', desc: 'Notas, recibos, extrato e carteirinha' },
                    { key: 'portal_professor', label: 'Portal do Professor', desc: 'Lançamento de notas e presenças' },
                    { key: 'portaria', label: 'Portaria & QR Code', desc: 'Controlo de entradas e saídas' },
                    { key: 'financeiro', label: 'Módulo Financeiro', desc: 'Caixa, propinas, extrato e recibos' },
                    { key: 'pedagogico', label: 'Gestão Pedagógica', desc: 'Módulos, disciplinas, pautas e boletim' },
                    { key: 'certificados', label: 'Certificados SIVEC', desc: 'Emissão oficial e verificação QR' },
                    { key: 'estagios', label: 'Estágios Curriculares', desc: 'Alocações e empresas parceiras' },
                    { key: 'comunicados', label: 'Comunicados & WhatsApp', desc: 'Avisos oficiais e notificações' },
                    { key: 'relatorios_academicos', label: 'Relatórios Académicos', desc: 'Pautas e aproveitamento' },
                    { key: 'relatorios_administrativos', label: 'Relatórios Administrativos', desc: 'Exportações PDF e CSV' },
                    { key: 'auditoria', label: 'Auditoria & Governança', desc: 'Trilha de alterações críticas' }
                  ].map((m) => {
                    const checked = Boolean(enabledModules[m.key as keyof InstitutionFeatureModules]);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() =>
                          setEnabledModules((prev) => ({
                            ...prev,
                            [m.key]: !prev[m.key as keyof InstitutionFeatureModules]
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                          checked
                            ? 'bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{m.label}</div>
                          <div className="text-[11px] opacity-75">{m.desc}</div>
                        </div>
                        <div className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 mt-0.5 ${checked ? 'bg-amber-500 border-amber-400 text-slate-950' : 'border-slate-400'}`}>
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-sky-500 uppercase tracking-wider">Portal do Professor</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { key: 'verNotas', label: 'Consultar Notas' },
                      { key: 'lancarNotas', label: 'Lançar Avaliações' },
                      { key: 'fazerChamada', label: 'Registar Presenças' },
                      { key: 'verPautas', label: 'Consultar Pautas' },
                      { key: 'gerarRelatorios', label: 'Gerar Relatórios' },
                      { key: 'verFinanceiro', label: 'Ver Propinas' }
                    ].map((p) => {
                      const active = teacherPermissions[p.key as keyof TeacherPortalPermissions];
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setTeacherPermissions((prev) => ({ ...prev, [p.key]: !prev[p.key as keyof TeacherPortalPermissions] }))}
                          className={`p-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${
                            active ? 'bg-sky-500/10 border-sky-500/30 font-semibold' : 'border-slate-200 dark:border-slate-800 text-slate-400'
                          }`}
                        >
                          <span>{p.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-sky-500" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-emerald-500 uppercase tracking-wider">Portal do Aluno</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { key: 'verPerfil', label: 'Perfil & Matrícula' },
                      { key: 'verNotas', label: 'Boletim & Notas' },
                      { key: 'verHorario', label: 'Horário de Aulas' },
                      { key: 'verFinanceiro', label: 'Extrato & Recibos' },
                      { key: 'solicitarDocumentos', label: 'Solicitar Certificados' },
                      { key: 'carteirinhaDigital', label: 'Carteirinha QR Code' }
                    ].map((p) => {
                      const active = studentPermissions[p.key as keyof StudentPortalPermissions];
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => setStudentPermissions((prev) => ({ ...prev, [p.key]: !prev[p.key as keyof StudentPortalPermissions] }))}
                          className={`p-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${
                            active ? 'bg-emerald-500/10 border-emerald-500/30 font-semibold' : 'border-slate-200 dark:border-slate-800 text-slate-400'
                          }`}
                        >
                          <span>{p.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PASSO 4 */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-500" />
                  4. Regras Financeiras, Propinas, Extratos & Carteiras Móveis
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Configure vencimentos, multas automáticas, extrato de pagamentos e canais M-Pesa / e-Mola / Bancário.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Dia de Vencimento das Propinas</label>
                  <select
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    {[5, 10, 15, 20, 25, 30].map((d) => (
                      <option key={d} value={d}>Dia {String(d).padStart(2, '0')} de cada mês</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Dias de Tolerância</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={toleranceDays}
                    onChange={(e) => setToleranceDays(Number(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Multa por Atraso (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={finePercentage}
                    onChange={(e) => setFinePercentage(Number(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Banco Principal / NIB</label>
                  <input
                    type="text"
                    value={bankInfo}
                    onChange={(e) => setBankInfo(e.target.value)}
                    placeholder="Ex: Millennium BIM — NIB 0001..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Número M-Pesa (Opcional)</label>
                  <input
                    type="text"
                    value={mpesaNumber}
                    onChange={(e) => setMpesaNumber(e.target.value)}
                    placeholder="84 / 85..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Número e-Mola (Opcional)</label>
                  <input
                    type="text"
                    value={emolaNumber}
                    onChange={(e) => setEmolaNumber(e.target.value)}
                    placeholder="86 / 87..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireCashRegisterOpen}
                  onChange={(e) => setRequireCashRegisterOpen(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <div>
                  <div className="text-xs font-bold">Exigir Caixa Escolar Aberto para Registar Pagamentos</div>
                  <div className="text-[11px] text-slate-500">
                    Recomendado para controlo rígido de fecho diário e extrato de tesouraria.
                  </div>
                </div>
              </label>
            </div>
          )}

          {/* PASSO 5 — CERTIFICADOS (FRENTE E VERSO / MÓDULO OU DISCIPLINA) */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  5. Emissão de Certificados &amp; Diplomas SIVEC — Estrutura Oficial
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Defina o tipo de documento emitido pela sua instituição, se será impresso em Frente e Verso e se detalha Módulos ou Disciplinas.
                </p>
              </div>

              {/* Pergunta A: Tipo de Certificado */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  A. Que Tipo de Certificado a Instituição Emite Principalmente?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {CERTIFICATE_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCertificateType(opt.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        certificateType === opt.id
                          ? 'bg-amber-500/15 border-amber-500 text-slate-900 dark:text-white ring-1 ring-amber-500'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between gap-2">
                        <span>{opt.label}</span>
                        {certificateType === opt.id && <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />}
                      </div>
                      <p className="text-[11px] opacity-80 mt-1">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Pergunta B: Frente Única vs Frente e Verso */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  B. Formato de Impressão do Certificado: Frente Única ou Frente e Verso?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSidedness('frente_e_verso')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      sidedness === 'frente_e_verso'
                        ? 'bg-blue-600/15 border-blue-500 text-slate-900 dark:text-white ring-1 ring-blue-500'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs">
                      <span className="flex items-center gap-2"><Layers className="w-4 h-4 text-blue-500" /> Frente e Verso (2 Páginas A4)</span>
                      {sidedness === 'frente_e_verso' && <CheckCircle2 className="w-4 h-4 text-blue-500" />}
                    </div>
                    <p className="text-[11px] opacity-80 mt-1.5">
                      Frente com o Diploma oficial + QR Code; Verso com tabela curricular, notas, carga horária e registo em Livro/Folha.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSidedness('frente_unica')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      sidedness === 'frente_unica'
                        ? 'bg-blue-600/15 border-blue-500 text-slate-900 dark:text-white ring-1 ring-blue-500'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs">
                      <span className="flex items-center gap-2"><FileCheck className="w-4 h-4 text-emerald-500" /> Frente Única (1 Página)</span>
                      {sidedness === 'frente_unica' && <CheckCircle2 className="w-4 h-4 text-blue-500" />}
                    </div>
                    <p className="text-[11px] opacity-80 mt-1.5">
                      Toda a certificação, média final, assinaturas e QR Code SIVEC condensados numa única página frontal.
                    </p>
                  </button>
                </div>
              </div>

              {/* Pergunta C: Módulo vs Disciplina vs Ambos */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  C. Como é Organizada a Matriz Curricular nos Certificados (Módulos ou Disciplinas)?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'modulos' as const,
                      title: 'Por Módulos',
                      desc: 'Ideal para centros de formação técnico-profissional baseados em competências modulares.'
                    },
                    {
                      id: 'disciplinas' as const,
                      title: 'Por Disciplinas',
                      desc: 'Ideal para escolas, institutos médios e faculdades com cadeiras/disciplinas curriculares.'
                    },
                    {
                      id: 'ambos' as const,
                      title: 'Módulos & Disciplinas',
                      desc: 'Permite escolher ou combinar módulos e disciplinas conforme o curso do formando.'
                    }
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurricularStructure(item.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        curricularStructure === item.id
                          ? 'bg-emerald-500/15 border-emerald-500 text-slate-900 dark:text-white ring-1 ring-emerald-500'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-emerald-500" />{item.title}</span>
                        {curricularStructure === item.id && <Check className="w-4 h-4 text-emerald-500" />}
                      </div>
                      <p className="text-[11px] opacity-80 mt-1">{item.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Pergunta D: Opções adicionais e Modelo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={showGradesOnBackOrTable} onChange={(e) => setShowGradesOnBackOrTable(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                  <span>Exibir Notas / Classificações no Certificado</span>
                </label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={showWorkloadHours} onChange={(e) => setShowWorkloadHours(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                  <span>Exibir Carga Horária Detalhada (Horas)</span>
                </label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={includeQrVerification} onChange={(e) => setIncludeQrVerification(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                  <span className="flex items-center gap-1.5"><QrCode className="w-3.5 h-3.5 text-sky-500" /> Incluir QR Code SIVEC de Autenticidade</span>
                </label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={includeBookAndSheet} onChange={(e) => setIncludeBookAndSheet(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                  <span>Incluir Registo Oficial (Livro, Folha &amp; Assento)</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Modelo Visual Base do Certificado</label>
                <select
                  value={officialModel}
                  onChange={(e) => setOfficialModel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                >
                  <option value="certificado_diploma_nacional">Certificado Oficial Padrão Moçambique (Clássico A4)</option>
                  <option value="certificado_moderno_dark">Certificado Executive SIVEC</option>
                  <option value="certificado_participacao_workshop">Certificado Modular / Capacitação</option>
                </select>
              </div>
            </div>
          )}

          {/* PASSO 6 */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-sky-500" />
                  6. Plano &amp; Revisão Final do Provisionamento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Confirme as configurações escolhidas antes de criar a sua instituição no SIGAR PRO.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { name: 'Starter' as const, price: '15.000 MT/mês', desc: 'Até 100 alunos, Portal de Inscrições e Certificados SIVEC.' },
                  { name: 'Profissional' as const, price: '35.000 MT/mês', desc: 'Até 500 alunos, Extrato Financeiro, M-Pesa e Portais Completos.' },
                  { name: 'Enterprise Multi-Campus' as const, price: '65.000 MT/mês', desc: 'Alunos ilimitados, múltiplas filiais e auditoria avançada.' }
                ].map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setPlan(p.name)}
                    className={`p-4 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                      plan === p.name
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-xs">
                      <span>{p.name}</span>
                      {plan === p.name && <Check className="w-4 h-4 text-emerald-500" />}
                    </div>
                    <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">{p.price}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{p.desc}</p>
                  </button>
                ))}
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-sky-500 uppercase tracking-wider text-[10px]">Instituição &amp; Portal</div>
                  <div><strong>Nome:</strong> {name}</div>
                  <div><strong>Local:</strong> {city}, {province}</div>
                  <div><strong>Portal Público:</strong> <span className="font-mono text-emerald-500">/i/{previewSlug}</span> ({enableOnlinePortal ? 'Aberto' : 'Privado'})</div>
                  <div><strong>Curso Inicial:</strong> {createInitialCourse ? `${firstCourseName} (${firstCourseVacancies} vagas)` : 'Nenhum'}</div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-amber-500 uppercase tracking-wider text-[10px]">Certificação SIVEC Configurada</div>
                  <div><strong>Tipo:</strong> {CERTIFICATE_TYPE_OPTIONS.find((c) => c.id === certificateType)?.label}</div>
                  <div><strong>Impressão:</strong> {sidedness === 'frente_e_verso' ? 'Frente e Verso (2 Páginas)' : 'Frente Única (1 Página)'}</div>
                  <div><strong>Matriz:</strong> {curricularStructure === 'modulos' ? 'Por Módulos' : curricularStructure === 'disciplinas' ? 'Por Disciplinas' : 'Módulos & Disciplinas'}</div>
                  <div><strong>Autenticidade:</strong> {includeQrVerification ? 'QR Code SIVEC Activo' : 'Sem QR'} • {includeBookAndSheet ? 'Livro & Folha' : 'Simples'}</div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep((s) => s - 1) : onCancel?.())}
              disabled={step === 1 && !onCancel}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            {step < 6 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Próxima Etapa</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="px-7 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 hover:from-emerald-400 hover:to-sky-500 text-white font-black text-xs sm:text-sm shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{submitting ? 'A Provisionar Ambiente...' : 'Concluir Cadastro & Abrir Painel'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
