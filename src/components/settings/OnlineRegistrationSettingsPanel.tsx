import React, { useState, useEffect, useMemo } from 'react';
import { 
  Globe, 
  Sliders, 
  BookOpen, 
  FileText, 
  DollarSign, 
  ShieldCheck, 
  Phone, 
  Share2, 
  Copy, 
  ExternalLink, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  QrCode,
  Sparkles,
  HelpCircle,
  Save,
  MessageCircle,
  Baby,
  GraduationCap,
  School,
  RefreshCw
} from 'lucide-react';
import { 
  Institution, 
  OnlineRegistrationConfig, 
  OnlineCourseConfig, 
  OnlineRegistrationCustomQuestion,
  FieldRequirementStatus,
  OnlineRegistrationRequiredFields
} from '../../types';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';
import {
  getPublicRegistrationUrl,
  normalizeSlug,
  PublicInstitutionSyncResult
} from '../../services/publicInstitutionService';
import { RealQRCode } from '../common/RealQRCode';
import {
  createEmptyOnlineRegistrationConfig,
  normalizeFieldRequirement
} from '../../utils/registrationConfigUtils';

interface OnlineRegistrationSettingsPanelProps {
  institution: Institution;
  onSave: (
    updatedConfig: OnlineRegistrationConfig,
    updatedSlug?: string,
    institutionUpdates?: Partial<Institution>
  ) => Promise<PublicInstitutionSyncResult | void> | void;
}

