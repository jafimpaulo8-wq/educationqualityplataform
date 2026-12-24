import React, { useMemo, useState } from 'react';
import { CertificateData, Student } from '../../../types';
import { useApp } from '../../../context/AppContext';
import { RealQRCode } from '../../../components/common/RealQRCode';
import { InstitutionLogoBadge } from '../../../components/common/InstitutionLogoBadge';
import { resolveInstitutionIdentity } from '../../../utils/institutionIdentity';
import {
  Award,
  Printer,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Lock,
  Send,
  X,
  FileText
} from 'lucide-react';

interface StudentCertificatesTabProps {
  currentStudent: Student;
  onRequestCertificateChange: (refInfo?: string) => void;
}

type NormalizedCertStatus = 'VALIDO' | 'REVOGADO' | 'CANCELADO' | 'PENDENTE';

function normalizeCertificateStatus(rawStatus?: string): NormalizedCertStatus {
  const s = (rawStatus || '').trim().toLowerCase();
  if (s === 'revogado' || s === 'revogada') return 'REVOGADO';
  if (s === 'cancelado' || s === 'cancelada' || s === 'anulado' || s === 'anulada') return 'CANCELADO';
  if (
    s === 'pendente' ||
    s === 'rascunho' ||
    s === 'em_analise' ||
    s === 'em análise' ||
    s === 'aguardando'
  ) {
    return 'PENDENTE';
  }
  if (s === 'válido' || s === 'valido' || s === 'ativo' || s === 'emitido' || s === 'homologado') {
    return 'VALIDO';
  }
  return 'PENDENTE';
}

function getStatusBadge(status: NormalizedCertStatus): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'VALIDO':
      return {
        label: 'Válido / Emitido',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
      };
    case 'REVOGADO':
      return {
        label: 'Revogado',
        className: 'bg-rose-50 text-rose-800 border-rose-200',
        icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
      };
    case 'CANCELADO':
      return {
        label: 'Cancelado / Anulado',
        className: 'bg-purple-50 text-purple-800 border-purple-200',
        icon: <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
      };
    default:
      return {
        label: 'Pendente',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: <Clock className="w-3.5 h-3.5 text-amber-600" />
      };
  }
}

