import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Printer,
  ShieldCheck,
  UserCheck,
  X
} from 'lucide-react';
import {
  EvaluationRubric,
  JobApplication,
  JobApplicationEvaluation,
  JobApplicationStatus,
  JobInterviewSchedule
} from '../../types';
import {
  buildWhatsAppCandidateUrl,
  buildWhatsAppDocumentRequestMessage,
  buildWhatsAppInterviewMessage,
  calculateRubricEvaluation,
  checkConcursoDocumentCompleteness,
  formatRecruitmentErrorMessage,
  JOB_APPLICATION_STATUS_ORDER,
  recordLocalApplicationAccessAudit,
  RecruitmentActor,
  saveLocalApplicationEvaluationAndSchedule,
  SENSITIVE_HUMAN_ONLY_STATUSES,
  updateJobApplicationStatusAndNotes
} from '../../services/jobRecruitmentService';
import { COLEGIO_CEU_AZUL_INSTITUTION_ID } from '../../data/colegioCeuAzulRecruitmentData';
import { useToast } from '../../context/ToastContext';
import { soundManager } from '../../utils/audio';

interface CandidateEvaluationModalProps {
  institutionId: string;
  application: JobApplication;
  rubric: EvaluationRubric;
  actor: RecruitmentActor;
  canReviewApplications: boolean;
  isLight: boolean;
  statusBadgeClass: Record<JobApplicationStatus, string>;
  onClose: () => void;
  onUpdated: (updated: JobApplication) => void;
}

