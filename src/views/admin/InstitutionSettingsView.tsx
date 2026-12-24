import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Save, 
  Image as ImageIcon, 
  MapPin, 
  Phone, 
  Mail, 
  Share2, 
  Hash, 
  Coins, 
  Clock, 
  Sliders, 
  FileText, 
  FileSpreadsheet, 
  Award, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  Sparkles, 
  Eye, 
  Upload, 
  Calendar, 
  DollarSign, 
  MessageSquare, 
  FileCheck, 
  ShieldCheck,
  RefreshCw,
  Stamp,
  PenTool,
  Globe,
  Palette,
  UserPlus,
  Copy,
  ExternalLink
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundManager } from '../../utils/audio';
import {
  CertificateCurricularStructure,
  CertificateSidedness,
  Institution,
  InstitutionCertificateType,
  InstitutionPrefixes,
  FinancialSettings,
  OnlineRegistrationConfig,
  toCanonicalRole
} from '../../types';
import { normalizeSlug } from '../../services/publicInstitutionService';
import { OnlineRegistrationSettingsPanel } from '../../components/settings/OnlineRegistrationSettingsPanel';
import { UserInvitationsPanel } from '../../components/auth/UserInvitationsPanel';
import { InstitutionLogoBadge } from '../../components/common/InstitutionLogoBadge';
import { DEFAULT_INSTITUTION_COLORS, resolveInstitutionIdentity } from '../../utils/institutionIdentity';
import { resolveDefaultInstitutionLogo } from '../../assets/institutionLogos';
import {
  compressImageToBase64,
  getUtf8ByteLength,
  MAX_INSTITUTION_BRANDING_TOTAL_BYTES,
  MAX_INSTITUTION_FAVICON_BYTES,
  MAX_INSTITUTION_LOGO_BYTES,
  validateInstitutionBrandingBudget,
  validateInstitutionalImageInput
} from '../../services/publicInstitutionService';

