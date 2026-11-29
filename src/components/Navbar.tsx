import React, { useState } from 'react';
import {
  GraduationCap,
  Menu,
  X,
  ShieldCheck,
  Globe,
  Sun,
  Moon
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useApp } from '../context/AppContext';

interface NavbarProps {
  onNavigateToPlatform: (mode?: 'google' | 'credentials') => void;
  onOpenPublicVerify: () => void;
  onOpenOnlineRegistration?: () => void;
  onOpenJobsPortal?: () => void;
  onOpenRegisterInstitution: () => void;
  onOpenHelp: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onNavigateToPlatform,
  onOpenPublicVerify,
  onOpenOnlineRegistration,
  onOpenJobsPortal,
  onOpenRegisterInstitution,
  onOpenHelp
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { currentLanguage, setLanguage } = useLanguage();
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const { themeMode, toggleThemeMode } = useApp();

  const isLight = themeMode === 'branco';

  return (
    <header
      className={`sticky top-0 z-50 w-full backdrop-blur-md transition-colors ${
        isLight
          ? 'border-b border-slate-200 bg-white/95 text-slate-900'
          : 'border-b border-slate-800 bg-[#0B1120]/95 text-slate-100'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-8 h-16">
          {/* Zone 1: Single-line institutional wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-800 text-white">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className={`text-lg font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              SIGAR PRO
            </span>
          </a>

          {/* Zone 2: Clean typographic single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {onOpenOnlineRegistration && (
              <button
                type="button"
                onClick={onOpenOnlineRegistration}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:underline underline-offset-4 ${
                  isLight ? 'text-slate-700 hover:text-blue-800' : 'text-slate-200 hover:text-white'
                }`}
              >
                Inscrições Online
              </button>
            )}

            {onOpenJobsPortal && (
              <button
                type="button"
                onClick={onOpenJobsPortal}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:underline underline-offset-4 ${
                  isLight ? 'text-slate-700 hover:text-blue-800' : 'text-slate-200 hover:text-white'
                }`}
              >
                Carreiras
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPublicVerify}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:underline underline-offset-4 ${
                isLight ? 'text-slate-700 hover:text-blue-800' : 'text-slate-200 hover:text-white'
              }`}
            >
              Validar Certificados
            </button>

            <button
              type="button"
              onClick={onOpenRegisterInstitution}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:underline underline-offset-4 ${
                isLight ? 'text-slate-700 hover:text-blue-800' : 'text-slate-200 hover:text-white'
              }`}
            >
              Registar Instituição
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:underline underline-offset-4 ${
                isLight ? 'text-slate-700 hover:text-blue-800' : 'text-slate-200 hover:text-white'
              }`}
            >
              Ajuda
            </button>
          </nav>

          {/* Zone 3: Theme/Language subtle utility + Primary CTA */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleThemeMode}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
              }`}
              title={isLight ? 'Mudar para modo escuro' : 'Mudar para modo claro'}
              aria-label="Alternar tema"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="uppercase">{currentLanguage || 'pt'}</span>
              </button>

              {langDropdownOpen && (
                <div
                  className={`absolute right-0 mt-2 w-36 rounded-lg border shadow-lg py-1 z-50 ${
                    isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('pt');
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs cursor-pointer ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                    }`}
                  >
                    Português (MZ)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLanguage('en');
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs cursor-pointer ${
                      isLight ? 'hover:bg-slate-100' : 'hover:bg-slate-800'
                    }`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateToPlatform('google')}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Acesso Institucional</span>
            </button>
          </div>

          {/* Mobile Actions */}
          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleThemeMode}
              className={`p-2 rounded-lg border ${
                isLight ? 'bg-slate-50 text-slate-700 border-slate-200' : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
              aria-label="Alternar Tema"
            >
              {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigateToPlatform('google')}
              className="px-3.5 py-2 rounded-lg bg-blue-800 text-white font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              Entrar
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`p-2 rounded-lg border ${
                isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div
            className={`lg:hidden py-4 border-t space-y-1.5 ${
              isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#0B1120]'
            }`}
          >
            {onOpenOnlineRegistration && (
              <button
                type="button"
                onClick={() => {
                  onOpenOnlineRegistration();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isLight ? 'text-blue-800 bg-blue-50' : 'text-blue-300 bg-blue-950/50'
                }`}
              >
                Inscrições Online
              </button>
            )}

            {onOpenJobsPortal && (
              <button
                type="button"
                onClick={() => {
                  onOpenJobsPortal();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-900'
                }`}
              >
                Carreiras &amp; Vagas
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onOpenPublicVerify();
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-900'
              }`}
            >
              Validar Certificados
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenRegisterInstitution();
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-900'
              }`}
            >
              Registar Instituição
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenHelp();
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                isLight ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-200 hover:bg-slate-900'
              }`}
            >
              Ajuda
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