export const OnlineRegistrationSettingsPanel: React.FC<OnlineRegistrationSettingsPanelProps> = ({
  institution,
  onSave
}) => {
  const { courses: registeredCourses } = useApp();
  const { success, error: toastError, warning: toastWarning, info } = useToast();

  const initialConfig = useMemo(
    () => institution.onlineRegistrationConfig || createEmptyOnlineRegistrationConfig(institution),
    [
      institution.id,
      institution.name,
      institution.type,
      institution.phone,
      institution.whatsapp,
      institution.email,
      institution.onlineRegistrationConfig
    ]
  );

  const [activeSection, setActiveSection] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // 1. Página Pública
  const [isOpen, setIsOpen] = useState(initialConfig.isOpen ?? true);
  const [title, setTitle] = useState(initialConfig.title || '');
  const [description, setDescription] = useState(initialConfig.description || '');
  const [academicYear, setAcademicYear] = useState(initialConfig.academicYear || String(new Date().getFullYear()));
  const [semester, setSemester] = useState(initialConfig.semester || '');
  const [startDate, setStartDate] = useState(initialConfig.startDate || '');
  const [endDate, setEndDate] = useState(initialConfig.endDate || '');

  // Slug oficial
  const defaultSlug = institution.slug || normalizeSlug(institution.name) || institution.id;
  const [slug, setSlug] = useState(defaultSlug);

  // 2. Campos do Formulário e Perguntas
  const [fieldRequirements, setFieldRequirements] = useState<OnlineRegistrationRequiredFields>({
    email: initialConfig.requiredFields?.email ?? 'opcional',
    phone: initialConfig.requiredFields?.phone ?? 'obrigatorio',
    documentNumber: initialConfig.requiredFields?.documentNumber ?? 'obrigatorio',
    birthDate: initialConfig.requiredFields?.birthDate ?? 'obrigatorio',
    gender: initialConfig.requiredFields?.gender ?? 'obrigatorio',
    province: initialConfig.requiredFields?.province ?? 'obrigatorio',
    city: initialConfig.requiredFields?.city ?? 'obrigatorio',
    address: initialConfig.requiredFields?.address ?? 'obrigatorio',
    guardianName: initialConfig.requiredFields?.guardianName ?? 'opcional',
    guardianPhone: initialConfig.requiredFields?.guardianPhone ?? 'opcional',
    guardianRelationship: initialConfig.requiredFields?.guardianRelationship ?? (institution.type === 'centro_infantil' ? 'obrigatorio' : 'oculto'),
    authorizedPickupPersons: initialConfig.requiredFields?.authorizedPickupPersons ?? (institution.type === 'centro_infantil' ? 'obrigatorio' : 'oculto'),
    nuit: initialConfig.requiredFields?.nuit ?? 'opcional',
    previousSchool: initialConfig.requiredFields?.previousSchool ?? 'opcional'
  });

  const [customQuestions, setCustomQuestions] = useState<OnlineRegistrationCustomQuestion[]>(
    initialConfig.customQuestions || []
  );
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<'text' | 'select' | 'boolean'>('text');
  const [newQuestionOptions, setNewQuestionOptions] = useState('');
  const [newQuestionRequired, setNewQuestionRequired] = useState(true);

  // 3. Cursos / Salas
  const [courses, setCourses] = useState<OnlineCourseConfig[]>(initialConfig.coursesConfig || []);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCategory, setNewCourseCategory] = useState(institution.type === 'centro_infantil' ? 'Educação Infantil' : 'Formação');
  const [newCoursePrice, setNewCoursePrice] = useState(0);
  const [newCourseMonthly, setNewCourseMonthly] = useState(0);
  const [newCourseDuration, setNewCourseDuration] = useState('');
  const [newCourseVacancies, setNewCourseVacancies] = useState(25);

  // 4. Documentos Exigidos
  const [documents, setDocuments] = useState<string[]>(initialConfig.requiredDocuments || []);
  const [documentRequirements, setDocumentRequirements] = useState<Record<string, FieldRequirementStatus>>(
    initialConfig.documentRequirements || {}
  );
  const [newDocText, setNewDocText] = useState('');

  // 5. Métodos de Pagamento
  const [mpesaNumber, setMpesaNumber] = useState(institution.financialSettings?.mpesaNumber || '');
  const [emolaNumber, setEmolaNumber] = useState(institution.financialSettings?.emolaNumber || '');
  const [bankInfo, setBankInfo] = useState(institution.financialSettings?.bankInfo || '');

  // 6. Termos e Privacidade
  const [termsText, setTermsText] = useState(
    initialConfig.termsAndConditions ||
    `1. A submissão da candidatura na ${institution.name} constitui manifestação de interesse e não confere garantia automática de admissão.\n2. A homologação da matrícula depende da validação física dos documentos originais pela Secretaria.\n3. A taxa de inscrição não é reembolsável após análise do processo.`
  );
  const [privacyText, setPrivacyText] = useState(
    initialConfig.privacyPolicy ||
    `A ${institution.name} garante a salvaguarda e o tratamento confidencial dos dados recolhidos para fins exclusivamente de matrícula académica e segurança escolar, nos termos da legislação moçambicana.`
  );

  // 7. Contactos e Avisos
  const [contactPhone, setContactPhone] = useState(initialConfig.contactPhone ?? institution.phone ?? '');
  const [contactWhatsapp, setContactWhatsapp] = useState(initialConfig.contactWhatsapp ?? institution.whatsapp ?? '');
  const [contactEmail, setContactEmail] = useState(initialConfig.contactEmail ?? institution.email ?? '');
  const [confirmationTemplate, setConfirmationTemplate] = useState(
    initialConfig.confirmationMessageTemplate ||
    `Agradecemos a sua candidatura na ${institution.name}! A nossa equipa entrará em contacto para agendamento e formalização da matrícula.`
  );

  useEffect(() => {
    setIsOpen(initialConfig.isOpen ?? true);
    setTitle(initialConfig.title || '');
    setDescription(initialConfig.description || '');
    setAcademicYear(initialConfig.academicYear || String(new Date().getFullYear()));
    setSemester(initialConfig.semester || '');
    setStartDate(initialConfig.startDate || '');
    setEndDate(initialConfig.endDate || '');
    setSlug(institution.slug || normalizeSlug(institution.name) || institution.id);
    setFieldRequirements({
      email: initialConfig.requiredFields?.email ?? 'opcional',
      phone: initialConfig.requiredFields?.phone ?? 'obrigatorio',
      documentNumber: initialConfig.requiredFields?.documentNumber ?? 'obrigatorio',
      birthDate: initialConfig.requiredFields?.birthDate ?? 'obrigatorio',
      gender: initialConfig.requiredFields?.gender ?? 'obrigatorio',
      province: initialConfig.requiredFields?.province ?? 'obrigatorio',
      city: initialConfig.requiredFields?.city ?? 'obrigatorio',
      address: initialConfig.requiredFields?.address ?? 'obrigatorio',
      guardianName: initialConfig.requiredFields?.guardianName ?? 'opcional',
      guardianPhone: initialConfig.requiredFields?.guardianPhone ?? 'opcional',
      guardianRelationship: initialConfig.requiredFields?.guardianRelationship ?? (institution.type === 'centro_infantil' ? 'obrigatorio' : 'oculto'),
      authorizedPickupPersons: initialConfig.requiredFields?.authorizedPickupPersons ?? (institution.type === 'centro_infantil' ? 'obrigatorio' : 'oculto'),
      nuit: initialConfig.requiredFields?.nuit ?? 'opcional',
      previousSchool: initialConfig.requiredFields?.previousSchool ?? 'opcional'
    });
    setCustomQuestions(initialConfig.customQuestions || []);
    setCourses(initialConfig.coursesConfig || []);
    setDocuments(initialConfig.requiredDocuments || []);
    setDocumentRequirements(initialConfig.documentRequirements || {});
    setMpesaNumber(institution.financialSettings?.mpesaNumber || '');
    setEmolaNumber(institution.financialSettings?.emolaNumber || '');
    setBankInfo(institution.financialSettings?.bankInfo || '');
    setTermsText(
      initialConfig.termsAndConditions ||
      `1. A submissão da candidatura na ${institution.name} constitui manifestação de interesse e não confere garantia automática de admissão.\n2. A homologação da matrícula depende da validação física dos documentos originais pela Secretaria.\n3. A taxa de inscrição não é reembolsável após análise do processo.`
    );
    setPrivacyText(
      initialConfig.privacyPolicy ||
      `A ${institution.name} garante a salvaguarda e o tratamento confidencial dos dados recolhidos para fins exclusivamente de matrícula académica e segurança escolar, nos termos da legislação moçambicana.`
    );
    setContactPhone(initialConfig.contactPhone ?? institution.phone ?? '');
    setContactWhatsapp(initialConfig.contactWhatsapp ?? institution.whatsapp ?? '');
    setContactEmail(initialConfig.contactEmail ?? institution.email ?? '');
    setConfirmationTemplate(
      initialConfig.confirmationMessageTemplate ||
      `Agradecemos a sua candidatura na ${institution.name}! A nossa equipa entrará em contacto para agendamento e formalização da matrícula.`
    );
  }, [institution.id, institution.slug, institution.name, institution.type, institution.onlineRegistrationConfig]);

  const publicUrl = getPublicRegistrationUrl({ ...institution, slug });

  // Aplicar Perfis Pré-Definidos de Acordo com o Tipo Institucional
  const applyChildCenterPreset = () => {
    setFieldRequirements({
      email: 'opcional',
      phone: 'obrigatorio',
      documentNumber: 'opcional', // Criança pode não ter BI ainda
      birthDate: 'obrigatorio',
      gender: 'obrigatorio',
      province: 'obrigatorio',
      city: 'obrigatorio',
      address: 'obrigatorio',
      guardianName: 'obrigatorio',
      guardianPhone: 'obrigatorio',
      guardianRelationship: 'obrigatorio',
      authorizedPickupPersons: 'obrigatorio',
      nuit: 'oculto',
      previousSchool: 'opcional'
    });
    setDocuments([
      'Cédula de Nascimento ou Assento de Nascimento da Criança',
      'Boletim / Cartão de Vacinas Atualizado',
      'Fotocópia do BI / Identificação dos Pais ou Encarregados',
      'Fotografia recente tipo passe da criança (fundo branco)'
    ]);
    info('Perfil Aplicado', 'Configurações de campos e documentos calibradas para Centro Infantil / Creche.');
  };

  const applySchoolPreset = () => {
    setFieldRequirements({
      email: 'opcional',
      phone: 'obrigatorio',
      documentNumber: 'obrigatorio',
      birthDate: 'obrigatorio',
      gender: 'obrigatorio',
      province: 'obrigatorio',
      city: 'obrigatorio',
      address: 'obrigatorio',
      guardianName: 'obrigatorio',
      guardianPhone: 'obrigatorio',
      guardianRelationship: 'opcional',
      authorizedPickupPersons: 'opcional',
      nuit: 'opcional',
      previousSchool: 'obrigatorio'
    });
    setDocuments([
      'Bilhete de Identidade (BI) ou Cédula de Nascimento',
      'Certificado de Habilitações ou Declaração com Notas da Escola Anterior',
      'Guia de Transferência Oficial (quando aplicável)',
      'Fotografia tipo passe'
    ]);
    info('Perfil Aplicado', 'Configurações calibradas para Escola de Ensino Geral.');
  };

  const applyVocationalPreset = () => {
    setFieldRequirements({
      email: 'obrigatorio',
      phone: 'obrigatorio',
      documentNumber: 'obrigatorio',
      birthDate: 'obrigatorio',
      gender: 'obrigatorio',
      province: 'obrigatorio',
      city: 'obrigatorio',
      address: 'obrigatorio',
      guardianName: 'opcional', // Apenas se menor
      guardianPhone: 'opcional',
      guardianRelationship: 'oculto',
      authorizedPickupPersons: 'oculto',
      nuit: 'obrigatorio',
      previousSchool: 'obrigatorio'
    });
    setDocuments([
      'Bilhete de Identidade (BI), DIRE ou Passaporte Válido',
      'Certificado de Habilitações Literárias (10ª ou 12ª Classe)',
      'Declaração ou Cartão de NUIT',
      'Fotografia tipo passe recente (fundo branco)'
    ]);
    info('Perfil Aplicado', 'Configurações calibradas para Centro de Formação Técnico-Profissional ou Superior.');
  };

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      soundManager.playSuccess();
      success('Link Copiado!', 'O endereço público oficial da instituição foi copiado para a área de transferência.');
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const institutionRegisteredCourses = (registeredCourses || []).filter(
    (c) => c.institutionId === institution.id && c.status !== 'Arquivado'
  );

  const handleSyncRegisteredCourses = () => {
    if (institutionRegisteredCourses.length === 0) {
      info('Sem cursos cadastrados', 'Cadastre primeiro os cursos no módulo "Cursos" para sincronizá-los aqui.');
      return;
    }

    const existingMap = new Map<string, OnlineCourseConfig>();
    courses.forEach((item) => existingMap.set(item.courseId, item));

    const merged: OnlineCourseConfig[] = [...courses];
    let added = 0;
    let updated = 0;

    institutionRegisteredCourses.forEach((rc) => {
      const targetVacancies = Math.max(1, Number(rc.totalVacancies || 25));
      const idx = merged.findIndex(
        (m) => m.courseId === rc.id || m.courseName.trim().toLowerCase() === rc.name.trim().toLowerCase()
      );
      const nextPayload: OnlineCourseConfig = {
        courseId: idx >= 0 ? merged[idx].courseId : rc.id,
        courseName: rc.name,
        category: rc.category || (institution.type === 'centro_infantil' ? 'Educação Infantil' : 'Formação'),
        active: rc.status !== 'Suspenso' && rc.status !== 'Em Planejamento' && rc.status !== 'Arquivado',
        price: Math.max(0, Number(rc.registrationFee ?? rc.enrollmentFee ?? 0)),
        monthlyFee: Math.max(0, Number(rc.monthlyFee ?? rc.feeMonthly ?? 0)),
        duration: rc.duration || '6 Meses',
        requirements: rc.requirements && rc.requirements.length > 0 ? rc.requirements : ['Inscrição formalizada', 'Documentos entregues'],
        vacancies: targetVacancies,
        filledVacancies: idx >= 0 ? (merged[idx].filledVacancies || 0) : Math.max(0, Number(rc.filledVacancies || 0)),
        regimes: idx >= 0 && merged[idx].regimes?.length ? merged[idx].regimes : ['Laboral'],
        shifts: idx >= 0 && merged[idx].shifts?.length
          ? merged[idx].shifts
          : institution.type === 'centro_infantil'
          ? ['Manhã', 'Tarde', 'Integral']
          : ['Manhã', 'Tarde', 'Noite']
      };
      if (idx >= 0) {
        merged[idx] = nextPayload;
        updated += 1;
      } else {
        merged.push(nextPayload);
        added += 1;
      }
    });

    setCourses(merged);
    soundManager.playSuccess();
    success(
      'Cursos e Vagas Sincronizados',
      `${added} curso(s) importado(s) e ${updated} atualizado(s). Clique em "Salvar Alterações" para publicar no portal.`
    );
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Prezados encarregados e candidatos, estão abertas as inscrições na *${institution.name}*!\n\nAceda ao nosso portal oficial seguro para consultar vagas, requisitos e submeter a sua candidatura online:\n${publicUrl}`
  )}`;

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim()) return;

    const newC: OnlineCourseConfig = {
      courseId: `crs-${Date.now()}`,
      courseName: newCourseName.trim(),
      category: newCourseCategory,
      active: true,
      price: Math.max(0, Number(newCoursePrice) || 0),
      monthlyFee: Math.max(0, Number(newCourseMonthly) || 0),
      duration: newCourseDuration.trim() || (institution.type === 'centro_infantil' ? 'Ano Letivo' : '6 Meses'),
      requirements: ['Inscrição formalizada', 'Documentos entregues'],
      vacancies: Math.max(1, Number(newCourseVacancies) || 20),
      filledVacancies: 0,
      regimes: ['Laboral'],
      shifts: institution.type === 'centro_infantil' ? ['Manhã', 'Tarde', 'Integral'] : ['Manhã', 'Tarde', 'Noite']
    };

    setCourses([...courses, newC]);
    setNewCourseName('');
    setNewCourseDuration('');
    setNewCourseVacancies(25);
    soundManager.playClick();
  };

  const handleUpdateCourse = (courseId: string, field: keyof OnlineCourseConfig, value: any) => {
    setCourses(prev => prev.map(c => (c.courseId === courseId ? { ...c, [field]: value } : c)));
  };

  const handleRemoveCourse = (courseId: string) => {
    setCourses(courses.filter(c => c.courseId !== courseId));
    soundManager.playClick();
  };

  const handleAddDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDocText.trim();
    if (!cleaned) return;
    if (!documents.includes(cleaned)) {
      setDocuments([...documents, cleaned]);
      setDocumentRequirements(prev => ({ ...prev, [cleaned]: prev[cleaned] ?? 'obrigatorio' }));
    }
    setNewDocText('');
    soundManager.playClick();
  };

  const handleRemoveDocument = (docName: string) => {
    setDocuments(documents.filter(d => d !== docName));
    setDocumentRequirements(prev => {
      const next = { ...prev };
      delete next[docName];
      return next;
    });
    soundManager.playClick();
  };

  const handleAddCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const newQ: OnlineRegistrationCustomQuestion = {
      id: `q-${Date.now()}`,
      question: newQuestionText.trim(),
      type: newQuestionType,
      options:
        newQuestionType === 'select'
          ? newQuestionOptions
              .split(',')
              .map(o => o.trim())
              .filter(Boolean)
          : undefined,
      required: newQuestionRequired,
      active: true
    };
    setCustomQuestions([...customQuestions, newQ]);
    setNewQuestionText('');
    setNewQuestionOptions('');
    setNewQuestionRequired(true);
    soundManager.playClick();
  };

  const handleSaveAll = async () => {
    setSaving(true);
    soundManager.playClick();
    try {
      const updatedConfig: OnlineRegistrationConfig = {
        institutionId: institution.id,
        isOpen,
        title: title.trim(),
        description: description.trim(),
        startDate,
        endDate,
        academicYear,
        semester,
        requiredFields: fieldRequirements,
        requiredDocuments: documents,
        documentRequirements,
        customQuestions,
        coursesConfig: courses,
        autoApproveOnPayment: false,
        confirmationMessageTemplate: confirmationTemplate.trim(),
        termsAndConditions: termsText.trim(),
        privacyPolicy: privacyText.trim(),
        contactPhone: contactPhone.trim(),
        contactWhatsapp: contactWhatsapp.trim(),
        contactEmail: contactEmail.trim()
      };

      const cleanSlug = normalizeSlug(slug) || defaultSlug;
      const institutionUpdates: Partial<Institution> = {
        phone: contactPhone.trim() || institution.phone,
        whatsapp: contactWhatsapp.trim(),
        email: contactEmail.trim() || institution.email,
        ...(isOpen ? { publicPortalPublished: true } : {}),
        financialSettings: {
          fineAmount: institution.financialSettings?.fineAmount ?? 0,
          interestRateDaily: institution.financialSettings?.interestRateDaily ?? 0,
          dueDay: institution.financialSettings?.dueDay ?? 10,
          pixKey: institution.financialSettings?.pixKey || '',
          ...(institution.financialSettings || {}),
          mpesaNumber: mpesaNumber.trim(),
          emolaNumber: emolaNumber.trim(),
          bankInfo: bankInfo.trim()
        }
      };

      if (courses.length > 30) {
        toastWarning(
          'Limite do Portal Público',
          `O portal público exibe até 30 cursos em simultâneo. Os 30 primeiros cursos ativos serão publicados em /i/${cleanSlug}.`
        );
      }

      const syncRes = await onSave(updatedConfig, cleanSlug, institutionUpdates);

      if (!syncRes || syncRes.status === 'success') {
        soundManager.playSuccess();
        success('Configuração Salva', 'Os parâmetros do portal público foram atualizados e sincronizados com sucesso.');
      } else if (syncRes.status === 'skipped_no_auth') {
        soundManager.playError();
        toastWarning(
          'Sincronização Pública Ignorada',
          syncRes.reason || 'Sessão Firebase não autenticada — o portal público não foi atualizado.'
        );
      } else {
        soundManager.playError();
        toastError(
          'Falha na Sincronização Pública',
          syncRes.error || 'Não foi possível sincronizar os dados com o portal público.'
        );
      }
    } catch (err: any) {
      toastError('Erro ao Salvar', err.message || 'Falha ao gravar configurações.');
    } finally {
      setSaving(false);
    }
  };

  const sections = [
    { id: 1, title: '1. Página Pública', icon: <Globe className="w-4 h-4 text-emerald-400" /> },
    { id: 2, title: '2. Campos do Formulário', icon: <Sliders className="w-4 h-4 text-sky-400" /> },
    { id: 3, title: '3. Cursos, Salas & Preços', icon: <BookOpen className="w-4 h-4 text-blue-400" /> },
    { id: 4, title: '4. Documentos Exigidos', icon: <FileText className="w-4 h-4 text-amber-400" /> },
    { id: 5, title: '5. Métodos de Pagamento', icon: <DollarSign className="w-4 h-4 text-purple-400" /> },
    { id: 6, title: '6. Termos & Privacidade', icon: <ShieldCheck className="w-4 h-4 text-rose-400" /> },
    { id: 7, title: '7. Contactos & Avisos', icon: <Phone className="w-4 h-4 text-teal-400" /> },
    { id: 8, title: '8. Link, QR Code & Divulgação', icon: <Share2 className="w-4 h-4 text-indigo-400" /> }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Link Info */}
      <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-900 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 uppercase tracking-wider">
              Portal Público Isolado
            </span>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {institution.name}
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            Configuração das Inscrições Online
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Configure cursos, vagas disponíveis, documentos e prazos do portal público da instituição.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />}
            {copiedLink ? 'Copiado!' : 'Copiar Link'}
          </button>

          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir Portal
          </a>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'A salvar...' : 'Salvar e Publicar'}
          </button>
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {sections.map(sec => (
          <button
            key={sec.id}
            type="button"
            onClick={() => setActiveSection(sec.id)}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
              activeSection === sec.id
                ? 'bg-blue-50 dark:bg-slate-800 border-blue-600 text-slate-900 dark:text-white ring-2 ring-blue-500/20 shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {sec.icon}
            </span>
            <span className="text-xs font-semibold truncate">{sec.title}</span>
          </button>
        ))}
      </div>

      {/* SECTION CONTENT */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6 shadow-sm">
        
        {/* 1. PÁGINA PÚBLICA */}
        {activeSection === 1 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  1. Configuração da Página Pública
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Parâmetros de abertura, datas e títulos visíveis no portal do candidato.
                </p>
              </div>

              {/* Status Switch */}
              <div className="flex items-center gap-2.5">
                <span className={`text-xs font-bold ${isOpen ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  {isOpen ? 'Inscrições Abertas' : 'Inscrições Fechadas'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(!isOpen)}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer p-0.5 ${
                    isOpen ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    isOpen ? 'translate-x-6' : 'translate-x-0'
                  }`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Título Principal da Página
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Inscrições Abertas — Ano Letivo 2026"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden font-medium"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição &amp; Apresentação Institucional
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Breve texto institucional com diferenciais, horários e orientações gerais..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ano Letivo
                </label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="Ex: 2026 ou 2026/2027"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Período / Semestre
                </label>
                <input
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="Ex: Ano Completo, 1º Semestre"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Início
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Data Limite de Candidaturas
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden"
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. CAMPOS DO FORMULÁRIO */}
        {activeSection === 2 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  2. Configuração Dinâmica dos Campos do Formulário
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Cada campo pode ser configurado como Obrigatório, Opcional ou Oculto conforme a tipologia institucional.
                </p>
              </div>

              {/* Botões de Presets por Tipo */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">Calibrar por tipo:</span>
                <button
                  type="button"
                  onClick={applyChildCenterPreset}
                  className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="Centro Infantil (criança, encarregado, sem dados de saúde na inscrição pública)"
                >
                  <Baby className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  Centro Infantil
                </button>
                <button
                  type="button"
                  onClick={applySchoolPreset}
                  className="px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <School className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                  Escola Geral
                </button>
                <button
                  type="button"
                  onClick={applyVocationalPreset}
                  className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <GraduationCap className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                  Técnico / Superior
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: 'phone', label: 'Contacto Telefónico Principal', desc: 'Canal primário de aviso e SMS' },
                { key: 'email', label: 'Endereço de E-mail', desc: 'Envio de confirmação e convites' },
                { key: 'documentNumber', label: 'Número de Documento (BI / DIRE / Cédula)', desc: 'Identificação civil do candidato/criança' },
                { key: 'birthDate', label: 'Data de Nascimento', desc: 'Cálculo de idade e conformidade com a turma' },
                { key: 'gender', label: 'Gênero', desc: 'Estatísticas e registo demográfico' },
                { key: 'guardianName', label: 'Nome do Encarregado de Educação', desc: 'Mandatório em centros infantis e menores' },
                { key: 'guardianPhone', label: 'Telefone do Encarregado', desc: 'Contacto de emergência da família' },
                { key: 'guardianRelationship', label: 'Grau de Parentesco', desc: 'Pai, Mãe, Tutor Legal, Familiar' },
                { key: 'authorizedPickupPersons', label: 'Pessoas Autorizadas a Buscar a Criança', desc: 'Segurança portária (Centros Infantis)' },
                { key: 'address', label: 'Endereço Residencial', desc: 'Bairro e domicílio do candidato' },
                { key: 'province', label: 'Província', desc: 'Geolocalização institucional' },
                { key: 'city', label: 'Cidade / Município', desc: 'Localidade de residência' },
                { key: 'nuit', label: 'Declaração de NUIT', desc: 'Identificação tributária oficial' },
                { key: 'previousSchool', label: 'Escola ou Habilitações Anteriores', desc: 'Histórico de escolaridade' }
              ].map(field => {
                const currentVal: FieldRequirementStatus = fieldRequirements[field.key] ?? 'obrigatorio';
                const statusStr = currentVal === true ? 'obrigatorio' : currentVal === false ? 'oculto' : currentVal;

                return (
                  <div key={field.key} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{field.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{field.desc}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFieldRequirements({ ...fieldRequirements, [field.key]: 'obrigatorio' })}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                          statusStr === 'obrigatorio'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Obrigatório
                      </button>
                      <button
                        type="button"
                        onClick={() => setFieldRequirements({ ...fieldRequirements, [field.key]: 'opcional' })}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                          statusStr === 'opcional'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Opcional
                      </button>
                      <button
                        type="button"
                        onClick={() => setFieldRequirements({ ...fieldRequirements, [field.key]: 'oculto' })}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                          statusStr === 'oculto'
                            ? 'bg-slate-700 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Oculto
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Perguntas Adicionais Personalizadas */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  Perguntas Adicionais da Instituição
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Configure questões específicas do processo de admissão (obrigatórias, opcionais ou ocultas).
                </p>
              </div>

              <div className="space-y-2">
                {customQuestions.map(q => (
                  <div key={q.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold truncate ${q.active === false ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-900 dark:text-white'}`}>
                        {q.question}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono text-blue-600 dark:text-sky-400 uppercase">{q.type}</span>
                        <span>·</span>
                        <span>{q.required ? 'Obrigatória' : 'Opcional'}</span>
                        {q.options && q.options.length > 0 && <span>· Opções: {q.options.join(', ')}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCustomQuestions(prev => prev.map(item => item.id === q.id ? { ...item, required: !item.required } : item))}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                          q.required ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {q.required ? 'Obrigatória' : 'Opcional'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomQuestions(prev => prev.map(item => item.id === q.id ? { ...item, active: item.active === false } : item))}
                        className="px-2 py-1 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {q.active === false ? 'Ativar' : 'Ocultar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomQuestions(prev => prev.filter(item => item.id !== q.id))}
                        className="p-1 rounded-md text-slate-500 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddCustomQuestion} className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newQuestionText}
                    onChange={e => setNewQuestionText(e.target.value)}
                    placeholder="Nova pergunta personalizada..."
                    className="sm:col-span-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs"
                  />
                  <select
                    value={newQuestionType}
                    onChange={e => setNewQuestionType(e.target.value as any)}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs"
                  >
                    <option value="text">Texto livre</option>
                    <option value="boolean">Sim / Não</option>
                    <option value="select">Lista de opções</option>
                  </select>
                </div>
                {newQuestionType === 'select' && (
                  <input
                    type="text"
                    value={newQuestionOptions}
                    onChange={e => setNewQuestionOptions(e.target.value)}
                    placeholder="Opções separadas por vírgula..."
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs"
                  />
                )}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newQuestionRequired}
                      onChange={e => setNewQuestionRequired(e.target.checked)}
                    />
                    Resposta obrigatória
                  </label>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Pergunta
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 3. CURSOS, SALAS & PREÇOS */}
        {activeSection === 3 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  3. Oferta Formativa: Salas, Cursos, Preços e Vagas
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Defina as vagas disponíveis e taxas para cada curso ou importe diretamente dos cursos cadastrados ({institutionRegisteredCourses.length} cadastrado(s)).
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncRegisteredCourses}
                className="px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sincronizar dos Cursos Cadastrados</span>
              </button>
            </div>

            {/* Lista Existente */}
            <div className="space-y-3">
              {courses.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-center space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nenhuma oferta configurada no portal público.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Adicione uma oferta abaixo ou clique em &quot;Sincronizar dos Cursos Cadastrados&quot; para publicar os cursos da instituição com as respetivas vagas.
                  </p>
                </div>
              ) : (
                courses.map((course) => {
                  const totalV = Math.max(1, Number(course.vacancies ?? 20));
                  const filledV = Math.max(0, Number(course.filledVacancies ?? 0));
                  const remainingV = Math.max(0, totalV - filledV);
                  return (
                    <div key={course.courseId} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-3">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">{course.courseName}</span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold">
                            {course.category}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            course.active !== false
                              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}>
                            {course.active !== false ? 'Ativo' : 'Inativo'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {remainingV} de {totalV} vagas livres
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCourses(courses.map(c => c.courseId === course.courseId ? { ...c, active: c.active === false } : c))}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                          >
                            {course.active !== false ? 'Desativar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCourse(course.courseId)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                            title="Remover Curso"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-600 dark:text-slate-400 font-semibold block mb-0.5">Taxa Inscrição (MT)</span>
                          <input
                            type="number"
                            min={0}
                            value={course.price ?? 0}
                            onChange={e => handleUpdateCourse(course.courseId, 'price', Math.max(0, Number(e.target.value)))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-slate-600 dark:text-slate-400 font-semibold block mb-0.5">Mensalidade (MT)</span>
                          <input
                            type="number"
                            min={0}
                            value={course.monthlyFee ?? 0}
                            onChange={e => handleUpdateCourse(course.courseId, 'monthlyFee', Math.max(0, Number(e.target.value)))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-slate-600 dark:text-slate-400 font-semibold block mb-0.5">Duração / Faixa</span>
                          <input
                            type="text"
                            value={course.duration || ''}
                            onChange={e => handleUpdateCourse(course.courseId, 'duration', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-slate-600 dark:text-slate-400 font-semibold block mb-0.5">Vagas Totais</span>
                          <input
                            type="number"
                            min={1}
                            value={course.vacancies ?? 20}
                            onChange={e => handleUpdateCourse(course.courseId, 'vacancies', Math.max(1, Number(e.target.value)))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-slate-600 dark:text-slate-400 font-semibold block mb-0.5">Vagas Ocupadas</span>
                          <input
                            type="number"
                            min={0}
                            value={course.filledVacancies ?? 0}
                            onChange={e => handleUpdateCourse(course.courseId, 'filledVacancies', Math.max(0, Number(e.target.value)))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Adicionar Curso / Sala */}
            <form onSubmit={handleAddCourse} className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 space-y-3">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Adicionar Nova Oferta (Sala ou Curso)</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Nome do Curso / Sala *</label>
                  <input
                    type="text"
                    required
                    placeholder={institution.type === 'centro_infantil' ? 'Ex: Jardim 2 (4 Anos)' : 'Ex: Contabilidade & Gestão'}
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Taxa Inscrição (MT)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={newCoursePrice}
                    onChange={(e) => setNewCoursePrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Mensalidade (MT)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={newCourseMonthly}
                    onChange={(e) => setNewCourseMonthly(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Vagas *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newCourseVacancies}
                    onChange={(e) => setNewCourseVacancies(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-all h-[34px]"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Categoria</label>
                  <input
                    type="text"
                    value={newCourseCategory}
                    onChange={(e) => setNewCourseCategory(e.target.value)}
                    placeholder="Ex: Técnico / Informática"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Duração / Faixa Etária</label>
                  <input
                    type="text"
                    placeholder="Ex: 6 Meses"
                    value={newCourseDuration}
                    onChange={(e) => setNewCourseDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </form>
          </div>
        )}

        {/* 4. DOCUMENTOS EXIGIDOS */}
        {activeSection === 4 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                4. Documentos Exigidos aos Candidatos
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Defina os documentos desta instituição e se cada anexo é Obrigatório ou Opcional no portal público.
              </p>
            </div>

            <div className="space-y-2">
              {documents.map((docItem, idx) => {
                const reqLevel = normalizeFieldRequirement(documentRequirements[docItem], 'obrigatorio');
                return (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 min-w-0 truncate">
                      <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="truncate">{docItem}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDocumentRequirements(prev => ({ ...prev, [docItem]: 'obrigatorio' }))}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                          reqLevel === 'obrigatorio' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Obrigatório
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocumentRequirements(prev => ({ ...prev, [docItem]: 'opcional' }))}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                          reqLevel === 'opcional' ? 'bg-sky-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Opcional
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveDocument(docItem)}
                        className="p-1 rounded-md text-slate-500 hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddDocument} className="flex gap-2">
              <input
                type="text"
                value={newDocText}
                onChange={(e) => setNewDocText(e.target.value)}
                placeholder="Ex: Boletim de Vacinas Atualizado, Atestado Médico..."
                className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-600 focus:outline-hidden"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </form>
          </div>
        )}

        {/* 5. MÉTODOS DE PAGAMENTO */}
        {activeSection === 5 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                5. Métodos de Pagamento e Dados Bancários
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Canais oficiais para liquidação da taxa de inscrição pelo candidato.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Número Oficial M-Pesa
                </label>
                <input
                  type="text"
                  value={mpesaNumber}
                  onChange={(e) => setMpesaNumber(e.target.value)}
                  placeholder="Ex: 84 900 1200 ou 853 181 189"
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-purple-600 focus:outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Número Oficial E-Mola
                </label>
                <input
                  type="text"
                  value={emolaNumber}
                  onChange={(e) => setEmolaNumber(e.target.value)}
                  placeholder="Ex: 86 900 1200 ou 86 123 4567"
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-purple-600 focus:outline-hidden font-mono"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dados Bancários (Banco, Conta, NIB e Instruções)
                </label>
                <textarea
                  rows={2}
                  value={bankInfo}
                  onChange={(e) => setBankInfo(e.target.value)}
                  placeholder="Ex: Millennium BIM: 109283741 | NIB: 000100000010928374102 | Titular: ..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-purple-600 focus:outline-hidden"
                />
              </div>
            </div>
          </div>
        )}

        {/* 6. TERMOS & PRIVACIDADE */}
        {activeSection === 6 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                6. Termos &amp; Condições e Política de Privacidade
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Regulamento aceito formalmente pelo candidato no momento da submissão digital.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Termos e Condições da Instituição
                </label>
                <textarea
                  rows={4}
                  value={termsText}
                  onChange={(e) => setTermsText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-rose-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Política de Privacidade &amp; Protecção de Dados
                </label>
                <textarea
                  rows={4}
                  value={privacyText}
                  onChange={(e) => setPrivacyText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-rose-600 focus:outline-hidden"
                />
              </div>
            </div>
          </div>
        )}

        {/* 7. CONTACTOS & AVISOS */}
        {activeSection === 7 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Phone className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                7. Contactos de Atendimento &amp; Avisos
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Canais de suporte exibidos na tela de confirmação e consulta de candidatura.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Telefone de Atendimento</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">WhatsApp Institucional</label>
                <input
                  type="text"
                  value={contactWhatsapp}
                  onChange={(e) => setContactWhatsapp(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mail da Secretaria</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mensagem Personalizada de Sucesso (Exibida pós-candidatura)
              </label>
              <textarea
                rows={3}
                value={confirmationTemplate}
                onChange={(e) => setConfirmationTemplate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-teal-600 focus:outline-hidden"
              />
            </div>
          </div>
        )}

        {/* 8. LINK, QR CODE & DIVULGAÇÃO */}
        {activeSection === 8 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                8. Link Oficial, QR Code e Divulgação
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Endereço único de acesso garantindo isolamento total de identidade institucional.
              </p>
            </div>

            {/* Slug Editor */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Identificador de URL Oficial (Slug da Instituição)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500 select-none">#i/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(normalizeSlug(e.target.value))}
                  placeholder="ex: nome-da-instituicao"
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold focus:border-indigo-500 focus:outline-hidden"
                />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Este slug identifica inequivocamente a sua instituição no SIGAR PRO (também compatível com{' '}
                <code className="text-slate-800 dark:text-slate-300">#instituicoes/{slug}/inscricoes</code> e <code className="text-slate-800 dark:text-slate-300">/i/{slug}</code>).
              </p>
            </div>

            {/* Box Link & Ações */}
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/20 space-y-3">
              <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300 block">Endereço Público Completo:</span>
              <div className="p-3 rounded-lg bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-800 text-xs font-mono text-emerald-700 dark:text-emerald-400 select-all break-all">
                {publicUrl}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {copiedLink ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  {copiedLink ? 'Copiado para Área de Transferência!' : 'Copiar Link Oficial'}
                </button>

                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  Divulgar no WhatsApp
                </a>

                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Eye className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  Abrir como Candidato
                </a>
              </div>
            </div>

            {/* QR Code Simulado com Dados Reais */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-4">
              <div className="w-20 h-20 bg-white p-1 rounded-xl border border-slate-200 flex items-center justify-center shrink-0 shadow-sm">
                <RealQRCode value={publicUrl} size={68} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  QR Code Oficial para Cartazes e Panfletos
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Os candidatos podem escanear diretamente com a câmara do telemóvel para abrir a ficha de inscrição da {institution.name}.
                </p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="text-xs text-indigo-700 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
                >
                  Imprimir QR Code em Alta Resolução
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
