import React, { useMemo, useState } from 'react';
import { Student } from '../../../types';
import { useApp } from '../../../context/AppContext';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  User,
  Calculator,
  Search,
  FileSpreadsheet
} from 'lucide-react';

interface StudentDisciplinesTabProps {
  currentStudent: Student;
  onNavigateToNotas?: () => void;
}

interface RealDisciplineSummary {
  id: string;
  name: string;
  code?: string;
  teacher?: string;
  hours?: number;
  credits?: number;
  assessments: {
    id: string;
    name: string;
    type: string;
    score: number;
    maxScore: number;
    weight: number;
  }[];
  finalGrade: number | null;
  status: 'Aprovado' | 'Dispensado' | 'Recurso' | 'Reprovado' | 'Sem avaliações';
  isHomologated: boolean;
}

export const StudentDisciplinesTab: React.FC<StudentDisciplinesTabProps> = ({
  currentStudent,
  onNavigateToNotas
}) => {
  const { courses, allEvaluations, allPautaHomologations, activeInstitution } = useApp();
  const [searchTerm, setSearchTerm] = useState('');

  const instId = activeInstitution?.id || currentStudent.institutionId;

  // Curso real do estudante dentro da mesma instituição
  const studentCourse = useMemo(() => {
    if (!instId) return undefined;
    return courses.find(
      c =>
        c.institutionId === instId &&
        ((currentStudent.courseId && c.id === currentStudent.courseId) ||
          (!currentStudent.courseId && currentStudent.courseName && c.name === currentStudent.courseName))
    );
  }, [courses, instId, currentStudent.courseId, currentStudent.courseName]);

  // Avaliações oficiais homologadas da instituição e turma do aluno
  const officialEvaluations = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];
    return allEvaluations.filter(
      ev =>
        ev.institutionId === instId &&
        ev.classGroupId === currentStudent.classGroupId &&
        ev.status === 'homologada'
    );
  }, [allEvaluations, instId, currentStudent.classGroupId]);

  // Pautas homologadas da turma do aluno
  const homologatedPautas = useMemo(() => {
    if (!instId || !currentStudent.classGroupId) return [];
    return allPautaHomologations.filter(
      p =>
        p.institutionId === instId &&
        p.classGroupId === currentStudent.classGroupId &&
        p.status === 'HOMOLOGADA'
    );
  }, [allPautaHomologations, instId, currentStudent.classGroupId]);

  // Construção estrita a partir das disciplinas reais do curso e avaliações homologadas
  const disciplinesData: RealDisciplineSummary[] = useMemo(() => {
    const map = new Map<string, RealDisciplineSummary>();

    const courseModules = Array.isArray(studentCourse?.modules) ? studentCourse!.modules : [];
    courseModules.forEach((mod: any, idx: number) => {
      const name = typeof mod === 'string' ? mod : mod?.name;
      if (!name) return;
      const key = name.trim().toLowerCase();
      map.set(key, {
        id: (typeof mod === 'object' && mod?.id) ? String(mod.id) : `mod-${idx}`,
        name,
        code: typeof mod === 'object' ? mod?.code : undefined,
        teacher: typeof mod === 'object' ? mod?.teacher : undefined,
        hours: typeof mod === 'object' && typeof mod?.hours === 'number' ? mod.hours : undefined,
        credits: typeof mod === 'object' && typeof mod?.credits === 'number' ? mod.credits : undefined,
        assessments: [],
        finalGrade: null,
        status: 'Sem avaliações',
        isHomologated: false
      });
    });

    // Associar avaliações homologadas que possuam nota real do estudante
    officialEvaluations.forEach(ev => {
      const scoreEntry = ev.scores?.[currentStudent.id];
      if (!scoreEntry || typeof scoreEntry.score !== 'number') return;

      const discName = (ev.discipline || '').trim();
      if (!discName) return;
      const key = discName.toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          id: `disc-ev-${key.replace(/\s+/g, '-')}`,
          name: discName,
          teacher: ev.teacher || undefined,
          assessments: [],
          finalGrade: null,
          status: 'Sem avaliações',
          isHomologated: false
        });
      }

      const item = map.get(key)!;
      if (!item.teacher && ev.teacher) {
        item.teacher = ev.teacher;
      }
      item.assessments.push({
        id: ev.id,
        name: ev.name,
        type: ev.type,
        score: scoreEntry.score,
        maxScore: ev.maxScore || 20,
        weight: ev.weight || 0
      });
    });

    // Calcular média apenas quando existirem avaliações homologadas com nota
    return Array.from(map.values()).map(item => {
      const hasPautaForDiscipline = homologatedPautas.some(
        p =>
          !p.discipline ||
          p.discipline === 'todas' ||
          p.discipline.trim().toLowerCase() === item.name.trim().toLowerCase()
      );

      if (item.assessments.length === 0) {
        return {
          ...item,
          finalGrade: null,
          status: 'Sem avaliações' as const,
          isHomologated: hasPautaForDiscipline
        };
      }

      const totalWeight = item.assessments.reduce((acc, a) => acc + (a.weight > 0 ? a.weight : 1), 0);
      const weightedSum = item.assessments.reduce((acc, a) => {
        const w = a.weight > 0 ? a.weight : 1;
        const normalized = (a.score / (a.maxScore || 20)) * 20;
        return acc + normalized * w;
      }, 0);

      const finalGrade = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
      let status: RealDisciplineSummary['status'] = 'Sem avaliações';

      if (finalGrade !== null) {
        if (finalGrade >= 14) status = 'Dispensado';
        else if (finalGrade >= 10) status = 'Aprovado';
        else if (finalGrade >= 7) status = 'Recurso';
        else status = 'Reprovado';
      }

      return {
        ...item,
        finalGrade,
        status,
        isHomologated: hasPautaForDiscipline
      };
    });
  }, [studentCourse, officialEvaluations, homologatedPautas, currentStudent.id]);

  const filteredDisciplines = disciplinesData.filter(d => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      (d.code && d.code.toLowerCase().includes(q)) ||
      (d.teacher && d.teacher.toLowerCase().includes(q))
    );
  });

  const gradedDisciplines = disciplinesData.filter(d => d.finalGrade !== null);
  const averageAll =
    gradedDisciplines.length > 0
      ? Math.round((gradedDisciplines.reduce((acc, d) => acc + (d.finalGrade as number), 0) / gradedDisciplines.length) * 10) / 10
      : null;

  const overallSituation =
    gradedDisciplines.length === 0
      ? 'Sem avaliações lançadas'
      : gradedDisciplines.some(d => d.status === 'Reprovado')
      ? 'Reprovado'
      : gradedDisciplines.some(d => d.status === 'Recurso')
      ? 'Em Recurso'
      : gradedDisciplines.length < disciplinesData.length
      ? 'Em curso'
      : 'Aprovado';

  return (
    <div id="student-disciplines-tab" className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-900/90 via-slate-900 to-indigo-950 border border-blue-500/30 rounded-3xl p-6 shadow-xl text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                Disciplinas Matriculadas
              </span>
              {currentStudent.courseName && (
                <span className="text-xs text-slate-300 font-mono">
                  {currentStudent.courseName}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <BookOpen className="w-6 h-6 text-sky-400" />
              Minhas Disciplinas em Curso
            </h2>
            <p className="text-xs text-slate-300 max-w-xl">
              Apresenta exclusivamente as disciplinas registadas no seu curso e as notas efectivamente homologadas na sua turma. Avaliações em rascunho não aparecem como resultado oficial.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/70 border border-blue-400/30 flex items-center gap-4 shrink-0 shadow-lg">
            <div className="text-center">
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Média Oficial</span>
              <span className="text-3xl font-black text-amber-400 font-mono leading-tight">
                {averageAll !== null ? averageAll.toFixed(1) : '—'}
              </span>
              <span className="text-[10px] font-bold text-slate-300 block mt-0.5">
                {averageAll !== null ? '/ 20 Valores' : 'Sem avaliações'}
              </span>
            </div>
            <div className="border-l border-slate-800 pl-4 space-y-1 text-xs">
              <div className="text-slate-300">
                Disciplinas: <strong className="text-white">{disciplinesData.length}</strong>
              </div>
              <div className="text-slate-200 font-semibold">
                Situação: {overallSituation}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Calculator className="w-4 h-4 text-amber-400" />
            <span>Cálculo ponderado realizado apenas com avaliações efectivamente lançadas e homologadas.</span>
          </div>

          {onNavigateToNotas && (
            <button
              type="button"
              onClick={onNavigateToNotas}
              className="text-xs font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ver Avaliações & Pautas →</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      {disciplinesData.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar por disciplina, código ou docente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Mostrando <strong>{filteredDisciplines.length}</strong> de {disciplinesData.length} disciplina(s)
            </span>
          </div>
        </div>
      )}

      {/* Empty State */}
      {disciplinesData.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Sem disciplinas registadas</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Não existem disciplinas ou módulos curriculares registados para o seu curso nesta instituição até ao momento.
          </p>
        </div>
      ) : filteredDisciplines.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center text-xs text-slate-500">
          Nenhuma disciplina corresponde ao filtro &ldquo;{searchTerm}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDisciplines.map((d) => {
            const hasGrade = d.finalGrade !== null;
            const percentScore = hasGrade ? Math.min(100, Math.round(((d.finalGrade as number) / 20) * 100)) : 0;
            const isHighGrade = hasGrade && (d.finalGrade as number) >= 14;

            return (
              <div
                key={d.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:shadow-md hover:border-blue-300 transition-all space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    {(d.code || d.hours !== undefined || d.credits !== undefined) && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {d.code && (
                          <span className="font-mono text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/60">
                            {d.code}
                          </span>
                        )}
                        {(d.hours !== undefined || d.credits !== undefined) && (
                          <span className="text-[11px] text-slate-400 font-mono">
                            {d.hours !== undefined ? `${d.hours}h` : ''}
                            {d.hours !== undefined && d.credits !== undefined ? ' • ' : ''}
                            {d.credits !== undefined ? `${d.credits} créditos` : ''}
                          </span>
                        )}
                      </div>
                    )}
                    <h3 className="font-bold text-sm text-slate-900 truncate" title={d.name}>
                      {d.name}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Docente: <strong>{d.teacher || 'Não atribuído'}</strong></span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-black font-mono ${
                        !hasGrade
                          ? 'bg-slate-100 text-slate-600 border border-slate-200'
                          : isHighGrade
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : (d.finalGrade as number) >= 10
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {hasGrade ? `${(d.finalGrade as number).toFixed(1)} / 20` : '—'}
                    </span>
                    <span className="block text-[10px] font-semibold text-slate-500 mt-1">
                      {d.status}
                    </span>
                  </div>
                </div>

                {/* Detailed Assessments Breakdown */}
                {d.assessments.length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-500">
                    Sem avaliações lançadas e homologadas nesta disciplina.
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 space-y-2">
                    {d.assessments.map((ass) => (
                      <div key={ass.id} className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-700 truncate" title={ass.name}>
                          {ass.name}{' '}
                          {ass.weight > 0 && (
                            <span className="text-[10px] text-slate-400 font-mono">({ass.weight}%)</span>
                          )}
                        </span>
                        <span className="font-mono font-bold text-slate-900 shrink-0">
                          {ass.score.toFixed(1)} / {ass.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Progress bar only when real grade exists */}
                {hasGrade && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Aproveitamento</span>
                      <span className="font-bold text-slate-800 font-mono">{percentScore}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isHighGrade
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : (d.finalGrade as number) >= 10
                            ? 'bg-gradient-to-r from-blue-500 to-sky-400'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${percentScore}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 border-t border-slate-100">
                  {d.isHomologated && hasGrade ? (
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Pauta Homologada
                    </span>
                  ) : hasGrade ? (
                    <span className="flex items-center gap-1 text-amber-600 font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      Avaliação homologada (pauta geral pendente)
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-400 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Aguardando lançamento oficial
                    </span>
                  )}
                  <span className="text-slate-400">Escala 0 - 20</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