export const InstitutionSettingsView: React.FC = () => {
  const { activeInstitution, updateInstitution, activeRole } = useApp();
  const { success, error } = useToast();
  const { t, language } = useTranslation();

  const canonicalRole = toCanonicalRole(String(activeRole));
  const isSecretariaRole = canonicalRole === 'SECRETARIA';

  const [activeTab, setActiveTab] = useState<'geral' | 'prefixos' | 'assinatura_carimbo' | 'modelos' | 'regras_mensagens' | 'inscricoes_online' | 'utilizadores_convites'>(() =>
    isSecretariaRole ? 'inscricoes_online' : 'geral'
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<'logo' | 'emblem' | 'favicon' | null>(null);
  const canIssueInvites = ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(
    canonicalRole
  );

  useEffect(() => {
    if (isSecretariaRole && activeTab !== 'inscricoes_online' && activeTab !== 'utilizadores_convites') {
      setActiveTab('inscricoes_online');
    }
  }, [isSecretariaRole, activeTab]);

  const handleBrandingFileUpload = async (file: File | undefined, target: 'logo' | 'emblem' | 'favicon') => {
    if (!file) return;
    setUploadingAsset(target);
    try {
      const limit = target === 'favicon' ? MAX_INSTITUTION_FAVICON_BYTES : MAX_INSTITUTION_LOGO_BYTES;
      const dataUrl = await compressImageToBase64(file, limit);

      const candidateAssets = {
        logoUrl: target === 'logo' ? dataUrl : logoUrl,
        emblemUrl: target === 'emblem' ? dataUrl : emblemUrl,
        faviconUrl: target === 'favicon' ? dataUrl : faviconUrl,
        signatureUrl,
        stampUrl,
        carnetStaticQrUrl
      };
      const budgetCheck = validateInstitutionBrandingBudget(candidateAssets);
      if (!budgetCheck.valid) {
        soundManager.playError();
        error('Orçamento de Imagens Excedido', budgetCheck.error || 'O conjunto de imagens excede o limite do Firestore.');
        return;
      }

      if (target === 'logo') {
        const defaultCrests = new Set(
          [
            resolveDefaultInstitutionLogo(activeInstitution.id),
            resolveDefaultInstitutionLogo(activeInstitution.slug),
            resolveDefaultInstitutionLogo(activeInstitution.code),
          ].filter(Boolean)
        );
        const currentFav = faviconUrl.trim();
        if (!currentFav || currentFav === logoUrl.trim() || defaultCrests.has(currentFav)) {
          setFaviconUrl('');
        }
        setLogoUrl(dataUrl);
      } else if (target === 'emblem') {
        setEmblemUrl(dataUrl);
      } else {
        setFaviconUrl(dataUrl);
      }
      soundManager.playSuccess();
      success(
        'Imagem Carregada',
        `Imagem comprimida (${Math.round(getUtf8ByteLength(dataUrl) / 1024)} KB). Clique em "Salvar Alterações" para publicar no portal e documentos.`
      );
    } catch (err: any) {
      soundManager.playError();
      error('Erro no Carregamento', err?.message || 'Não foi possível processar o ficheiro de imagem.');
    } finally {
      setUploadingAsset(null);
    }
  };

  const identity = resolveInstitutionIdentity(activeInstitution);

  // Form states initialized with activeInstitution data
  const [name, setName] = useState(identity.hasInstitution ? identity.officialName : '');
  const [shortName, setShortName] = useState(activeInstitution.shortName || activeInstitution.sigla || '');
  const [code, setCode] = useState(activeInstitution.code || '');
  const [type, setType] = useState(activeInstitution.type || 'Centro de Formação Profissional');
  const [nuit, setNuit] = useState(activeInstitution.nuit || '');
  const [licenseNumber, setLicenseNumber] = useState(activeInstitution.licenseNumber || '');
  const [representativeName, setRepresentativeName] = useState(activeInstitution.representativeName || '');
  const [representativeRole, setRepresentativeRole] = useState(activeInstitution.representativeRole || '');
  const [phone, setPhone] = useState(activeInstitution.phone || '');
  const [phoneAlt, setPhoneAlt] = useState(activeInstitution.phoneAlt || '');
  const [email, setEmail] = useState(activeInstitution.email || '');
  const [whatsapp, setWhatsapp] = useState(activeInstitution.whatsapp || activeInstitution.whatsAppConfig?.phoneNumber || '');
  const [website, setWebsite] = useState(activeInstitution.website || '');
  const [facebook, setFacebook] = useState(activeInstitution.socialLinks?.facebook || '');
  const [instagram, setInstagram] = useState(activeInstitution.socialLinks?.instagram || '');
  const [linkedin, setLinkedin] = useState(activeInstitution.socialLinks?.linkedin || '');
  const [youtube, setYoutube] = useState(activeInstitution.socialLinks?.youtube || '');
  const [province, setProvince] = useState(activeInstitution.province || '');
  const [city, setCity] = useState(activeInstitution.city || '');
  const [address, setAddress] = useState(activeInstitution.address || '');
  const [logoUrl, setLogoUrl] = useState(identity.logoUrl);
  const [emblemUrl, setEmblemUrl] = useState(activeInstitution.emblemUrl || '');
  const [faviconUrl, setFaviconUrl] = useState(activeInstitution.faviconUrl || identity.faviconUrl || '');
  const [primaryColor, setPrimaryColor] = useState(identity.colors.primary);
  const [secondaryColor, setSecondaryColor] = useState(identity.colors.secondary);
  const [accentColor, setAccentColor] = useState(identity.colors.accent);
  const [currency, setCurrency] = useState(activeInstitution.currency || 'MT');
  const [timezone, setTimezone] = useState(activeInstitution.timezone || 'Africa/Maputo (GMT+2)');

  // Prefixes & Numbering
  const [prefixes, setPrefixes] = useState<InstitutionPrefixes>({
    studentPrefix: activeInstitution.prefixes?.studentPrefix || `${activeInstitution.code || 'INST'}-AL`,
    candidatePrefix: activeInstitution.prefixes?.candidatePrefix || `${activeInstitution.code || 'INST'}-CAND`,
    certificatePrefix: activeInstitution.prefixes?.certificatePrefix || `${activeInstitution.code || 'INST'}-CERT`,
    receiptPrefix: activeInstitution.prefixes?.receiptPrefix || `${activeInstitution.code || 'INST'}-REC`,
    contractPrefix: activeInstitution.prefixes?.contractPrefix || `${activeInstitution.code || 'INST'}-CTR`,
    invoicePrefix: activeInstitution.prefixes?.invoicePrefix || `${activeInstitution.code || 'INST'}-FT`,
    studentNextSeq: activeInstitution.prefixes?.studentNextSeq || 101,
    candidateNextSeq: activeInstitution.prefixes?.candidateNextSeq || 205,
    certificateNextSeq: activeInstitution.prefixes?.certificateNextSeq || 54,
    receiptNextSeq: activeInstitution.prefixes?.receiptNextSeq || 1420,
    contractNextSeq: activeInstitution.prefixes?.contractNextSeq || 88,
    zeroPadding: activeInstitution.prefixes?.zeroPadding || 4
  });

  // Signature & Stamp (no fake stock placeholder images or hardcoded names)
  const [signatureUrl, setSignatureUrl] = useState(identity.signatureUrl);
  const [signatoryName, setSignatoryName] = useState(activeInstitution.signatoryName || activeInstitution.representativeName || '');
  const [signatoryRole, setSignatoryRole] = useState(activeInstitution.signatoryRole || activeInstitution.representativeRole || '');
  const [stampUrl, setStampUrl] = useState(identity.stampUrl);
  const [stampText, setStampText] = useState(activeInstitution.stampText || '');
  const [showStampOnDocuments, setShowStampOnDocuments] = useState(activeInstitution.showStampOnDocuments ?? Boolean(identity.stampUrl || activeInstitution.stampText));
  const [showWatermarkOnReports, setShowWatermarkOnReports] = useState(activeInstitution.showWatermarkOnReports ?? false);
  const [requireCashRegisterOpen, setRequireCashRegisterOpen] = useState(activeInstitution.requireCashRegisterOpen ?? false);
  const [showSignatureOnDocs, setShowSignatureOnDocs] = useState(activeInstitution.showSignatureOnDocs ?? true);
  const [carnetStaticQrUrl, setCarnetStaticQrUrl] = useState(activeInstitution.carnetStaticQrUrl || '');

  // Document Models & Certificate Configuration
  const [defaultContractModel, setDefaultContractModel] = useState(activeInstitution.officialModels?.defaultContractModel || 'modelo_padrao_formacao');
  const [defaultDeclarationModel, setDefaultDeclarationModel] = useState(activeInstitution.officialModels?.defaultDeclarationModel || 'declaracao_com_notas_siverc');
  const [defaultCertificateModel, setDefaultCertificateModel] = useState(activeInstitution.officialModels?.defaultCertificateModel || 'certificado_diploma_nacional');
  const [certType, setCertType] = useState<InstitutionCertificateType>(activeInstitution.certificateConfig?.certificateType || 'certificado_profissional');
  const [certSidedness, setCertSidedness] = useState<CertificateSidedness>(activeInstitution.certificateConfig?.sidedness || 'frente_e_verso');
  const [certCurricular, setCertCurricular] = useState<CertificateCurricularStructure>(activeInstitution.certificateConfig?.curricularStructure || 'modulos');
  const [certShowGrades, setCertShowGrades] = useState(activeInstitution.certificateConfig?.showGradesOnBackOrTable ?? true);
  const [certShowHours, setCertShowHours] = useState(activeInstitution.certificateConfig?.showWorkloadHours ?? true);
  const [certIncludeQr, setCertIncludeQr] = useState(activeInstitution.certificateConfig?.includeQrVerification ?? true);
  const [certIncludeBookSheet, setCertIncludeBookSheet] = useState(activeInstitution.certificateConfig?.includeBookAndSheet ?? true);

  // Payment Rules & Messages
  const [dueDay, setDueDay] = useState(activeInstitution.financialSettings?.dueDay || 10);
  const [toleranceDays, setToleranceDays] = useState(activeInstitution.financialSettings?.toleranceDays || 5);
  const [fineAmount, setFineAmount] = useState(activeInstitution.financialSettings?.fineAmount || 250);
  const [finePercentage, setFinePercentage] = useState(activeInstitution.financialSettings?.finePercentage || 10);
  const [interestRateDaily, setInterestRateDaily] = useState(activeInstitution.financialSettings?.interestRateDaily || 0.5);
  const [maxFinePercentage, setMaxFinePercentage] = useState(activeInstitution.financialSettings?.maxFinePercentage || 30);
  const [familyDiscountPercentage, setFamilyDiscountPercentage] = useState(activeInstitution.financialSettings?.familyDiscountPercentage || 10);

  // Custom Messages (SMS / WhatsApp)
  const [welcomeMessage, setWelcomeMessage] = useState(
    activeInstitution.customMessages?.welcomeMessageTemplate ||
    `Prezado(a) {NOME}, bem-vindo(a) à {INSTITUICAO}! Sua matrícula no curso {CURSO} foi confirmada com o código {CODIGO}. Aceda ao portal: {PORTAL}`
  );
  const [dueReminderMessage, setDueReminderMessage] = useState(
    activeInstitution.customMessages?.dueReminderMessageTemplate ||
    `Olá {NOME}, informamos que a propina de {MES} vence no dia {DIA_VENCIMENTO}. Evite acréscimo de multas efetuando o pagamento via M-Pesa ou Conta Bancária.`
  );
  const [overdueMessage, setOverdueMessage] = useState(
    activeInstitution.customMessages?.overdueMessageTemplate ||
    `Aviso: Constatamos que a mensalidade de {MES} referente ao aluno {NOME} encontra-se vencida. Foi aplicada multa de {MULTA}. Regularize hoje mesmo.`
  );
  const [receiptMessage, setReceiptMessage] = useState(
    activeInstitution.customMessages?.receiptMessageTemplate ||
    `Recebemos com sucesso o pagamento de {VALOR} referente a {SERVICO}. Recibo emitido: #{NUMERO_RECIBO}. Obrigado, {INSTITUICAO}.`
  );

  // Sync local form fields whenever activeInstitution switches (e.g. Super Admin switching institution)
  useEffect(() => {
    const resolved = resolveInstitutionIdentity(activeInstitution);
    const codePrefix = activeInstitution.code || 'INST';
    setName(resolved.hasInstitution ? resolved.officialName : '');
    setShortName(activeInstitution.shortName || activeInstitution.sigla || '');
    setCode(activeInstitution.code || '');
    setType(activeInstitution.type || 'Centro de Formação Profissional');
    setNuit(activeInstitution.nuit || '');
    setLicenseNumber(activeInstitution.licenseNumber || '');
    setRepresentativeName(activeInstitution.representativeName || '');
    setRepresentativeRole(activeInstitution.representativeRole || '');
    setPhone(activeInstitution.phone || '');
    setPhoneAlt(activeInstitution.phoneAlt || '');
    setEmail(activeInstitution.email || '');
    setWhatsapp(activeInstitution.whatsapp || activeInstitution.whatsAppConfig?.phoneNumber || '');
    setWebsite(activeInstitution.website || '');
    setFacebook(activeInstitution.socialLinks?.facebook || '');
    setInstagram(activeInstitution.socialLinks?.instagram || '');
    setLinkedin(activeInstitution.socialLinks?.linkedin || '');
    setYoutube(activeInstitution.socialLinks?.youtube || '');
    setProvince(activeInstitution.province || '');
    setCity(activeInstitution.city || '');
    setAddress(activeInstitution.address || '');
    setLogoUrl(resolved.logoUrl);
    setEmblemUrl(activeInstitution.emblemUrl || '');
    setFaviconUrl(activeInstitution.faviconUrl || resolved.faviconUrl || '');
    setPrimaryColor(resolved.colors.primary);
    setSecondaryColor(resolved.colors.secondary);
    setAccentColor(resolved.colors.accent);
    setCurrency(activeInstitution.currency || 'MT');
    setTimezone(activeInstitution.timezone || 'Africa/Maputo (GMT+2)');

    setPrefixes({
      studentPrefix: activeInstitution.prefixes?.studentPrefix || `${codePrefix}-AL`,
      candidatePrefix: activeInstitution.prefixes?.candidatePrefix || `${codePrefix}-CAND`,
      certificatePrefix: activeInstitution.prefixes?.certificatePrefix || `${codePrefix}-CERT`,
      receiptPrefix: activeInstitution.prefixes?.receiptPrefix || `${codePrefix}-REC`,
      contractPrefix: activeInstitution.prefixes?.contractPrefix || `${codePrefix}-CTR`,
      invoicePrefix: activeInstitution.prefixes?.invoicePrefix || `${codePrefix}-FT`,
      studentNextSeq: activeInstitution.prefixes?.studentNextSeq || 101,
      candidateNextSeq: activeInstitution.prefixes?.candidateNextSeq || 205,
      certificateNextSeq: activeInstitution.prefixes?.certificateNextSeq || 54,
      receiptNextSeq: activeInstitution.prefixes?.receiptNextSeq || 1420,
      contractNextSeq: activeInstitution.prefixes?.contractNextSeq || 88,
      zeroPadding: activeInstitution.prefixes?.zeroPadding || 4
    });

    setSignatureUrl(resolved.signatureUrl);
    setSignatoryName(activeInstitution.signatoryName || activeInstitution.representativeName || '');
    setSignatoryRole(activeInstitution.signatoryRole || activeInstitution.representativeRole || '');
    setStampUrl(resolved.stampUrl);
    setStampText(activeInstitution.stampText || '');
    setShowStampOnDocuments(activeInstitution.showStampOnDocuments ?? Boolean(resolved.stampUrl || activeInstitution.stampText));
    setShowWatermarkOnReports(activeInstitution.showWatermarkOnReports ?? false);
    setRequireCashRegisterOpen(activeInstitution.requireCashRegisterOpen ?? false);
    setShowSignatureOnDocs(activeInstitution.showSignatureOnDocs ?? true);
    setCarnetStaticQrUrl(activeInstitution.carnetStaticQrUrl || '');

    setDefaultContractModel(activeInstitution.officialModels?.defaultContractModel || 'modelo_padrao_formacao');
    setDefaultDeclarationModel(activeInstitution.officialModels?.defaultDeclarationModel || 'declaracao_com_notas_siverc');
    setDefaultCertificateModel(activeInstitution.officialModels?.defaultCertificateModel || 'certificado_diploma_nacional');
    setCertType(activeInstitution.certificateConfig?.certificateType || 'certificado_profissional');
    setCertSidedness(activeInstitution.certificateConfig?.sidedness || 'frente_e_verso');
    setCertCurricular(activeInstitution.certificateConfig?.curricularStructure || 'modulos');
    setCertShowGrades(activeInstitution.certificateConfig?.showGradesOnBackOrTable ?? true);
    setCertShowHours(activeInstitution.certificateConfig?.showWorkloadHours ?? true);
    setCertIncludeQr(activeInstitution.certificateConfig?.includeQrVerification ?? true);
    setCertIncludeBookSheet(activeInstitution.certificateConfig?.includeBookAndSheet ?? true);

    setDueDay(activeInstitution.financialSettings?.dueDay || 10);
    setToleranceDays(activeInstitution.financialSettings?.toleranceDays || 5);
    setFineAmount(activeInstitution.financialSettings?.fineAmount || 250);
    setFinePercentage(activeInstitution.financialSettings?.finePercentage || 10);
    setInterestRateDaily(activeInstitution.financialSettings?.interestRateDaily || 0.5);
    setMaxFinePercentage(activeInstitution.financialSettings?.maxFinePercentage || 30);
    setFamilyDiscountPercentage(activeInstitution.financialSettings?.familyDiscountPercentage || 10);

    setWelcomeMessage(
      activeInstitution.customMessages?.welcomeMessageTemplate ||
      `Prezado(a) {NOME}, bem-vindo(a) à {INSTITUICAO}! Sua matrícula no curso {CURSO} foi confirmada com o código {CODIGO}. Aceda ao portal: {PORTAL}`
    );
    setDueReminderMessage(
      activeInstitution.customMessages?.dueReminderMessageTemplate ||
      `Olá {NOME}, informamos que a propina de {MES} vence no dia {DIA_VENCIMENTO}. Evite acréscimo de multas efetuando o pagamento via M-Pesa ou Conta Bancária.`
    );
    setOverdueMessage(
      activeInstitution.customMessages?.overdueMessageTemplate ||
      `Aviso: Constatamos que a mensalidade de {MES} referente ao aluno {NOME} encontra-se vencida. Foi aplicada multa de {MULTA}. Regularize hoje mesmo.`
    );
    setReceiptMessage(
      activeInstitution.customMessages?.receiptMessageTemplate ||
      `Recebemos com sucesso o pagamento de {VALOR} referente a {SERVICO}. Recibo emitido: #{NUMERO_RECIBO}. Obrigado, {INSTITUICAO}.`
    );
  }, [activeInstitution]);

  const formatPreviewCode = (prefix: string, seq: number, padding: number) => {
    return `${prefix}-${String(seq).padStart(padding, '0')}`;
  };

  const handleSaveAll = async () => {
    if (!activeInstitution?.id) {
      error('Sem instituição ativa', 'Selecione uma instituição válida antes de salvar configurações.');
      return;
    }

    const brandingCheck = validateInstitutionBrandingBudget({
      logoUrl,
      emblemUrl,
      faviconUrl,
      signatureUrl,
      stampUrl,
      carnetStaticQrUrl
    });
    if (!brandingCheck.valid) {
      soundManager.playError();
      error('Validação de Imagens Institucionais', brandingCheck.error || 'Uma ou mais imagens ultrapassam os limites permitidos.');
      return;
    }

    const cleanLogo = validateInstitutionalImageInput(logoUrl, { maxBytes: MAX_INSTITUTION_LOGO_BYTES, label: 'Logótipo' }).normalized;
    const cleanEmblem = validateInstitutionalImageInput(emblemUrl, { maxBytes: MAX_INSTITUTION_LOGO_BYTES, label: 'Emblema' }).normalized;
    const rawCleanFavicon = validateInstitutionalImageInput(faviconUrl, { maxBytes: MAX_INSTITUTION_FAVICON_BYTES, label: 'Favicon' }).normalized;
    const defaultCrests = new Set(
      [
        resolveDefaultInstitutionLogo(activeInstitution.id),
        resolveDefaultInstitutionLogo(activeInstitution.slug),
        resolveDefaultInstitutionLogo(activeInstitution.code),
      ].filter(Boolean)
    );
    const cleanFavicon =
      cleanLogo && !defaultCrests.has(cleanLogo) && defaultCrests.has(rawCleanFavicon)
        ? ''
        : rawCleanFavicon;

    setSaving(true);
    try {
      const updatedData: Partial<Institution> = {
        name,
        shortName: shortName.trim(),
        sigla: shortName.trim() || activeInstitution.sigla,
        code,
        type: type as any,
        nuit,
        licenseNumber,
        representativeName,
        representativeRole,
        phone,
        phoneAlt,
        email,
        whatsapp,
        website: website.trim(),
        socialLinks: {
          facebook: facebook.trim(),
          instagram: instagram.trim(),
          linkedin: linkedin.trim(),
          youtube: youtube.trim(),
        },
        province,
        city,
        address,
        logoUrl: cleanLogo,
        emblemUrl: cleanEmblem,
        faviconUrl: cleanFavicon,
        institutionalColors: {
          primary: primaryColor || DEFAULT_INSTITUTION_COLORS.primary,
          secondary: secondaryColor || DEFAULT_INSTITUTION_COLORS.secondary,
          accent: accentColor || DEFAULT_INSTITUTION_COLORS.accent,
        },
        currency,
        timezone,
        prefixes: {
          ...prefixes
        },
        signatureUrl,
        signatoryName,
        signatoryRole,
        stampUrl,
        stampText,
        showStampOnDocuments,
        showWatermarkOnReports,
        requireCashRegisterOpen,
        showSignatureOnDocs,
        carnetStaticQrUrl: carnetStaticQrUrl.trim(),
        officialModels: {
          defaultContractModel,
          defaultDeclarationModel,
          defaultCertificateModel
        },
        certificateConfig: {
          certificateType: certType,
          sidedness: certSidedness,
          curricularStructure: certCurricular,
          showGradesOnBackOrTable: certShowGrades,
          showWorkloadHours: certShowHours,
          includeQrVerification: certIncludeQr,
          includeBookAndSheet: certIncludeBookSheet,
          officialModel: defaultCertificateModel
        },
        financialSettings: {
          ...activeInstitution.financialSettings,
          dueDay,
          toleranceDays,
          fineAmount,
          finePercentage,
          interestRateDaily,
          maxFinePercentage,
          familyDiscountPercentage
        },
        customMessages: {
          welcomeMessageTemplate: welcomeMessage,
          dueReminderMessageTemplate: dueReminderMessage,
          overdueMessageTemplate: overdueMessage,
          receiptMessageTemplate: receiptMessage
        }
      };

      const syncRes = await updateInstitution(activeInstitution.id, updatedData);
      if (syncRes.status === 'success') {
        soundManager.playSuccess();
        success(
          t('common.success', 'Configurações Atualizadas'),
          t('common.saved', 'Os dados e parâmetros da instituição foram salvos e sincronizados com sucesso!')
        );
      }
    } catch (err: any) {
      error(t('action.cancel', 'Erro ao Salvar'), err.message || 'Falha ao gravar parâmetros.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 pb-16">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 font-mono">
                {t('institution.code', 'Código')}: {activeInstitution.code}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                {activeInstitution.status}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {language.toUpperCase()}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
              <InstitutionLogoBadge institution={activeInstitution} size="md" rounded="xl" />
              <span>{t('institution.title', 'Configurações da Instituição')}</span>
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1 max-w-3xl">
              {identity.hasInstitution ? `${identity.officialName} — ` : ''}
              {isSecretariaRole
                ? 'Gestão do portal público de inscrições online, cursos, vagas e convites de utilizadores.'
                : t('institution.subtitle', 'Configure identidade visual, contactos, prefixos, assinaturas, carimbo oficial, modelos de documentos e mensagens.')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const instSlug = normalizeSlug(
                activeInstitution.slug || activeInstitution.sigla || activeInstitution.shortName || activeInstitution.name || activeInstitution.code || activeInstitution.id
              );
              const portalUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/i/${instSlug}`;
              return (
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                  <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">/i/{instSlug}</span>
                  <button
                    type="button"
                    title="Copiar link do portal de inscrições"
                    onClick={() => {
                      navigator.clipboard?.writeText(portalUrl);
                      success('Link Copiado', portalUrl);
                    }}
                    className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={`/i/${instSlug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir portal de inscrições em novo separador"
                    className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 inline-flex items-center"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })()}
            {activeTab !== 'inscricoes_online' && activeTab !== 'utilizadores_convites' && !isSecretariaRole && (
              <button
                onClick={handleSaveAll}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-bold text-sm shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t('action.saving', 'A salvar...')}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t('action.save', 'Salvar Alterações')}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 overflow-x-auto pb-1 border-t border-slate-200 dark:border-slate-800 pt-4">
          {!isSecretariaRole && (
            <>
              <button
                onClick={() => setActiveTab('geral')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'geral'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>{t('institution.tab_general', 'Identidade & Contactos')}</span>
              </button>

              <button
                onClick={() => setActiveTab('prefixos')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'prefixos'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Hash className="w-4 h-4" />
                <span>{t('institution.tab_prefixes', 'Prefixos & Numeração')}</span>
              </button>

              <button
                onClick={() => setActiveTab('assinatura_carimbo')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'assinatura_carimbo'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Stamp className="w-4 h-4" />
                <span>{t('institution.tab_stamps', 'Assinatura & Carimbo')}</span>
              </button>

              <button
                onClick={() => setActiveTab('modelos')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'modelos'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>{t('institution.tab_templates', 'Modelos Oficiais')}</span>
              </button>

              <button
                onClick={() => setActiveTab('regras_mensagens')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === 'regras_mensagens'
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>{t('institution.tab_rules', 'Regras & Mensagens')}</span>
              </button>
            </>
          )}

          <button
            onClick={() => setActiveTab('inscricoes_online')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'inscricoes_online'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Inscrições Online &amp; Portal</span>
          </button>

          {canIssueInvites && (
            <button
              onClick={() => setActiveTab('utilizadores_convites')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'utilizadores_convites'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Utilizadores &amp; Convites</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Identidade & Contactos */}
      {activeTab === 'geral' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Logo & Visual Identity */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-blue-400" />
              {t('institution.logo', 'Logótipo Institucional')}
            </h3>

            <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-blue-500/50 rounded-2xl bg-slate-50 dark:bg-slate-950/50 transition-all">
              {logoUrl ? (
                <div className="space-y-4 text-center">
                  <img
                    src={logoUrl}
                    alt="Logo da Instituição"
                    className="h-28 max-w-full object-contain mx-auto rounded-xl p-2 bg-slate-900 border border-slate-700 shadow-md"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-xs text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Logo Ativo
                    </span>
                    <button
                      onClick={() => setLogoUrl('')}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto border border-blue-500/20">
                    <Building2 className="w-8 h-8" />
                  </div>
                  <p className="text-xs text-slate-400">Nenhum logótipo definido</p>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('institution.logo', 'Logótipo Institucional')} (Upload ou URL)
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-[11px] font-semibold cursor-pointer transition-colors">
                  <Upload className="w-3 h-3" />
                  <span>{uploadingAsset === 'logo' ? 'A processar...' : 'Carregar Ficheiro'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      handleBrandingFileUpload(e.target.files?.[0], 'logo');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://exemplo.co.mz/logo.png ou carregue um ficheiro"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {t('institution.logo_tip', 'Recomendado formato PNG transparente com dimensões de 400x120px.')}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Símbolo / Emblema Alternativo (Opcional)
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer transition-colors">
                  <Upload className="w-3 h-3" />
                  <span>{uploadingAsset === 'emblem' ? 'A processar...' : 'Carregar'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      handleBrandingFileUpload(e.target.files?.[0], 'emblem');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <input
                type="text"
                value={emblemUrl}
                onChange={(e) => setEmblemUrl(e.target.value)}
                placeholder="https://exemplo.co.mz/emblema.png"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Favicon dos Portais Públicos (Opcional)
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer transition-colors">
                  <Upload className="w-3 h-3" />
                  <span>{uploadingAsset === 'favicon' ? 'A processar...' : 'Carregar'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/x-icon,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      handleBrandingFileUpload(e.target.files?.[0], 'favicon');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <input
                type="text"
                value={faviconUrl}
                onChange={(e) => setFaviconUrl(e.target.value)}
                placeholder="https://exemplo.co.mz/favicon.ico"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Usado automaticamente no separador do navegador do Portal de Pagamentos e Portal de Inscrições. Se vazio, usa o logótipo.
              </p>
            </div>

            {(() => {
              const currentBudget = validateInstitutionBrandingBudget({
                logoUrl,
                emblemUrl,
                faviconUrl,
                signatureUrl,
                stampUrl,
                carnetStaticQrUrl
              });
              const pct = Math.min(100, Math.round((currentBudget.totalBytes / MAX_INSTITUTION_BRANDING_TOTAL_BYTES) * 100));
              return (
                <div className={`p-3 rounded-xl border text-[11px] ${
                  currentBudget.valid
                    ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                }`}>
                  <div className="flex items-center justify-between font-mono mb-1">
                    <span>Espaço de Identidade Visual (Firestore)</span>
                    <span className={currentBudget.valid ? 'text-emerald-400' : 'text-rose-400 font-bold'}>
                      {Math.round(currentBudget.totalBytes / 1024)} KB / {Math.round(MAX_INSTITUTION_BRANDING_TOTAL_BYTES / 1024)} KB
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${currentBudget.valid ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {!currentBudget.valid && currentBudget.error && (
                    <p className="mt-1.5 text-rose-300">{currentBudget.error}</p>
                  )}
                </div>
              );
            })()}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-purple-400" />
                Cores Institucionais
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="block text-[10px] text-slate-400 mb-1">Primária</span>
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 uppercase">{primaryColor}</span>
                  </div>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 mb-1">Secundária</span>
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 uppercase">{secondaryColor}</span>
                  </div>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 mb-1">Destaque</span>
                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                    />
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 uppercase">{accentColor}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  {t('institution.currency', 'Moeda Padrão')}
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:border-blue-500 focus:outline-hidden cursor-pointer"
                >
                  <option value="MT">Metical Moçambicano (MT / MZN)</option>
                  <option value="USD">Dólar Americano ($ USD)</option>
                  <option value="EUR">Euro (€ EUR)</option>
                  <option value="ZAR">Rand Sul-Africano (R ZAR)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  {t('institution.timezone', 'Fuso Horário')}
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 focus:outline-hidden cursor-pointer"
                >
                  <option value="Africa/Maputo (GMT+2)">Maputo, Moçambique (GMT+2 / CAT)</option>
                  <option value="Africa/Luanda (GMT+1)">Luanda, Angola (GMT+1 / WAT)</option>
                  <option value="Europe/Lisbon (GMT+0)">Lisboa, Portugal (GMT+0 / WET)</option>
                  <option value="UTC">UTC Padrão Internacional (GMT+0)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Dados Principais e Fiscais */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-400" />
              {t('institution.name', 'Dados Cadastrais e Fiscais')}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.name', 'Nome Oficial da Instituição')} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Nome oficial completo da instituição"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nome Abreviado / Sigla Institucional
                </label>
                <input
                  type="text"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  placeholder="Ex: Céu Azul / CFTPM"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.code', 'Código da Instituição')} *
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Ex: INST-001"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono font-bold focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.type', 'Tipo de Instituição')}
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden cursor-pointer"
                >
                  <option value="Centro de Formação Profissional">Centro de Formação Profissional</option>
                  <option value="Instituto Técnico Médio">Instituto Técnico Médio</option>
                  <option value="Instituto Politécnico Superior">Instituto Politécnico Superior</option>
                  <option value="Universidade / Faculdade">Universidade / Faculdade</option>
                  <option value="Colégio / Escola Primária e Secundária">Colégio / Escola Primária e Secundária</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.nuit', 'NUIT da Instituição')} *
                </label>
                <input
                  type="text"
                  value={nuit}
                  onChange={(e) => setNuit(e.target.value)}
                  placeholder="Ex: 400192837"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.license', 'Alvará / Registro Ministerial')}
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="Ex: Reg. MINEDH-0842/2021"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.representative_name', 'Diretor(a) / Representante Legal')}
                </label>
                <input
                  type="text"
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value)}
                  placeholder="Ex: Dr. Alberto Mondlane"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('institution.representative_role', 'Cargo / Título')}
                </label>
                <input
                  type="text"
                  value={representativeRole}
                  onChange={(e) => setRepresentativeRole(e.target.value)}
                  placeholder="Ex: Diretor Executivo"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Contactos e Endereço */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-blue-400" />
                Contactos e Localização
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.phone', 'Telefone Principal')}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+258 21 400 120"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.phone_alt', 'Contacto Secundário')}
                  </label>
                  <input
                    type="text"
                    value={phoneAlt}
                    onChange={(e) => setPhoneAlt(e.target.value)}
                    placeholder="+258 84 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.whatsapp', 'WhatsApp Oficial')}
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+258 84 900 1200"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.email', 'Email Oficial')}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="secretaria@cftpm.ac.mz"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.province', 'Província')}
                  </label>
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Maputo Cidade"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    {t('institution.address', 'Endereço Físico (Rua, Bairro, Nº)')}
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Endereço físico completo da instituição"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Website Institucional
                  </label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://www.instituicao.ac.mz"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Facebook / Instagram
                  </label>
                  <input
                    type="text"
                    value={facebook}
                    onChange={(e) => setFacebook(e.target.value)}
                    placeholder="URL Facebook institucional"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden mb-1.5"
                  />
                  <input
                    type="text"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="URL Instagram institucional"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    LinkedIn / YouTube
                  </label>
                  <input
                    type="text"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="URL LinkedIn institucional"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden mb-1.5"
                  />
                  <input
                    type="text"
                    value={youtube}
                    onChange={(e) => setYoutube(e.target.value)}
                    placeholder="URL YouTube institucional"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Prefixos & Numeração */}
      {activeTab === 'prefixos' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Hash className="w-5 h-5 text-cyan-400" />
                {t('prefixes.title', 'Prefixos e Numeração Sequencial')}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {t('prefixes.subtitle', 'Configure os padrões alfanuméricos e o próximo número sequencial para estudantes, candidatos, certificados e faturas.')}
              </p>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono font-bold">
              Padding: {prefixes.zeroPadding || 4} Dígitos
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Estudante */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.student', 'Estudantes')}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300">
                  {formatPreviewCode(prefixes.studentPrefix, prefixes.studentNextSeq || 1, prefixes.zeroPadding || 4)}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Prefixo</label>
                <input
                  type="text"
                  value={prefixes.studentPrefix}
                  onChange={(e) => setPrefixes({ ...prefixes, studentPrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{t('prefixes.student_next', 'Próximo Sequencial')}</label>
                <input
                  type="number"
                  value={prefixes.studentNextSeq || 1}
                  onChange={(e) => setPrefixes({ ...prefixes, studentNextSeq: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>

            {/* Candidato */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.candidate', 'Candidatos')}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                  {formatPreviewCode(prefixes.candidatePrefix || 'CAND', prefixes.candidateNextSeq || 1, prefixes.zeroPadding || 4)}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Prefixo</label>
                <input
                  type="text"
                  value={prefixes.candidatePrefix || ''}
                  onChange={(e) => setPrefixes({ ...prefixes, candidatePrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{t('prefixes.candidate_next', 'Próximo Sequencial')}</label>
                <input
                  type="number"
                  value={prefixes.candidateNextSeq || 1}
                  onChange={(e) => setPrefixes({ ...prefixes, candidateNextSeq: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>

            {/* Certificado */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.certificate', 'Certificados')}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300">
                  {formatPreviewCode(prefixes.certificatePrefix, prefixes.certificateNextSeq || 1, prefixes.zeroPadding || 4)}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Prefixo</label>
                <input
                  type="text"
                  value={prefixes.certificatePrefix}
                  onChange={(e) => setPrefixes({ ...prefixes, certificatePrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{t('prefixes.certificate_next', 'Próximo Sequencial')}</label>
                <input
                  type="number"
                  value={prefixes.certificateNextSeq || 1}
                  onChange={(e) => setPrefixes({ ...prefixes, certificateNextSeq: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>

            {/* Recibo */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.receipt', 'Recibos Financeiros')}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300">
                  {formatPreviewCode(prefixes.receiptPrefix, prefixes.receiptNextSeq || 1, prefixes.zeroPadding || 4)}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Prefixo</label>
                <input
                  type="text"
                  value={prefixes.receiptPrefix}
                  onChange={(e) => setPrefixes({ ...prefixes, receiptPrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{t('prefixes.receipt_next', 'Próximo Sequencial')}</label>
                <input
                  type="number"
                  value={prefixes.receiptNextSeq || 1}
                  onChange={(e) => setPrefixes({ ...prefixes, receiptNextSeq: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>

            {/* Contrato */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.contract', 'Contratos de Formação')}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-pink-500/20 text-pink-300">
                  {formatPreviewCode(prefixes.contractPrefix, prefixes.contractNextSeq || 1, prefixes.zeroPadding || 4)}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Prefixo</label>
                <input
                  type="text"
                  value={prefixes.contractPrefix}
                  onChange={(e) => setPrefixes({ ...prefixes, contractPrefix: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">{t('prefixes.contract_next', 'Próximo Sequencial')}</label>
                <input
                  type="number"
                  value={prefixes.contractNextSeq || 1}
                  onChange={(e) => setPrefixes({ ...prefixes, contractNextSeq: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>

            {/* Configuração de Padding de Zeros */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <span className="text-xs font-bold text-slate-900 dark:text-white">{t('prefixes.zero_padding', 'Formato de Zeros à Esquerda')}</span>
              <p className="text-[11px] text-slate-400">
                Quantidade mínima de dígitos nos códigos gerados.
              </p>
              <div>
                <select
                  value={prefixes.zeroPadding || 4}
                  onChange={(e) => setPrefixes({ ...prefixes, zeroPadding: parseInt(e.target.value) || 4 })}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-bold focus:outline-hidden"
                >
                  <option value={3}>3 Dígitos (ex: 001, 042)</option>
                  <option value={4}>4 Dígitos (ex: 0001, 0142)</option>
                  <option value={5}>5 Dígitos (ex: 00001, 00142)</option>
                  <option value={6}>6 Dígitos (ex: 000001, 000142)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Assinatura & Carimbo */}
      {activeTab === 'assinatura_carimbo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Assinatura Digital do Diretor */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PenTool className="w-5 h-5 text-amber-400" />
              {t('stamps.signature_title', 'Assinatura Digital do Diretor')}
            </h3>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <div className="h-28 flex items-center justify-center bg-white rounded-lg border border-slate-200 dark:border-slate-700 p-2">
                {signatureUrl ? (
                  <img
                    src={signatureUrl}
                    alt="Assinatura Digital"
                    className="max-h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs text-slate-500 italic">Nenhuma assinatura carregada</span>
                )}
              </div>
              <div className="text-xs text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2">
                <span className="font-bold text-slate-900 dark:text-white block">{signatoryName}</span>
                <span className="text-slate-400 text-[11px]">{signatoryRole}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('stamps.signature_name', 'Nome do Signatário')}
                </label>
                <input
                  type="text"
                  value={signatoryName}
                  onChange={(e) => setSignatoryName(e.target.value)}
                  placeholder="Nome completo do signatário oficial"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('stamps.signature_role', 'Cargo / Função na Assinatura')}
                </label>
                <input
                  type="text"
                  value={signatoryRole}
                  onChange={(e) => setSignatoryRole(e.target.value)}
                  placeholder="Diretor Geral e Pedagógico"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('stamps.signature_url', 'URL da Imagem da Assinatura')} (Fundo transparente)
                </label>
                <input
                  type="text"
                  value={signatureUrl}
                  onChange={(e) => setSignatureUrl(e.target.value)}
                  placeholder="https://exemplo.co.mz/assinatura.png"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Carimbo Oficial */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Stamp className="w-5 h-5 text-cyan-400" />
              {t('stamps.stamp_title', 'Carimbo Oficial Institucional')}
            </h3>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <div className="h-28 flex items-center justify-center bg-white/5 rounded-lg border border-slate-700/50 p-2">
                {stampUrl ? (
                  <div className="relative inline-block">
                    <img
                      src={stampUrl}
                      alt="Carimbo Oficial"
                      className="max-h-24 w-24 object-contain rounded-full border-2 border-dashed border-cyan-400/50 p-1 filter drop-shadow-md"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-[8px] font-black text-cyan-400 uppercase tracking-widest bg-black/70 px-1 py-0.5 rounded rotate-[-15deg]">
                        AUTÊNTICO
                      </span>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 italic">Nenhum carimbo carregado</span>
                )}
              </div>
              <p className="text-[11px] text-cyan-400 font-mono font-bold truncate">
                {stampText}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('stamps.stamp_url', 'URL da Imagem do Carimbo')} (PNG Circular)
                </label>
                <input
                  type="text"
                  value={stampUrl}
                  onChange={(e) => setStampUrl(e.target.value)}
                  placeholder="https://exemplo.co.mz/carimbo.png"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('stamps.stamp_text', 'Texto de Autenticidade Gravado')}
                </label>
                <input
                  type="text"
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  placeholder="Ex: CFTPM • AUTENTICADO • MINEDH"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 space-y-2.5">
                <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showStampOnDocuments}
                    onChange={(e) => setShowStampOnDocuments(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-0 focus:outline-hidden"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {t('stamps.show_on_docs', 'Carimbar Documentos Automaticamente')}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Adicionar carimbo e assinatura digital em certificados, declarações e boletins PDF gerados.
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSignatureOnDocs}
                    onChange={(e) => setShowSignatureOnDocs(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-0 focus:outline-hidden"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      Exibir Assinatura em Documentos e Carnês
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Mostra a assinatura e cargo do responsável no rodapé de carnês A4 e recibos oficiais.
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showWatermarkOnReports}
                    onChange={(e) => setShowWatermarkOnReports(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-0 focus:outline-hidden"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      Exibir Marca d&apos;Água do Logótipo/Sigla nos Relatórios e Carnês
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Adiciona uma marca d&apos;água institucional subtil em impressões A4 para dificultar adulterações.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Modelos Oficiais */}
      {activeTab === 'modelos' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-purple-400" />
              {t('templates.title', 'Modelos de Documentos e Termos Oficiais')}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {t('templates.subtitle', 'Configure os modelos base utilizados pelo SIVEC e pelo Módulo de Contratos para novas emissões.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('templates.contract_model', 'Contrato de Matrícula')}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Termo de prestação de serviços educacionais e compromisso de pagamento.
                </p>
              </div>
              <select
                value={defaultContractModel}
                onChange={(e) => setDefaultContractModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-semibold focus:outline-hidden"
              >
                <option value="modelo_padrao_formacao">Contrato Padrão de Formação Profissional (2026)</option>
                <option value="modelo_ensino_superior">Contrato de Graduação / Ensino Superior</option>
                <option value="modelo_bolseiro_convenio">Contrato com Cláusula de Convênio / Empresa</option>
              </select>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('templates.declaration_model', 'Declaração de Matrícula')}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Declarações formais com QR Code de verificação SIVEC integrado.
                </p>
              </div>
              <select
                value={defaultDeclarationModel}
                onChange={(e) => setDefaultDeclarationModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-semibold focus:outline-hidden"
              >
                <option value="declaracao_com_notas_siverc">Declaração com Pautas / Notas e Selo Digital</option>
                <option value="declaracao_simples_frequencia">Declaração Simples de Frequência Escolar</option>
                <option value="declaracao_fim_estudos">Declaração de Conclusão de Nível / Habilitações</option>
              </select>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('templates.certificate_model', 'Certificado de Formação')}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Layout de diploma com bordas clássicas, marcas de segurança e QR Code SIVEC.
                </p>
              </div>
              <select
                value={defaultCertificateModel}
                onChange={(e) => setDefaultCertificateModel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs font-semibold focus:outline-hidden"
              >
                <option value="certificado_diploma_nacional">Certificado Oficial Padrão Moçambique (A4 Horizontal)</option>
                <option value="certificado_moderno_dark">Certificado Moderno Executive SIVEC (A4 Horizontal)</option>
                <option value="certificado_participacao_workshop">Certificado de Participação / Workshop (A4)</option>
              </select>
            </div>
          </div>

          {/* Estrutura SIVEC dos Certificados: Tipo, Frente & Verso, Módulos vs Disciplinas */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Regras de Impressão &amp; Estrutura Curricular dos Certificados
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tipo de Certificado Padrão
                </label>
                <select
                  value={certType}
                  onChange={(e) => setCertType(e.target.value as InstitutionCertificateType)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                >
                  <option value="certificado_profissional">Certificado de Formação Profissional</option>
                  <option value="diploma_tecnico">Diploma Técnico / Graduação</option>
                  <option value="certificado_modular">Certificado Modular</option>
                  <option value="certificado_academico">Certificado Académico / Escolar</option>
                  <option value="declaracao_com_notas">Declaração com Notas</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Formato das Páginas (Frente / Verso)
                </label>
                <select
                  value={certSidedness}
                  onChange={(e) => setCertSidedness(e.target.value as CertificateSidedness)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                >
                  <option value="frente_e_verso">Frente e Verso (Frente + Matriz no Verso)</option>
                  <option value="frente_unica">Frente Única (1 Página Compacta)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Organização Curricular no Certificado
                </label>
                <select
                  value={certCurricular}
                  onChange={(e) => setCertCurricular(e.target.value as CertificateCurricularStructure)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                >
                  <option value="modulos">Por Módulos</option>
                  <option value="disciplinas">Por Disciplinas</option>
                  <option value="ambos">Módulos &amp; Disciplinas (Ambos)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={certShowGrades} onChange={(e) => setCertShowGrades(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                <span>Mostrar Notas/Médias</span>
              </label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={certShowHours} onChange={(e) => setCertShowHours(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                <span>Mostrar Carga Horária</span>
              </label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={certIncludeQr} onChange={(e) => setCertIncludeQr(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                <span>QR Code SIVEC Verificável</span>
              </label>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={certIncludeBookSheet} onChange={(e) => setCertIncludeBookSheet(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                <span>Livro, Folha &amp; Assento</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Regras de Pagamento & Mensagens */}
      {activeTab === 'regras_mensagens' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Regras de Pagamento, Vencimento & Multa */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              Regras de Vencimento e Multas
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.due_day', 'Dia de Vencimento da Propina')}
                </label>
                <select
                  value={dueDay}
                  onChange={(e) => setDueDay(parseInt(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:outline-hidden"
                >
                  <option value={5}>Dia 05 de cada mês</option>
                  <option value={10}>Dia 10 de cada mês</option>
                  <option value={15}>Dia 15 de cada mês</option>
                  <option value={20}>Dia 20 de cada mês</option>
                  <option value={25}>Dia 25 de cada mês</option>
                  <option value={30}>Último dia do mês</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.tolerance_days', 'Dias de Tolerância')}
                </label>
                <input
                  type="number"
                  value={toleranceDays}
                  onChange={(e) => setToleranceDays(parseInt(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.fine_amount', 'Multa Fixa por Atraso')} (MT)
                </label>
                <input
                  type="number"
                  value={fineAmount}
                  onChange={(e) => setFineAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold text-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.fine_percentage', 'Multa Percentual')} (%)
                </label>
                <input
                  type="number"
                  value={finePercentage}
                  onChange={(e) => setFinePercentage(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold text-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.daily_interest', 'Juros Diários')} (% ao dia)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={interestRateDaily}
                  onChange={(e) => setInterestRateDaily(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('finance.max_fine', 'Teto Máximo de Multa')} (%)
                </label>
                <input
                  type="number"
                  value={maxFinePercentage}
                  onChange={(e) => setMaxFinePercentage(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireCashRegisterOpen}
                  onChange={(e) => setRequireCashRegisterOpen(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-500"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Exigir Caixa Aberto para Receber Pagamentos
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Bloqueia lançamentos na tesouraria/mensalidades se nenhuma sessão de caixa estiver aberta.
                  </span>
                </div>
              </label>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  QR Code Estático do Carnê / Carteira M-Pesa (Opcional)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={carnetStaticQrUrl}
                    onChange={(e) => setCarnetStaticQrUrl(e.target.value)}
                    placeholder="Cole URL da imagem do QR ou carregue do dispositivo"
                    className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-hidden"
                  />
                  <label className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    Carregar Imagem
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const compressed = await compressImageToBase64(file, 90000);
                          setCarnetStaticQrUrl(compressed);
                          soundManager.playSuccess();
                        } catch (err: any) {
                          soundManager.playError();
                          error('Erro ao carregar QR', err?.message || 'Não foi possível comprimir a imagem do QR.');
                        }
                      }}
                    />
                  </label>
                </div>
                {carnetStaticQrUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={carnetStaticQrUrl}
                      alt="Pré-visualização QR Carnê"
                      className="w-12 h-12 rounded-lg object-contain bg-white p-1 border border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setCarnetStaticQrUrl('')}
                      className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Remover QR Estático
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mensagens Padronizadas (SMS / WhatsApp) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-400" />
              {t('messages.title', 'Modelos de Mensagens (SMS & WhatsApp)')}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>{t('messages.welcome', 'Boas-Vindas & Matrícula')}</span>
                  <span className="text-[10px] text-slate-500">{'{NOME}, {CURSO}, {CODIGO}'}</span>
                </label>
                <textarea
                  rows={2}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>{t('messages.due_reminder', 'Lembrete de Vencimento de Propina')}</span>
                  <span className="text-[10px] text-slate-500">{'{NOME}, {MES}, {DIA_VENCIMENTO}'}</span>
                </label>
                <textarea
                  rows={2}
                  value={dueReminderMessage}
                  onChange={(e) => setDueReminderMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>{t('messages.overdue', 'Aviso de Atraso e Multa')}</span>
                  <span className="text-[10px] text-slate-500">{'{NOME}, {MES}, {MULTA}'}</span>
                </label>
                <textarea
                  rows={2}
                  value={overdueMessage}
                  onChange={(e) => setOverdueMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>{t('messages.payment_receipt', 'Recibo de Pagamento')}</span>
                  <span className="text-[10px] text-slate-500">{'{VALOR}, {SERVICO}, {NUMERO_RECIBO}'}</span>
                </label>
                <textarea
                  rows={2}
                  value={receiptMessage}
                  onChange={(e) => setReceiptMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:border-blue-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Inscrições Online (8 Secções Requisito 2B) */}
      {activeTab === 'inscricoes_online' && (
        <OnlineRegistrationSettingsPanel
          institution={activeInstitution}
          onSave={async (updatedConfig, updatedSlug, institutionUpdates) => {
            return await updateInstitution(activeInstitution.id, {
              ...(institutionUpdates || {}),
              onlineRegistrationConfig: updatedConfig,
              slug: updatedSlug || activeInstitution.slug
            });
          }}
        />
      )}

      {/* Tab 7: Utilizadores & Convites (Autenticação Única por Convite) */}
      {activeTab === 'utilizadores_convites' && canIssueInvites && (
        <UserInvitationsPanel institution={activeInstitution} />
      )}
    </div>
  );
};
