import React from 'react';
import { Mail, Phone, MapPin, ShieldCheck, GraduationCap } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { themeMode } = useApp();
  const isLight = themeMode === 'branco';

  return (
    <footer
      className={`border-t text-xs transition-colors ${
        isLight
          ? 'bg-white border-slate-200 text-slate-600'
          : 'bg-[#0B1120] border-slate-800 text-slate-400'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Col 1: Institutional Identity */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-800 text-white">
                <GraduationCap className="w-4 h-4" />
              </div>
              <span className={`text-base font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                SIGAR PRO
              </span>
            </div>
            <p className="leading-relaxed">
              Sistema Integrado de Gestão Académica, Admissões e Registos Multi-Instituição. Inscrições online isoladas, gestão financeira e certificação verificável.
            </p>
            <div className={`flex items-center gap-2 font-medium pt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Gestão Multi-Instituição Isolada</span>
            </div>
          </div>

          {/* Col 2: Portais e Admissões */}
          <div className="space-y-3">
            <h4 className={`text-xs font-bold tracking-wide uppercase ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Portais &amp; Admissões
            </h4>
            <ul className="space-y-2">
              <li>
                <a href="#cursos" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Catálogo de Formação e Ensino
                </a>
              </li>
              <li>
                <a href="#inscricao" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Candidatura Online por Instituição
                </a>
              </li>
              <li>
                <a href="#consultar" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Acompanhar Candidatura
                </a>
              </li>
              <li>
                <a href="#portal_aluno" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Acesso ao Portal do Aluno
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Módulos SIGAR PRO */}
          <div className="space-y-3">
            <h4 className={`text-xs font-bold tracking-wide uppercase ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Serviços Académicos
            </h4>
            <ul className="space-y-2">
              <li>
                <a href="#certificados" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Validador de Certificados Digitais
                </a>
              </li>
              <li>
                <a href="#pagamentos" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Pagamentos &amp; Recibos Oficiais
                </a>
              </li>
              <li>
                <a href="#portaria" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Portaria Digital &amp; Cartão Virtual
                </a>
              </li>
              <li>
                <a href="#consultar" className={`transition-colors ${isLight ? 'hover:text-blue-800' : 'hover:text-white'}`}>
                  Secretaria &amp; Registo Académico
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Atendimento Institucional */}
          <div className="space-y-3">
            <h4 className={`text-xs font-bold tracking-wide uppercase ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Atendimento Institucional
            </h4>
            <div className="space-y-2.5">
              <div className="flex items-start gap-2">
                <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${isLight ? 'text-blue-700' : 'text-blue-400'}`} />
                <span>Cada instituição apresenta os seus contactos oficiais e morada no respectivo portal de admissões.</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className={`w-4 h-4 shrink-0 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
                <span>Atendimento directo pela secretaria da instituição</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className={`w-4 h-4 shrink-0 ${isLight ? 'text-blue-700' : 'text-blue-400'}`} />
                <span>suporte@sigarpro.mz</span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean copyright bar */}
        <div
          className={`mt-10 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] ${
            isLight ? 'border-slate-200 text-slate-500' : 'border-slate-800 text-slate-500'
          }`}
        >
          <p>© {new Date().getFullYear()} SIGAR PRO · Plataforma Académica Multi-Instituição.</p>
          <div className="flex items-center gap-4">
            <span>Protecção de Dados</span>
            <span aria-hidden="true">·</span>
            <span>Termos Institucionais</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
