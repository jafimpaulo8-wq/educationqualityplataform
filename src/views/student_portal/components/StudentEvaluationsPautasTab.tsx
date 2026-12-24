import React, { useMemo, useState } from 'react';
import { Student } from '../../../types';
import { useApp } from '../../../context/AppContext';
import {
  Award,
  FileCheck,
  Lock,
  Send,
  ShieldCheck,
  FileSpreadsheet,
  Clock,
  AlertCircle
} from 'lucide-react';

interface StudentEvaluationsPautasTabProps {
  currentStudent: Student;
  onRequestReview: (refInfo?: string) => void;
  forceView?: 'notas' | 'pauta';
  initialSubView?: 'avaliacoes' | 'pautas';
}

export const StudentEvaluationsPautasTab: React.FC<StudentEvaluationsPautasTabProps> = ({
  currentStudent,
  onRequestReview,
  forceView,
  initialSubView
}) => {
  const { allEvaluations, allPautaHomologations, activeInstitution } = useApp();
  const defaultSub = forceView === 'pauta' ? 'pautas' : (initialSubView || 'avaliacoes');
  const [activeSubView, setActiveSubView] = useState<'avaliacoes' | 'pautas'>(defaultSub);

  React.useEffect(() => {
    if (forceView === 'pauta') {
      setActiveSubView('pautas');
    } else if (forceView === 'notas') {
      setActiveSubView('avaliacoes');
    } else if (initialSubView) {
      setActiveSubView(initialSubView);
    }
  }, [forceView, initialSubView]);

  const instId = activeInstitution?.id || currentStudent.institutionId;

  // Avaliações oficiais (APENAS homologadas) da instituição e turma do aluno
  // Rascunhos ou avaliações em lançamento NÃO são exibidos como resultados oficiais
  const officialStudentAssessments = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];
    return allEvaluations
      .filter(
        ev =>
          ev.institutionId === instId &&
          ev.classGroupId === currentStudent.classGroupId &&
          ev.status === 'homologada' &&
          ev.scores?.[currentStudent.id] !== undefined &&
          typeof ev.scores[currentStudent.id]?.score === 'number'
      )
      .map(ev => {
        const entry = ev.scores[currentStudent.id];
        return {
          id: ev.id,
          title: ev.name,
          moduleName: ev.discipline || '—',
          teacher: ev.teacher || '—',
          date: ev.date || '—',
          weight: ev.weight || 0,
          score: entry.score,
          maxScore: ev.maxScore || 20,
          notes: entry.notes
        };
      });
  }, [allEvaluations, instId, currentStudent.classGroupId, currentStudent.id]);

  // Agrupamento real por disciplina para resumo ponderado
  const disciplineSummaries = useMemo(() => {
    const map = new Map<string, { name: string; items: typeof officialStudentAssessments }>();
    officialStudentAssessments.forEach(item => {
      const key = item.moduleName.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, { name: item.moduleName, items: [] });
      }
      map.get(key)!.items.push(item);
    });

    return Array.from(map.values()).map(group => {
      const totalWeight = group.items.reduce((acc, a) => acc + (a.weight > 0 ? a.weight : 1), 0);
      const weighted = group.items.reduce((acc, a) => {
        const w = a.weight > 0 ? a.weight : 1;
        return acc + ((a.score / (a.maxScore || 20)) * 20) * w;
      }, 0);
      const average = totalWeight > 0 ? Math.round((weighted / totalWeight) * 10) / 10 : 0;
      const status =
        average >= 14 ? 'Dispensado' : average >= 10 ? 'Aprovado' : average >= 7 ? 'Recurso' : 'Reprovado';
      return {
        name: group.name,
        count: group.items.length,
        average,
        status
      };
    });
  }, [officialStudentAssessments]);

  const overallAverage = useMemo(() => {
    if (disciplineSummaries.length === 0) return null;
    const sum = disciplineSummaries.reduce((acc, d) => acc + d.average, 0);
    return Math.round((sum / disciplineSummaries.length) * 10) / 10;
  }, [disciplineSummaries]);

  const overallStatus = useMemo(() => {
    if (overallAverage === null) return null;
    if (disciplineSummaries.some(d => d.status === 'Reprovado') || overallAverage < 10) return 'Reprovado';
    if (disciplineSummaries.some(d => d.status === 'Recurso')) return 'Recurso';
    if (overallAverage >= 14) return 'Aprovado com Louvor';
    return 'Aprovado';
  }, [overallAverage, disciplineSummaries]);

  // Pautas efectivamente homologadas da mesma instituição e turma
  const classPautas = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];
    return allPautaHomologations.filter(
      p =>
        p.institutionId === instId &&
        p.classGroupId === currentStudent.classGroupId &&
        p.status === 'HOMOLOGADA'
    );
  }, [allPautaHomologations, instId, currentStudent.classGroupId]);

  return (
    <div id="student-evaluations-pautas-tab" className="space-y-6">
      {/* Banner de Proteção de Notas & Pautas */}
      <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 text-amber-900 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl shrink-0 mt-0.5">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-amber-950">
              Notas e Pautas Oficiais (Somente Leitura)
            </h3>
            <p className="text-xs text-amber-800 leading-relaxed max-w-2xl">
              Apenas avaliações e pautas efectivamente homologadas são exibidas como resultados oficiais. O estudante <strong>não tem permissão para alterar notas, médias ou situações académicas</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRequestReview()}
          className="px-4 py-2.5 bg-amber-900 hover:bg-amber-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0 self-start md:self-auto"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Solicitar Revisão</span>
        </button>
      </div>

      {/* Alternador de Sub-Aba */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveSubView('avaliacoes')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeSubView === 'avaliacoes'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Avaliações Homologadas ({officialStudentAssessments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubView('pautas')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
            activeSubView === 'pautas'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Pautas Homologadas ({classPautas.length})</span>
        </button>
      </div>

      {/* SUB-VIEW 1: AVALIAÇÕES & NOTAS */}
      {activeSubView === 'avaliacoes' && (
        <div className="space-y-4">
          {/* Card Resumo da Média */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                Aproveitamento Académico Homologado
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-0.5">
                Média Ponderada:{' '}
                <span className={overallAverage !== null ? (overallAverage >= 10 ? 'text-emerald-700' : 'text-rose-700') : 'text-slate-500'}>
                  {overallAverage !== null ? `${overallAverage.toFixed(1)} Valores` : '—'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {overallAverage !== null
                  ? 'Escala de 0 a 20 valores (Mínimo de aprovação: 10 valores)'
                  : 'Sem avaliações lançadas e homologadas para o seu processo.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              {overallStatus ? (
                <span
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    overallStatus === 'Reprovado'
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : overallStatus === 'Recurso'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {overallStatus}
                </span>
              ) : (
                <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  Sem avaliações lançadas
                </span>
              )}
            </div>
          </div>

          {/* Sem avaliações */}
          {officialStudentAssessments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Sem avaliações lançadas</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ainda não existem avaliações homologadas registadas para a sua turma e processo individual. Notas em rascunho não são apresentadas aqui.
              </p>
            </div>
          ) : (
            <>
              {/* Resumo por disciplina */}
              <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  Resumo por Disciplina (Dados Homologados)
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Disciplina</th>
                        <th className="px-4 py-3 text-center">Avaliações</th>
                        <th className="px-4 py-3 text-right">Média Calculada</th>
                        <th className="px-4 py-3 text-center">Situação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {disciplineSummaries.map((row) => (
                        <tr key={row.name} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 font-bold text-slate-900">{row.name}</td>
                          <td className="px-4 py-3 text-center font-mono text-slate-600">{row.count}</td>
                          <td className="px-4 py-3 text-right font-mono font-black text-sm">
                            <span className={row.average >= 10 ? 'text-emerald-700' : 'text-rose-600'}>
                              {row.average.toFixed(1)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-normal"> / 20</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                row.status === 'Reprovado'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : row.status === 'Recurso'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tabela detalhada de avaliações */}
              <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
                <div className="p-4 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">Quadro de Provas, Trabalhos e Exames</h4>
                  <span className="text-[11px] text-slate-500">Resultados homologados</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Avaliação & Disciplina</th>
                        <th className="px-4 py-3">Docente</th>
                        <th className="px-4 py-3">Data</th>
                        <th className="px-4 py-3 text-center">Peso (%)</th>
                        <th className="px-4 py-3 text-right">Nota (0-20)</th>
                        <th className="px-4 py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {officialStudentAssessments.map(item => (
                        <tr key={item.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-900">{item.title}</p>
                            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">{item.moduleName}</p>
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">{item.teacher}</td>
                          <td className="px-4 py-3.5 text-slate-500 font-mono">{item.date}</td>
                          <td className="px-4 py-3.5 text-center font-bold text-slate-700">{item.weight}%</td>
                          <td className="px-4 py-3.5 text-right">
                            <span
                              className={`text-sm font-black font-mono ${
                                item.score >= 14
                                  ? 'text-emerald-700'
                                  : item.score >= 10
                                  ? 'text-blue-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {item.score.toFixed(1)}{' '}
                              <span className="text-slate-400 text-xs font-normal">/ {item.maxScore}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => onRequestReview(`Avaliação: ${item.title} (${item.moduleName})`)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                            >
                              Pedir Revisão
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: PAUTAS OFICIAIS */}
      {activeSubView === 'pautas' && (
        <div className="space-y-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pautas Homologadas da Turma</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Apresenta apenas pautas efectivamente homologadas pela Direcção Pedagógica para a sua turma e instituição.
              </p>
            </div>

            {classPautas.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-200 bg-slate-50 text-center space-y-2">
                <Clock className="w-7 h-7 text-slate-400 mx-auto" />
                <h4 className="text-sm font-bold text-slate-900">Nenhuma pauta homologada</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Não existe ainda nenhuma pauta homologada publicada para a sua turma.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classPautas.map(pauta => {
                  const override = pauta.overriddenStudents?.[currentStudent.id];
                  return (
                    <div
                      key={pauta.id}
                      className="p-5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/20 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold rounded uppercase">
                            Homologada
                          </span>
                          <h4 className="text-sm font-bold text-slate-900 mt-2">
                            {pauta.discipline && pauta.discipline !== 'todas'
                              ? `Pauta: ${pauta.discipline}`
                              : 'Pauta Geral da Turma'}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {pauta.classGroupName || currentStudent.classGroupName || '—'}
                            {pauta.period && pauta.period !== 'todos' ? ` • ${pauta.period}` : ''}
                          </p>
                        </div>
                        <FileCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                      </div>

                      <div className="p-3 bg-white rounded-xl border border-emerald-100 text-xs space-y-1.5">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Homologado por:</span>
                          <span className="font-semibold text-slate-800 text-right">
                            {pauta.homologatedBy || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Data:</span>
                          <span className="font-mono text-slate-700">{pauta.homologatedAt || '—'}</span>
                        </div>
                        {override && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">Deliberação:</span>
                            <span className="font-bold text-slate-900">{override.newSituation}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-emerald-100">
                        <span className="font-mono truncate max-w-[65%]" title={pauta.pautaKey}>
                          Ref: {pauta.pautaKey}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRequestReview(`Pauta: ${pauta.pautaKey}`)}
                          className="text-slate-700 hover:text-slate-900 font-bold cursor-pointer"
                        >
                          Pedir Revisão →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Em caso de divergência numa pauta homologada, solicite revisão à Secretaria. A confirmação criptográfica no servidor depende da publicação das regras e funções Firebase.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRequestReview('Revisão de Pauta')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer transition"
              >
                Submeter Pedido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
