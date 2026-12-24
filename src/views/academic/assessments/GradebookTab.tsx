import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Save,
  ArrowLeft,
  Lock,
  AlertCircle
} from 'lucide-react';
import { ASSESSMENT_TYPE_METADATA } from '../../../types';
import { useApp } from '../../../context/AppContext';

interface GradebookTabProps {
  evaluationId?: string;
  onBack?: () => void;
}

export const GradebookTab: React.FC<GradebookTabProps> = ({
  evaluationId: initialEvaluationId,
  onBack
}) => {
  const {
    evaluations,
    classes,
    students,
    saveBulkEvaluationScores,
    activeInstitution
  } = useApp();

  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string>(
    initialEvaluationId || evaluations[0]?.id || ''
  );

  useEffect(() => {
    if (initialEvaluationId) {
      setSelectedEvaluationId(initialEvaluationId);
    }
  }, [initialEvaluationId]);

  const currentEval = evaluations.find(e => e.id === selectedEvaluationId) || evaluations[0];
  const isHomologated = currentEval?.status === 'homologada';
  const targetClass = classes.find(c => c.id === currentEval?.classGroupId);
  const classStudents = students.filter(
    s =>
      s.institutionId === (activeInstitution?.id || currentEval?.institutionId) &&
      s.classGroupId === currentEval?.classGroupId
  );

  // Notas em rascunho: null significa "ainda não lançada" (NUNCA 0 automático!)
  const [draftScores, setDraftScores] = useState<Record<string, { score: number | null; notes: string }>>({});
  const [pendingQuickFill, setPendingQuickFill] = useState<number | null>(null);

  useEffect(() => {
    if (currentEval) {
      const initial: Record<string, { score: number | null; notes: string }> = {};
      classStudents.forEach(st => {
        const existing = currentEval.scores[st.id];
        initial[st.id] = {
          score: existing && typeof existing.score === 'number' ? existing.score : null,
          notes: existing?.notes || ''
        };
      });
      setDraftScores(initial);
      setPendingQuickFill(null);
    }
  }, [currentEval?.id, classStudents.length]);

  const handleScoreChange = (studentId: string, raw: string) => {
    if (isHomologated) return;
    if (raw.trim() === '') {
      setDraftScores(prev => ({
        ...prev,
        [studentId]: {
          ...prev[studentId],
          notes: prev[studentId]?.notes || '',
          score: null
        }
      }));
      return;
    }

    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) return;
    const max = currentEval?.maxScore || 20;
    const clamped = Math.max(0, Math.min(max, parsed));
    setDraftScores(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        notes: prev[studentId]?.notes || '',
        score: clamped
      }
    }));
  };

  const handleNotesChange = (studentId: string, notes: string) => {
    if (isHomologated) return;
    setDraftScores(prev => ({
      ...prev,
      [studentId]: {
        score: prev[studentId]?.score ?? null,
        notes
      }
    }));
  };

  const applyQuickFill = (score: number) => {
    if (isHomologated) return;
    const max = currentEval?.maxScore || 20;
    const clamped = Math.max(0, Math.min(max, score));
    const next: Record<string, { score: number | null; notes: string }> = {};
    classStudents.forEach(st => {
      next[st.id] = {
        score: clamped,
        notes: draftScores[st.id]?.notes || ''
      };
    });
    setDraftScores(next);
    setPendingQuickFill(null);
  };

  const handleSaveAll = () => {
    if (!currentEval || isHomologated) return;
    // Gravar apenas alunos com nota efectivamente atribuída (não gravar null como 0!)
    const nonNullScores: Record<string, { score: number; notes?: string }> = {};
    Object.entries(draftScores).forEach(([stdId, data]) => {
      if (data.score !== null && typeof data.score === 'number' && !Number.isNaN(data.score)) {
        nonNullScores[stdId] = {
          score: data.score,
          notes: data.notes
        };
      }
    });
    saveBulkEvaluationScores(currentEval.id, nonNullScores);
  };

  // Métricas apenas sobre notas efectivamente preenchidas
  const enteredScores = classStudents
    .map(st => draftScores[st.id]?.score)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  const enteredCount = enteredScores.length;
  const avg = enteredCount > 0 ? (enteredScores.reduce((a, b) => a + b, 0) / enteredCount) : null;
  const max = enteredCount > 0 ? Math.max(...enteredScores) : null;
  const min = enteredCount > 0 ? Math.min(...enteredScores) : null;
  const passingCount = enteredScores.filter(s => s >= 10).length;
  const passingRate = enteredCount > 0 ? Math.round((passingCount / enteredCount) * 100) : null;

  if (!currentEval) {
    return (
      <div className="p-8 text-center rounded-3xl bg-slate-900 border border-slate-800">
        <p className="text-sm text-slate-400">Nenhuma avaliação disponível para lançamento de notas.</p>
      </div>
    );
  }

  const meta = ASSESSMENT_TYPE_METADATA[currentEval.type];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900 border border-slate-800">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              title="Voltar à lista"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border uppercase tracking-wider ${meta?.bg} ${meta?.color} ${meta?.border}`}>
                {meta?.label || currentEval.type}
              </span>
              {isHomologated && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                  <Lock className="w-3 h-3" />
                  Homologada (Bloqueada)
                </span>
              )}
              <h2 className="text-base font-bold text-white tracking-tight">{currentEval.name}</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Disciplina: <strong className="text-slate-200">{currentEval.discipline}</strong> • Turma: <strong className="text-slate-200">{targetClass?.name || '—'}</strong> • Período: <strong className="text-slate-200">{currentEval.period}</strong>
            </p>
          </div>
        </div>

        {/* Evaluation Selector */}
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={selectedEvaluationId}
            onChange={(e) => setSelectedEvaluationId(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-semibold focus:outline-hidden"
          >
            {evaluations.map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.discipline} - {ev.type})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isHomologated}
            onClick={handleSaveAll}
            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              isHomologated
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-sky-600 hover:bg-sky-500 text-white shadow-lg shadow-sky-600/20 cursor-pointer'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isHomologated ? 'Avaliação Homologada' : 'Guardar Rascunho de Notas'}</span>
          </button>
        </div>
      </div>

      {/* Warning banner when homologated */}
      {isHomologated && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Esta avaliação já foi homologada e encontra-se bloqueada para edição directa. Qualquer alteração exige deliberação formal da Direcção.
          </span>
        </div>
      )}

      {/* Quick Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Média (Notas Lançadas)</span>
          <p className="text-xl font-mono font-black text-white mt-1">
            {avg !== null ? avg.toFixed(1) : '—'}{' '}
            {avg !== null && <span className="text-xs text-slate-500 font-normal">/ {currentEval.maxScore}v</span>}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Aproveitamento (≥ 10v)</span>
          <p className="text-xl font-mono font-black text-emerald-400 mt-1">
            {passingRate !== null ? `${passingRate}%` : '—'}{' '}
            <span className="text-xs text-slate-500 font-normal">({passingCount}/{enteredCount})</span>
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Maior Nota Obtida</span>
          <p className="text-xl font-mono font-black text-sky-400 mt-1">
            {max !== null ? max.toFixed(1) : '—'}{' '}
            {max !== null && <span className="text-xs text-slate-500 font-normal">valores</span>}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
          <span className="text-[11px] text-slate-400 block">Menor Nota Obtida</span>
          <p className="text-xl font-mono font-black text-rose-400 mt-1">
            {min !== null ? min.toFixed(1) : '—'}{' '}
            {min !== null && <span className="text-xs text-slate-500 font-normal">valores</span>}
          </p>
        </div>
      </div>

      {/* Grade Entry Table */}
      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-bold text-white">Pauta de Lançamento de Notas (Rascunho)</h3>
            <p className="text-xs text-slate-400">
              Campos em branco permanecem sem nota (não são convertidos em 0). Escala: <strong>0.0 a {currentEval.maxScore}.0</strong> • Peso: <strong>{currentEval.weight}%</strong>
            </p>
          </div>

          {!isHomologated && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-400 hidden sm:inline">Preenchimento Rápido:</span>
              {[14, 10, 0].map(val => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPendingQuickFill(val)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                >
                  {val === 0 ? 'Zerar' : `Todos ${val}v`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Inline confirmation for quick-fill */}
        {pendingQuickFill !== null && !isHomologated && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Confirmar preenchimento de <strong>todos os {classStudents.length} alunos</strong> com a nota <strong>{pendingQuickFill} valores</strong>? Isto irá substituir os rascunhos actuais neste ecrã.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingQuickFill(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => applyQuickFill(pendingQuickFill)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-bold">
                <th className="pb-3 w-12 text-center">Nº</th>
                <th className="pb-3">Estudante</th>
                <th className="pb-3 w-36 text-center">Nota Obtida</th>
                <th className="pb-3 w-36 text-center">Situação</th>
                <th className="pb-3">Observações / Parecer do Docente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {classStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Nenhum estudante matriculado nesta turma para a instituição seleccionada.
                  </td>
                </tr>
              ) : (
                classStudents.map((student, idx) => {
                  const currentScore = draftScores[student.id]?.score ?? null;
                  const currentNotes = draftScores[student.id]?.notes ?? '';
                  const hasScore = currentScore !== null;
                  const isPassing = hasScore && currentScore >= 10;
                  const isExempt = hasScore && currentScore >= 14;

                  return (
                    <tr key={student.id} className="hover:bg-slate-950/40 transition-colors">
                      <td className="py-3 text-center font-mono text-slate-500 font-bold">
                        {idx + 1}
                      </td>

                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={student.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${student.code || student.id}`}
                            alt={student.fullName}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full bg-slate-800 object-cover border border-slate-700 shrink-0"
                          />
                          <div>
                            <p className="font-bold text-white text-xs">{student.fullName}</p>
                            <p className="font-mono text-[10px] text-slate-400">{student.code || '—'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max={currentEval.maxScore}
                            disabled={isHomologated}
                            placeholder="—"
                            value={currentScore === null ? '' : currentScore}
                            onChange={(e) => handleScoreChange(student.id, e.target.value)}
                            className={`w-20 px-2 py-1.5 rounded-xl border text-center font-mono text-sm font-black focus:outline-hidden disabled:opacity-60 ${
                              !hasScore
                                ? 'bg-slate-950 border-slate-700 text-slate-300'
                                : isExempt
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                                : isPassing
                                ? 'bg-sky-500/10 border-sky-500/40 text-sky-400'
                                : 'bg-rose-500/10 border-rose-500/40 text-rose-400'
                            }`}
                          />
                          <span className="text-[11px] text-slate-500 font-mono">/ {currentEval.maxScore}</span>
                        </div>
                      </td>

                      <td className="py-3 text-center">
                        {!hasScore ? (
                          <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border bg-slate-800 text-slate-400 border-slate-700">
                            Sem nota
                          </span>
                        ) : (
                          <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            isExempt
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : isPassing
                              ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                              : currentScore >= 7
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            {isExempt ? 'Dispensado' : isPassing ? 'Aprovado' : currentScore >= 7 ? 'Recurso' : 'Reprovado'}
                          </span>
                        )}
                      </td>

                      <td className="py-3">
                        <input
                          type="text"
                          disabled={isHomologated}
                          value={currentNotes}
                          onChange={(e) => handleNotesChange(student.id, e.target.value)}
                          placeholder="Observações do docente..."
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-hidden focus:border-indigo-500 disabled:opacity-60"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Save Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <p className="text-xs text-slate-400">
            Docente Responsável: <strong className="text-white">{currentEval.teacher || '—'}</strong> • Data: <strong className="text-white">{currentEval.date || '—'}</strong> • Lançadas: <strong className="text-white">{enteredCount}/{classStudents.length}</strong>
          </p>

          <button
            type="button"
            disabled={isHomologated}
            onClick={handleSaveAll}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold transition-all ${
              isHomologated
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-sky-600 hover:bg-sky-500 text-white shadow-lg shadow-sky-600/20 cursor-pointer'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isHomologated ? 'Avaliação Homologada' : 'Guardar Rascunho de Notas'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
