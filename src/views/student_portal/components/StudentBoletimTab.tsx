import React, { useMemo } from 'react';
import { Student } from '../../../types';
import { useApp } from '../../../context/AppContext';
import { InstitutionLogoBadge } from '../../../components/common/InstitutionLogoBadge';
import { resolveInstitutionIdentity } from '../../../utils/institutionIdentity';
import {
  Printer,
  Award,
  AlertCircle,
  Clock
} from 'lucide-react';

interface StudentBoletimTabProps {
  currentStudent: Student;
}

interface RealBoletimRow {
  disciplineName: string;
  evaluations: { id: string; name: string; score: number; maxScore: number; weight: number }[];
  average: number;
  situacao: 'Aprovado' | 'Dispensado' | 'Recurso' | 'Reprovado';
}

export const StudentBoletimTab: React.FC<StudentBoletimTabProps> = ({ currentStudent }) => {
  const { activeInstitution, allEvaluations, allPautaHomologations, lessons } = useApp();
  const identity = resolveInstitutionIdentity(activeInstitution);

  const instId = activeInstitution?.id || currentStudent.institutionId;

  // Apenas pautas efectivamente homologadas da mesma instituição e turma
  const homologatedPautas = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];
    return allPautaHomologations.filter(
      p =>
        p.institutionId === instId &&
        p.classGroupId === currentStudent.classGroupId &&
        p.status === 'HOMOLOGADA'
    );
  }, [allPautaHomologations, instId, currentStudent.classGroupId]);

  const latestPauta = homologatedPautas[0] || null;

  // Apenas avaliações homologadas pertencentes à instituição e turma do aluno
  const disciplineRows: RealBoletimRow[] = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];

    const officialEvals = allEvaluations.filter(
      ev =>
        ev.institutionId === instId &&
        ev.classGroupId === currentStudent.classGroupId &&
        ev.status === 'homologada'
    );

    const grouped = new Map<string, { name: string; evals: RealBoletimRow['evaluations'] }>();

    officialEvals.forEach(ev => {
      const scoreEntry = ev.scores?.[currentStudent.id];
      if (!scoreEntry || typeof scoreEntry.score !== 'number') return;

      const discName = (ev.discipline || '').trim();
      if (!discName) return;
      const key = discName.toLowerCase();

      if (!grouped.has(key)) {
        grouped.set(key, { name: discName, evals: [] });
      }
      grouped.get(key)!.evals.push({
        id: ev.id,
        name: ev.name,
        score: scoreEntry.score,
        maxScore: ev.maxScore || 20,
        weight: ev.weight || 0
      });
    });

    return Array.from(grouped.values()).map(g => {
      const totalWeight = g.evals.reduce((sum, e) => sum + (e.weight > 0 ? e.weight : 1), 0);
      const weighted = g.evals.reduce((sum, e) => {
        const w = e.weight > 0 ? e.weight : 1;
        return sum + ((e.score / (e.maxScore || 20)) * 20) * w;
      }, 0);
      const avg = totalWeight > 0 ? Math.round((weighted / totalWeight) * 10) / 10 : 0;

      let situacao: RealBoletimRow['situacao'] = 'Reprovado';
      if (avg >= 14) situacao = 'Dispensado';
      else if (avg >= 10) situacao = 'Aprovado';
      else if (avg >= 7) situacao = 'Recurso';

      return {
        disciplineName: g.name,
        evaluations: g.evals,
        average: avg,
        situacao
      };
    });
  }, [allEvaluations, instId, currentStudent.classGroupId, currentStudent.id]);

  const hasOfficialData = Boolean(latestPauta) && disciplineRows.length > 0;

  const globalAverage = useMemo(() => {
    if (disciplineRows.length === 0) return null;
    const sum = disciplineRows.reduce((acc, row) => acc + row.average, 0);
    return Math.round((sum / disciplineRows.length) * 10) / 10;
  }, [disciplineRows]);

  const realAttendance = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return null;
    const studentLessons = lessons.filter(
      l =>
        l.institutionId === instId &&
        l.classGroupId === currentStudent.classGroupId &&
        l.attendances &&
        l.attendances[currentStudent.id] !== undefined
    );
    if (studentLessons.length === 0) return null;
    const absentCount = studentLessons.filter(l => {
      const st = l.attendances[currentStudent.id];
      return st === 'ausente' || st === false;
    }).length;
    return Math.round(((studentLessons.length - absentCount) / studentLessons.length) * 100);
  }, [lessons, instId, currentStudent.classGroupId, currentStudent.id]);

  const overrideDecision = latestPauta?.overriddenStudents?.[currentStudent.id];

  const finalSituation = useMemo(() => {
    if (overrideDecision) return overrideDecision.newSituation;
    if (!hasOfficialData || globalAverage === null) return 'Sem avaliações lançadas';
    if (disciplineRows.some(d => d.situacao === 'Reprovado') || globalAverage < 10) return 'Reprovado';
    if (disciplineRows.some(d => d.situacao === 'Recurso')) return 'Em Recurso';
    return 'Aprovado';
  }, [overrideDecision, hasOfficialData, globalAverage, disciplineRows]);

  const handlePrint = () => {
    if (!hasOfficialData) return;
    window.print();
  };

  return (
    <div id="student-boletim-tab" className="space-y-6">
      {/* Barra de Ações */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
            Boletim Académico
          </span>
          <h2 className="text-lg font-black text-slate-900 mt-0.5 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            Boletim de Aproveitamento & Frequência
          </h2>
          <p className="text-xs text-slate-500">
            {latestPauta
              ? `Baseado na pauta homologada: ${latestPauta.pautaKey}`
              : 'Nenhuma pauta homologada disponível para emissão oficial.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!hasOfficialData}
            onClick={handlePrint}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition ${
              hasOfficialData
                ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / Salvar PDF</span>
          </button>
        </div>
      </div>

      {/* Estado sem pauta homologada ou sem avaliações */}
      {!hasOfficialData ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3 max-w-4xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            {latestPauta ? <AlertCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {!latestPauta ? 'Nenhuma pauta homologada' : 'Sem avaliações lançadas'}
          </h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
            {!latestPauta
              ? 'O boletim oficial só é disponibilizado após a homologação formal da pauta da sua turma pela Direcção Pedagógica.'
              : 'Embora exista um registo de pauta para a sua turma, ainda não constam avaliações homologadas atribuídas ao seu processo individual.'}
          </p>
          <p className="text-[11px] text-slate-400">
            Estudante: {currentStudent.fullName} {currentStudent.code ? `(${currentStudent.code})` : ''}
          </p>
        </div>
      ) : (
        /* DOCUMENTO DO BOLETIM COM DADOS REAIS HOMOLOGADOS */
        <div className="bg-white rounded-2xl border-2 border-slate-300 p-8 shadow-sm space-y-6 max-w-4xl mx-auto print:border-none print:shadow-none print:p-0">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-slate-900 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <InstitutionLogoBadge institution={activeInstitution} size="lg" rounded="xl" />
              <div>
                <h1 className="text-base font-black text-slate-900 uppercase tracking-wider">
                  {identity.officialName}
                </h1>
                <p className="text-[11px] text-slate-600 font-medium">
                  SIGAR PRO • Sistema Integrado de Gestão Académica
                </p>
                <p className="text-[10px] text-slate-400">
                  {[identity.address, identity.city, identity.province].filter(Boolean).join(' • ') || 'Documento Institucional'}
                </p>
              </div>
            </div>

            <div className="text-center sm:text-right">
              <span className="px-3 py-1 bg-slate-100 text-slate-800 rounded-lg text-xs font-mono font-bold">
                REF: {latestPauta?.pautaKey}
              </span>
              {latestPauta?.homologatedAt && (
                <p className="text-[10px] text-slate-500 font-mono mt-1">
                  Homologado em: {latestPauta.homologatedAt}
                </p>
              )}
            </div>
          </div>

          {/* Informações do Estudante */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50/80 rounded-xl border border-slate-200 text-xs">
            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Estudante</span>
              <p className="font-bold text-slate-900">{currentStudent.fullName}</p>
              <p className="font-mono text-slate-600 text-[11px]">
                {currentStudent.documentType || 'Doc.'}: {currentStudent.documentNumber || '—'}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Curso & Turma</span>
              <p className="font-bold text-slate-900">{currentStudent.courseName || '—'}</p>
              <p className="text-slate-600 text-[11px]">
                {currentStudent.classGroupName || '—'}
                {currentStudent.regime ? ` (${currentStudent.regime})` : ''}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Situação Académica</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded font-bold text-xs ${
                    finalSituation === 'Aprovado'
                      ? 'bg-emerald-100 text-emerald-800'
                      : finalSituation === 'Reprovado'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {finalSituation}
                </span>
              </div>
            </div>
          </div>

          {/* Tabela de Disciplinas e Avaliações Homologadas */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 border-b border-slate-200 text-slate-800 font-bold uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Disciplina / Módulo</th>
                  <th className="px-3 py-2.5 text-center">Avaliações Homologadas</th>
                  <th className="px-3 py-2.5 text-center">Média (0-20)</th>
                  <th className="px-3 py-2.5 text-right">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {disciplineRows.map((d) => (
                  <tr key={d.disciplineName} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2.5 font-bold text-slate-900">{d.disciplineName}</td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {d.evaluations.map(ev => (
                          <span
                            key={ev.id}
                            title={`${ev.name} (peso ${ev.weight}%)`}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]"
                          >
                            {ev.name}: {ev.score.toFixed(1)}/{ev.maxScore}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td
                      className={`px-3 py-2.5 text-center font-black font-mono ${
                        d.average >= 10 ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {d.average.toFixed(1)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-bold ${
                        d.situacao === 'Reprovado'
                          ? 'text-rose-700'
                          : d.situacao === 'Recurso'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {d.situacao}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Resumo Final */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-600 block">Média Final Calculada</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {globalAverage !== null ? `${globalAverage.toFixed(1)} Valores` : '—'}
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Escala de 0 a 20 • Situação: {finalSituation}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-600 block">Assiduidade Registada</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {realAttendance !== null ? `${realAttendance}%` : '—'}
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {realAttendance !== null ? 'Baseada nas presenças lançadas' : 'Sem registos de frequência'}
              </p>
            </div>
          </div>

          {/* Rodapé honesto sem hash/QR fictício */}
          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="text-[10px] text-slate-500 space-y-1 max-w-md">
              <p className="font-bold text-slate-700">Registo de Homologação Local</p>
              <p>
                Homologado por: {latestPauta?.homologatedBy || '—'} ({latestPauta?.homologatedRole || '—'})
              </p>
              <p className="text-amber-700">
                Nota técnica: verificação pública criptográfica de boletins pendente de validação no servidor Firebase.
              </p>
            </div>

            <div className="flex items-center gap-8 text-center text-[10px] text-slate-600">
              <div>
                <div className="w-32 border-b border-slate-400 pb-1 mb-1 font-semibold text-slate-800">
                  {identity.representativeName || 'Direção Pedagógica'}
                </div>
                <span>{identity.representativeRole || 'Representante Institucional'}</span>
              </div>
              <div>
                <div className="w-32 border-b border-slate-400 pb-1 mb-1 font-semibold text-slate-800">
                  {identity.signatoryName || 'Direção Geral'}
                </div>
                <span>{identity.signatoryRole || 'Assinatura Autorizada'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
