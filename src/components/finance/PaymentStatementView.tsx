import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { ContaReceber, PaymentRecord, RECEIVABLE_CATEGORY_CONFIG } from '../../types/finance';
import { RealQRCode } from '../common/RealQRCode';
import { InstitutionLogoBadge } from '../common/InstitutionLogoBadge';
import { exportToCsv } from '../../utils/csvExport';
import {
  FileText,
  Printer,
  Download,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  User,
  Wallet
} from 'lucide-react';

interface PaymentStatementViewProps {
  lockedStudent?: Student | null;
  variant?: 'dark' | 'light';
}

interface StatementLine {
  id: string;
  date: string;
  dueDate?: string;
  studentName: string;
  studentCode: string;
  reference: string;
  description: string;
  category: string;
  method: string;
  debitAmount: number; // Valor lançado / devido
  creditAmount: number; // Valor liquidado
  status: 'pago' | 'pendente' | 'atrasado' | 'parcial' | 'cancelado';
  receiptNumber?: string;
  source: 'conta_receber' | 'portal_pagamento';
}

const isPaidPortalStatus = (status: string) =>
  status === 'PAGO' || status === 'APPROVED';

const isRejectedPortalStatus = (status: string) =>
  status === 'REJEITADO' || status === 'REJECTED';