export const CandidateEvaluationModal: React.FC<CandidateEvaluationModalProps> = ({
  institutionId,
  application,
  rubric,
  actor,
  canReviewApplications,
  isLight,
  statusBadgeClass,
  onClose,
  onUpdated
}) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const [innerTab, setInnerTab] = useState<'perfil' | 'documentos' | 'questionario' | 'avaliacao' | 'whatsapp' | 'auditoria'>('perfil');

  // Avaliação & Decisão
  const [nextStatus, setNextStatus] = useState<JobApplicationStatus>(application.status);
  const [internalNotes, setInternalNotes] = useState(application.internalNotes || '');
  const [publicSummary, setPublicSummary] = useState('');
  const [humanConfirmed, setHumanConfirmed] = useState<boolean>(false);

  const [scoresByCrit, setScoresByCrit] = useState<Record<string, { score: number; comment: string }>>(() => {
    const initial: Record<string, { score: number; comment: string }> = {};
    for (const crit of rubric.criteria) {
      const existing = application.evaluation?.criteriaScores.find((cs) => cs.criterionId === crit.id);
      initial[crit.id] = {
        score: existing?.score ?? 12,
        comment: existing?.comment || ''
      };
    }
    return initial;
  });
  const [recommendation, setRecommendation] = useState<JobApplicationEvaluation['recommendation']>(
    application.evaluation?.recommendation || 'Convocar para Entrevista'
  );
  const [humanCommissionDecision, setHumanCommissionDecision] = useState(
    application.evaluation?.humanCommissionDecision || ''
  );

  // Entrevista
  const [interviewDate, setInterviewDate] = useState(application.interviewSchedule?.scheduledDate || '');
  const [interviewTime, setInterviewTime] = useState(application.interviewSchedule?.scheduledTime || '09:00');
  const [interviewMode, setInterviewMode] = useState<'Presencial' | 'Videoconferência'>(
    application.interviewSchedule?.mode || 'Presencial'
  );
  const [interviewLocation, setInterviewLocation] = useState(
    application.interviewSchedule?.location || 'Colégio Céu Azul S.U. LDA — Administração e Finanças, Nacala'
  );
  const [interviewPanelists, setInterviewPanelists] = useState(
    application.interviewSchedule?.panelMembers || ''
  );
  const [interviewNotes, setInterviewNotes] = useState(application.interviewSchedule?.notes || '');

  // WhatsApp Manual
  const [waTemplateMode, setWaTemplateMode] = useState<'entrevista' | 'documento'>('entrevista');
  const docCompleteness = useMemo(
    () => checkConcursoDocumentCompleteness({ institutionId }, application.attachments || []),
    [institutionId, application.attachments]
  );
  const [missingDocName, setMissingDocName] = useState(
    docCompleteness.missing[0] || application.missingDocuments?.[0] || 'Requerimento dirigido ao Director (reconhecido no Notário)'
  );
  const defaultWaText = useMemo(() => {
    if (waTemplateMode === 'documento') {
      return buildWhatsAppDocumentRequestMessage({
        candidateName: application.fullName,
        vacancyTitle: application.vacancyTitle,
        missingDocument: missingDocName
      });
    }
    return buildWhatsAppInterviewMessage({
      candidateName: application.fullName,
      vacancyTitle: application.vacancyTitle,
      date: interviewDate || '[DATA]',
      time: interviewTime || '[HORA]',
      location: interviewLocation || 'Administração e Finanças do Colégio Céu Azul, Nacala'
    });
  }, [waTemplateMode, application.fullName, application.vacancyTitle, missingDocName, interviewDate, interviewTime, interviewLocation]);
  const [customWaMessage, setCustomWaMessage] = useState('');
  const effectiveWaMessage = customWaMessage.trim() ? customWaMessage : defaultWaText;

  const waUrlObj = useMemo(
    () => buildWhatsAppCandidateUrl(application.whatsapp || application.phone, effectiveWaMessage),
    [application.whatsapp, application.phone, effectiveWaMessage]
  );

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (canReviewApplications) {
      recordLocalApplicationAccessAudit(institutionId, application.id, actor, 'VIEWED_DOSSIER');
    }
  }, [institutionId, application.id, canReviewApplications]);

  const liveEvaluationPreview = useMemo(
    () =>
      calculateRubricEvaluation({
        rubric,
        scoresByCriterionId: scoresByCrit,
        recommendation,
        humanCommissionDecision,
        actor
      }),
    [rubric, scoresByCrit, recommendation, humanCommissionDecision, actor]
  );

  const requiresExplicitHumanConfirmation =
    nextStatus !== application.status && SENSITIVE_HUMAN_ONLY_STATUSES.has(nextStatus);

  const handleSaveEvaluationAndDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReviewApplications || isSaving) return;
    if (requiresExplicitHumanConfirmation && !humanConfirmed) {
      toastError(
        'Confirmação humana obrigatória',
        `Confirme a decisão da banca antes de alterar o estado para "${nextStatus}".`
      );
      soundManager.playError();
      return;
    }

    setIsSaving(true);
    try {
      const scheduleObj: JobInterviewSchedule | undefined = interviewDate
        ? {
            scheduledDate: interviewDate,
            scheduledTime: interviewTime || '09:00',
            mode: interviewMode,
            location: interviewLocation.trim() || 'Nacala',
            panelMembers: interviewPanelists.trim(),
            notes: interviewNotes.trim(),
            scheduledByUid: actor.uid,
            scheduledByName: actor.name,
            scheduledAt: new Date().toISOString()
          }
        : undefined;

      const updated =
        institutionId === COLEGIO_CEU_AZUL_INSTITUTION_ID
          ? saveLocalApplicationEvaluationAndSchedule({
              institutionId,
              application,
              actor,
              evaluation: liveEvaluationPreview,
              interviewSchedule: scheduleObj,
              nextStatus,
              internalNotes,
              publicSummary: publicSummary.trim() || undefined,
              humanConfirmed: requiresExplicitHumanConfirmation ? humanConfirmed : true
            })
          : await updateJobApplicationStatusAndNotes(
              institutionId,
              application,
              nextStatus,
              internalNotes,
              actor,
              publicSummary.trim() || undefined,
              { humanConfirmed: requiresExplicitHumanConfirmation ? humanConfirmed : true }
            );

      onUpdated(updated);
      soundManager.playSuccess();
      toastSuccess('Avaliação e parecer guardados', `${application.fullName} · ${updated.status}`);
    } catch (err: any) {
      soundManager.playError();
      toastError('Erro ao guardar decisão', formatRecruitmentErrorMessage(err, 'Tente novamente.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkIncompleteDocs = () => {
    if (!canReviewApplications) return;
    const updated = saveLocalApplicationEvaluationAndSchedule({
      institutionId,
      application,
      actor,
      nextStatus: 'DOCUMENTAÇÃO INCOMPLETA',
      internalNotes: internalNotes || 'Documentação assinalada como incompleta pela secretaria/RH.',
      publicSummary: 'Documentação incompleta. Consulte a equipa de recrutamento para regularização.',
      documentsComplete: false,
      missingDocuments: docCompleteness.missing.length > 0 ? docCompleteness.missing : [missingDocName],
      humanConfirmed: true
    });
    setNextStatus('DOCUMENTAÇÃO INCOMPLETA');
    onUpdated(updated);
    soundManager.playClick();
    toastSuccess('Estado actualizado', 'Candidatura marcada como DOCUMENTAÇÃO INCOMPLETA.');
  };

  const inputCls = `w-full px-3 py-2 rounded-xl border text-xs ${
    isLight ? 'bg-white border-slate-300 text-slate-900' : 'bg-slate-900 border-slate-700 text-white'
  }`;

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
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-blue-700 dark:text-sky-400">
                {application.applicationCode}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${
                  statusBadgeClass[application.status] || statusBadgeClass.RECEBIDA
                }`}
              >
                {application.status}
              </span>
              {application.evaluation && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  Nota Grelha: {application.evaluation.weightedScore20}/20
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold mt-1 truncate">{application.fullName}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Vaga: {application.vacancyTitle} · Telefone/WhatsApp: {application.whatsapp || application.phone}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap print:hidden ${
                isLight ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir Ficha</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg cursor-pointer print:hidden ${
                isLight ? 'hover:bg-slate-200 text-slate-500' : 'hover:bg-slate-800 text-slate-400'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          className={`px-4 sm:px-5 py-2.5 border-b overflow-x-auto print:hidden ${
            isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-max">
            {[
              { id: 'perfil', label: 'Perfil & Requerimento' },
              { id: 'documentos', label: `Documentos (${application.attachments?.length || 0})` },
              { id: 'questionario', label: `Questionário (${application.questionnaireAnswers?.length || 0})` },
              { id: 'avaliacao', label: 'Avaliação & Parecer' },
              { id: 'whatsapp', label: 'Entrevista & WhatsApp' },
              { id: 'auditoria', label: 'Auditoria' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInnerTab(t.id as typeof innerTab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  innerTab === t.id
                    ? 'bg-blue-700 text-white'
                    : isLight
                      ? 'text-slate-600 hover:bg-slate-100'
                      : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {innerTab === 'perfil' && (
            <div className="space-y-4">
              <div
                className={`grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">BI / NUIT</span>
                  <strong>{application.biNumber || '-'}</strong>
                  <div className="text-slate-500">NUIT: {application.nuitNumber || '-'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Nascimento / Género</span>
                  <strong>{application.birthDate || '-'}</strong>
                  <div className="text-slate-500">{application.gender || '-'} · {application.nationality || 'Moçambicana'}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Contactos</span>
                  <strong>{application.whatsapp || application.phone}</strong>
                  <div className="text-slate-500 break-all">{application.email}</div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Morada</span>
                  <strong>{[application.address, application.city, application.province].filter(Boolean).join(', ') || '-'}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Formação Académica</span>
                  <strong>{application.academicLevel}</strong>
                  <div className="text-slate-500">
                    {[application.academicInstitution, application.graduationYear].filter(Boolean).join(' · ') || '-'}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block">Experiência</span>
                  <strong className="tabular-nums">{application.experienceYears ?? 0} ano(s)</strong>
                  <div className="text-slate-500">{application.languagesAndSkills || '-'}</div>
                </div>
              </div>

              <div>
                <h4 className="font-bold uppercase text-slate-500 mb-1">Resumo da Experiência Profissional</h4>
                <p className={`p-3.5 rounded-xl border leading-relaxed ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                  {application.experienceSummary}
                </p>
              </div>

              {application.relevantPreviousExperience && (
                <div>
                  <h4 className="font-bold uppercase text-slate-500 mb-1">Experiência Anterior Específica</h4>
                  <p className={`p-3.5 rounded-xl border leading-relaxed ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                    {application.relevantPreviousExperience}
                  </p>
                </div>
              )}

              {application.writtenRequerimento && (
                <div>
                  <h4 className="font-bold uppercase text-slate-500 mb-1">Texto do Requerimento Submetido</h4>
                  <pre className={`p-3.5 rounded-xl border font-mono text-[11px] whitespace-pre-wrap leading-relaxed ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                    {application.writtenRequerimento}
                  </pre>
                </div>
              )}
            </div>
          )}

          {innerTab === 'documentos' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-sm">Verificação Documental</h4>
                  <p className="text-[11px] text-slate-500">
                    {docCompleteness.complete
                      ? 'Todos os 5 documentos obrigatórios estão presentes.'
                      : `Documentos em falta: ${docCompleteness.missing.join('; ')}`}
                  </p>
                </div>
                {canReviewApplications && (
                  <button
                    type="button"
                    onClick={handleMarkIncompleteDocs}
                    className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer whitespace-nowrap ${
                      isLight
                        ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    Marcar Documentação Incompleta
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {(application.attachments || []).map((att) => (
                  <div
                    key={att.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{att.label}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {att.fileName} · {Math.round((att.sizeBytes || 0) / 1024)} KB
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {att.dataUrl ? (
                        <a
                          href={att.dataUrl}
                          download={att.fileName}
                          className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1 whitespace-nowrap ${
                            isLight
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          Descarregar / Abrir
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-500">Sem conteúdo binário</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {innerTab === 'questionario' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm">Respostas ao Questionário Específico da Função</h4>
                <span className="text-[11px] text-slate-500">
                  Avaliação interpretativa feita apenas por examinadores humanos
                </span>
              </div>
              {!application.questionnaireAnswers || application.questionnaireAnswers.length === 0 ? (
                <div className="p-6 rounded-xl border text-center text-slate-500">
                  Esta candidatura não possui respostas de questionário anexadas.
                </div>
              ) : (
                application.questionnaireAnswers.map((qa, idx) => (
                  <div
                    key={qa.questionId || idx}
                    className={`p-3.5 rounded-xl border space-y-1.5 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span>
                        <span className="tabular-nums text-sky-600 dark:text-sky-400 mr-1.5">{idx + 1}.</span>
                        {qa.question}
                      </span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        {qa.section === 'tecnica_funcao'
                          ? 'Técnica'
                          : qa.section === 'disponibilidade_etica'
                            ? 'Disponibilidade & Ética'
                            : 'Situacional'}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                      {qa.answer || '(Sem resposta)'}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {innerTab === 'avaliacao' && (
            <form onSubmit={handleSaveEvaluationAndDecision} className="space-y-4">
              <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-sky-500" />
                      Grelha Objectiva de Pontuação ({rubric.name})
                    </h4>
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-sky-600 text-white font-bold tabular-nums">
                    Total Ponderado: {liveEvaluationPreview.weightedScore20}/20 ({liveEvaluationPreview.weightedTotalPercent}%)
                  </div>
                </div>

                <div className="space-y-2.5">
                  {rubric.criteria.map((crit) => {
                    const entry = scoresByCrit[crit.id] || { score: 0, comment: '' };
                    return (
                      <div key={crit.id} className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                        <div className="sm:col-span-5">
                          <div className="font-bold">{crit.name}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">Peso: {crit.weightPercent}% · Escala: 0–{crit.maxScore}</div>
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min={0}
                            max={crit.maxScore}
                            step={0.5}
                            value={entry.score}
                            onChange={(e) =>
                              setScoresByCrit((prev) => ({
                                ...prev,
                                [crit.id]: { ...entry, score: Number(e.target.value) || 0 }
                              }))
                            }
                            className={`${inputCls} tabular-nums font-bold`}
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            value={entry.comment}
                            onChange={(e) =>
                              setScoresByCrit((prev) => ({
                                ...prev,
                                [crit.id]: { ...entry, comment: e.target.value }
                              }))
                            }
                            placeholder="Observação do avaliador..."
                            className={inputCls}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-500" />
                  Decisão Formal da Comissão Humana (Zero Decisões Automáticas)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Recomendação da Banca</label>
                    <select value={recommendation} onChange={(e) => setRecommendation(e.target.value as any)} className={inputCls}>
                      <option value="Convocar para Entrevista">Convocar para Entrevista</option>
                      <option value="Aprovar">Aprovar</option>
                      <option value="Reservar / Lista de Espera">Reservar / Lista de Espera</option>
                      <option value="Não Seleccionar">Não Seleccionar</option>
                      <option value="Pendente">Pendente</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Novo Estado da Candidatura</label>
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as JobApplicationStatus)} className={inputCls}>
                      {JOB_APPLICATION_STATUS_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Justificação da Comissão de Selecção</label>
                  <input
                    type="text"
                    value={humanCommissionDecision}
                    onChange={(e) => setHumanCommissionDecision(e.target.value)}
                    placeholder="Parecer sucinto da Administração e Finanças / Direcção..."
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Mensagem Pública (Acompanhamento)</label>
                    <input
                      type="text"
                      value={publicSummary}
                      onChange={(e) => setPublicSummary(e.target.value)}
                      placeholder="Visível no tracking por token"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Notas Internas (Privado RH)</label>
                    <input
                      type="text"
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      placeholder="Notas confidenciais..."
                      className={inputCls}
                    />
                  </div>
                </div>

                {requiresExplicitHumanConfirmation && (
                  <label
                    className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer ${
                      isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={humanConfirmed}
                      onChange={(e) => setHumanConfirmed(e.target.checked)}
                      className="mt-0.5 shrink-0"
                    />
                    <span className="font-semibold">
                      Autorizo explicitamente a transição para "{nextStatus}" em nome da comissão humana responsável ({actor.name}).
                    </span>
                  </label>
                )}

                {canReviewApplications && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Guardar Avaliação &amp; Estado
                    </button>
                  </div>
                )}
              </div>
            </form>
          )}

          {innerTab === 'whatsapp' && (
            <div className="space-y-4">
              {/* Agendamento de Entrevista */}
              <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-sky-500" />
                  Agendamento de Entrevista Profissional
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Data da Entrevista</label>
                    <input type="date" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Hora</label>
                    <input type="time" value={interviewTime} onChange={(e) => setInterviewTime(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Modalidade</label>
                    <select value={interviewMode} onChange={(e) => setInterviewMode(e.target.value as any)} className={inputCls}>
                      <option value="Presencial">Presencial</option>
                      <option value="Videoconferência">Videoconferência</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Local da Entrevista</label>
                    <input type="text" value={interviewLocation} onChange={(e) => setInterviewLocation(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Membros da Banca / Júri (separados por vírgula)</label>
                    <input type="text" value={interviewPanelists} onChange={(e) => setInterviewPanelists(e.target.value)} placeholder="Director Geral, Chefe Admin e Finanças" className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Notas de Preparação da Entrevista</label>
                  <input type="text" value={interviewNotes} onChange={(e) => setInterviewNotes(e.target.value)} placeholder="Aula-teste prática / prova contabilística / entrevista situacional" className={inputCls} />
                </div>
                {canReviewApplications && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveEvaluationAndDecision}
                      disabled={isSaving || !interviewDate}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      Guardar Agendamento de Entrevista
                    </button>
                  </div>
                )}
              </div>

              {/* Contacto Manual pelo WhatsApp */}
              <div className={`p-4 rounded-xl border space-y-3 ${isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                      <MessageSquare className="w-4 h-4" />
                      Contacto Manual pelo WhatsApp
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      O sistema nunca envia mensagens automáticas. Reveja o texto e clique no botão para abrir o WhatsApp.
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setWaTemplateMode('entrevista'); setCustomWaMessage(''); }}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        waTemplateMode === 'entrevista'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Convite Entrevista
                    </button>
                    <button
                      type="button"
                      onClick={() => { setWaTemplateMode('documento'); setCustomWaMessage(''); }}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        waTemplateMode === 'documento'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      Pedir Documento
                    </button>
                  </div>
                </div>

                {waTemplateMode === 'documento' && (
                  <div>
                    <label className="block font-semibold mb-1">Documento em Falta / Correcção</label>
                    <input
                      type="text"
                      value={missingDocName}
                      onChange={(e) => { setMissingDocName(e.target.value); setCustomWaMessage(''); }}
                      className={inputCls}
                    />
                  </div>
                )}

                <div>
                  <label className="block font-semibold mb-1">Mensagem Pré-Preenchida (Editável)</label>
                  <textarea
                    rows={4}
                    value={effectiveWaMessage}
                    onChange={(e) => setCustomWaMessage(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {waUrlObj ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300">
                      Destinatário validado: +{waUrlObj.formattedPhone}
                    </span>
                    <a
                      href={waUrlObj.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        recordLocalApplicationAccessAudit(
                          institutionId,
                          application.id,
                          actor,
                          `WHATSAPP_CONTACT_OPENED (${waTemplateMode})`
                        );
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>CONTACTAR PELO WHATSAPP</span>
                    </a>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Número de telefone inválido para formato internacional WhatsApp (+258...).</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {innerTab === 'auditoria' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-xs uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-sky-500" />
                  Histórico de Estados &amp; Decisões
                </h4>
                <div className="space-y-2">
                  {(application.statusHistory || [])
                    .slice()
                    .reverse()
                    .map((entry) => (
                      <div
                        key={entry.id}
                        className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-blue-700 dark:text-sky-300">{entry.toStatus}</span>
                          {entry.fromStatus && <span className="text-slate-500"> (de {entry.fromStatus})</span>}
                          {entry.note && <p className="mt-0.5 text-slate-700 dark:text-slate-300">{entry.note}</p>}
                          <span className="text-[10px] text-slate-500">
                            Por {entry.actorName} ({entry.actorRole})
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">
                          {new Date(entry.timestamp).toLocaleString('pt-MZ')}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <div>
                <h4 className="font-bold text-xs uppercase text-slate-500 mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  Registo de Auditoria de Acesso (RH / Secretaria)
                </h4>
                <div className="space-y-1.5">
                  {(application.accessAuditLog || [])
                    .slice()
                    .reverse()
                    .map((log, idx) => (
                      <div
                        key={`${log.timestamp}-${idx}`}
                        className={`px-3 py-2 rounded-lg border flex items-center justify-between text-[11px] ${
                          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <span>
                          <strong>{log.actorName}</strong> ({log.actorRole}) · {log.action}
                        </span>
                        <span className="font-mono text-slate-500">
                          {new Date(log.timestamp).toLocaleString('pt-MZ')}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