export const StudentCertificatesTab: React.FC<StudentCertificatesTabProps> = ({
  currentStudent,
  onRequestCertificateChange
}) => {
  const { activeInstitution, certificates } = useApp();
  const identity = resolveInstitutionIdentity(activeInstitution);
  const baseOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  // Apenas certificados reais persistidos no Firestore pertencentes ao studentId e institutionId exatos.
  // Nunca faz correspondência por nome completo nem injeta certificados fictícios.
  const studentCertificates = useMemo<CertificateData[]>(() => {
    const instId = currentStudent.institutionId || activeInstitution?.id;
    if (!instId || !currentStudent.id) return [];

    return certificates.filter(cert => {
      if (cert.institutionId !== instId) return false;
      if (!cert.studentId || cert.studentId !== currentStudent.id) return false;
      // Rascunhos internos não devem ser exibidos como certificados emitidos ao formando
      const rawStatus = (cert.status || '').trim().toLowerCase();
      if (rawStatus === 'rascunho') return false;
      return true;
    });
  }, [certificates, currentStudent.id, currentStudent.institutionId, activeInstitution?.id]);

  const [selectedCert, setSelectedCert] = useState<CertificateData | null>(null);

  return (
    <div id="student-certificates-tab" className="space-y-6">
      {/* Banner de Proteção de Certificados */}
      <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 text-amber-900 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl shrink-0 mt-0.5">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-amber-950">
                Certificados Oficiais Protegidos (Somente Leitura)
              </h3>
              <span className="px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-md text-[10px] font-bold uppercase tracking-wider">
                Consulta Oficial
              </span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed max-w-2xl">
              Esta secção apresenta exclusivamente certificados efectivamente emitidos e registados pela instituição para a sua matrícula. Em caso de ausência, dúvida ou necessidade de 2ª via, solicite à secretaria académica.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onRequestCertificateChange()}
          className="px-4 py-2.5 bg-amber-900 hover:bg-amber-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer shrink-0 self-start md:self-auto"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Solicitar Declaração ou 2ª Via</span>
        </button>
      </div>

      {/* Estado Vazio ou Lista Real de Certificados */}
      {studentCertificates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Nenhum certificado emitido
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Não existe nenhum certificado ou diploma registado no sistema para o seu processo académico até ao momento. Os documentos só ficam disponíveis após aprovação em pauta homologada e emissão autorizada pela instituição.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {studentCertificates.map(cert => {
            const normStatus = normalizeCertificateStatus(cert.status);
            const badge = getStatusBadge(normStatus);
            const certCode = cert.verificationCode || cert.code || cert.id;
            const realHash = cert.securityHash || cert.authHash || '';
            const realHours = Number(cert.workloadHours || cert.durationHours || 0);
            const realGrade = cert.finalAverage || cert.grade || '';
            const verifyUrl = cert.validationUrl || `${baseOrigin}/verify/${encodeURIComponent(certCode)}`;

            return (
              <div
                key={cert.id}
                className={`bg-white rounded-2xl border p-6 shadow-2xs transition flex flex-col justify-between space-y-4 ${
                  normStatus === 'REVOGADO' || normStatus === 'CANCELADO'
                    ? 'border-rose-200 bg-rose-50/20'
                    : 'border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[10px] font-bold uppercase">
                      {cert.category || cert.certificateType || 'Certificado'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${badge.className}`}>
                      {badge.icon}
                      {badge.label}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {cert.courseName || 'Certificado Institucional'}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">{certCode}</p>

                  {(normStatus === 'REVOGADO' || normStatus === 'CANCELADO') && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 font-semibold">
                      Este documento foi {normStatus === 'REVOGADO' ? 'revogado' : 'cancelado/anulado'} e não possui validade académica.
                    </div>
                  )}

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-600">
                      <span>Carga Horária:</span>
                      <span className="font-bold text-slate-900">
                        {realHours > 0 ? `${realHours} Horas` : 'Não registada'}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Classificação:</span>
                      <span className={`font-bold ${realGrade ? 'text-slate-900' : 'text-slate-400'}`}>
                        {realGrade || 'Não registada'}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Data de Emissão:</span>
                      <span className="font-medium text-slate-800">
                        {cert.issueDate || 'Não registada'}
                      </span>
                    </div>
                    {realHash && (
                      <div className="flex justify-between text-slate-600 gap-2">
                        <span>Hash:</span>
                        <span className="font-mono text-[10px] text-slate-700 truncate max-w-[140px]" title={realHash}>
                          {realHash.slice(0, 14)}...
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCert(cert)}
                    className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Visualizar</span>
                  </button>
                  <a
                    href={verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0"
                    title="Verificar autenticidade"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verificar</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL DE VISUALIZAÇÃO DO CERTIFICADO REAL */}
      {selectedCert && (() => {
        const normStatus = normalizeCertificateStatus(selectedCert.status);
        const badge = getStatusBadge(normStatus);
        const certCode = selectedCert.verificationCode || selectedCert.code || selectedCert.id;
        const realHash = selectedCert.securityHash || selectedCert.authHash || '';
        const realHours = Number(selectedCert.workloadHours || selectedCert.durationHours || 0);
        const realGrade = selectedCert.finalAverage || selectedCert.grade || '';
        const verifyUrl = selectedCert.validationUrl || `${baseOrigin}/verify/${encodeURIComponent(certCode)}`;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold truncate">
                    {selectedCert.courseName || 'Certificado Oficial'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(null)}
                    className="text-slate-400 hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-8 overflow-y-auto bg-amber-50/30 text-center space-y-6 border-8 border-double border-amber-800/30 m-4 rounded-xl">
                {(normStatus === 'REVOGADO' || normStatus === 'CANCELADO') && (
                  <div className="p-3 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-xs font-black uppercase tracking-wider">
                    DOCUMENTO {badge.label} — SEM VALIDADE ACADÉMICA
                  </div>
                )}

                <div className="space-y-1.5">
                  <InstitutionLogoBadge institution={activeInstitution} size="md" rounded="xl" className="mx-auto" />
                  <h4 className="text-xs tracking-widest text-slate-500 uppercase font-serif">
                    República de Moçambique
                  </h4>
                  <h3 className="text-base font-black text-slate-900 uppercase tracking-wide">
                    {selectedCert.institutionName || identity.officialName}
                  </h3>
                </div>

                <div className="py-2">
                  <span className="text-2xl font-serif font-black text-amber-900 tracking-widest uppercase block">
                    CERTIFICADO
                  </span>
                  <span className={`mt-2 px-3 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${badge.className}`}>
                    {badge.icon}
                    {badge.label}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-950 underline decoration-amber-600 decoration-1 underline-offset-8">
                    {selectedCert.studentName || currentStudent.fullName}
                  </h2>
                  {selectedCert.documentNumber && (
                    <p className="text-xs text-slate-500 pt-2">
                      Documento: {selectedCert.documentNumber}
                    </p>
                  )}
                </div>

                <p className="text-xs text-slate-700 max-w-lg mx-auto leading-relaxed">
                  Registo relativo ao programa de formação em <strong>{selectedCert.courseName || '—'}</strong>
                  {realHours > 0 ? <>, com carga horária de <strong>{realHours} Horas</strong></> : null}
                  {realGrade ? <>, classificação registada de <strong>{realGrade}</strong></> : null}.
                </p>

                <div className="pt-6 border-t border-amber-900/20 flex items-center justify-between text-left text-[11px] text-slate-600 gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-1 bg-white border border-amber-800/30 rounded flex items-center justify-center shrink-0">
                      <RealQRCode value={verifyUrl} size={54} />
                    </div>
                    <div className="font-mono text-[10px] space-y-0.5 min-w-0">
                      <p className="font-bold text-slate-900 truncate">{certCode}</p>
                      {realHash && (
                        <p className="truncate" title={realHash}>Hash: {realHash.slice(0, 18)}...</p>
                      )}
                      <p>Data: {selectedCert.issueDate || '—'}</p>
                    </div>
                  </div>

                  <div className="text-center text-[10px] shrink-0">
                    <div className="w-36 border-b border-slate-700 pb-1 mb-1 font-semibold text-slate-900">
                      {selectedCert.directorName || identity.signatoryName || 'Direção Geral'}
                    </div>
                    <span>{identity.signatoryRole || 'Emissão Institucional'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