export const PaymentStatementView: React.FC<PaymentStatementViewProps> = ({
  lockedStudent = null,
  variant = 'dark'
}) => {
  const {
    students,
    contasReceber,
    paymentRecords,
    activeInstitution
  } = useApp();

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    lockedStudent?.id || 'todos'
  );
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pago' | 'pendente' | 'atrasado'>('todos');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const effectiveStudentId = lockedStudent?.id || selectedStudentId;
  const activeStudentObj = useMemo(() => {
    if (lockedStudent) return lockedStudent;
    if (effectiveStudentId === 'todos') return null;
    return students.find(s => s.id === effectiveStudentId) || null;
  }, [lockedStudent, effectiveStudentId, students]);

  const rawLines = useMemo<StatementLine[]>(() => {
    const lines: StatementLine[] = [];
    const seenPaymentIds = new Set<string>();

    contasReceber.forEach((cr: ContaReceber) => {
      if (effectiveStudentId !== 'todos') {
        const matchesStudent =
          cr.studentId === effectiveStudentId ||
          (activeStudentObj?.code && cr.studentCode === activeStudentObj.code);
        if (!matchesStudent) return;
      }

      if (cr.paymentRecordId) seenPaymentIds.add(cr.paymentRecordId);
      const totalAmt = Number(cr.totalAmount ?? cr.amount ?? 0);
      const paidAmt = Number(cr.paidAmount ?? (cr.status === 'pago' ? totalAmt : 0));
      const catCfg = RECEIVABLE_CATEGORY_CONFIG[cr.category];

      lines.push({
        id: `cr-${cr.id}`,
        date: cr.paymentDate || cr.issueDate || cr.createdAt?.slice(0, 10) || cr.dueDate,
        dueDate: cr.dueDate,
        studentName: cr.studentName || cr.debtorName || 'Aluno / Avulso',
        studentCode: cr.studentCode || 'N/A',
        reference: cr.receiptNumber || cr.installmentNumber || `TIT-${cr.id.slice(-6).toUpperCase()}`,
        description: cr.description || cr.title || 'Lançamento Financeiro',
        category: catCfg?.shortLabel || cr.category || 'Propina',
        method: cr.paymentMethod || '—',
        debitAmount: totalAmt,
        creditAmount: paidAmt,
        status: cr.status,
        receiptNumber: cr.receiptNumber,
        source: 'conta_receber'
      });
    });

    paymentRecords.forEach((p: PaymentRecord) => {
      if (seenPaymentIds.has(p.id)) return;
      if (effectiveStudentId !== 'todos') {
        const matchesStudent =
          p.studentId === effectiveStudentId ||
          (activeStudentObj?.code && p.studentCode === activeStudentObj.code);
        if (!matchesStudent) return;
      }

      const paid = isPaidPortalStatus(p.status);
      const rejected = isRejectedPortalStatus(p.status);
      const amt = Number(p.amount || 0);

      lines.push({
        id: `pay-${p.id}`,
        date: p.date || p.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        studentName: p.studentName,
        studentCode: p.studentCode || 'N/A',
        reference: p.receiptNumber || p.transactionCode || `PAY-${p.id.slice(-6).toUpperCase()}`,
        description: p.serviceDescription || p.feeType || `${p.serviceItem || 'Pagamento'} ${p.monthReference ? `(${p.monthReference})` : ''}`,
        category: p.serviceItem || 'Portal',
        method: p.network || 'M-Pesa',
        debitAmount: amt,
        creditAmount: paid ? amt : 0,
        status: paid ? 'pago' : rejected ? 'cancelado' : 'pendente',
        receiptNumber: p.receiptNumber,
        source: 'portal_pagamento'
      });
    });

    return lines.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [contasReceber, paymentRecords, effectiveStudentId, activeStudentObj]);

  const filteredWithRunningBalance = useMemo(() => {
    const filtered = rawLines.filter(line => {
      if (statusFilter !== 'todos' && line.status !== statusFilter) return false;
      if (dateFrom && line.date < dateFrom) return false;
      if (dateTo && line.date > dateTo) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          line.description.toLowerCase().includes(q) ||
          line.reference.toLowerCase().includes(q) ||
          line.studentName.toLowerCase().includes(q) ||
          line.studentCode.toLowerCase().includes(q) ||
          line.method.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    let runningBalance = 0;
    return filtered.map(line => {
      runningBalance += (line.debitAmount - line.creditAmount);
      return {
        ...line,
        runningBalance
      };
    });
  }, [rawLines, statusFilter, dateFrom, dateTo, searchQuery]);

  const summary = useMemo(() => {
    const totalBilled = filteredWithRunningBalance.reduce((sum, l) => sum + l.debitAmount, 0);
    const totalPaid = filteredWithRunningBalance.reduce((sum, l) => sum + l.creditAmount, 0);
    const openBalance = Math.max(0, totalBilled - totalPaid);
    const paidCount = filteredWithRunningBalance.filter(l => l.status === 'pago').length;
    return { totalBilled, totalPaid, openBalance, paidCount };
  }, [filteredWithRunningBalance]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const instSlug = (activeInstitution?.code || 'SIGAR').replace(/[^a-zA-Z0-9_-]/g, '_');
    const rows: (string | number)[][] = [
      ['EXTRATO OFICIAL DE PAGAMENTOS'],
      [`INSTITUIÇÃO: ${activeInstitution?.name || 'Instituição SIGAR'}`, `NUIT: ${activeInstitution?.nuit || 'N/A'}`],
      [`TITULAR: ${activeStudentObj ? `${activeStudentObj.fullName} (${activeStudentObj.code})` : 'Todos os Formandos'}`],
      [`EMITIDO EM: ${new Date().toLocaleString('pt-MZ')}`],
      [],
      ['Data', 'Referência / Recibo', 'Formando', 'Código', 'Descrição', 'Categoria', 'Meio', 'Lançado (MTn)', 'Pago (MTn)', 'Saldo Corrente (MTn)', 'Estado']
    ];
    filteredWithRunningBalance.forEach(l => {
      rows.push([
        l.date,
        l.reference,
        l.studentName,
        l.studentCode,
        l.description,
        l.category,
        l.method,
        l.debitAmount.toFixed(2),
        l.creditAmount.toFixed(2),
        l.runningBalance.toFixed(2),
        l.status.toUpperCase()
      ]);
    });
    exportToCsv(`Extrato_Pagamentos_${instSlug}_${today}`, rows);
  };

  const verificationCode = `EXT-${(activeInstitution?.code || 'SIGAR').toUpperCase()}-${activeStudentObj?.code || 'GERAL'}-${new Date().getFullYear()}`;
  const verifyUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/verify/${encodeURIComponent(verificationCode)}`
    : `/verify/${encodeURIComponent(verificationCode)}`;

  const isLight = variant === 'light';
  const cardCls = isLight
    ? 'bg-white border border-slate-200 text-slate-900 shadow-2xs'
    : 'bg-slate-900/70 border border-slate-800 text-slate-100 shadow-xl';
  const inputCls = isLight
    ? 'bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400'
    : 'bg-slate-950 border border-slate-800 text-white placeholder-slate-500';
  const mutedCls = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <div id="payment-statement-view" className="space-y-5">
      {/* Toolbar & Filters */}
      <div className={`rounded-2xl p-5 space-y-4 print:hidden ${cardCls}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${isLight ? 'bg-emerald-50 text-emerald-700' : 'bg-emerald-500/15 text-emerald-400'}`}>
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Extrato de Pagamento Consolidado
              </h2>
              <p className={`text-xs ${mutedCls}`}>
                Histórico cronológico de faturas, propinas liquidadas, saldo corrente e recibos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isLight
                  ? 'bg-slate-900 hover:bg-slate-800 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
              }`}
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>Imprimir Extrato</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {!lockedStudent && (
            <div className="lg:col-span-2">
              <label className={`block text-[10px] font-bold uppercase mb-1 ${mutedCls}`}>
                Formando / Titular
              </label>
              <div className="relative">
                <User className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                <select
                  value={selectedStudentId}
                  onChange={e => setSelectedStudentId(e.target.value)}
                  className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none focus:border-emerald-500 ${inputCls}`}
                >
                  <option value="todos">Todos os Formandos ({students.length})</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className={lockedStudent ? 'lg:col-span-2' : ''}>
            <label className={`block text-[10px] font-bold uppercase mb-1 ${mutedCls}`}>
              Pesquisar
            </label>
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Recibo, referência, método..."
                className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none focus:border-emerald-500 ${inputCls}`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-[10px] font-bold uppercase mb-1 ${mutedCls}`}>
              Estado
            </label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className={`w-full px-3 py-2 rounded-xl text-xs focus:outline-none focus:border-emerald-500 ${inputCls}`}
            >
              <option value="todos">Todos</option>
              <option value="pago">Liquidados (Pagos)</option>
              <option value="pendente">Em Aberto / Pendentes</option>
              <option value="atrasado">Em Atraso</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`block text-[10px] font-bold uppercase mb-1 ${mutedCls}`}>De</label>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className={`w-full px-2 py-2 rounded-xl text-[11px] font-mono focus:outline-none focus:border-emerald-500 ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block text-[10px] font-bold uppercase mb-1 ${mutedCls}`}>Até</label>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className={`w-full px-2 py-2 rounded-xl text-[11px] font-mono focus:outline-none focus:border-emerald-500 ${inputCls}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className={`rounded-2xl p-4 ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase block ${mutedCls}`}>Total Lançado / Cobrado</span>
          <span className={`text-xl font-black font-mono mt-1 block ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {summary.totalBilled.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
          </span>
        </div>
        <div className={`rounded-2xl p-4 ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase block ${mutedCls}`}>Total Pago (Crédito)</span>
          <span className="text-xl font-black font-mono text-emerald-500 mt-1 block">
            {summary.totalPaid.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
          </span>
        </div>
        <div className={`rounded-2xl p-4 ${cardCls}`}>
          <span className={`text-[10px] font-bold uppercase block ${mutedCls}`}>Saldo Pendente</span>
          <span className={`text-xl font-black font-mono mt-1 block ${summary.openBalance > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
            {summary.openBalance.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
          </span>
        </div>
        <div className={`rounded-2xl p-4 flex items-center justify-between gap-3 ${cardCls}`}>
          <div>
            <span className={`text-[10px] font-bold uppercase block ${mutedCls}`}>Movimentos</span>
            <span className={`text-xl font-black font-mono mt-1 block ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {filteredWithRunningBalance.length}
            </span>
            <span className="text-[10px] text-emerald-500 font-semibold">{summary.paidCount} quitados</span>
          </div>
          <div className="p-1 bg-white rounded-lg border border-slate-200 shrink-0">
            <RealQRCode value={verifyUrl} size={48} />
          </div>
        </div>
      </div>

      {/* Printable Header & Official Table */}
      <div className={`rounded-2xl overflow-hidden print:border print:border-slate-300 print:bg-white print:text-slate-900 ${cardCls}`}>
        {/* Print-only Institutional Header */}
        <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 p-5 bg-white text-slate-900">
          <div className="flex items-center gap-3">
            <InstitutionLogoBadge institution={activeInstitution} size="md" rounded="xl" />
            <div>
              <h2 className="text-base font-black uppercase">{activeInstitution?.name || 'Instituição de Ensino'}</h2>
              <p className="text-[11px] text-slate-600">
                NUIT: {activeInstitution?.nuit || 'N/A'} • {activeInstitution?.city || 'Maputo'}
              </p>
              {activeStudentObj && (
                <p className="text-xs font-bold mt-1">
                  Formando: {activeStudentObj.fullName} ({activeStudentObj.code}) — {activeStudentObj.courseName}
                </p>
              )}
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-black uppercase tracking-wider block">EXTRATO DE CONTA CORRENTE</span>
            <span className="text-[10px] font-mono text-slate-500 block">
              Emitido em {new Date().toLocaleString('pt-MZ')}
            </span>
            <div className="mt-1 inline-block p-1 border border-slate-300 rounded">
              <RealQRCode value={verifyUrl} size={52} />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={isLight ? 'bg-slate-50 text-slate-600 border-b border-slate-200 font-bold uppercase text-[10px]' : 'bg-slate-950/70 text-slate-400 border-b border-slate-800 font-bold uppercase text-[10px]'}>
              <tr>
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-4">Ref. / Recibo</th>
                {!activeStudentObj && <th className="py-3 px-4">Formando</th>}
                <th className="py-3 px-4">Descrição &amp; Meio</th>
                <th className="py-3 px-4 text-right">Cobrado</th>
                <th className="py-3 px-4 text-right">Pago</th>
                <th className="py-3 px-4 text-right">Saldo</th>
                <th className="py-3 px-4 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className={isLight ? 'divide-y divide-slate-100' : 'divide-y divide-slate-800/70'}>
              {filteredWithRunningBalance.length === 0 ? (
                <tr>
                  <td colSpan={activeStudentObj ? 7 : 8} className={`py-12 text-center ${mutedCls}`}>
                    <Wallet className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Nenhum movimento financeiro encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredWithRunningBalance.map(row => (
                  <tr key={row.id} className={isLight ? 'hover:bg-slate-50/80' : 'hover:bg-slate-800/30'}>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className={`w-3 h-3 ${mutedCls}`} />
                        <span>{row.date}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-500 whitespace-nowrap">
                      {row.reference}
                    </td>
                    {!activeStudentObj && (
                      <td className="py-3 px-4">
                        <div className="font-semibold">{row.studentName}</div>
                        <div className={`text-[10px] font-mono ${mutedCls}`}>{row.studentCode}</div>
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="font-medium">{row.description}</div>
                      <div className={`text-[10px] ${mutedCls}`}>
                        {row.category} • Meio: {row.method}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                      {row.debitAmount.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-500 whitespace-nowrap">
                      {row.creditAmount.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
                    </td>
                    <td className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${row.runningBalance > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                      {row.runningBalance.toLocaleString('pt-MZ', { minimumFractionDigits: 2 })} MT
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {row.status === 'pago' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" />
                          Pago
                        </span>
                      )}
                      {row.status === 'atrasado' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30">
                          <AlertCircle className="w-3 h-3" />
                          Atrasado
                        </span>
                      )}
                      {(row.status === 'pendente' || row.status === 'parcial') && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                          <Clock className="w-3 h-3" />
                          {row.status === 'parcial' ? 'Parcial' : 'Pendente'}
                        </span>
                      )}
                      {row.status === 'cancelado' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/15 text-slate-400 border border-slate-500/30">
                          Cancelado
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
