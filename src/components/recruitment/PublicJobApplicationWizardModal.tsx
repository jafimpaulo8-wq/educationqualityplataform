import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Loader2,
  Printer,
  ShieldCheck,
  Upload,
  X
} from 'lucide-react';
import {
  COLEGIO_CEU_AZUL_CONCURSO_ID,
  COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE,
  COLEGIO_CEU_AZUL_INSTITUTION_ID,
  COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS,
  generateRequerimentoTemplateText,
  getRoleSpecificQuestionnaire
} from '../../data/colegioCeuAzulRecruitmentData';
import {
  checkConcursoDocumentCompleteness,
  formatRecruitmentErrorMessage,
  MAX_TOTAL_ATTACHMENTS_BYTES,
  readFileAsValidatedAttachment,
  submitPublicJobApplication
} from '../../services/jobRecruitmentService';
import {
  JobApplication,
  JobApplicationAttachment,
  JobQuestionnaireAnswer,
  JobVacancy
} from '../../types';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';

interface PublicJobApplicationWizardModalProps {
  vacancy: JobVacancy;
  isLight: boolean;
  onClose: () => void;
  onOpenTracking: (token: string) => void;
}

const TOTAL_WIZARD_STEPS = 6;

export const PublicJobApplicationWizardModal: React.FC<PublicJobApplicationWizardModalProps> = ({
  vacancy,
  isLight,
  onClose,
  onOpenTracking
}) => {
  const { success: toastSuccess, error: toastError } = useToast();

  const isConcursoVacancy =
    vacancy.concursoId === COLEGIO_CEU_AZUL_CONCURSO_ID ||
    vacancy.institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID ||
    (Array.isArray(vacancy.requiredAttachments) && vacancy.requiredAttachments.length >= 5);

  const questions = useMemo(() => getRoleSpecificQuestionnaire(vacancy), [vacancy]);

  const [step, setStep] = useState<number>(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Passo 1 — Identificação Pessoal
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('Feminino');
  const [nationality, setNationality] = useState('Moçambicana');
  const [biNumber, setBiNumber] = useState('');
  const [nuitNumber, setNuitNumber] = useState('');
  const [province, setProvince] = useState('Nampula');
  const [city, setCity] = useState('Nacala');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');

  // Passo 2 — Formação Académica & Experiência
  const [academicLevel, setAcademicLevel] = useState(vacancy.qualifications || '');
  const [academicInstitution, setAcademicInstitution] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [academicClassification, setAcademicClassification] = useState('');
  const [experienceYears, setExperienceYears] = useState<number>(1);
  const [experienceSummary, setExperienceSummary] = useState('');
  const [relevantPreviousExperience, setRelevantPreviousExperience] = useState('');
  const [languagesAndSkills, setLanguagesAndSkills] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  // Passo 3 — Requerimento Formal
  const generatedRequerimento = useMemo(
    () =>
      generateRequerimentoTemplateText({
        candidateName: fullName,
        biNumber,
        nuitNumber,
        residence: [address, city, province].filter(Boolean).join(', '),
        phone: whatsapp || phone,
        vacancyTitle: vacancy.title,
        academicLevel
      }),
    [fullName, biNumber, nuitNumber, address, city, province, whatsapp, phone, vacancy.title, academicLevel]
  );
  const [writtenRequerimento, setWrittenRequerimento] = useState('');
  const [notarizedConfirmation, setNotarizedConfirmation] = useState(false);
  const [copiedRequerimento, setCopiedRequerimento] = useState(false);

  // Passo 4 — Documentos (5 slots para o concurso, ou CV + Extra para vagas padrão)
  const [attachmentsByKey, setAttachmentsByKey] = useState<Record<string, JobApplicationAttachment>>({});
  const attachmentsList = useMemo(() => Object.values(attachmentsByKey), [attachmentsByKey]);
  const docStatus = useMemo(
    () => checkConcursoDocumentCompleteness(vacancy, attachmentsList),
    [vacancy, attachmentsList]
  );

  // Passo 5 — Respostas às 20 perguntas específicas da função
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});

  // Passo 6 — Declarações & Resultado
  const [truthDeclarationAccepted, setTruthDeclarationAccepted] = useState(false);
  const [privacyConsentAccepted, setPrivacyConsentAccepted] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<{
    application: JobApplication;
    trackingToken: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const answeredCount = useMemo(
    () => questions.filter((q) => String(answersMap[q.id] || '').trim().length > 0).length,
    [questions, answersMap]
  );

  const handleUploadSlot = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slotKey: string,
    label: string,
    allowImages: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await readFileAsValidatedAttachment(file, label, {
        docKey: slotKey,
        allowImages
      });
      setAttachmentsByKey((prev) => ({
        ...prev,
        [slotKey]: att
      }));
      setStepError(null);
      soundManager.playClick();
    } catch (err: any) {
      soundManager.playError();
      toastError('Ficheiro inválido', err?.message || 'Verifique o formato e tamanho do documento.');
    } finally {
      e.target.value = '';
    }
  };

  const removeAttachmentSlot = (slotKey: string) => {
    setAttachmentsByKey((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
  };

  const downloadTextDocument = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const validateCurrentStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (fullName.trim().length < 3) return 'Informe o seu nome completo.';
      if (isConcursoVacancy && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return 'Informe a data de nascimento.';
      if (isConcursoVacancy && biNumber.trim().length < 5) return 'Informe o número do Bilhete de Identidade (BI).';
      if (isConcursoVacancy && nuitNumber.trim().length < 5) return 'Informe o número do NUIT.';
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Informe um e-mail válido.';
      if (phone.trim().length < 6) return 'Informe um número de telefone ou WhatsApp válido.';
    }
    if (targetStep === 2) {
      if (academicLevel.trim().length < 2) return 'Informe o seu nível académico / habilitações.';
      if (experienceSummary.trim().length < 10) return 'Descreva a sua experiência profissional ou académica (mínimo 10 caracteres).';
    }
    if (targetStep === 3 && isConcursoVacancy) {
      if (!notarizedConfirmation) {
        return 'Confirme que leu a minuta do requerimento dirigido ao Director e que o documento anexado está reconhecido no Notário.';
      }
    }
    if (targetStep === 4) {
      if (!docStatus.complete) {
        return `Documentação obrigatória em falta: ${docStatus.missing.join('; ')}.`;
      }
      if (docStatus.totalSizeBytes > MAX_TOTAL_ATTACHMENTS_BYTES) {
        return `O tamanho total dos anexos (${Math.round(docStatus.totalSizeBytes / 1024)} KB) ultrapassa o limite seguro de ${Math.round(MAX_TOTAL_ATTACHMENTS_BYTES / 1024)} KB.`;
      }
    }
    if (targetStep === 5 && isConcursoVacancy) {
      const missingReq = questions.filter((q) => q.required && !String(answersMap[q.id] || '').trim());
      if (missingReq.length > 0) {
        return `Responda a todas as perguntas específicas da função (${missingReq.length} por responder de ${questions.length}).`;
      }
    }
    return null;
  };

  const handleNextStep = () => {
    const err = validateCurrentStep(step);
    if (err) {
      setStepError(err);
      soundManager.playError();
      return;
    }
    setStepError(null);
    setStep((s) => Math.min(TOTAL_WIZARD_STEPS, s + 1));
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    for (let s = 1; s <= 5; s++) {
      const err = validateCurrentStep(s);
      if (err) {
        setStep(s);
        setStepError(err);
        soundManager.playError();
        return;
      }
    }

    if (isConcursoVacancy && (!truthDeclarationAccepted || !privacyConsentAccepted)) {
      setStepError('Aceite ambas as declarações obrigatórias antes de finalizar a candidatura.');
      soundManager.playError();
      return;
    }

    const questionnaireAnswers: JobQuestionnaireAnswer[] = questions.map((q) => ({
      questionId: q.id,
      section: q.section,
      question: q.question,
      type: q.type,
      answer: String(answersMap[q.id] || '').trim()
    }));

    setIsSubmitting(true);
    setStepError(null);
    try {
      const res = await submitPublicJobApplication(vacancy, {
        fullName,
        birthDate,
        gender,
        nationality,
        biNumber,
        nuitNumber,
        province,
        city,
        address,
        email,
        phone,
        whatsapp: whatsapp || phone,
        academicLevel,
        academicInstitution,
        graduationYear,
        academicClassification,
        experienceYears,
        experienceSummary,
        relevantPreviousExperience,
        languagesAndSkills,
        coverLetter,
        writtenRequerimento: (writtenRequerimento || generatedRequerimento).trim(),
        notarizedConfirmation,
        attachments: attachmentsList,
        questionnaireAnswers,
        truthDeclarationAccepted,
        privacyConsentAccepted
      });
      setSubmissionResult(res);
      soundManager.playSuccess();
      toastSuccess('Candidatura submetida!', `Código: ${res.application.applicationCode}`);
    } catch (err: any) {
      const msg = formatRecruitmentErrorMessage(err, 'Verifique todos os dados e documentos antes de submeter.');
      setStepError(msg);
      soundManager.playError();
      toastError('Falha ao submeter candidatura', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputCls = `w-full px-3 py-2 rounded-xl border text-xs ${
    isLight
      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
      : 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
  }`;

  const stepLabels = [
    '1. Identificação',
    '2. Formação & Exp.',
    '3. Requerimento',
    '4. Documentos (5)',
    `5. Questionário (${questions.length})`,
    '6. Revisão & Envio'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
      <div
        className={`w-full max-w-4xl rounded-2xl border shadow-2xl max-h-[94vh] flex flex-col overflow-hidden ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
        }`}
      >
        {/* Header */}
        <div
          className={`p-4 sm:p-5 border-b flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-200 bg-slate-50/70' : 'border-slate-800/80 bg-slate-950/60'
          }`}
        >
          <div className="min-w-0">
            <span className={`text-[11px] font-bold block truncate ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
              {vacancy.institutionName} · {vacancy.department || 'Recrutamento Oficial'}
            </span>
            <h3 className="text-base sm:text-lg font-bold truncate">
              Candidatura: {vacancy.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de candidatura"
            className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
              isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-slate-800 text-slate-400'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submissionResult ? (
          <div className="p-6 sm:p-8 space-y-5 overflow-y-auto">
            <div className="text-center space-y-3">
              <div
                className={`w-16 h-16 rounded-full border flex items-center justify-center mx-auto ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                }`}
              >
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h4 className="text-xl font-bold">Comprovativo de Candidatura Submetida</h4>
              <p
                className={`max-w-xl mx-auto text-sm leading-relaxed p-4 rounded-xl border ${
                  isLight
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE}
              </p>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl border text-xs ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Código da Candidatura</span>
                <strong className="font-mono text-sm tabular-nums text-sky-600 dark:text-sky-400">
                  {submissionResult.application.applicationCode}
                </strong>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Vaga Seleccionada</span>
                <strong className="text-sm">{submissionResult.application.vacancyTitle}</strong>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Candidato</span>
                <strong>{submissionResult.application.fullName}</strong>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-500 block">Estado Inicial</span>
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {submissionResult.application.status}
                </strong>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border space-y-2 ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
              }`}
            >
              <span className={`text-[10px] font-bold uppercase block ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
                Token Seguro de Acompanhamento (Guarde este token para consultar o estado)
              </span>
              <div className="flex items-center gap-2">
                <code className={`flex-1 text-xs font-mono break-all select-all ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                  {submissionResult.trackingToken}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(submissionResult.trackingToken);
                      setCopiedToken(true);
                      setTimeout(() => setCopiedToken(false), 2500);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap ${
                    isLight ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700' : 'bg-slate-800 hover:bg-slate-700'
                  }`}
                >
                  {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedToken ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const receiptText = [
                    `COMPROVATIVO DE CANDIDATURA — ${vacancy.institutionName}`,
                    `Código: ${submissionResult.application.applicationCode}`,
                    `Token de Acompanhamento: ${submissionResult.trackingToken}`,
                    `Candidato: ${submissionResult.application.fullName}`,
                    `BI: ${submissionResult.application.biNumber || '-'} | NUIT: ${submissionResult.application.nuitNumber || '-'}`,
                    `Função: ${submissionResult.application.vacancyTitle}`,
                    `Data/Hora de Submissão: ${new Date(submissionResult.application.submittedAt).toLocaleString('pt-MZ')}`,
                    `Documentos Anexados (${submissionResult.application.attachments.length}): ${submissionResult.application.attachments.map((a) => a.label).join(', ')}`,
                    `Questionário Específico: ${submissionResult.application.questionnaireAnswers?.length || 0} respostas registadas`,
                    '',
                    COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE
                  ].join('\n');
                  downloadTextDocument(`Comprovativo-${submissionResult.application.applicationCode}.txt`, receiptText);
                }}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isLight
                    ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                    : 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                Descarregar Comprovativo
              </button>
              <button
                type="button"
                onClick={() => onOpenTracking(submissionResult.trackingToken)}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Acompanhar Estado Agora
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Stepper Progress */}
            <div className={`px-4 sm:px-5 py-3 border-b overflow-x-auto ${isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900'}`}>
              <div className="flex items-center gap-1.5 min-w-max">
                {stepLabels.map((label, idx) => {
                  const num = idx + 1;
                  const active = step === num;
                  const completed = step > num;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        if (num < step) {
                          setStepError(null);
                          setStep(num);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all whitespace-nowrap ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600'
                          : completed
                            ? isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-pointer'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 cursor-pointer'
                            : isLight
                              ? 'bg-slate-50 text-slate-500 border-slate-200'
                              : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {completed ? `✓ ${label}` : label}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmitAll} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs flex-1">
              {stepError && (
                <div
                  className={`p-3 rounded-xl border font-semibold flex items-start gap-2 ${
                    isLight ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{stepError}</span>
                </div>
              )}

              {/* STEP 1: IDENTIFICAÇÃO PESSOAL */}
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-bold text-sm">Passo 1: Identificação Pessoal e Contactos</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Preencha os seus dados rigorosamente conforme constam no Bilhete de Identidade e NUIT.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Nome Completo *</label>
                      <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nome completo sem abreviaturas" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Data de Nascimento *</label>
                      <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Sexo</label>
                      <select value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls}>
                        <option value="Feminino">Feminino</option>
                        <option value="Masculino">Masculino</option>
                        <option value="Prefiro não informar">Prefiro não informar</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Bilhete de Identidade (BI) *</label>
                      <input type="text" value={biNumber} onChange={(e) => setBiNumber(e.target.value)} placeholder="Ex: 030101234567B" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">NUIT *</label>
                      <input type="text" value={nuitNumber} onChange={(e) => setNuitNumber(e.target.value)} placeholder="9 dígitos do NUIT" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Nacionalidade</label>
                      <input type="text" value={nationality} onChange={(e) => setNationality(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Província / Cidade</label>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={province} onChange={(e) => setProvince(e.target.value)} placeholder="Nampula" className={inputCls} />
                        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Nacala" className={inputCls} />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Residência / Bairro</label>
                      <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Bairro, quarteirão ou zona residencial em Nacala" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">E-mail de Contacto *</label>
                      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="candidato@email.com" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Telefone / WhatsApp *</label>
                      <input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); if (!whatsapp) setWhatsapp(e.target.value); }} placeholder="+258 84 000 0000" className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Número WhatsApp Alternativo (caso diferente do telefone)</label>
                      <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+258 84 / 85 / 86 / 87..." className={inputCls} />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: FORMAÇÃO ACADÉMICA & EXPERIÊNCIA */}
              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-bold text-sm">Passo 2: Formação Académica e Experiência Profissional</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Requisitos desta vaga: {vacancy.qualifications || 'Conforme aviso de concurso'}.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Nível Académico / Habilitações Literárias *</label>
                      <input type="text" value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value)} placeholder="Ex: Licenciatura em Ensino de Português / 12ª + 3" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Instituição de Formação</label>
                      <input type="text" value={academicInstitution} onChange={(e) => setAcademicInstitution(e.target.value)} placeholder="Ex: Universidade Rovuma / IFP" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Ano de Conclusão</label>
                      <input type="text" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="Ex: 2022" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Anos de Experiência na Área</label>
                      <input type="number" min={0} max={50} value={experienceYears} onChange={(e) => setExperienceYears(Math.max(0, Number(e.target.value) || 0))} className={`${inputCls} tabular-nums`} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Média / Classificação Académica (Opcional)</label>
                      <input type="text" value={academicClassification} onChange={(e) => setAcademicClassification(e.target.value)} placeholder="Ex: 15 Valores" className={inputCls} />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Idiomas e Competências Digitais</label>
                      <input type="text" value={languagesAndSkills} onChange={(e) => setLanguagesAndSkills(e.target.value)} placeholder="Ex: Português, Inglês, MS Excel, SIGAR" className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Resumo da Experiência Profissional / Académica *</label>
                      <textarea rows={3} value={experienceSummary} onChange={(e) => setExperienceSummary(e.target.value)} placeholder="Descreva a sua trajectória, funções exercidas e principais resultados alcançados..." className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Experiência Anterior Específica para a Função</label>
                      <textarea rows={2} value={relevantPreviousExperience} onChange={(e) => setRelevantPreviousExperience(e.target.value)} placeholder="Instituições onde trabalhou, duração e principais realizações nesta área..." className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Carta de Motivação (Opcional)</label>
                      <textarea rows={2} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder="Porque pretende integrar o Colégio Céu Azul?" className={inputCls} />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: REQUERIMENTO FORMAL AO DIRECTOR */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm">Passo 3: Requerimento Formal Dirigido ao Director</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Descarregue a minuta pré-preenchida, assine e reconheça no Notário antes de anexar no Passo 4.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadTextDocument(`Requerimento-${vacancy.title.replace(/[^a-z0-9]+/gi, '-')}.txt`, writtenRequerimento || generatedRequerimento)}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descarregar Minuta
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.clipboard) {
                            navigator.clipboard.writeText(writtenRequerimento || generatedRequerimento);
                            setCopiedRequerimento(true);
                            setTimeout(() => setCopiedRequerimento(false), 2000);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-200'
                        }`}
                      >
                        {copiedRequerimento ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedRequerimento ? 'Copiado' : 'Copiar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className={`px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          isLight ? 'bg-slate-50 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-200'
                        }`}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Imprimir
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={12}
                    value={writtenRequerimento || generatedRequerimento}
                    onChange={(e) => setWrittenRequerimento(e.target.value)}
                    className={`${inputCls} font-mono text-[11px] leading-relaxed`}
                  />

                  <label
                    className={`p-3.5 rounded-xl border flex items-start gap-2.5 cursor-pointer ${
                      notarizedConfirmation
                        ? isLight
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                        : isLight
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={notarizedConfirmation}
                      onChange={(e) => setNotarizedConfirmation(e.target.checked)}
                      className="mt-0.5 shrink-0"
                    />
                    <span className="font-semibold">
                      Confirmo que o Requerimento dirigido ao Director do Colégio Céu Azul S.U. LDA que irei anexar no passo seguinte está assinado e reconhecido no Notário, conforme exigido no aviso de concurso.
                    </span>
                  </label>
                </div>
              )}

              {/* STEP 4: UPLOAD DOS 5 DOCUMENTOS OBRIGATÓRIOS */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm">Passo 4: Documentação Obrigatória Exigida no Aviso</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Anexe os 5 documentos oficiais. Imagens são comprimidas automaticamente.
                      </p>
                    </div>
                    <div className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold tabular-nums ${
                      docStatus.totalSizeBytes > MAX_TOTAL_ATTACHMENTS_BYTES
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                        : 'bg-sky-500/10 border-sky-500/30 text-sky-600 dark:text-sky-400'
                    }`}>
                      Tamanho total: {Math.round(docStatus.totalSizeBytes / 1024)} / {Math.round(MAX_TOTAL_ATTACHMENTS_BYTES / 1024)} KB
                    </div>
                  </div>

                  {isConcursoVacancy ? (
                    <div className="space-y-3">
                      {COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS.map((reqDoc, idx) => {
                        const uploaded = attachmentsByKey[reqDoc.key];
                        return (
                          <div
                            key={reqDoc.key}
                            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              uploaded
                                ? isLight
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : 'bg-emerald-500/10 border-emerald-500/30'
                                : isLight
                                  ? 'bg-slate-50 border-slate-200'
                                  : 'bg-slate-950 border-slate-800'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-bold flex items-center gap-1.5">
                                <span className="tabular-nums text-sky-600 dark:text-sky-400">{idx + 1}.</span>
                                <span>{reqDoc.label} *</span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">{reqDoc.helperText}</p>
                              {uploaded && (
                                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1.5 pt-1">
                                  <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{uploaded.fileName}</span>
                                  <span className="tabular-nums">({Math.round(uploaded.sizeBytes / 1024)} KB)</span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <label className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                                <Upload className="w-3.5 h-3.5" />
                                <span>{uploaded ? 'Substituir' : 'Anexar Ficheiro'}</span>
                                <input
                                  type="file"
                                  accept={reqDoc.allowImages ? '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp' : '.pdf,.doc,.docx'}
                                  onChange={(e) => handleUploadSlot(e, reqDoc.key, reqDoc.label, reqDoc.allowImages)}
                                  className="hidden"
                                />
                              </label>
                              {uploaded && (
                                <button
                                  type="button"
                                  onClick={() => removeAttachmentSlot(reqDoc.key)}
                                  className="px-2.5 py-2 rounded-xl border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 font-semibold cursor-pointer"
                                >
                                  Remover
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={`p-3 rounded-2xl border space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                        <span className="font-bold block">Currículo (CV) *</span>
                        <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-sky-500/50 text-sky-400 font-semibold cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>{attachmentsByKey.cv ? attachmentsByKey.cv.fileName : 'Seleccionar Currículo'}</span>
                          <input type="file" accept=".pdf,.doc,.docx" onChange={(e) => handleUploadSlot(e, 'cv', 'Currículo (CV)', false)} className="hidden" />
                        </label>
                      </div>
                      <div className={`p-3 rounded-2xl border space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                        <span className="font-bold block">Anexo Adicional (Opcional)</span>
                        <label className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-slate-400 font-semibold cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>{attachmentsByKey.extra ? attachmentsByKey.extra.fileName : 'Anexar Documento'}</span>
                          <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(e) => handleUploadSlot(e, 'extra', 'Documento Adicional', true)} className="hidden" />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 5: QUESTIONÁRIO ESPECÍFICO DA FUNÇÃO (20 PERGUNTAS) */}
              {step === 5 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm">Passo 5: Questionário Técnico e Situacional da Função</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Responda com clareza às {questions.length} questões sobre competências práticas e postura profissional. Avaliação feita integralmente pela banca humana.
                      </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300 font-bold tabular-nums">
                      {answeredCount}/{questions.length} respondidas
                    </span>
                  </div>

                  <div className="space-y-3">
                    {questions.map((q, idx) => {
                      const val = answersMap[q.id] || '';
                      return (
                        <div
                          key={q.id}
                          className={`p-3.5 rounded-xl border space-y-2 ${
                            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-xs">
                              <span className="tabular-nums text-sky-600 dark:text-sky-400 mr-1.5">{idx + 1}.</span>
                              {q.question} {q.required && '*'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                                q.section === 'tecnica_funcao'
                                  ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                  : q.section === 'disponibilidade_etica'
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                    : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                              }`}
                            >
                              {q.section === 'tecnica_funcao'
                                ? 'Técnica da Função'
                                : q.section === 'disponibilidade_etica'
                                  ? 'Disponibilidade & Ética'
                                  : 'Situacional'}
                            </span>
                          </div>

                          {q.type === 'multiple_choice' && q.options ? (
                            <select
                              value={val}
                              onChange={(e) => setAnswersMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              className={inputCls}
                            >
                              <option value="">Seleccione uma opção...</option>
                              {q.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <textarea
                              rows={2}
                              value={val}
                              onChange={(e) => setAnswersMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              placeholder="Escreva a sua resposta de forma objectiva e prática..."
                              className={inputCls}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 6: REVISÃO FINAL & ENVIO */}
              {step === 6 && (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-bold text-sm">Passo 6: Revisão Final e Submissão</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Confirme os seus dados, documentos e declarações antes de registar definitivamente a candidatura.
                    </p>
                  </div>

                  <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 block">Candidato</span>
                      <strong>{fullName}</strong>
                      <div className="text-slate-500">BI: {biNumber || '-'} · NUIT: {nuitNumber || '-'}</div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 block">Contactos</span>
                      <strong>{whatsapp || phone}</strong>
                      <div className="text-slate-500">{email}</div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 block">Habilitações &amp; Experiência</span>
                      <strong>{academicLevel}</strong>
                      <div className="text-slate-500">{experienceYears} ano(s) de experiência</div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-slate-500 block">Completude da Candidatura</span>
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {attachmentsList.length} documento(s) anexado(s) · {answeredCount}/{questions.length} questões respondidas
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                      <input
                        type="checkbox"
                        checked={truthDeclarationAccepted}
                        onChange={(e) => setTruthDeclarationAccepted(e.target.checked)}
                        className="mt-0.5 shrink-0"
                      />
                      <span>
                        <strong>Declaração de Veracidade *:</strong> Declaro sob compromisso de honra que todas as informações prestadas e documentos anexados são verdadeiros e autênticos.
                      </span>
                    </label>

                    <label className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                      <input
                        type="checkbox"
                        checked={privacyConsentAccepted}
                        onChange={(e) => setPrivacyConsentAccepted(e.target.checked)}
                        className="mt-0.5 shrink-0"
                      />
                      <span>
                        <strong>Consentimento Institucional *:</strong> Autorizo o tratamento dos meus dados pela comissão de selecção do {vacancy.institutionName} exclusivamente para este concurso público de ingresso.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div
                className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 ${
                  isLight ? 'border-slate-200' : 'border-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-2">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStepError(null);
                        setStep((s) => Math.max(1, s - 1));
                      }}
                      className={`px-4 py-2 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Anterior
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className={`px-4 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap ${
                        isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                {step < TOTAL_WIZARD_STEPS ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>Passo Seguinte</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    <span>Finalizar e Submeter Candidatura</span>
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
