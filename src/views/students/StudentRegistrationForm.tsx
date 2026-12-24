import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft, 
  Users, 
  User,
  Camera, 
  Check, 
  ShieldCheck, 
  CreditCard, 
  Sparkles, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar, 
  BookOpen, 
  FileText, 
  UploadCloud, 
  Paperclip, 
  Trash2, 
  AlertCircle,
  AlertTriangle,
  UserPlus,
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { compressImageToBase64 } from '../../services/publicInstitutionService';
import { PROVINCES_MOZAMBIQUE } from '../../data/mockData';
import { EnrollmentStatus, StudentAttachedDocument, StudentStatus } from '../../types';

export const StudentRegistrationForm: React.FC = () => {
  const {
    courses,
    classes,
    addStudentAsync,
    findDuplicateStudents,
    createStudentEnrollment,
    navigate,
    activeInstitution,
    activeBranchId
  } = useApp();
  const { error: toastError, success: toastSuccess, info: toastInfo } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Identificação Pessoal
  const [fullName, setFullName] = useState('');
  const [socialName, setSocialName] = useState('');
  const [gender, setGender] = useState<'Masculino' | 'Feminino' | 'Outro'>('Masculino');
  const [birthDate, setBirthDate] = useState('2003-05-20');
  const [documentType, setDocumentType] = useState<'BI' | 'DIRE' | 'Passaporte'>('BI');
  const [documentNumber, setDocumentNumber] = useState('');
  const [nuit, setNuit] = useState('');

  // Deteção de duplicados (sem fusão automática)
  const [duplicateConfirmedDistinct, setDuplicateConfirmedDistinct] = useState(false);
  const [showDuplicateDecisionAlert, setShowDuplicateDecisionAlert] = useState(false);

  // 2. Contactos & Residência
  const [phone, setPhone] = useState('+258 84 ');
  const [whatsapp, setWhatsapp] = useState('+258 84 ');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState('Maputo Cidade');
  const [city, setCity] = useState('Maputo');
  const [neighborhood, setNeighborhood] = useState('');
  const [address, setAddress] = useState('');

  // 3. Encarregado de Educação & Emergência
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('+258 82 ');
  const [emergencyContact, setEmergencyContact] = useState('');

  // 4. Fotografia
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // 5. Documentos Anexados
  const [attachedDocuments, setAttachedDocuments] = useState<StudentAttachedDocument[]>([]);
  const [docNameInput, setDocNameInput] = useState('');
  const [docTypeInput, setDocTypeInput] = useState<StudentAttachedDocument['type']>('Certificado de Habilitações');

  // 6. Observações
  const [notes, setNotes] = useState('');

  // 7. Dados Acadêmicos & Matrícula por Ano Letivo / Período
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [regime, setRegime] = useState<'Laboral' | 'Pós-Laboral' | 'Híbrido' | 'Online EAD'>('Pós-Laboral');
  const [paymentStatus, setPaymentStatus] = useState<'Pago' | 'Pendente'>('Pago');
  const [academicYear, setAcademicYear] = useState<string>(
    activeInstitution.onlineRegistrationConfig?.academicYear || String(new Date().getFullYear())
  );
  const [enrollmentPeriod, setEnrollmentPeriod] = useState<string>('Anual');
  const [classLevel, setClassLevel] = useState<string>('');
  const [room, setRoom] = useState<string>('');
  const [enrollmentDate, setEnrollmentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>('Ativa');
  const [initialStatus, setInitialStatus] = useState<StudentStatus>('Matriculado');

  const availableClassesForCourse = useMemo(() => {
    if (!selectedCourseId) return classes;
    const matched = classes.filter(c => c.courseId === selectedCourseId);
    return matched.length > 0 ? matched : classes;
  }, [classes, selectedCourseId]);

  useEffect(() => {
    if (courses.length > 0 && (!selectedCourseId || !courses.some(c => c.id === selectedCourseId))) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  useEffect(() => {
    if (
      availableClassesForCourse.length > 0 &&
      (!selectedClassId || !availableClassesForCourse.some(cl => cl.id === selectedClassId))
    ) {
      setSelectedClassId(availableClassesForCourse[0].id);
    }
  }, [availableClassesForCourse, selectedClassId]);

  useEffect(() => {
    const classObj = availableClassesForCourse.find(c => c.id === selectedClassId) || classes.find(c => c.id === selectedClassId);
    if (classObj?.room && !room.trim()) {
      setRoom(classObj.room);
    }
  }, [selectedClassId, availableClassesForCourse, classes, room]);

  // Reset confirmation flag whenever identity inputs change
  useEffect(() => {
    setDuplicateConfirmedDistinct(false);
    setShowDuplicateDecisionAlert(false);
  }, [documentNumber, fullName, birthDate, activeInstitution.id]);

  const duplicateMatches = useMemo(() => {
    if (!fullName.trim() && !documentNumber.trim()) return [];
    return findDuplicateStudents({
      documentNumber: documentNumber.trim() || undefined,
      fullName: fullName.trim() || undefined,
      birthDate: birthDate.trim() || undefined,
      institutionId: activeInstitution.id
    });
  }, [documentNumber, fullName, birthDate, activeInstitution.id, findDuplicateStudents]);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToBase64(file, 100000);
      setPhotoUrl(dataUrl);
      toastSuccess('Fotografia Carregada', 'Fotografia anexada com sucesso ao processo do aluno.');
    } catch (err: any) {
      toastError('Erro na Fotografia', err?.message || 'Não foi possível carregar a fotografia.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddDocument = () => {
    if (!docNameInput.trim()) return;
    const newDoc: StudentAttachedDocument = {
      id: `doc-${Date.now()}`,
      name: docNameInput.endsWith('.pdf') ? docNameInput : `${docNameInput}.pdf`,
      type: docTypeInput,
      url: '#',
      size: '2.1 MB',
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'Verificado'
    };
    setAttachedDocuments(prev => [...prev, newDoc]);
    setDocNameInput('');
  };

  const handleRemoveDocument = (id: string) => {
    setAttachedDocuments(prev => prev.filter(d => d.id !== id));
  };

  const handleReuseExistingStudentAndEnroll = async (existingStudentId: string, existingStudentCode: string, existingName: string) => {
    if (isSubmitting) return;
    const courseObj = courses.find(c => c.id === selectedCourseId);
    const classObj = availableClassesForCourse.find(c => c.id === selectedClassId) || classes.find(c => c.id === selectedClassId);

    setIsSubmitting(true);
    try {
      await createStudentEnrollment({
        studentId: existingStudentId,
        academicYear: academicYear.trim() || String(new Date().getFullYear()),
        period: enrollmentPeriod.trim() || 'Anual',
        courseId: courseObj?.id || selectedCourseId,
        courseName: courseObj?.name || 'Curso Geral',
        classLevel: classLevel.trim() || undefined,
        room: room.trim() || classObj?.room || undefined,
        classGroupId: classObj?.id || selectedClassId,
        classGroupName: classObj?.name || 'Turma A',
        regime,
        enrollmentDate: enrollmentDate || new Date().toISOString().split('T')[0],
        status: enrollmentStatus,
        notes: notes.trim() || undefined,
        actorName: activeInstitution.representativeName
      });

      toastSuccess(
        'Cadastro Reutilizado com Sucesso',
        `Nova matrícula para ${academicYear} ligada ao cadastro permanente #${existingStudentCode} (${existingName}).`
      );
      navigate('alunos_perfil', { id: existingStudentId });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Não foi possível criar nova matrícula neste período.';
      toastError('Matrícula não Criada', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!fullName.trim()) {
      toastError('Campo Obrigatório', 'Por favor preencha o Nome Completo do aluno.');
      return;
    }

    if (duplicateMatches.length > 0 && !duplicateConfirmedDistinct) {
      setShowDuplicateDecisionAlert(true);
      toastInfo(
        'Possível Aluno Já Cadastrado',
        'Foram encontrados registos compatíveis na instituição. Escolha reutilizar o cadastro existente ou confirmar nova pessoa.'
      );
      return;
    }

    const courseObj = courses.find(c => c.id === selectedCourseId);
    const classObj = availableClassesForCourse.find(c => c.id === selectedClassId) || classes.find(c => c.id === selectedClassId);

    const targetBranchId = activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || 'branch-default');
    const cleanEnrollmentDate = enrollmentDate || new Date().toISOString().split('T')[0];
    const cleanYear = academicYear.trim() || cleanEnrollmentDate.slice(0, 4);

    setIsSubmitting(true);
    try {
      const createdStudent = await addStudentAsync({
        institutionId: activeInstitution.id,
        fullName: fullName.trim(),
        socialName: socialName.trim() || undefined,
        gender,
        birthDate,
        documentType,
        documentNumber: documentNumber.trim(),
        nuit: nuit.trim() || undefined,
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || phone.trim(),
        email: email.trim(),
        province,
        city,
        neighborhood: neighborhood.trim() || 'Central',
        address: address.trim() || `${city}, ${province}`,
        photoUrl,
        guardianName: guardianName.trim() || 'O Próprio',
        guardianPhone: guardianPhone.trim() || phone.trim(),
        emergencyContact: emergencyContact.trim() || phone.trim(),
        notes: notes.trim() || 'Matrícula efetuada via Secretaria Central com documentação regular.',
        attachedDocuments,
        courseId: courseObj?.id || selectedCourseId,
        courseName: courseObj?.name || 'Curso Geral',
        classGroupId: classObj?.id || selectedClassId,
        classGroupName: classObj?.name || 'Turma A',
        regime,
        status: enrollmentStatus === 'Pendente' ? 'Pré-inscrito' : initialStatus,
        enrollmentDate: cleanEnrollmentDate,
        academicYear: cleanYear,
        enrollmentPeriod: enrollmentPeriod.trim() || 'Anual',
        classLevel: classLevel.trim() || undefined,
        room: room.trim() || classObj?.room || undefined,
        enrollmentStatus,
        allowDuplicateConfirmed: duplicateConfirmedDistinct,
        paymentStatus,
        balanceOwing: paymentStatus === 'Pago' ? 0 : (courseObj?.feeMonthly || courseObj?.registrationFee || 0),
        attendancePercentage: 100,
        averageGrade: 0,
        assessments: [],
        branchId: targetBranchId,
        historyEvents: [
          {
            id: `he-${Date.now()}`,
            date: cleanEnrollmentDate,
            title: `Matrícula Inicial Efetivada (${cleanYear})`,
            category: 'matrícula',
            description: `Ingresso registrado no curso ${courseObj?.name || 'Geral'} (${regime}) na turma ${classObj?.name || 'A'}${classLevel.trim() ? ` • ${classLevel.trim()}` : ''}.`,
            recordedBy: activeInstitution.representativeName
          }
        ],
        auditTrail: [
          {
            id: `aud-${Date.now()}`,
            timestamp: new Date().toLocaleString('pt-MZ'),
            actorName: activeInstitution.representativeName,
            actorRole: 'Secretaria / Direção',
            action: 'CADASTRO_COMPLETO_ALUNO',
            details: `Novo processo gerado com ${attachedDocuments.length} documentos anexados (${cleanYear}).`
          }
        ]
      });

      toastSuccess('Aluno Matriculado', `Processo #${createdStudent.code} (${cleanYear}) gravado com sucesso.`);
      navigate('alunos_perfil', { id: createdStudent.id });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'Erro ao gravar cadastro no servidor.';
      toastError('Falha ao Gravar Cadastro', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('alunos_list')}
            className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white cursor-pointer transition-all hover:bg-slate-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                {activeInstitution.code}
              </span>
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Dossiê Oficial SIGAR &amp; SIVERC
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Cadastro Completo de Aluno
            </h1>
            <p className="text-xs text-slate-400">
              Formulário homologado com todos os dados pessoais, legais, fiscais, contactos e documentação exigida.
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate('alunos_list')}
          className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:text-white cursor-pointer"
        >
          Voltar para Lista
        </button>
      </div>

      {/* Main Registration Form */}
      <form onSubmit={handleSubmit} className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-8 shadow-2xl">
        
        {/* ===================================================================
            SEÇÃO 1: FOTOGRAFIA & IDENTIFICAÇÃO PESSOAL
            =================================================================== */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" />
              1. Fotografia &amp; Identificação Pessoal
            </h3>
            <span className="text-[11px] text-slate-400 font-medium">Campos com (*) são obrigatórios</span>
          </div>

          {/* Fotografia */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-850 space-y-3">
            <label className="text-xs font-bold text-white block">
              Fotografia do Aluno (Para Cartão Digital, Pautas &amp; Certificado)
            </label>
            <div className="flex flex-wrap items-center gap-5">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Foto Selecionada"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-sky-500 shadow-xl"
                />
              ) : (
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-slate-900 border-2 border-dashed border-slate-700 flex items-center justify-center text-slate-500">
                  <User className="w-8 h-8" />
                </div>
              )}
              <div className="space-y-2 flex-1 min-w-[220px]">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 text-xs font-bold cursor-pointer transition-colors">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'A carregar...' : 'Carregar Fotografia'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        handlePhotoUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-500/10 border border-slate-800 text-rose-400 text-xs font-semibold cursor-pointer"
                    >
                      Remover Foto
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  placeholder="Ou informe a URL da fotografia (opcional)"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  className="w-full sm:w-80 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          {/* Dados Pessoais Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Nome Completo */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-300">Nome Completo *</label>
              <input
                type="text"
                required
                placeholder="Ex: Benedito Américo Langa"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500 font-medium"
              />
            </div>

            {/* Nome Social (Opcional) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Nome Social (Opcional)</label>
              <input
                type="text"
                placeholder="Ex: Ben Langa"
                value={socialName}
                onChange={(e) => setSocialName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Sexo */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Sexo / Gênero *</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
              >
                <option value="Masculino">Masculino</option>
                <option value="Feminino">Feminino</option>
                <option value="Outro">Outro</option>
              </select>
            </div>

            {/* Data de Nascimento */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Data de Nascimento *</label>
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500 font-mono"
              />
            </div>

            {/* Tipo de Documento */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Tipo de Documento *</label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
              >
                <option value="BI">Bilhete de Identidade (BI)</option>
                <option value="DIRE">DIRE (Estrangeiros)</option>
                <option value="Passaporte">Passaporte Internacional</option>
              </select>
            </div>

            {/* BI / Número do Documento */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                BI / Número do Documento <span className="text-[10px] text-slate-500 font-normal">(Opcional se ainda sem BI)</span>
              </label>
              <input
                type="text"
                placeholder="Ex: 110293847182A"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-sky-500 font-bold"
              />
            </div>

            {/* NUIT quando aplicável */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">NUIT (Quando Aplicável)</label>
              <input
                type="text"
                placeholder="Ex: 400129841"
                value={nuit}
                onChange={(e) => setNuit(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Alerta de Deteção Básica de Duplicados (Nunca faz fusão automática) */}
          {duplicateMatches.length > 0 && (
            <div
              className={`rounded-2xl p-4 border space-y-3 transition-all ${
                duplicateConfirmedDistinct
                  ? 'bg-emerald-950/20 border-emerald-500/30'
                  : showDuplicateDecisionAlert
                    ? 'bg-rose-950/25 border-rose-500/50 shadow-lg shadow-rose-950/20'
                    : 'bg-amber-950/25 border-amber-500/40'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      duplicateConfirmedDistinct ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">
                      {duplicateConfirmedDistinct
                        ? 'Confirmado pela Secretaria: Novo Cadastro Permanente Distinto'
                        : 'Possível Aluno Já Cadastrado Nesta Instituição'}
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      {duplicateConfirmedDistinct
                        ? 'O cadastro será criado como uma nova ficha permanente sem alterar nem fundir os registos existentes.'
                        : 'Para evitar duplicação de fichas pessoais, selecione se pretende reutilizar um cadastro permanente existente para criar a nova matrícula do período, ou confirmar que se trata de outra pessoa.'}
                    </p>
                  </div>
                </div>
              </div>

              {!duplicateConfirmedDistinct && (
                <div className="space-y-2.5">
                  {duplicateMatches.map((match) => (
                    <div
                      key={match.student.id}
                      className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {match.student.code}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {match.student.fullName}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                            {match.matchedBy === 'documentNumber' ? 'Correspondência por BI/Doc' : 'Nome + Data de Nascimento'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {match.reason} • Nascimento: {match.student.birthDate || '—'} • Último curso: {match.student.courseName || '—'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() =>
                            handleReuseExistingStudentAndEnroll(
                              match.student.id,
                              match.student.code,
                              match.student.fullName
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>É o mesmo aluno — Reutilizar &amp; Matricular ({academicYear})</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateConfirmedDistinct(true);
                        setShowDuplicateDecisionAlert(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>É outra pessoa — Confirmar novo cadastro permanente</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ===================================================================
            SEÇÃO 2: CONTACTOS & ENDEREÇO
            =================================================================== */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400" />
              2. Contactos &amp; Localização
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Telefone */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Telefone Principal *</label>
              <input
                type="text"
                required
                placeholder="+258 84 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* WhatsApp */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">WhatsApp Oficial *</label>
              <input
                type="text"
                required
                placeholder="+258 84 123 4567"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* E-mail */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">E-mail *</label>
              <input
                type="email"
                placeholder="estudante@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Província */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Província *</label>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              >
                {PROVINCES_MOZAMBIQUE.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {/* Cidade */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Cidade *</label>
              <input
                type="text"
                required
                placeholder="Ex: Maputo, Matola, Beira, Nampula..."
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Bairro */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Bairro *</label>
              <input
                type="text"
                required
                placeholder="Ex: Malhangalene, Sommerschield, Machava..."
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Endereço Completo */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <label className="text-xs font-semibold text-slate-300">Endereço Completo (Rua / Avenida / Número de Casa)</label>
              <input
                type="text"
                placeholder="Ex: Av. Eduardo Mondlane nº 1200, Edifício Zimpeto, 2º Andar"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* ===================================================================
            SEÇÃO 3: ENCARREGADO / RESPONSÁVEL & CONTACTO DE EMERGÊNCIA
            =================================================================== */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              3. Responsável / Encarregado &amp; Contacto de Emergência
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Responsável/Encarregado */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Responsável / Encarregado</label>
              <input
                type="text"
                placeholder="Ex: Tomás Mabunda (Pai / Encarregado)"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Contacto do Responsável */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Contacto do Responsável</label>
              <input
                type="text"
                placeholder="+258 82 123 4567"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Contacto de Emergência */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Contacto de Emergência</label>
              <input
                type="text"
                placeholder="+258 84 987 6543 (Irmão / Cônjuge)"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* ===================================================================
            SEÇÃO 4: MATRÍCULA POR ANO LETIVO, CURSO, CLASSE, TURMA & REGIME
            =================================================================== */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="border-b border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-400" />
              4. Matrícula do Período, Curso, Classe &amp; Turma
            </h3>
            <span className="text-[11px] text-slate-400">
              Cria a matrícula inicial associada ao cadastro permanente do aluno
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Ano Letivo *</label>
              <input
                type="text"
                required
                placeholder="Ex: 2026"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Período de Formação *</label>
              <select
                value={enrollmentPeriod}
                onChange={(e) => setEnrollmentPeriod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                <option value="Anual">Anual / Regular</option>
                <option value="1.º Semestre">1.º Semestre</option>
                <option value="2.º Semestre">2.º Semestre</option>
                <option value="1.º Trimestre">1.º Trimestre</option>
                <option value="2.º Trimestre">2.º Trimestre</option>
                <option value="3.º Trimestre">3.º Trimestre</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Data da Matrícula *</label>
              <input
                type="date"
                required
                value={enrollmentDate}
                onChange={(e) => setEnrollmentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-300">Curso Escolhido *</label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.duration} - Propina: {c.feeMonthly.toLocaleString()} MT/mês)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Classe / Ano Curricular (Opcional)</label>
              <input
                type="text"
                placeholder="Ex: 1.ª Classe, 10.ª Classe, Nível 1"
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Turma Designada *</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedClassId(nextId);
                  const found = availableClassesForCourse.find(cl => cl.id === nextId) || classes.find(cl => cl.id === nextId);
                  if (found?.room) setRoom(found.room);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                {availableClassesForCourse.length === 0 ? (
                  <option value="">Sem turmas cadastradas</option>
                ) : (
                  availableClassesForCourse.map(cl => (
                    <option key={cl.id} value={cl.id}>{cl.name} ({cl.shift})</option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Sala (Opcional)</label>
              <input
                type="text"
                placeholder="Ex: Sala 04 / Lab 1"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Regime de Aulas *</label>
              <select
                value={regime}
                onChange={(e) => setRegime(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                <option value="Laboral">Laboral (Manhã / Tarde)</option>
                <option value="Pós-Laboral">Pós-Laboral (Noturno)</option>
                <option value="Híbrido">Híbrido (Presencial + EAD)</option>
                <option value="Online EAD">Online EAD 100%</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Estado da Matrícula ({academicYear}) *</label>
              <select
                value={enrollmentStatus}
                onChange={(e) => {
                  const nextEnr = e.target.value as EnrollmentStatus;
                  setEnrollmentStatus(nextEnr);
                  if (nextEnr === 'Pendente') {
                    setInitialStatus('Pré-inscrito');
                  } else if (nextEnr === 'Ativa') {
                    setInitialStatus('Matriculado');
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                <option value="Ativa">Ativa (Matrícula Regularizada)</option>
                <option value="Pendente">Pendente (Aguardando Documentos/Taxa)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Estado Académico no Processo *</label>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
              >
                <option value="Matriculado">Matriculado (Matrícula Concluída)</option>
                <option value="Ativo">Ativo (Frequência Regular)</option>
                <option value="Em curso">Em curso (Aulas em Andamento)</option>
                <option value="Inscrito">Inscrito (Inscrição Confirmada)</option>
                <option value="Pré-inscrito">Pré-inscrito (Candidatura Pendente)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Taxa Inicial de Matrícula</label>
              <div className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="radio"
                    name="paymentStatus"
                    checked={paymentStatus === 'Pago'}
                    onChange={() => setPaymentStatus('Pago')}
                    className="accent-emerald-500"
                  />
                  <span>
                    Pago ({(courses.find(c => c.id === selectedCourseId)?.registrationFee ?? 1500).toLocaleString()} MT)
                  </span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="radio"
                    name="paymentStatus"
                    checked={paymentStatus === 'Pendente'}
                    onChange={() => setPaymentStatus('Pendente')}
                    className="accent-amber-500"
                  />
                  <span>Pendente</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================
            SEÇÃO 5: DOCUMENTOS ANEXADOS
            =================================================================== */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-teal-400 flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-teal-400" />
              5. Documentos Anexados ao Processo
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              {attachedDocuments.length} anexados
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-850 space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                placeholder="Nome do Documento (Ex: Certificado_12a.pdf)"
                value={docNameInput}
                onChange={(e) => setDocNameInput(e.target.value)}
                className="w-full sm:flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-teal-500"
              />

              <select
                value={docTypeInput}
                onChange={(e: any) => setDocTypeInput(e.target.value)}
                className="w-full sm:w-56 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="BI">Cópia do BI / Passaporte</option>
                <option value="Certificado de Habilitações">Certificado de Habilitações</option>
                <option value="Atestado Médico">Atestado Médico de Aptidão</option>
                <option value="Comprovativo de Residência">Comprovativo de Residência</option>
                <option value="Contrato Assinado">Contrato de Formação</option>
                <option value="Outro">Outro Documento</option>
              </select>

              <button
                type="button"
                onClick={handleAddDocument}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Anexar</span>
              </button>
            </div>

            {/* Lista de Documentos Anexados */}
            <div className="space-y-2 pt-2">
              {attachedDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-teal-400 shrink-0" />
                    <span className="text-white font-semibold truncate">{doc.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      {doc.type}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">{doc.size}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveDocument(doc.id)}
                    className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ===================================================================
            SEÇÃO 6: OBSERVAÇÕES
            =================================================================== */}
        <div className="space-y-3 pt-4 border-t border-slate-800">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              6. Observações &amp; Notas Administrativas
            </h3>
          </div>

          <textarea
            rows={3}
            placeholder="Informações adicionais, observações médicas, necessidades especiais, acordos de pagamento..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500 leading-relaxed"
          />
        </div>

        {/* ===================================================================
            RODAPÉ DO FORMULÁRIO COM SUBMISSÃO
            =================================================================== */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-slate-800">
          <button
            type="button"
            onClick={() => navigate('alunos_list')}
            className="px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-750"
          >
            Cancelar Cadastro
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-teal-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-sm shadow-xl shadow-sky-500/20 cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>{isSubmitting ? 'A gravar cadastro...' : 'Gravar Cadastro Completo & Abrir Perfil'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
