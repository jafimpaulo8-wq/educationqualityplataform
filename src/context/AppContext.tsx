import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { User } from 'firebase/auth';
import { 
  AppRoute, 
  Institution, 
  Student, 
  UserProfile,
  Course, 
  CourseModule,
  ClassGroup, 
  StudentClassTransfer,
  ClassScheduleSlot,
  ScheduleConflict,
  ConflictDetectionResult,
  ContractTemplate, 
  GeneratedContract, 
  LiveNotification, 
  CertificateData, 
  UserRole,
  StudentTermination,
  StudentStatus,
  EnrollmentStatus,
  StudentEnrollment,
  DuplicateStudentMatch,
  DocumentSignature,
  CashRegisterSession,
  CashTransaction,
  ClassLesson,
  GateAccessLog,
  Teacher,
  AssessmentRecord,
  WhatsAppConnection,
  WhatsAppConnectionStatus,
  WhatsAppTemplateCategory,
  WhatsAppMessageTemplate,
  WhatsAppCampaign,
  WhatsAppCampaignStatus,
  WhatsAppAutomationRule,
  WhatsAppTriggerType,
  WhatsAppMessageLog,
  WhatsAppConsentRecord,
  Branch,
  InstitutionBankAccount,
  InstitutionPrefixes,
  FinancialSettings,
  DashboardTask,
  StudentNotice,
  Announcement,
  StudentAuditEntry,
  StudentHistoryEvent,
  StudentAttachedDocument,
  StudentReceiptRecord,
  RegistrationApplication,
  OnlineRegistrationConfig,
  AttendanceStatus,
  LessonAttendanceAuditLog,
  EvaluationItem,
  CalculationFormula,
  AssessmentType,
  StudentCalculatedGrade,
  InternshipContract,
  InternshipStatus,
  InternshipEvaluation,
  PautaHomologationRecord,
  PautaSituacao,
  PautaScopeType,
  ContractStatus,
  ContractTemplateVersion,
  ContractSignatureDetails,
  ContractStatusHistoryEntry,
  StudioTemplate,
  StudioTemplateVersion,
  DocumentBackground,
  SystemSignature,
  OfficialSigner,
  SignerRole,
  SignatureStatus,
  SignatureAuditEntry,
  ContaReceber,
  ContaPagar,
  ReceivableCategory,
  PaymentRecord,
  PaymentServiceItem,
  PaymentNetwork,
  PaymentStatus,
  PaymentAuditEntry,
  PAYMENT_SERVICE_CATALOG,
  TaskItem,
  TaskState,
  TaskPriority,
  TaskNote,
  TaskNoteVisibility,
  TaskAttachment,
  CalendarCustomEvent,
  InstitutionFeatureModules,
  TeacherPortalPermissions,
  StudentPortalPermissions,
  PlanDefinition,
  PlanId,
  PlanName,
  PlanLimits,
  DEFAULT_PLANS,
  getEffectiveLimits,
  calculateUsagePercentage,
  MozcoinWallet,
  MozcoinTransaction,
  MozcoinPurchaseRequest,
  MozcoinDiscountRule,
  MozcoinEcosystemService,
  MozcoinPaymentMethod,
  MoztechwaveIdentity,
  StudentOccurrence,
  TeamSharedNote,
  SaasAdminExpense
} from '../types';
import {
  DEFAULT_MOZCOIN_WALLETS,
  DEFAULT_MOZCOIN_TRANSACTIONS,
  DEFAULT_MOZCOIN_PURCHASES,
  DEFAULT_DISCOUNT_RULES,
  DEFAULT_ECOSYSTEM_SERVICES,
  DEFAULT_MOZTECHWAVE_IDENTITIES
} from '../data/defaultMozcoinData';
import { AuditLogEntry, CriticalAuditAction } from '../types/audit';
import { INITIAL_AUDIT_LOGS } from '../data/mockAuditLogs';
import { INITIAL_TASKS } from '../data/tasksData';
import { INITIAL_CALENDAR_EVENTS } from '../data/calendarEventsData';
import { INITIAL_CONTAS_RECEBER, INITIAL_CONTAS_PAGAR } from '../data/defaultFinanceData';
import { INITIAL_PAYMENT_RECORDS } from '../data/defaultPaymentData';
import { DEFAULT_STUDIO_TEMPLATES } from '../data/defaultStudioTemplates';
import { DEFAULT_OFFICIAL_SIGNERS, INITIAL_SYSTEM_SIGNATURES } from '../data/defaultSignatures';
import { 
  CEU_AZUL_INSTITUTION, 
  CEU_AZUL_INSTITUTION_ID,
  CEU_AZUL_STUDENTS, 
  CEU_AZUL_DIRECTOR
} from '../data/ceuAzulData';
import { COLEGIO_CEU_AZUL_INSTITUTION } from '../data/colegioCeuAzulRecruitmentData';
import { bootstrapAndPublishCeuAzul, bootstrapCeuAzul } from '../services/ceuAzulBootstrap';
import { bootstrapMoztechwaveIfEmpty } from '../services/moztechwaveBootstrap';
import { generateDigitalSeal, generateVerificationHash, checkUserSignatureAuthorization } from '../utils/signatureSecurity';
import { resolveInstitutionIdentity } from '../utils/institutionIdentity';
import { openExternalLink } from '../utils/openExternalLink';
import {
  forkSystemTemplateForInstitution,
  appendTemplateVersion,
  loadStudioTemplatesScoped,
  saveStudioTemplatesForInstitution
} from '../services/documents/studioTemplateService';
import {
  loadContractTemplatesForInstitution,
  saveContractTemplatesForInstitution,
  loadGeneratedContractsForInstitution,
  saveGeneratedContractsForInstitution
} from '../services/contracts/contractsService';
import { 
  INITIAL_INSTITUTIONS, 
  INITIAL_STUDENTS, 
  COURSES_DATA, 
  INITIAL_CLASSES, 
  INITIAL_TRANSFERS,
  INITIAL_SCHEDULES,
  CONTRACT_TEMPLATES, 
  INITIAL_NOTIFICATIONS,
  INITIAL_CASH_SESSIONS,
  INITIAL_LESSONS,
  INITIAL_ATTENDANCE_AUDITS,
  INITIAL_ACCESS_LOGS,
  INITIAL_TEACHERS,
  INITIAL_WHATSAPP_CONFIG,
  INITIAL_DASHBOARD_TASKS,
  INITIAL_NOTICES,
  INITIAL_REGISTRATIONS,
  INITIAL_CALCULATION_FORMULAS,
  INITIAL_INTERNSHIPS,
  CERTIFICATES_DATA
} from '../data/mockData';
import { createEmptyOnlineRegistrationConfig, isCourseSoldOut } from '../utils/registrationConfigUtils';
import { useToast } from './ToastContext';
import {
  INITIAL_INSTITUTION_WHATSAPP_CONFIG,
  INITIAL_WHATSAPP_TEMPLATES,
  INITIAL_WHATSAPP_AUTOMATIONS,
  INITIAL_WHATSAPP_CAMPAIGNS,
  INITIAL_WHATSAPP_LOGS,
  INITIAL_WHATSAPP_CONSENTS,
  interpolateWhatsAppVariables
} from '../data/whatsappData';
import { INITIAL_ANNOUNCEMENTS } from '../data/announcementsData';
import { soundManager } from '../utils/audio';
import {
  buildLegacyDerivedEnrollment,
  compareEnrollmentsChronologically,
  deriveAcademicYearFromDate,
  findPotentialDuplicateStudents,
  mapEnrollmentStatusToStudentStatus,
  mapStudentStatusToEnrollmentStatus,
  resolveEffectiveEnrollmentsForStudent,
  validateNewEnrollmentForStudent
} from '../utils/studentEnrollmentUtils';
import {
  filterScopedApplications,
  formatApplicationsReadError
} from '../utils/applicationVisibilityUtils';
import { httpsCallable } from 'firebase/functions';
import {
  assertEmulatorsAvailable,
  auth,
  functions,
  isFirebaseEmulatorMode,
  signInWithGoogle,
  signOutUser,
  testConnection
} from '../services/firebase';
import { 
  getInstitutions, 
  getInstitutionById,
  getUserInstitutions,
  saveInstitutionToFirestore,
  saveInstitutionPublicConfigToFirestore,
  getStudentsByInstitution,
  saveStudentToFirestore,
  getEnrollmentsByInstitution,
  getEnrollmentsByStudent,
  saveEnrollmentToFirestore,
  getCoursesByInstitution,
  saveCourseToFirestore,
  deleteCourseFromFirestore,
  incrementCourseFilledVacancyInFirestore,
  getClassesByInstitution,
  saveClassToFirestore, 
  deleteClassFromFirestore,
  getTransfersByInstitution,
  saveTransferToFirestore,
  getSchedulesByInstitution,
  saveScheduleSlotToFirestore,
  deleteScheduleSlotFromFirestore,
  getTeachersByInstitution,
  saveTeacherToFirestore,
  deleteTeacherFromFirestore,
  getCashSessionsByInstitution,
  saveCashSessionToFirestore, 
  getLessonsByInstitution,
  saveLessonToFirestore, 
  deleteLessonFromFirestore,
  getAccessLogsByInstitution,
  saveAccessLogToFirestore, 
  getAttendanceAuditsByInstitution,
  saveAttendanceAuditToFirestore,
  getCertificatesByInstitution,
  getPaymentsByInstitution,
  getApplicationsByInstitution,
  subscribeApplicationsByInstitution,
  createApplicationInFirestore,
  saveApplicationToFirestore,
  syncApplicationStatusToSubcollections,
  deleteApplicationFromFirestore,
  saveUserProfile, 
  getUserProfile,
  updateUserPreferences,
  getUserPreferences,
  saveUserPreferences,
  checkIsSuperAdmin
} from '../services/firestoreService';
import {
  extractPublishedPublicCourses,
  extractSlugFromLocation,
  fetchPublishedPublicInstitutionStrict,
  isPublicJobsPath,
  isPublicRegistrationPath,
  normalizeSlug,
  PublicInstitutionSyncResult,
  resolveInstitutionSlug,
  syncActiveInstitutionsToPublicCatalogCache,
  syncPublicInstitutionMetadata,
  unpublishPublicInstitution
} from '../services/publicInstitutionService';
import {
  consumeUserInvitationWithFallback,
  findPendingInvitationByVerifiedEmail
} from '../services/inviteAuthService';
import {
  hasFinancialPermission,
  fetchOwnStudentRecordsForPortal,
  fetchPortalAccountsReceivable,
  fetchPortalPayments,
  createPortalPaymentSubmission,
  approvePortalPaymentIdempotent,
  rejectPortalPayment,
  requestCorrectionPortalPayment,
  resubmitPortalPayment,
  incrementReceiptReprint,
  createContaReceberInFirestore,
  settleContaReceberInFirestore
} from '../services/paymentPortalService';
import { authService } from '../auth/authService';
import { tenantManager } from '../auth/tenantContext';
import { ROLE_DEFINITIONS, toCanonicalRole, Permission } from '../types/rbac';
import { getDefaultRouteForRole, getRoleDisplayName } from '../security/routeSecurity';
import {
  getMaputoDateTimeInfo,
  getStudentGuardianContact,
  buildGateWhatsAppNotification
} from '../utils/gateAccessUtils';
import {
  ThemePreset,
  UserThemePreference,
  ThemeVariables,
  PRESET_THEMES,
  calculateCustomTheme,
  applyThemeToDom,
  loadCachedThemePreference,
  saveCachedThemePreference,
  getSystemPreferredTheme,
  isLightColor
} from '../theme/themeConfig';

interface AppContextType {
  themePreset: ThemePreset;
  setThemePreset: (preset: ThemePreset) => void;
  themeVariables: ThemeVariables;
  userThemePreference: UserThemePreference;
  saveThemePreference: (pref: UserThemePreference) => Promise<void>;
  resetThemeToDefault: () => void;
  isAppearanceModalOpen: boolean;
  setIsAppearanceModalOpen: (open: boolean) => void;
  openAppearanceModal: () => void;
  closeAppearanceModal: () => void;
  themeMode: 'branco' | 'escuro' | ThemePreset;
  setThemeMode: (mode: 'branco' | 'escuro' | ThemePreset) => void;
  toggleThemeMode: () => void;
  currentRoute: AppRoute;
  routeParams: Record<string, any>;
  navigate: (route: AppRoute, params?: Record<string, any>) => void;
  activeStudentPortalTab: string;
  setActiveStudentPortalTab: (tab: string) => void;
  publicPortalIdentity: {
    officialName?: string;
    logoUrl?: string;
    emblemUrl?: string;
    faviconUrl?: string;
    institutionId?: string;
    slug?: string;
  } | null;
  setPublicPortalIdentity: (identity: {
    officialName?: string;
    logoUrl?: string;
    emblemUrl?: string;
    faviconUrl?: string;
    institutionId?: string;
    slug?: string;
  } | null) => void;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  authorizedRoles: UserRole[];
  switchRole: (role: UserRole) => boolean;
  hasSigarProfile: boolean;
  setHasSigarProfile: (val: boolean) => void;
  userProfile: UserProfile | null;

  // Firebase Auth & Cloud Status
  firebaseUser: User | null;
  isFirebaseConnected: boolean;
  isSyncing: boolean;
  authLoadingPhase: 'idle' | 'verificando_sessao' | 'carregando_perfil' | 'carregando_instituicao' | 'carregando_dados';
  onboardingCompleted: boolean;
  completeOnboarding: () => Promise<void>;
  restartOnboarding: () => void;
  loginWithGoogle: () => Promise<User | null>;
  refreshAuthSession: () => Promise<void>;
  logout: () => Promise<void>;
  
  // Multi-Institution & Multi-Branch Architecture
  institutions: Institution[];
  allInstitutions: Institution[];
  activeInstitution: Institution;
  setActiveInstitution: (inst: Institution) => void;
  addInstitution: (newInst: Omit<Institution, 'id' | 'code' | 'createdAt'>) => Institution;
  updateInstitution: (instId: string, updates: Partial<Institution>) => Promise<PublicInstitutionSyncResult>;
  unpublishInstitutionPublicPortal: (instId: string) => Promise<PublicInstitutionSyncResult>;
  
  activeBranchId: string;
  setActiveBranchId: (branchId: string) => void;
  activeBranch: Branch | null;
  addBranch: (branchData: Omit<Branch, 'id' | 'institutionId' | 'createdAt'>) => Branch;
  
  updateInstitutionPrefixes: (prefixes: Partial<InstitutionPrefixes>) => void;
  updateInstitutionFinancialSettings: (settings: Partial<FinancialSettings>) => void;
  addInstitutionBankAccount: (account: Omit<InstitutionBankAccount, 'id'>) => void;
  removeInstitutionBankAccount: (accountId: string) => void;

  // 63. SISTEMA DE PLANOS E LIMITES (SUPER ADMIN)
  systemPlans: PlanDefinition[];
  updatePlanDefinition: (planId: PlanId, updates: Partial<PlanDefinition>) => void;
  updateInstitutionPlan: (instId: string, planName: PlanName, customOverrides?: Partial<PlanLimits>, notes?: string) => void;
  getEffectivePlanLimits: (institution: Institution) => PlanLimits;
  checkResourceUsage: (institution: Institution, resource: keyof PlanLimits, currentVal?: number) => {
    allowed: boolean;
    current: number;
    max: number;
    percentage: number;
    isUnlimited: boolean;
    status: 'normal' | 'warning' | 'critical' | 'exceeded';
  };

  // Students & Decoupled Enrollments (Strictly Isolated by Institution & Branch)
  students: Student[];
  selectedStudent: Student | null;
  studentEnrollments: StudentEnrollment[];
  allStudentEnrollments: StudentEnrollment[];
  addStudent: (studentData: Omit<Student, 'id' | 'code'>) => Student;
  addStudentAsync: (
    studentData: Omit<Student, 'id' | 'code'> & {
      academicYear?: string;
      enrollmentPeriod?: string;
      classLevel?: string;
      room?: string;
      enrollmentStatus?: EnrollmentStatus;
      allowDuplicateConfirmed?: boolean;
    }
  ) => Promise<Student>;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  terminateStudent: (studentId: string, terminationData: StudentTermination) => void;
  reactivateStudent: (studentId: string, newStatus: StudentStatus, reactivationReason: string, responsibleUser: string) => void;
  changeStudentStatus: (studentId: string, newStatus: StudentStatus, justification?: string, responsibleUser?: string) => void;
  findDuplicateStudents: (params: {
    documentNumber?: string;
    fullName?: string;
    birthDate?: string;
    institutionId?: string;
    excludeStudentId?: string;
  }) => DuplicateStudentMatch[];
  createStudentEnrollment: (params: {
    studentId: string;
    academicYear: string;
    period?: string;
    courseId?: string;
    courseName?: string;
    classLevel?: string;
    room?: string;
    classGroupId?: string;
    classGroupName?: string;
    regime?: string;
    enrollmentDate?: string;
    status?: EnrollmentStatus;
    notes?: string;
    actorName?: string;
  }) => Promise<StudentEnrollment>;
  updateStudentEnrollmentStatus: (
    enrollmentId: string,
    newStatus: EnrollmentStatus,
    reason?: string,
    actorName?: string
  ) => Promise<StudentEnrollment | null>;

  // Courses & Classes (Strictly Isolated by Institution & Branch)
  courses: Course[];
  allCourses: Course[];
  addCourse: (courseData: Omit<Course, 'id' | 'institutionId'>) => Promise<PublicInstitutionSyncResult & { course?: Course }>;
  updateCourse: (courseId: string, updates: Partial<Course>) => Promise<PublicInstitutionSyncResult>;
  deleteCourse: (courseId: string) => Promise<PublicInstitutionSyncResult>;
  refreshInstitutionCourses: (instId?: string) => Promise<Course[]>;
  syncAllCoursesToOnlinePortal: (instId?: string) => Promise<PublicInstitutionSyncResult>;
  addModuleToCourse: (courseId: string, module: Omit<CourseModule, 'id'>) => CourseModule;
  updateCourseModule: (courseId: string, moduleId: string, updates: Partial<CourseModule>) => void;
  deleteCourseModule: (courseId: string, moduleId: string) => void;
  classes: ClassGroup[];
  allClasses: ClassGroup[];
  addClassGroup: (classData: Omit<ClassGroup, 'id' | 'institutionId'>) => ClassGroup;
  updateClassGroup: (classId: string, updates: Partial<ClassGroup>) => void;
  deleteClassGroup: (classId: string) => void;
  duplicateClassGroup: (sourceClassId: string, newName: string, newShift: ClassGroup['shift'], newRoom: string) => ClassGroup;
  transferStudent: (params: {
    studentId: string;
    fromClassId: string;
    toClassId: string;
    reason: string;
    authorizedBy: string;
    notes?: string;
    keepAcademicRecords?: boolean;
  }) => StudentClassTransfer;
  addStudentToClass: (classId: string, studentId: string) => void;
  removeStudentFromClass: (classId: string, studentId: string) => void;
  classTransfers: StudentClassTransfer[];
  allClassTransfers: StudentClassTransfer[];

  // 13. Horários & Calendário (Isolados por Instituição & Filial com Detecção de Conflitos)
  schedules: ClassScheduleSlot[];
  allSchedules: ClassScheduleSlot[];
  addScheduleSlot: (slot: Omit<ClassScheduleSlot, 'id' | 'institutionId'>) => { success: boolean; conflict?: ScheduleConflict; conflicts: ScheduleConflict[] };
  updateScheduleSlot: (id: string, updates: Partial<ClassScheduleSlot>) => { success: boolean; conflict?: ScheduleConflict; conflicts: ScheduleConflict[] };
  deleteScheduleSlot: (id: string) => void;
  detectScheduleConflicts: (slot: Omit<ClassScheduleSlot, 'id'>, excludeSlotId?: string) => ConflictDetectionResult;

  // 14. Professores & Formadores (Isolados por Instituição & Filial)
  teachers: Teacher[];
  allTeachers: Teacher[];
  addTeacher: (teacherData: Omit<Teacher, 'id' | 'code' | 'createdAt'>) => Teacher;
  updateTeacher: (id: string, updates: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;
  activeTeacherId: string | null;
  setActiveTeacherId: (id: string | null) => void;
  activeTeacher: Teacher | null;
  // Visões com Escopo Estrito do Docente (Professor deve ver apenas aquilo que lhe foi atribuído)
  teacherAssignedClasses: ClassGroup[];
  teacherAssignedStudents: Student[];
  teacherAssignedSchedules: ClassScheduleSlot[];
  teacherAssignedLessons: ClassLesson[];

  // Cash Register (Caixa Escolar - Isolated by Institution & Branch)
  cashSessions: CashRegisterSession[];
  activeCashSession: CashRegisterSession;
  addCashTransaction: (transaction: Omit<CashTransaction, 'id' | 'timestamp'>) => void;
  openCashRegister: (initialAmount: number, operatorName: string) => void;
  closeCashRegister: (notes: string, reportedAmount?: number) => void;

  // Lessons & Attendance (16. AULAS E FREQUÊNCIA)
  lessons: ClassLesson[];
  attendanceAuditLogs: LessonAttendanceAuditLog[];
  addLesson: (lessonData: Omit<ClassLesson, 'id'>) => void;
  updateLesson: (lessonId: string, updates: Partial<ClassLesson>) => void;
  deleteLesson: (lessonId: string) => void;
  saveAttendance: (
    lessonId: string, 
    attendances: { [studentId: string]: AttendanceStatus | boolean },
    options?: {
      isCorrection?: boolean;
      correctionReason?: string;
      actionType?: 'registro_inicial' | 'marcar_todos_presentes' | 'correcao' | 'desbloqueio';
      notes?: { [studentId: string]: string };
      lockAttendance?: boolean;
    }
  ) => void;
  unlockLessonAttendance: (lessonId: string, reason: string, authorizedBy?: string) => boolean;
  addAttendanceAuditEntry: (entry: Omit<LessonAttendanceAuditLog, 'id' | 'timestamp'>) => void;
  saveStudentAssessmentScore: (params: {
    classGroupId: string;
    studentId: string;
    assessmentTitle: string;
    moduleName: string;
    weight: number;
    maxScore: number;
    score: number;
    date: string;
    teacherName?: string;
  }) => void;

  // 17. MOTOR DE AVALIAÇÕES & FÓRMULAS DE CÁLCULO
  evaluations: EvaluationItem[];
  allEvaluations: EvaluationItem[];
  calculationFormulas: CalculationFormula[];
  allCalculationFormulas: CalculationFormula[];
  addEvaluation: (item: Omit<EvaluationItem, 'id' | 'createdAt'>) => string;
  updateEvaluation: (id: string, updates: Partial<EvaluationItem>) => void;
  deleteEvaluation: (id: string) => void;
  saveEvaluationScore: (evaluationId: string, studentId: string, score: number, maxScore?: number, notes?: string) => void;
  saveBulkEvaluationScores: (evaluationId: string, scores: Record<string, { score: number; notes?: string }>) => void;
  addCalculationFormula: (formula: Omit<CalculationFormula, 'id' | 'createdAt'>) => string;
  updateCalculationFormula: (id: string, updates: Partial<CalculationFormula>) => void;
  deleteCalculationFormula: (id: string) => void;
  calculateStudentFinalGrade: (
    studentId: string,
    classGroupId: string,
    discipline?: string,
    period?: string,
    formulaId?: string
  ) => StudentCalculatedGrade | null;

  // 18. PAUTAS ACADÊMICAS & HOMOLOGAÇÃO
  pautaHomologations: PautaHomologationRecord[];
  allPautaHomologations: PautaHomologationRecord[];
  homologatePauta: (data: Omit<PautaHomologationRecord, 'id' | 'homologatedAt'>) => void;
  overrideStudentPautaSituation: (
    pautaKey: string,
    studentId: string,
    newSituation: PautaSituacao,
    justification: string,
    previousSituation?: PautaSituacao
  ) => void;

  // 20. MÓDULO DE ESTÁGIOS CURRICULARES E PROFISSIONAIS
  internships: InternshipContract[];
  allInternships: InternshipContract[];
  addInternship: (item: Omit<InternshipContract, 'id' | 'createdAt'>) => string;
  updateInternship: (id: string, updates: Partial<InternshipContract>) => void;
  deleteInternship: (id: string) => void;
  evaluateInternship: (id: string, evaluation: InternshipEvaluation) => void;
  changeInternshipStatus: (id: string, newStatus: InternshipStatus) => void;

  // 51. Certificados & Relatórios Académicos
  certificates: CertificateData[];
  allCertificates: CertificateData[];
  addCertificate: (certData: Omit<CertificateData, 'id'>) => CertificateData;

  // Gate & Access Control (Portaria - Isolated)
  accessLogs: GateAccessLog[];
  logGateAccess: (
    studentId: string, 
    type: 'entrada' | 'saida' | 'barrado', 
    customLocation?: string, 
    customOperator?: string, 
    sendNotification?: boolean,
    customMessage?: string,
    blockReason?: string
  ) => GateAccessLog | null;
  markGateWhatsAppLinkOpened: (logId: string) => void;
  confirmStudentEntry: (studentId: string) => GateAccessLog | null;

  // WhatsApp (Isolated per Institution - Enterprise Integration Layer)
  whatsappConfig: WhatsAppConnection;
  updateWhatsAppConfig: (updates: Partial<WhatsAppConnection>) => void;
  whatsAppTemplates: WhatsAppMessageTemplate[];
  allWhatsAppTemplates: WhatsAppMessageTemplate[];
  whatsAppCampaigns: WhatsAppCampaign[];
  allWhatsAppCampaigns: WhatsAppCampaign[];
  whatsAppAutomations: WhatsAppAutomationRule[];
  allWhatsAppAutomations: WhatsAppAutomationRule[];
  whatsAppLogs: WhatsAppMessageLog[];
  allWhatsAppLogs: WhatsAppMessageLog[];
  whatsAppConsents: WhatsAppConsentRecord[];
  sendDirectWhatsAppMessage: (params: { 
    recipientPhone: string; 
    recipientName: string; 
    recipientType?: 'aluno' | 'encarregado' | 'professor' | 'funcionario' | 'outro'; 
    category: WhatsAppTemplateCategory; 
    message: string; 
    source?: 'manual' | 'campanha' | 'automacao' | 'portaria' | 'tesouraria'; 
    documentAttachment?: { name: string; type: string; url?: string }; 
    openDirectlyInWeb?: boolean 
  }) => { success: boolean; error?: string };
  createWhatsAppTemplate: (template: Omit<WhatsAppMessageTemplate, 'id' | 'updatedAt' | 'institutionId'>) => void;
  updateWhatsAppTemplate: (id: string, updates: Partial<WhatsAppMessageTemplate>) => void;
  deleteWhatsAppTemplate: (id: string) => void;
  createWhatsAppCampaign: (campaign: Omit<WhatsAppCampaign, 'id' | 'createdAt' | 'sentCount' | 'failedCount' | 'status' | 'institutionId'>) => void;
  executeWhatsAppCampaign: (campaignId: string) => Promise<{ sent: number; failed: number }>;
  createWhatsAppAutomation: (rule: Omit<WhatsAppAutomationRule, 'id' | 'institutionId' | 'totalTriggeredCount'>) => void;
  toggleWhatsAppAutomation: (id: string, enabled: boolean) => void;
  runWhatsAppAutomationNow: (ruleId: string) => Promise<{ triggeredCount: number }>;
  updateWhatsAppConsent: (phone: string, name: string, optIn: boolean, reason?: string) => void;
  simulateWhatsAppPairing: (method: 'qr' | 'code', phoneNumber?: string) => Promise<{ success: boolean; pairingCode?: string }>;
  disconnectWhatsAppDevice: () => void;

  // Financial Settings (Isolated per Institution)
  financialSettings: FinancialSettings;
  updateFinancialSettings: (settings: Partial<FinancialSettings>) => void;

  // 21. CONTRATOS & TERMOS OFICIAIS
  contractTemplates: ContractTemplate[];
  generatedContracts: GeneratedContract[];
  saveContractTemplate: (template: ContractTemplate) => void;
  createContractTemplate: (template: Omit<ContractTemplate, 'id' | 'versionHistory' | 'updatedAt'>) => string;
  updateContractTemplateWithVersion: (templateId: string, updates: Partial<ContractTemplate>, changeNotes?: string, newVersion?: string) => ContractTemplate | null;
  restoreContractTemplateVersion: (templateId: string, targetVersion: string) => ContractTemplate | null;
  generateContractForStudent: (studentId: string, templateId: string) => GeneratedContract;
  generateContractWithVariables: (params: { 
    templateId: string; 
    studentId: string; 
    customVariables?: Record<string, string | number>; 
    notes?: string; 
    autoSignDirector?: boolean;
  }) => GeneratedContract;
  updateContractStatus: (contractId: string, newStatus: ContractStatus, reason?: string) => void;
  renewContract: (contractId: string, newDuration?: string, newValue?: number, notes?: string) => GeneratedContract | null;
  signContract: (contractId: string, party: 'student' | 'director', details: { signerName: string; signatureDataUrl?: string; documentNumber?: string }) => void;

  // 22. DOCUMENT STUDIO
  studioTemplates: StudioTemplate[];
  allStudioTemplates: StudioTemplate[];
  saveStudioTemplate: (template: StudioTemplate) => StudioTemplate | null;
  createStudioTemplate: (templateData: Partial<StudioTemplate>) => StudioTemplate;
  duplicateStudioTemplate: (templateId: string) => StudioTemplate;
  toggleActiveStudioTemplate: (templateId: string) => void;
  deleteStudioTemplate: (templateId: string) => void;
  restoreStudioTemplateVersion: (templateId: string, versionNumber: string) => StudioTemplate | null;
  createStudioTemplateVersion: (templateId: string, versionNumber: string, notes: string) => StudioTemplate | null;

  // 23. SISTEMA DE ASSINATURAS ELETRÓNICAS E DIGITAIS
  allSystemSignatures: SystemSignature[];
  systemSignatures: SystemSignature[];
  officialSigners: OfficialSigner[];
  signDocumentSignature: (signatureId: string, signatureDataUrl?: string, customSignerName?: string) => { success: boolean; message: string };
  rejectDocumentSignature: (signatureId: string, reason: string) => { success: boolean; message: string };
  revokeDocumentSignature: (signatureId: string, reason: string) => { success: boolean; message: string };
  createSignatureRequest: (data: Partial<SystemSignature>) => SystemSignature;
  addOfficialSigner: (signer: Omit<OfficialSigner, 'id' | 'registeredAt'>) => OfficialSigner;
  updateOfficialSigner: (id: string, updates: Partial<OfficialSigner>) => void;
  deleteOfficialSigner: (id: string) => void;

  // Signatures Workflow Legacy Support
  signatures: DocumentSignature[];
  toggleSignature: (role: DocumentSignature['role']) => void;

  // Tasks & Notices
  dashboardTasks: DashboardTask[];
  toggleDashboardTask: (taskId: string) => void;
  addDashboardTask: (task: Omit<DashboardTask, 'id' | 'completed'>) => void;
  dashboardNotices: StudentNotice[];
  addDashboardNotice: (notice: Omit<StudentNotice, 'id' | 'date'>) => void;

  // Student Dossier Lifecycle
  addStudentAuditEntry: (studentId: string, entry: Omit<StudentAuditEntry, 'id' | 'timestamp'>) => void;
  addStudentHistoryEvent: (studentId: string, event: Omit<StudentHistoryEvent, 'id' | 'date'>) => void;
  addStudentDocument: (studentId: string, doc: Omit<StudentAttachedDocument, 'id' | 'uploadDate'>) => void;

  // Notifications
  notifications: LiveNotification[];
  unreadCount: number;
  markAllNotificationsAsRead: () => void;
  addNotification: (notif: Omit<LiveNotification, 'id' | 'timestamp' | 'read'>) => void;
  clearNotifications: () => void;

  // Quick Action
  openWhatsAppMessage: (phone: string, text: string) => void;

  // Inscrições Online & Candidatos (Isolados por Instituição & Filial)
  applications: RegistrationApplication[];
  allApplications: RegistrationApplication[];
  applicationsError: string | null;
  isLoadingApplications: boolean;
  refreshApplications: (instId?: string) => Promise<RegistrationApplication[]>;
  onlineRegistrationConfig: OnlineRegistrationConfig;
  updateOnlineRegistrationConfig: (configUpdates: Partial<OnlineRegistrationConfig>) => Promise<PublicInstitutionSyncResult>;
  addApplication: (newApp: Omit<RegistrationApplication, 'id' | 'code' | 'createdAt'> & Partial<Pick<RegistrationApplication, 'id' | 'code' | 'createdAt'>> & { skipFirestoreSync?: boolean }) => RegistrationApplication;
  addApplicationAsync: (newApp: Omit<RegistrationApplication, 'id' | 'code' | 'createdAt'> & Partial<Pick<RegistrationApplication, 'id' | 'code' | 'createdAt'>> & { skipFirestoreSync?: boolean }) => Promise<RegistrationApplication>;
  updateApplication: (id: string, updates: Partial<RegistrationApplication>) => Promise<boolean>;
  approveApplication: (id: string, notes: string, actorName?: string) => Promise<boolean>;
  rejectApplication: (id: string, rejectionReason: string, notes?: string, actorName?: string) => Promise<boolean>;
  convertCandidateToStudent: (candidateId: string, classId: string, initialStatus?: StudentStatus, targetRegime?: string) => Promise<Student | null>;
  deleteApplication: (id: string) => Promise<boolean>;
  incrementCourseFilledVacancy: (courseId: string, institutionId?: string) => Promise<boolean>;

  // 29. FINANCEIRO (CONTAS A RECEBER E CONTAS A PAGAR)
  contasReceber: ContaReceber[];
  allContasReceber: ContaReceber[];
  contasPagar: ContaPagar[];
  allContasPagar: ContaPagar[];
  addContaReceber: (item: Omit<ContaReceber, 'id' | 'createdAt'>) => string;
  updateContaReceber: (id: string, updates: Partial<ContaReceber>) => void;
  deleteContaReceber: (id: string) => void;
  receiveContaPayment: (id: string, paymentData: {
    paidAmount: number;
    paymentMethod: 'Dinheiro' | 'M-Pesa' | 'e-Mola' | 'Ponto24' | 'Transferência Bancária' | 'POS';
    receiptNumber?: string;
    notes?: string;
    registerInCash?: boolean;
    operator?: string;
  }) => void;
  addContaPagar: (item: Omit<ContaPagar, 'id' | 'createdAt'>) => string;
  updateContaPagar: (id: string, updates: Partial<ContaPagar>) => void;
  deleteContaPagar: (id: string) => void;
  payContaPagar: (id: string, paymentData: {
    paymentMethod: 'Transferência Bancária' | 'M-Pesa' | 'e-Mola' | 'Dinheiro (Caixa)' | 'Cheque' | 'POS';
    paymentDate?: string;
    invoiceNumber?: string;
    notes?: string;
    deductFromCash?: boolean;
    paidBy?: string;
  }) => void;

  // 30. PAGAMENTOS (PORTAL EFETUAR PAGAMENTO)
  paymentRecords: PaymentRecord[];
  allPaymentRecords: PaymentRecord[];
  submitPayment: (data: Omit<PaymentRecord, 'id' | 'createdAt' | 'status' | 'serviceReleased' | 'auditTrail'>) => string;
  approvePayment: (id: string, notes?: string, actorName?: string) => void;
  rejectPayment: (id: string, rejectionReason: string, actorName?: string) => void;
  requestPaymentCorrection: (id: string, correctionNotes: string, actorName?: string) => void;
  resubmitPayment: (id: string, updates: { transactionCode: string; amount: number; date: string; time: string; network: PaymentNetwork; proofUrl?: string; proofFileName?: string }) => void;
  deletePaymentRecord: (id: string) => void;
  recordReceiptReprint: (id: string, operatorName?: string) => void;

  // Utilizador Ativo
  currentUser: {
    id: string;
    name: string;
    email?: string;
    role: UserRole;
  };

  // 36. MÓDULO DE TAREFAS
  tasks: TaskItem[];
  allTasks: TaskItem[];
  addTask: (taskData: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'institutionId'>) => TaskItem;
  updateTask: (taskId: string, updates: Partial<TaskItem>) => void;
  deleteTask: (taskId: string) => void;
  changeTaskState: (taskId: string, newState: TaskState) => void;
  addTaskNote: (taskId: string, noteData: { content: string; visibility: TaskNoteVisibility; authorizedRoles?: string[] }) => void;
  deleteTaskNote: (taskId: string, noteId: string) => void;
  addTaskAttachment: (taskId: string, attachment: Omit<TaskAttachment, 'id' | 'uploadedAt' | 'uploadedBy'>) => void;
  removeTaskAttachment: (taskId: string, attachmentId: string) => void;

  // 37. MÓDULO DE CALENDÁRIO GERAL
  calendarEvents: CalendarCustomEvent[];
  allCalendarEvents: CalendarCustomEvent[];
  addCalendarEvent: (eventData: Omit<CalendarCustomEvent, 'id' | 'createdAt' | 'updatedAt' | 'institutionId'>) => CalendarCustomEvent;
  updateCalendarEvent: (id: string, updates: Partial<CalendarCustomEvent>) => void;
  deleteCalendarEvent: (id: string) => void;

  // 50. COMUNICADOS (MÓDULO DE COMUNICADOS INSTITUCIONAIS)
  announcements: Announcement[];
  allAnnouncements: Announcement[];
  addAnnouncement: (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt' | 'readCount' | 'confirmedCount'>) => Announcement;
  updateAnnouncement: (id: string, updates: Partial<Announcement>) => void;
  deleteAnnouncement: (id: string) => void;
  publishAnnouncementNow: (id: string) => void;
  markAnnouncementAsRead: (id: string) => void;
  confirmAnnouncementAttendance: (id: string) => void;

  // 53. AUDITORIA (MÓDULO DE AUDITORIA CRÍTICA)
  auditLogs: AuditLogEntry[];
  allAuditLogs: AuditLogEntry[];
  logCriticalAction: (entry: {
    action: CriticalAuditAction;
    actionLabel?: string;
    entity: string;
    entityId: string;
    relevantValues: {
      summary: string;
      previousValue?: any;
      newValue?: any;
      metadata?: Record<string, any>;
    };
    severity?: 'info' | 'aviso' | 'critico';
    ipAddress?: string;
    userId?: string;
    userName?: string;
    userRole?: string;
  }) => AuditLogEntry;
  purgeAuditLogs: () => { success: boolean; message: string };

  // Instituição: Módulos e Permissões Customizadas por Instituição
  updateInstitutionModules: (
    institutionId: string, 
    modules: Partial<InstitutionFeatureModules>,
    teacherPerms?: Partial<TeacherPortalPermissions>,
    studentPerms?: Partial<StudentPortalPermissions>
  ) => void;

  // Student session cleanup (Firebase Auth required)
  authenticatedStudent: Student | null;
  logoutStudent: () => void;

  // ==========================================
  // 86. MOZCOIN — ECONOMIA INTERNA DA PLATAFORMA
  // ==========================================
  mozcoinWallets: MozcoinWallet[];
  allMozcoinWallets: MozcoinWallet[];
  mozcoinTransactions: MozcoinTransaction[];
  allMozcoinTransactions: MozcoinTransaction[];
  mozcoinPurchases: MozcoinPurchaseRequest[];
  allMozcoinPurchases: MozcoinPurchaseRequest[];
  mozcoinDiscountRules: MozcoinDiscountRule[];
  mozcoinEcosystemServices: MozcoinEcosystemService[];
  activeUserWallet: MozcoinWallet | null;
  activeInstitutionWallet: MozcoinWallet | null;
  
  requestMozcoinPurchase: (params: {
    targetWallet: 'user' | 'institution';
    mozcoinAmount: number;
    paymentMethod: MozcoinPaymentMethod;
    transactionCode: string;
    paymentDate: string;
    paymentTime: string;
    network: string;
    proofUrl?: string;
    proofFileName?: string;
  }) => MozcoinPurchaseRequest;

  approveMozcoinPurchase: (purchaseId: string, actorName?: string) => void;
  rejectMozcoinPurchase: (purchaseId: string, reason: string, actorName?: string) => void;
  requestPurchaseCorrection: (purchaseId: string, notes: string, actorName?: string) => void;
  resubmitPurchaseCorrection: (purchaseId: string, updates: { transactionCode: string; proofUrl?: string; proofFileName?: string; network?: string; paymentDate?: string }) => void;
  
  consumeMozcoinService: (params: {
    walletId: string;
    serviceId: string;
    quantity?: number;
    referenceNotes?: string;
    advanceMonths?: number;
  }) => { success: boolean; error?: string; transaction?: MozcoinTransaction };

  updateDiscountRule: (ruleId: string, updates: Partial<MozcoinDiscountRule>) => void;
  addDiscountRule: (rule: Omit<MozcoinDiscountRule, 'id' | 'createdAt' | 'updatedAt'>) => MozcoinDiscountRule;
  deleteDiscountRule: (ruleId: string) => void;

  // ==========================================
  // 87. MOZTECHWAVE ID — IDENTIDADE CENTRAL
  // ==========================================
  moztechwaveIdentities: MoztechwaveIdentity[];
  activeMoztechwaveIdentity: MoztechwaveIdentity | null;
  loginWithMoztechwaveId: (params: {
    role: UserRole;
    institutionId: string;
    branchId: string;
    authMethod: string;
  }) => void;

  // Ocorrências Disciplinares / Pedagógicas de Alunos (scoped por instituição em localStorage)
  studentOccurrences: StudentOccurrence[];
  addStudentOccurrence: (data: Omit<StudentOccurrence, 'id' | 'createdAt' | 'institutionId'>) => StudentOccurrence;
  deleteStudentOccurrence: (occurrenceId: string) => void;

  // Anotações Internas Partilhadas da Equipa (scoped por instituição em localStorage)
  teamSharedNotes: TeamSharedNote[];
  addTeamSharedNote: (data: Omit<TeamSharedNote, 'id' | 'createdAt' | 'institutionId'>) => TeamSharedNote;
  toggleTeamNoteShowOnHome: (noteId: string) => void;
  deleteTeamSharedNote: (noteId: string) => void;

  // Despesas Próprias da Plataforma SaaS (Dono / Super Admin em localStorage)
  saasExpenses: SaasAdminExpense[];
  addSaasExpense: (data: Omit<SaasAdminExpense, 'id' | 'createdAt'>) => SaasAdminExpense;
  updateSaasExpense: (id: string, updates: Partial<SaasAdminExpense>) => void;
  deleteSaasExpense: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { success: toastSuccess, error: toastError, warning: toastWarning } = useToast();
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const urlRoute = searchParams.get('route');
      if (urlRoute) return urlRoute as AppRoute;
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path.startsWith('/ativar-conta') || hash.includes('ativar-conta')) return 'ativar_conta';
      if (path.startsWith('/emitir-certificado') || hash.includes('emitir-certificado')) return 'emitir_certificado';
      if (isPublicJobsPath(path, hash)) return 'vagas_publicas';
      if (path.includes('/pagamentos') || hash.includes('/pagamentos')) return 'portal_pagamentos';
      if (isPublicRegistrationPath(path, hash) || path.includes('/inscricao') || path.includes('/candidatura')) {
        return 'inscricao_publica';
      }
      if (path.includes('/verify')) return 'public_verify';
    }
    return 'public_portal';
  });
  const [routeParams, setRouteParams] = useState<Record<string, any>>(() => {
    if (typeof window !== 'undefined') {
      const slug = extractSlugFromLocation(window.location.pathname, window.location.hash, window.location.search);
      return slug ? { inst: slug } : {};
    }
    return {};
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncRouteFromLocation = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const urlRoute = searchParams.get('route');
      const slug = extractSlugFromLocation(window.location.pathname, window.location.hash, window.location.search);
      if (slug) {
        setRouteParams(prev => ({ ...prev, inst: slug }));
      }
      if (urlRoute) {
        setCurrentRoute(urlRoute as AppRoute);
        return;
      }
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path.startsWith('/ativar-conta') || hash.includes('ativar-conta')) {
        setCurrentRoute('ativar_conta');
      } else if (path.startsWith('/emitir-certificado') || hash.includes('emitir-certificado')) {
        setCurrentRoute('emitir_certificado');
      } else if (isPublicJobsPath(path, hash)) {
        setCurrentRoute('vagas_publicas');
      } else if (path.includes('/pagamentos') || hash.includes('/pagamentos')) {
        setCurrentRoute('portal_pagamentos');
      } else if (isPublicRegistrationPath(path, hash) || path.includes('/inscricao') || path.includes('/candidatura')) {
        setCurrentRoute('inscricao_publica');
      } else if (path.includes('/verify')) {
        setCurrentRoute('public_verify');
      }
    };
    window.addEventListener('hashchange', syncRouteFromLocation);
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation);
      window.removeEventListener('popstate', syncRouteFromLocation);
    };
  }, []);

  const [activeStudentPortalTab, setActiveStudentPortalTab] = useState<string>('inicio');
  const [publicPortalIdentity, setPublicPortalIdentity] = useState<{
    officialName?: string;
    logoUrl?: string;
    emblemUrl?: string;
    faviconUrl?: string;
    institutionId?: string;
    slug?: string;
  } | null>(null);
  const [activeRole, setActiveRoleState] = useState<UserRole>('visitante');
  const [authorizedRoles, setAuthorizedRoles] = useState<UserRole[]>(['VISITANTE']);
  const [hasSigarProfile, setHasSigarProfile] = useState<boolean>(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // ==========================================================
  // SISTEMA UNIFICADO DE TEMAS VISUAIS — SIGAR PRO (Requisitos 1 a 8)
  // ==========================================================
  const [userThemePref, setUserThemePref] = useState<UserThemePreference>(() => {
    return loadCachedThemePreference();
  });
  const [isAppearanceModalOpen, setIsAppearanceModalOpen] = useState(false);

  // Calcula as variáveis CSS do tema atual
  const themeVariables = useMemo<ThemeVariables>(() => {
    if (userThemePref.theme === 'personalizado') {
      const custom = calculateCustomTheme(
        userThemePref.background || '#090D16',
        userThemePref.accent || '#3B82F6'
      );
      return custom.variables;
    }
    return PRESET_THEMES[userThemePref.theme] || PRESET_THEMES.escuro;
  }, [userThemePref]);

  const themePreset: ThemePreset = userThemePref.theme;

  // Retrocompatibilidade para componentes que checam themeMode === 'branco' ou 'escuro'
  const themeMode: 'branco' | 'escuro' | ThemePreset = useMemo(() => {
    if (themePreset === 'claro') return 'branco';
    if (themePreset === 'escuro' || themePreset === 'escuro-suave') return 'escuro';
    return isLightColor(themeVariables.bg) ? 'branco' : 'escuro';
  }, [themePreset, themeVariables.bg]);

  // Aplica as variáveis CSS ao DOM sempre que mudarem
  useEffect(() => {
    applyThemeToDom(themeVariables, userThemePref.theme);
  }, [themeVariables, userThemePref.theme]);

  // Salva preferência no cache local e no Firestore se autenticado (Requisito 8)
  const saveThemePreference = async (pref: UserThemePreference) => {
    setUserThemePref(pref);
    saveCachedThemePreference(pref);

    if (firebaseUser?.uid) {
      try {
        await saveUserPreferences(firebaseUser.uid, {
          theme: pref.theme,
          background: pref.background,
          accent: pref.accent,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('[Tema] Erro não-bloqueante ao sincronizar preferência com Firestore:', err);
      }
    }
  };

  const setThemePreset = (preset: ThemePreset) => {
    saveThemePreference({
      ...userThemePref,
      theme: preset
    });
  };

  // Suporte à retrocompatibilidade de setThemeMode
  const setThemeMode = (mode: 'branco' | 'escuro' | ThemePreset) => {
    if (mode === 'branco') {
      setThemePreset('claro');
    } else if (mode === 'escuro') {
      setThemePreset('escuro');
    } else {
      setThemePreset(mode);
    }
  };

  // Interruptor Rápido do Cabeçalho (Requisito 6): Claro -> Escuro suave -> Escuro -> Claro
  const toggleThemeMode = () => {
    if (userThemePref.theme === 'claro') {
      setThemePreset('escuro-suave');
    } else if (userThemePref.theme === 'escuro-suave') {
      setThemePreset('escuro');
    } else {
      setThemePreset('claro');
    }
  };

  // Repor padrão do dispositivo (Requisito 6 & 7)
  const resetThemeToDefault = () => {
    const systemDefault = getSystemPreferredTheme();
    saveThemePreference({
      theme: systemDefault,
      updatedAt: new Date().toISOString()
    });
  };

  const openAppearanceModal = () => setIsAppearanceModalOpen(true);
  const closeAppearanceModal = () => setIsAppearanceModalOpen(false);

  const setActiveRole = (role: UserRole) => {
    const isSuper = (authorizedRoles || []).map(r => toCanonicalRole(r)).includes('SUPER_ADMIN');
    const canonicalNew = toCanonicalRole(role);
    const isAllowed = isSuper || (authorizedRoles || []).map(r => toCanonicalRole(r)).includes(canonicalNew);
    if (!isAllowed) {
      console.warn(`Tentativa de violação de perfil bloqueada: Perfil "${role}" não autorizado para este utilizador.`);
      return;
    }
    setActiveRoleState(role);
    authService.switchRole(role);
  };

  const switchRole = (newRole: UserRole): boolean => {
    const isSuper = (authorizedRoles || []).map(r => toCanonicalRole(r)).includes('SUPER_ADMIN');
    const canonicalNew = toCanonicalRole(newRole);
    const isAllowed = isSuper || (authorizedRoles || []).map(r => toCanonicalRole(r)).includes(canonicalNew);

    if (!isAllowed) {
      addNotification({
        title: 'Acesso Negado',
        message: `O seu utilizador não possui autorização para assumir o perfil de "${getRoleDisplayName(newRole)}".`,
        type: 'warning'
      });
      soundManager.playError();
      return false;
    }

    setActiveRoleState(newRole);
    authService.switchRole(newRole);

    const defaultRoute = getDefaultRouteForRole(newRole);
    setCurrentRoute(defaultRoute);

    addNotification({
      title: 'Perfil Ativo Atualizado',
      message: `A operar agora no perfil de ${getRoleDisplayName(newRole)}.`,
      type: 'system'
    });
    soundManager.playClick();
    return true;
  };

  // Firebase Auth & Cloud Connectivity State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Helper to strictly deduplicate institutions by unique ID (prevents React duplicate key errors)
  const deduplicateInstitutions = (list: Institution[]): Institution[] => {
    const seen = new Set<string>();
    return list.filter(item => {
      if (!item?.id || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  };

  // Multi-Institution Central State (Starts EMPTY; strictly resolved from authenticated session & Firestore)
  const [allInstitutions, setAllInstitutions] = useState<Institution[]>([]);
  const [activeInstitutionId, setActiveInstitutionId] = useState<string>('');
  const [activeBranchId, setActiveBranchId] = useState<string>('todas');
  const activeInstitutionIdRef = useRef<string>('');
  const allInstitutionsRef = useRef<Institution[]>([]);
  const activeRoleRef = useRef<UserRole>(activeRole);
  const authorizedRolesRef = useRef<UserRole[]>(authorizedRoles);
  const latestTenantLoadRef = useRef<number>(0);
  const autoPortalSyncedInstsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    allInstitutionsRef.current = allInstitutions;
  }, [allInstitutions]);

  useEffect(() => {
    activeInstitutionIdRef.current = activeInstitutionId;
  }, [activeInstitutionId]);

  useEffect(() => {
    activeRoleRef.current = activeRole;
  }, [activeRole]);

  useEffect(() => {
    authorizedRolesRef.current = authorizedRoles;
  }, [authorizedRoles]);

  // Progressive Auth Loading & Onboarding Guided Tour State (PARTE 4, 14, 15)
  const [authLoadingPhase, setAuthLoadingPhase] = useState<
    'idle' | 'verificando_sessao' | 'carregando_perfil' | 'carregando_instituicao' | 'carregando_dados'
  >('idle');
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(true);

  const defaultEmptyInstitution: Institution = {
    id: '',
    name: 'Sem Instituição Associada',
    shortName: 'SIGAR PRO',
    code: 'SIGAR',
    type: 'instituicao_ensino',
    nuit: '',
    licenseNumber: '',
    representativeName: '',
    representativeRole: '',
    repLegal: '',
    email: '',
    phone: '',
    city: '',
    province: '',
    address: '',
    plan: 'Básico',
    status: 'Ativa',
    connectedSystem: 'SIGAR',
    sivecEnabled: false,
    activeBranches: 0,
    totalStudents: 0,
    totalTeachers: 0,
    totalCourses: 0,
    createdAt: '',
    branches: []
  };

  const activeInstitution = allInstitutions.find(i => i.id === activeInstitutionId) || defaultEmptyInstitution;
  const activeBranch = activeInstitution?.branches?.find(b => b.id === activeBranchId) || null;

  // 63. Sistema de Planos e Limites de Recursos (Super Admin)
  const [systemPlans, setSystemPlans] = useState<PlanDefinition[]>(() => {
    const saved = localStorage.getItem('mtw_system_plans');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved system plans:', e);
      }
    }
    return DEFAULT_PLANS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_system_plans', JSON.stringify(systemPlans));
    } catch (e) {
      console.warn('Failed to save system plans to localStorage:', e);
    }
  }, [systemPlans]);

  // Core Data Stores (Master Data across system, strictly from real Firestore - starts EMPTY)
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [allStudentEnrollments, setAllStudentEnrollments] = useState<StudentEnrollment[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [allClasses, setAllClasses] = useState<ClassGroup[]>([]);
  const [allCashSessions, setAllCashSessions] = useState<CashRegisterSession[]>([]);
  const [allLessons, setAllLessons] = useState<ClassLesson[]>([]);
  const [allAttendanceAudits, setAllAttendanceAudits] = useState<LessonAttendanceAuditLog[]>([]);
  const [allAccessLogs, setAllAccessLogs] = useState<GateAccessLog[]>([]);
  const [dashboardTasks, setDashboardTasks] = useState<DashboardTask[]>([]);
  const [dashboardNotices, setDashboardNotices] = useState<StudentNotice[]>([]);
  const [allClassTransfers, setAllClassTransfers] = useState<StudentClassTransfer[]>([]);
  const [allSchedules, setAllSchedules] = useState<ClassScheduleSlot[]>([]);
  const [allTeachers, setAllTeachers] = useState<Teacher[]>([]);
  const [activeTeacherId, setActiveTeacherId] = useState<string | null>(null);

  // 53. AUDITORIA (TRILHA DE AUDITORIA IMUTÁVEL E CRÍTICA)
  const [allAuditLogs, setAllAuditLogs] = useState<AuditLogEntry[]>([]);

  // Autenticação de Aluno por Código Único (Portal do Aluno)
  const [authenticatedStudent, setAuthenticatedStudent] = useState<Student | null>(null);

  // 17. MOTOR DE AVALIAÇÕES E FÓRMULAS DE CÁLCULO (Local Storage & Core State)
  const [allEvaluations, setAllEvaluations] = useState<EvaluationItem[]>(() => {
    const saved = localStorage.getItem('mtw_evaluations');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved evaluations:', e);
      }
    }
    return [];
  });

  const [allCalculationFormulas, setAllCalculationFormulas] = useState<CalculationFormula[]>(() => {
    const saved = localStorage.getItem('mtw_calculation_formulas');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved calculation formulas:', e);
      }
    }
    return INITIAL_CALCULATION_FORMULAS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_evaluations', JSON.stringify(allEvaluations));
    } catch (e) {
      console.warn('Failed to save evaluations to localStorage:', e);
    }
  }, [allEvaluations]);

  useEffect(() => {
    try {
      localStorage.setItem('mtw_calculation_formulas', JSON.stringify(allCalculationFormulas));
    } catch (e) {
      console.warn('Failed to save calculation formulas to localStorage:', e);
    }
  }, [allCalculationFormulas]);

  // 18. PAUTAS HOMOLOGADAS
  const [allPautaHomologations, setAllPautaHomologations] = useState<PautaHomologationRecord[]>(() => {
    const saved = localStorage.getItem('mtw_pauta_homologations');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved pauta homologations:', e);
      }
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_pauta_homologations', JSON.stringify(allPautaHomologations));
    } catch (e) {
      console.warn('Failed to save pauta homologations:', e);
    }
  }, [allPautaHomologations]);

  // 20. ESTÁGIOS CURRICULARES & PROFISSIONAIS
  const [allInternships, setAllInternships] = useState<InternshipContract[]>([]);

  // 51. CERTIFICADOS (SIVEC)
  const [allCertificates, setAllCertificates] = useState<CertificateData[]>([]);

  // 29. FINANCEIRO - CONTAS A RECEBER E CONTAS A PAGAR
  const [allContasReceber, setAllContasReceber] = useState<ContaReceber[]>([]);
  const [allContasPagar, setAllContasPagar] = useState<ContaPagar[]>([]);

  // 30. PAGAMENTOS - SUBMISSÕES E HISTÓRICO
  const [allPaymentRecords, setAllPaymentRecords] = useState<PaymentRecord[]>([]);

  // 35. CAMADA DE INTEGRAÇÃO WHATSAPP (ESTADO PERSISTIDO POR INSTITUIÇÃO)
  const [allWhatsAppTemplates, setAllWhatsAppTemplates] = useState<WhatsAppMessageTemplate[]>(() => {
    const saved = localStorage.getItem('mtw_whatsapp_templates');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved whatsapp templates:', e);
      }
    }
    return INITIAL_WHATSAPP_TEMPLATES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_whatsapp_templates', JSON.stringify(allWhatsAppTemplates));
    } catch (e) {
      console.warn('Failed to save whatsapp templates:', e);
    }
  }, [allWhatsAppTemplates]);

  const [allWhatsAppCampaigns, setAllWhatsAppCampaigns] = useState<WhatsAppCampaign[]>(() => {
    const saved = localStorage.getItem('mtw_whatsapp_campaigns');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved whatsapp campaigns:', e);
      }
    }
    return INITIAL_WHATSAPP_CAMPAIGNS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_whatsapp_campaigns', JSON.stringify(allWhatsAppCampaigns));
    } catch (e) {
      console.warn('Failed to save whatsapp campaigns:', e);
    }
  }, [allWhatsAppCampaigns]);

  const [allWhatsAppAutomations, setAllWhatsAppAutomations] = useState<WhatsAppAutomationRule[]>(() => {
    const saved = localStorage.getItem('mtw_whatsapp_automations');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved whatsapp automations:', e);
      }
    }
    return INITIAL_WHATSAPP_AUTOMATIONS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_whatsapp_automations', JSON.stringify(allWhatsAppAutomations));
    } catch (e) {
      console.warn('Failed to save whatsapp automations:', e);
    }
  }, [allWhatsAppAutomations]);

  const [allWhatsAppLogs, setAllWhatsAppLogs] = useState<WhatsAppMessageLog[]>(() => {
    const saved = localStorage.getItem('mtw_whatsapp_logs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved whatsapp logs:', e);
      }
    }
    return INITIAL_WHATSAPP_LOGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_whatsapp_logs', JSON.stringify(allWhatsAppLogs));
    } catch (e) {
      console.warn('Failed to save whatsapp logs:', e);
    }
  }, [allWhatsAppLogs]);

  const [allWhatsAppConsents, setAllWhatsAppConsents] = useState<WhatsAppConsentRecord[]>(() => {
    const saved = localStorage.getItem('mtw_whatsapp_consents');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved whatsapp consents:', e);
      }
    }
    return INITIAL_WHATSAPP_CONSENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_whatsapp_consents', JSON.stringify(allWhatsAppConsents));
    } catch (e) {
      console.warn('Failed to save whatsapp consents:', e);
    }
  }, [allWhatsAppConsents]);

  // 36. MÓDULO DE TAREFAS - ESTADO & PERSISTÊNCIA
  const [allTasks, setAllTasks] = useState<TaskItem[]>(() => {
    const saved = localStorage.getItem('mtw_tasks_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved tasks:', e);
      }
    }
    return INITIAL_TASKS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_tasks_v1', JSON.stringify(allTasks));
    } catch (e) {
      console.warn('Failed to save tasks:', e);
    }
  }, [allTasks]);

  // 37. MÓDULO DE CALENDÁRIO GERAL - ESTADO & PERSISTÊNCIA
  const [allCalendarEvents, setAllCalendarEvents] = useState<CalendarCustomEvent[]>(() => {
    const saved = localStorage.getItem('mtw_calendar_events_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved calendar events:', e);
      }
    }
    return INITIAL_CALENDAR_EVENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_calendar_events_v1', JSON.stringify(allCalendarEvents));
    } catch (e) {
      console.warn('Failed to save calendar events:', e);
    }
  }, [allCalendarEvents]);

  // 50. COMUNICADOS - ESTADO & PERSISTÊNCIA
  const [allAnnouncements, setAllAnnouncements] = useState<Announcement[]>(() => {
    const saved = localStorage.getItem('mtw_announcements_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved announcements:', e);
      }
    }
    return INITIAL_ANNOUNCEMENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_announcements_v1', JSON.stringify(allAnnouncements));
    } catch (e) {
      console.warn('Failed to save announcements:', e);
    }
  }, [allAnnouncements]);

  // ==========================================
  // 86. MOZCOIN — ESTADO & PERSISTÊNCIA
  // ==========================================
  const [allMozcoinWallets, setAllMozcoinWallets] = useState<MozcoinWallet[]>(() => {
    const saved = localStorage.getItem('mtw_mozcoin_wallets_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved mozcoin wallets:', e);
      }
    }
    return DEFAULT_MOZCOIN_WALLETS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_mozcoin_wallets_v1', JSON.stringify(allMozcoinWallets));
    } catch (e) {
      console.warn('Failed to save mozcoin wallets:', e);
    }
  }, [allMozcoinWallets]);

  const [allMozcoinTransactions, setAllMozcoinTransactions] = useState<MozcoinTransaction[]>(() => {
    const saved = localStorage.getItem('mtw_mozcoin_transactions_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved mozcoin transactions:', e);
      }
    }
    return DEFAULT_MOZCOIN_TRANSACTIONS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_mozcoin_transactions_v1', JSON.stringify(allMozcoinTransactions));
    } catch (e) {
      console.warn('Failed to save mozcoin transactions:', e);
    }
  }, [allMozcoinTransactions]);

  const [allMozcoinPurchases, setAllMozcoinPurchases] = useState<MozcoinPurchaseRequest[]>(() => {
    const saved = localStorage.getItem('mtw_mozcoin_purchases_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved mozcoin purchases:', e);
      }
    }
    return DEFAULT_MOZCOIN_PURCHASES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_mozcoin_purchases_v1', JSON.stringify(allMozcoinPurchases));
    } catch (e) {
      console.warn('Failed to save mozcoin purchases:', e);
    }
  }, [allMozcoinPurchases]);

  const [mozcoinDiscountRules, setMozcoinDiscountRules] = useState<MozcoinDiscountRule[]>(() => {
    const saved = localStorage.getItem('mtw_mozcoin_discount_rules_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved mozcoin discount rules:', e);
      }
    }
    return DEFAULT_DISCOUNT_RULES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_mozcoin_discount_rules_v1', JSON.stringify(mozcoinDiscountRules));
    } catch (e) {
      console.warn('Failed to save mozcoin discount rules:', e);
    }
  }, [mozcoinDiscountRules]);

  const [mozcoinEcosystemServices, setMozcoinEcosystemServices] = useState<MozcoinEcosystemService[]>(() => {
    const saved = localStorage.getItem('mtw_mozcoin_services_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved mozcoin services:', e);
      }
    }
    return DEFAULT_ECOSYSTEM_SERVICES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_mozcoin_services_v1', JSON.stringify(mozcoinEcosystemServices));
    } catch (e) {
      console.warn('Failed to save mozcoin services:', e);
    }
  }, [mozcoinEcosystemServices]);

  // ==========================================
  // 87. MOZTECHWAVE ID — ESTADO & PERSISTÊNCIA
  // ==========================================
  const [moztechwaveIdentities, setMoztechwaveIdentities] = useState<MoztechwaveIdentity[]>(() => {
    const saved = localStorage.getItem('mtw_moztechwave_identities_v1');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to parse saved moztechwave identities:', e);
      }
    }
    return DEFAULT_MOZTECHWAVE_IDENTITIES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mtw_moztechwave_identities_v1', JSON.stringify(moztechwaveIdentities));
    } catch (e) {
      console.warn('Failed to save moztechwave identities:', e);
    }
  }, [moztechwaveIdentities]);

  const [activeMoztechwaveIdentity, setActiveMoztechwaveIdentity] = useState<MoztechwaveIdentity | null>(() => {
    return DEFAULT_MOZTECHWAVE_IDENTITIES[0] || null;
  });

  // Ocorrências Disciplinares/Pedagógicas (isoladas por instituição via localStorage)
  const [studentOccurrences, setStudentOccurrences] = useState<StudentOccurrence[]>([]);
  const [teamSharedNotes, setTeamSharedNotes] = useState<TeamSharedNote[]>([]);
  const [saasExpenses, setSaasExpenses] = useState<SaasAdminExpense[]>(() => {
    try {
      const saved = localStorage.getItem('sigar_saas_expenses_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('sigar_saas_expenses_v1', JSON.stringify(saasExpenses));
    } catch (e) {
      console.warn('Failed to save saasExpenses:', e);
    }
  }, [saasExpenses]);

  const clearTenantData = () => {
    setAllStudents([]);
    setAllStudentEnrollments([]);
    setAllCourses([]);
    setAllClasses([]);
    setAllTeachers([]);
    setAllCertificates([]);
    setAllPaymentRecords([]);
    setAllLessons([]);
    setAllSchedules([]);
    setAllClassTransfers([]);
    setAllCashSessions([]);
    setAllAccessLogs([]);
    setAllApplications([]);
    setApplicationsError(null);
    setIsLoadingApplications(false);
    setAllInternships([]);
    setAllAuditLogs([]);
    setAllContasReceber([]);
    setAuthenticatedStudent(null);
    setActiveTeacherId(null);
  };

  const ensureActiveInstitutionPortalSynced = async (
    inst: Institution | undefined,
    loadedCourses: Course[],
    role: UserRole,
    fbUserObj?: User | null
  ) => {
    if (!inst?.id || !fbUserObj?.uid) return;
    const canonical = toCanonicalRole(role);
    if (!['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(canonical)) {
      return;
    }
    const normalizedStatus = String(inst.status || '').trim().toLowerCase();
    if (
      inst.publicPortalPublished === false ||
      ['suspensa', 'suspenso', 'inativa', 'inativo', 'inactiva', 'inactivo', 'bloqueada', 'bloqueado'].includes(normalizedStatus)
    ) {
      return;
    }
    if (autoPortalSyncedInstsRef.current.has(inst.id)) return;
    autoPortalSyncedInstsRef.current.add(inst.id);

    try {
      const slug = resolveInstitutionSlug(inst);
      const checkRes = await fetchPublishedPublicInstitutionStrict(slug);
      const pubCourses = checkRes.institution
        ? extractPublishedPublicCourses([checkRes.institution])
        : [];
      const openLocalCourses = loadedCourses.filter(
        (c) =>
          c.institutionId === inst.id &&
          c.status !== 'Suspenso' &&
          c.status !== 'Em Planejamento' &&
          c.status !== 'Arquivado'
      );
      const pubCourseIds = new Set(pubCourses.map((c) => c.courseId));
      const hasMissingCourse = openLocalCourses.some((c) => !pubCourseIds.has(c.id));
      const cfgCoursesCount = Array.isArray(inst.onlineRegistrationConfig?.coursesConfig)
        ? inst.onlineRegistrationConfig.coursesConfig.filter((c) => c.active !== false).length
        : 0;
      const needsPublish =
        !checkRes.institution ||
        checkRes.institution.onlineRegistrationConfig?.isOpen === false ||
        hasMissingCourse ||
        (pubCourses.length === 0 && (openLocalCourses.length > 0 || cfgCoursesCount > 0));

      if (!needsPublish) return;

      if (inst.id === 'inst-1') {
        const published = await bootstrapMoztechwaveIfEmpty({
          uid: fbUserObj.uid,
          name: fbUserObj.displayName || fbUserObj.email || 'Direção / Secretaria',
          role: String(role),
          roles: [String(role)],
          institutionId: inst.id,
          email: fbUserObj.email || undefined,
          emailVerified: fbUserObj.emailVerified === true,
          isSuperAdmin:
            canonical === 'SUPER_ADMIN' ||
            (fbUserObj.emailVerified === true && fbUserObj.email?.toLowerCase() === 'moztechwavenacala8@gmail.com')
        });
        if (published && activeInstitutionIdRef.current === 'inst-1') {
          void refreshInstitutionCourses('inst-1');
        }
        return;
      }

      if (inst.id === CEU_AZUL_INSTITUTION_ID) {
        const res = await bootstrapAndPublishCeuAzul(fbUserObj.uid, { currentInstitution: inst });
        if (res.portalPublished) {
          setAllInstitutions((prev) =>
            prev.some((i) => i.id === res.institution.id)
              ? prev.map((i) => (i.id === res.institution.id ? res.institution : i))
              : [res.institution, ...prev]
          );
          if (activeInstitutionIdRef.current === CEU_AZUL_INSTITUTION_ID) {
            void refreshInstitutionCourses(CEU_AZUL_INSTITUTION_ID);
          }
        }
        return;
      }

      if (openLocalCourses.length > 0 || cfgCoursesCount > 0) {
        await syncCourseWithOnlinePortal(null, undefined, true, loadedCourses, inst.id, inst);
      }
    } catch (err) {
      autoPortalSyncedInstsRef.current.delete(inst.id);
      console.warn(`[AppContext] Aviso na auto-sincronização pública de ${inst.id}:`, err);
    }
  };

  const loadInstitutionTenantData = async (
    instId: string,
    branchId: string,
    role: UserRole,
    fbUserObj?: User | null,
    linkedStudentIds?: string[],
    instOverride?: Institution
  ) => {
    const requestId = ++latestTenantLoadRef.current;
    clearTenantData();

    if (!instId) {
      tenantManager.clear();
      setIsSyncing(false);
      return;
    }

    setIsSyncing(true);
    try {
      const canonical = toCanonicalRole(role);
      const isStudentOrGuardian = canonical === 'ALUNO' || canonical === 'RESPONSAVEL';
      const isPorteiro = canonical === 'PORTEIRO';
      const canReadFinance = hasFinancialPermission(canonical, canonical === 'SUPER_ADMIN');

      if (isStudentOrGuardian) {
        const uid = fbUserObj?.uid || '';
        const email = fbUserObj?.email || undefined;
        const [
          ownStudents,
          ownPayments,
          ownReceivables,
          cloudCourses,
          cloudClasses,
          cloudLessons,
          cloudSchedules
        ] = await Promise.all([
          uid
            ? fetchOwnStudentRecordsForPortal(instId, uid, email, linkedStudentIds)
            : Promise.resolve([]),
          uid
            ? fetchPortalPayments(instId, { isFinancialStaff: false, uid, email, linkedStudentIds })
            : Promise.resolve([]),
          uid
            ? fetchPortalAccountsReceivable(instId, { isFinancialStaff: false, uid, email, linkedStudentIds })
            : Promise.resolve([]),
          getCoursesByInstitution(instId),
          getClassesByInstitution(instId, branchId),
          getLessonsByInstitution(instId),
          getSchedulesByInstitution(instId)
        ]);
        if (latestTenantLoadRef.current !== requestId) return;
        setAllStudents(ownStudents || []);
        setAllPaymentRecords(ownPayments || []);
        setAllContasReceber(ownReceivables || []);
        setAllCourses(cloudCourses || []);
        setAllClasses(cloudClasses || []);
        setAllCertificates([]);
        setAllLessons(cloudLessons || []);
        setAllSchedules(cloudSchedules || []);
        if (ownStudents && ownStudents.length > 0) {
          const ownEnrLists = await Promise.all(
            ownStudents.map(st => getEnrollmentsByStudent(instId, st.id))
          );
          if (latestTenantLoadRef.current === requestId) {
            setAllStudentEnrollments(ownEnrLists.flat());
          }
        }
      } else if (isPorteiro) {
        const [cloudStudents, cloudEnrollments, cloudAccess] = await Promise.all([
          getStudentsByInstitution(instId, branchId),
          getEnrollmentsByInstitution(instId, branchId),
          getAccessLogsByInstitution(instId)
        ]);
        if (latestTenantLoadRef.current !== requestId) return;
        setAllStudents(cloudStudents || []);
        setAllStudentEnrollments(cloudEnrollments || []);
        setAllAccessLogs(cloudAccess || []);
      } else {
        setIsLoadingApplications(true);
        setApplicationsError(null);
        const [
          cloudStudents,
          cloudEnrollments,
          cloudCourses,
          cloudClasses,
          cloudTeachers,
          cloudCertificates,
          cloudPayments,
          cloudReceivables,
          cloudLessons,
          cloudSchedules,
          cloudTransfers,
          cloudCash,
          applicationsResult,
          cloudAccess
        ] = await Promise.all([
          getStudentsByInstitution(instId, branchId),
          getEnrollmentsByInstitution(instId, branchId),
          getCoursesByInstitution(instId),
          getClassesByInstitution(instId, branchId),
          getTeachersByInstitution(instId),
          getCertificatesByInstitution(instId)
            .then((certs) => ({ ok: true as const, certs }))
            .catch((err) => ({ ok: false as const, err })),
          getPaymentsByInstitution(instId),
          canReadFinance
            ? fetchPortalAccountsReceivable(instId, { isFinancialStaff: true })
            : Promise.resolve([]),
          getLessonsByInstitution(instId),
          getSchedulesByInstitution(instId),
          getTransfersByInstitution(instId),
          getCashSessionsByInstitution(instId),
          getApplicationsByInstitution(instId, branchId)
            .then((apps) => ({ ok: true as const, apps }))
            .catch((err) => ({ ok: false as const, err })),
          getAccessLogsByInstitution(instId)
        ]);
        if (latestTenantLoadRef.current !== requestId) return;
        setAllStudents(cloudStudents || []);
        setAllStudentEnrollments(cloudEnrollments || []);
        setAllCourses(cloudCourses || []);
        setAllClasses(cloudClasses || []);
        setAllTeachers(cloudTeachers || []);
        if (cloudCertificates.ok) {
          setAllCertificates(('certs' in cloudCertificates ? cloudCertificates.certs : []) || []);
        } else {
          console.warn('Falha ao carregar certificados do Firestore:', 'err' in cloudCertificates ? cloudCertificates.err : undefined);
          setAllCertificates([]);
        }
        setAllPaymentRecords(cloudPayments || []);
        setAllContasReceber(cloudReceivables || []);
        setAllLessons(cloudLessons || []);
        setAllSchedules(cloudSchedules || []);
        setAllClassTransfers(cloudTransfers || []);
        setAllCashSessions(cloudCash || []);
        if (applicationsResult.ok) {
          setAllApplications(applicationsResult.apps || []);
          setApplicationsError(null);
        } else if ('err' in applicationsResult) {
          const readErrMsg = formatApplicationsReadError(applicationsResult.err);
          setApplicationsError(readErrMsg);
          lastApplicationsErrorToastRef.current = `${instId}:${readErrMsg}`;
          toastError('Erro ao Carregar Candidaturas', readErrMsg);
        }
        setIsLoadingApplications(false);
        setAllAccessLogs(cloudAccess || []);

        const resolvedInstForSync =
          instOverride || allInstitutionsRef.current.find((i) => i.id === instId);
        void ensureActiveInstitutionPortalSynced(
          resolvedInstForSync,
          cloudCourses || [],
          role,
          fbUserObj
        );
      }
    } catch (err) {
      console.warn('Tenant data load error:', err);
    } finally {
      if (latestTenantLoadRef.current === requestId) {
        setIsSyncing(false);
      }
    }
  };

  // Initialize Firebase connection and data sync
  useEffect(() => {
    let cancelled = false;
    let unsubscribeAuth: (() => void) | null = null;
    let unsubscribeAuthService: (() => void) | null = null;

    const startFirebaseSync = () => {
      if (cancelled) return;

      testConnection().then(connected => {
        if (!cancelled) {
          setIsFirebaseConnected(connected);
        }
      });

      unsubscribeAuth = auth.onAuthStateChanged(async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthLoadingPhase('verificando_sessao');
        try {
          setAuthLoadingPhase('carregando_perfil');
          const isSuper = await checkIsSuperAdmin(user.uid);
          let existing = await getUserProfile(user.uid);

          // Se o utilizador já está autenticado com e-mail verificado mas sem instituição atribuída
          // (ou sem doc /users/{uid}), verificar convite pendente ANTES de abrir o auto-cadastro institucional.
          const existingNeedsInviteCheck =
            !isSuper &&
            user.emailVerified === true &&
            !!user.email &&
            (!existing ||
              !existing.institutionId ||
              toCanonicalRole(String(existing.role || '')) === 'VISITANTE');

          if (existingNeedsInviteCheck && user.email) {
            try {
              const pending = await findPendingInvitationByVerifiedEmail(user.email);
              if (pending.invitation && pending.sourceCollection) {
                await consumeUserInvitationWithFallback({
                  uid: user.uid,
                  email: user.email,
                  emailVerified: true,
                  invite: pending.invitation,
                  sourceCollection: pending.sourceCollection
                });
                try {
                  await user.getIdToken(true);
                } catch {
                  // non-blocking
                }
                existing = await getUserProfile(user.uid);
              }
            } catch (invErr) {
              console.warn('[AppContext] Nota ao verificar convite pendente no login:', invErr);
            }
          }

          // Carrega preferências visuais personalizadas do Firestore (Requisito 8)
          try {
            const cloudPref = await getUserPreferences(user.uid);
            if (cloudPref && ['claro', 'escuro-suave', 'escuro', 'personalizado'].includes(cloudPref.theme)) {
              setUserThemePref(cloudPref);
              saveCachedThemePreference(cloudPref);
            }
          } catch (themeErr) {
            console.warn('[Tema] Erro não-bloqueante ao carregar userPreferences da nuvem:', themeErr);
          }

          if (existing?.preferences?.onboardingCompleted !== undefined) {
            setOnboardingCompleted(Boolean(existing.preferences.onboardingCompleted));
          } else {
            setOnboardingCompleted(true);
          }

          let effectiveRole: UserRole = 'visitante';
          let userAuthRoles: UserRole[] = [];
          let effectiveInstId = '';
          let effectiveBranchId = 'todas';
          let allowedInstIds: string[] = [];

          if (user.email?.toLowerCase() === 'moztechwavenacala8@gmail.com' && user.emailVerified === true) {
            // Super Administrador Master Global SIGAR PRO (sem fallback automático de Céu Azul)
            effectiveRole = 'SUPER_ADMIN';
            userAuthRoles = ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'SECRETARIA', 'FINANCEIRO', 'PROFESSOR', 'PORTEIRO', 'ALUNO'];
            effectiveInstId = ((existing as any)?.lastInstitutionId || existing?.institutionId || '').trim();
            effectiveBranchId = existing?.branchId || 'todas';
            setUserProfile({
              id: user.uid,
              name: existing?.name || 'Super Administrador Global',
              email: 'moztechwavenacala8@gmail.com',
              role: 'SUPER_ADMIN',
              roles: userAuthRoles,
              institutionId: effectiveInstId,
              branchId: effectiveBranchId,
              status: 'Ativo'
            });
            setHasSigarProfile(true);
            bootstrapMoztechwaveIfEmpty({
              uid: user.uid,
              name: existing?.name || 'Super Administrador Global',
              role: 'SUPER_ADMIN',
              email: user.email || undefined,
              emailVerified: true,
              isSuperAdmin: true
            })
              .then((published) => {
                if (published && activeInstitutionIdRef.current === 'inst-1') {
                  void refreshInstitutionCourses('inst-1');
                } else if (!published) {
                  addNotification({
                    title: 'Portal Público por Publicar',
                    message: 'O portal público da Moztechwave ainda não foi sincronizado na nuvem. Abra as definições do portal e clique em Publicar Cursos no Portal.',
                    type: 'warning'
                  });
                }
              })
              .catch(err => console.warn('Moztechwave bootstrap warning:', err));
          } else if (user.email?.toLowerCase() === 'jafimpaulo8@gmail.com') {
            // Jafim Paulo é DIRETOR de ceu-azul-nacala e Coordenador Geral local de colegio-ceu-azul-nacala (sem SUPER_ADMIN)
            effectiveRole = 'DIRETOR';
            userAuthRoles = ['DIRETOR'];
            effectiveInstId = CEU_AZUL_INSTITUTION_ID;
            effectiveBranchId = existing?.branchId || 'branch-ceu-azul-main';
            allowedInstIds = [CEU_AZUL_INSTITUTION_ID, COLEGIO_CEU_AZUL_INSTITUTION.id];
            const jafimProfile: UserProfile & { institutionIds: string[]; roles: string[]; status: string } = {
              id: user.uid,
              name: existing?.name || 'Jafim Paulo Pereira Rupia',
              email: 'jafimpaulo8@gmail.com',
              role: 'DIRETOR',
              roles: ['DIRETOR'],
              institutionId: CEU_AZUL_INSTITUTION_ID,
              institutionIds: [CEU_AZUL_INSTITUTION_ID, COLEGIO_CEU_AZUL_INSTITUTION.id],
              branchId: effectiveBranchId,
              status: 'Ativo'
            };
            setUserProfile(jafimProfile);
            setHasSigarProfile(true);
            if (!existing && user.emailVerified === true) {
              const firestoreJafimProfile = {
                ...jafimProfile,
                institutionIds: [CEU_AZUL_INSTITUTION_ID]
              };
              void saveUserProfile(firestoreJafimProfile).catch((err) =>
                console.warn('Ceu Azul profile auto-provision note:', err)
              );
            }
            bootstrapAndPublishCeuAzul(user.uid)
              .then((res) => {
                if (res.portalPublished && !res.localSyncedOnly) {
                  setAllInstitutions((prev) =>
                    prev.some((i) => i.id === res.institution.id)
                      ? prev.map((i) => (i.id === res.institution.id ? res.institution : i))
                      : [res.institution, ...prev]
                  );
                } else {
                  addNotification({
                    title: 'Publicação Pendente do Portal',
                    message: res.portalError
                      ? `O portal público do Centro Infantil Céu Azul ainda não está gravado na nuvem (${res.portalError}).`
                      : 'O portal público do Centro Infantil Céu Azul está apenas em catálogo local. Publique-o nas definições para aceitar candidaturas online.',
                    type: 'warning'
                  });
                }
                if (activeInstitutionIdRef.current === CEU_AZUL_INSTITUTION_ID) {
                  void refreshInstitutionCourses(CEU_AZUL_INSTITUTION_ID);
                }
              })
              .catch(err => console.warn('Ceu Azul bootstrap error:', err));
          } else if (existing) {
            const rawRoles = Array.isArray(existing.roles) && existing.roles.length > 0
              ? existing.roles
              : (existing.role ? [existing.role] : ['aluno' as UserRole]);

            userAuthRoles = isSuper
              ? rawRoles
              : rawRoles.filter(r => {
                  const upper = String(r).toUpperCase();
                  return upper !== 'SUPER_ADMIN' && upper !== 'SUPERADMIN';
                });

            if (userAuthRoles.length === 0) {
              userAuthRoles = ['visitante'];
            }

            if (isSuper && !userAuthRoles.includes('SUPER_ADMIN')) {
              userAuthRoles = ['SUPER_ADMIN', ...userAuthRoles];
            }

            effectiveRole = isSuper ? 'SUPER_ADMIN' : userAuthRoles[0];
            const canonicalEffective = toCanonicalRole(effectiveRole);
            const fallbackPerms = ROLE_DEFINITIONS[canonicalEffective]?.permissions || [];
            const resolvedPermissions =
              Array.isArray((existing as any).permissions) && (existing as any).permissions.length > 0
                ? (existing as any).permissions
                : fallbackPerms;

            setUserProfile({
              ...existing,
              permissions: resolvedPermissions
            } as any);
            setHasSigarProfile(true);
            effectiveInstId = existing.institutionId || (isSuper ? ((existing as any).lastInstitutionId || '') : '');
            effectiveBranchId = existing.branchId || 'todas';
            allowedInstIds = Array.from(new Set([
              ...(existing.institutionId ? [existing.institutionId] : []),
              ...(Array.isArray(existing.institutionIds) ? existing.institutionIds : []),
              ...(Array.isArray(existing.ownedInstitutions) ? existing.ownedInstitutions : [])
            ].filter(Boolean)));

            const canSeedMoztechwave =
              (isSuper || effectiveInstId === 'inst-1' || allowedInstIds.includes('inst-1')) &&
              ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(
                canonicalEffective
              );
            if (canSeedMoztechwave) {
              bootstrapMoztechwaveIfEmpty({
                uid: user.uid,
                name: existing?.name || user.displayName || user.email || 'Administrador',
                role: String(effectiveRole),
                roles: userAuthRoles.map((r) => String(r)),
                institutionId: effectiveInstId || undefined,
                institutionIds: allowedInstIds,
                ownedInstitutions: Array.isArray(existing.ownedInstitutions) ? existing.ownedInstitutions : undefined,
                permissions: resolvedPermissions,
                email: user.email || undefined,
                emailVerified: user.emailVerified === true,
                isSuperAdmin: isSuper
              })
                .then((published) => {
                  if (published && activeInstitutionIdRef.current === 'inst-1') {
                    void refreshInstitutionCourses('inst-1');
                  }
                })
                .catch(err => console.warn('Moztechwave bootstrap warning:', err));
            }
          } else if (isSuper) {
            setHasSigarProfile(true);
            userAuthRoles = ['SUPER_ADMIN'];
            effectiveRole = 'SUPER_ADMIN';
            effectiveInstId = '';
          } else {
            // Document does NOT exist in Firestore
            setUserProfile(null);
            setHasSigarProfile(false);
            userAuthRoles = ['VISITANTE'];
            effectiveRole = 'visitante';
            effectiveInstId = '';
            addNotification({
              title: 'Conta Sem Perfil Associado',
              message: 'Conta autenticada, mas ainda não possui um perfil SIGAR associado. Contacte o administrador da sua instituição.',
              type: 'warning'
            });
          }

          setAuthorizedRoles(userAuthRoles);
          setActiveRoleState(effectiveRole);

          setAuthLoadingPhase('carregando_instituicao');
          let resolvedInsts: Institution[] = [];
          if (isSuper) {
            const cloudInsts = await getInstitutions();
            resolvedInsts = deduplicateInstitutions([
              ...cloudInsts,
              CEU_AZUL_INSTITUTION as Institution,
              COLEGIO_CEU_AZUL_INSTITUTION as Institution,
              ...INITIAL_INSTITUTIONS
            ]);
          } else if (allowedInstIds.length > 0 || effectiveInstId) {
            const cloudAuthorized = await getUserInstitutions(user.uid, effectiveInstId, allowedInstIds);
            resolvedInsts = deduplicateInstitutions(cloudAuthorized);

            // If Firestore list didn't return the specific assigned institution, query its single document directly
            if (effectiveInstId && !resolvedInsts.some(i => i.id === effectiveInstId)) {
              const singleDoc = await getInstitutionById(effectiveInstId);
              if (singleDoc) {
                resolvedInsts = deduplicateInstitutions([singleDoc, ...resolvedInsts]);
              } else {
                // Only resolve the exact authorized seed if Firestore doesn't have the doc yet (never cross-assign another school)
                const localAuthorizedSeed = [CEU_AZUL_INSTITUTION as Institution, ...INITIAL_INSTITUTIONS].find(
                  i => i.id === effectiveInstId || allowedInstIds.includes(i.id)
                );
                if (localAuthorizedSeed) {
                  resolvedInsts = deduplicateInstitutions([localAuthorizedSeed, ...resolvedInsts]);
                } else {
                  const instLabel = (existing as any)?.institutionName || effectiveInstId;
                  resolvedInsts = deduplicateInstitutions([
                    {
                      id: effectiveInstId,
                      code: effectiveInstId.toUpperCase().slice(0, 12),
                      name: instLabel,
                      type: 'centro_formacao',
                      nuit: '',
                      licenseNumber: '',
                      representativeName: '',
                      representativeRole: '',
                      phone: '',
                      email: '',
                      province: 'Maputo Cidade',
                      city: '',
                      address: '',
                      plan: 'Enterprise',
                      status: 'Ativa',
                      publicPortalPublished: true,
                      createdAt: new Date().toISOString().split('T')[0],
                      branches: []
                    } as Institution,
                    ...resolvedInsts
                  ]);
                }
              }
            }
            if (
              allowedInstIds.includes(COLEGIO_CEU_AZUL_INSTITUTION.id) &&
              !resolvedInsts.some((i) => i.id === COLEGIO_CEU_AZUL_INSTITUTION.id)
            ) {
              resolvedInsts = deduplicateInstitutions([
                ...resolvedInsts,
                COLEGIO_CEU_AZUL_INSTITUTION as Institution
              ]);
            }
          }

          allInstitutionsRef.current = resolvedInsts;
          setAllInstitutions(resolvedInsts);
          if (resolvedInsts.length > 0) {
            syncActiveInstitutionsToPublicCatalogCache(resolvedInsts);
          }

          let finalActiveInstId = '';
          if (effectiveInstId && resolvedInsts.some(i => i.id === effectiveInstId)) {
            finalActiveInstId = effectiveInstId;
          } else if (!isSuper && resolvedInsts.length === 1 && (allowedInstIds.includes(resolvedInsts[0].id) || resolvedInsts[0].id === effectiveInstId)) {
            finalActiveInstId = resolvedInsts[0].id;
          }

          setActiveInstitutionId(finalActiveInstId);
          setActiveBranchId(effectiveBranchId);

          const activeInstObj = resolvedInsts.find(i => i.id === finalActiveInstId);
          if (activeInstObj) {
            tenantManager.switchInstitution(activeInstObj.id, activeInstObj.name, activeInstObj.branches || []);
          } else {
            tenantManager.clear();
          }

          setAuthLoadingPhase('carregando_dados');
          const linkedStudentIds = Array.from(new Set([
            ...((existing as any)?.studentId ? [(existing as any).studentId] : []),
            ...(Array.isArray((existing as any)?.studentIds) ? (existing as any).studentIds : [])
          ].filter(Boolean)));
          await loadInstitutionTenantData(finalActiveInstId, effectiveBranchId, effectiveRole, user, linkedStudentIds, activeInstObj);
        } catch (e) {
          console.warn('Profile sync info:', e);
        } finally {
          setAuthLoadingPhase('idle');
        }
      } else {
        // No authenticated user: completely clear institutional & private data
        ++latestTenantLoadRef.current;
        setAuthLoadingPhase('idle');
        setActiveInstitutionId('');
        setActiveBranchId('todas');
        setAllInstitutions([]);
        clearTenantData();
        tenantManager.clear();
        setActiveRoleState('visitante');
        setAuthorizedRoles(['VISITANTE']);
        setHasSigarProfile(true);
        setUserProfile(null);
      }
    });

      unsubscribeAuthService = authService.subscribe((authUser) => {
        if (authUser) {
          const superBySession =
            toCanonicalRole(activeRoleRef.current) === 'SUPER_ADMIN' ||
            authorizedRolesRef.current.some(r => toCanonicalRole(r) === 'SUPER_ADMIN');
          if (authUser.role && !superBySession) setActiveRoleState(authUser.role);
          if (authUser.roles && !superBySession) setAuthorizedRoles(authUser.roles);
          // Never overwrite an active Super Admin institution selection from background profile snapshots
          if (authUser.institutionId && !superBySession && !activeInstitutionIdRef.current) {
            setActiveInstitutionId(authUser.institutionId);
          }
          if (authUser.branchId && !superBySession) {
            setActiveBranchId(authUser.branchId);
          }
        }
      });
    };

    if (isFirebaseEmulatorMode) {
      void (async () => {
        try {
          await assertEmulatorsAvailable();
          startFirebaseSync();
        } catch (err) {
          if (cancelled) return;
          const message = err instanceof Error ? err.message : String(err);
          console.error(message);
          setIsFirebaseConnected(false);
          setAuthLoadingPhase('idle');
          addNotification({
            title: 'Firebase Emulators Indisponíveis',
            message,
            type: 'warning'
          });
        }
      })();
    } else {
      startFirebaseSync();
    }

    return () => {
      cancelled = true;
      unsubscribeAuth?.();
      unsubscribeAuthService?.();
    };
  }, []);

  const completeOnboarding = async () => {
    setOnboardingCompleted(true);
    if (firebaseUser?.uid) {
      try {
        await updateUserPreferences(firebaseUser.uid, { onboardingCompleted: true });
      } catch (e) {
        console.warn('Failed to persist onboarding preference:', e);
      }
    }
  };

  const restartOnboarding = () => {
    setOnboardingCompleted(false);
  };

  const loginWithGoogle = async (): Promise<User | null> => {
    try {
      const user = await signInWithGoogle();
      if (user) {
        addNotification({
          title: 'Sessão Iniciada com Sucesso',
          message: `Bem-vindo(a), ${user.displayName || user.email}! Autenticação Google confirmada no SIGAR PRO.`,
          type: 'system'
        });
        soundManager.playSuccess();
        return user;
      }
      return null;
    } catch (error) {
      console.error('Login error:', error);
      addNotification({
        title: 'Erro de Autenticação',
        message: 'Não foi possível concluir o login com o Google. Tente novamente.',
        type: 'system'
      });
      return null;
    }
  };

  const refreshAuthSession = async (): Promise<void> => {
    const user = auth.currentUser;
    if (!user) return;
    setAuthLoadingPhase('carregando_perfil');
    try {
      await user.reload();
      try {
        await user.getIdToken(true);
      } catch {
        // non-blocking
      }
      setFirebaseUser(auth.currentUser || user);
      const isSuper = await checkIsSuperAdmin(user.uid);
      let existing = await getUserProfile(user.uid);

      if (
        !isSuper &&
        user.emailVerified === true &&
        !!user.email &&
        (!existing || !existing.institutionId || toCanonicalRole(String(existing.role || '')) === 'VISITANTE')
      ) {
        try {
          const pending = await findPendingInvitationByVerifiedEmail(user.email);
          if (pending.invitation && pending.sourceCollection) {
            await consumeUserInvitationWithFallback({
              uid: user.uid,
              email: user.email,
              emailVerified: true,
              invite: pending.invitation,
              sourceCollection: pending.sourceCollection
            });
            existing = await getUserProfile(user.uid);
          }
        } catch (invErr) {
          console.warn('[AppContext] Nota ao verificar convite em refreshAuthSession:', invErr);
        }
      }

      if (!existing && !isSuper) {
        setUserProfile(null);
        setHasSigarProfile(false);
        setAuthorizedRoles(['VISITANTE']);
        setActiveRoleState('visitante');
        setAuthLoadingPhase('idle');
        return;
      }

      if (existing) {
        setUserProfile(existing);
        setHasSigarProfile(true);
      } else if (isSuper) {
        setHasSigarProfile(true);
      }

      const rawRoles = existing
        ? Array.isArray(existing.roles) && existing.roles.length > 0
          ? existing.roles
          : existing.role
          ? [existing.role]
          : ['ALUNO' as UserRole]
        : ['SUPER_ADMIN' as UserRole];

      const userAuthRoles = isSuper
        ? Array.from(new Set(['SUPER_ADMIN' as UserRole, ...rawRoles]))
        : rawRoles.filter((r) => {
            const upper = String(r).toUpperCase();
            return upper !== 'SUPER_ADMIN' && upper !== 'SUPERADMIN';
          });
      const finalRoles = userAuthRoles.length > 0 ? userAuthRoles : (['visitante'] as UserRole[]);
      const effectiveRole: UserRole = isSuper ? 'SUPER_ADMIN' : finalRoles[0];
      const effectiveInstId =
        existing?.institutionId || (isSuper ? ((existing as any)?.lastInstitutionId || '') : '');
      const effectiveBranchId = existing?.branchId || 'todas';
      const allowedInstIds = Array.from(
        new Set(
          [
            ...(existing?.institutionId ? [existing.institutionId] : []),
            ...(Array.isArray(existing?.institutionIds) ? existing.institutionIds : []),
            ...(Array.isArray(existing?.ownedInstitutions) ? existing.ownedInstitutions : []),
            ...(user.email?.toLowerCase() === 'jafimpaulo8@gmail.com'
              ? [CEU_AZUL_INSTITUTION_ID, COLEGIO_CEU_AZUL_INSTITUTION.id]
              : [])
          ].filter(Boolean)
        )
      );

      setAuthorizedRoles(finalRoles);
      setActiveRoleState(effectiveRole);
      setAuthLoadingPhase('carregando_instituicao');

      let resolvedInsts: Institution[] = [];
      if (isSuper) {
        const cloudInsts = await getInstitutions();
        resolvedInsts = deduplicateInstitutions([
          ...cloudInsts,
          CEU_AZUL_INSTITUTION as Institution,
          COLEGIO_CEU_AZUL_INSTITUTION as Institution,
          ...INITIAL_INSTITUTIONS
        ]);
      } else if (allowedInstIds.length > 0 || effectiveInstId) {
        resolvedInsts = deduplicateInstitutions(
          await getUserInstitutions(user.uid, effectiveInstId, allowedInstIds)
        );
        if (effectiveInstId && !resolvedInsts.some((i) => i.id === effectiveInstId)) {
          const singleDoc = await getInstitutionById(effectiveInstId);
          if (singleDoc) {
            resolvedInsts = deduplicateInstitutions([singleDoc, ...resolvedInsts]);
          } else {
            const instLabel = (existing as any)?.institutionName || effectiveInstId;
            resolvedInsts = deduplicateInstitutions([
              {
                id: effectiveInstId,
                code: effectiveInstId.toUpperCase().slice(0, 12),
                name: instLabel,
                type: 'centro_formacao',
                nuit: '',
                licenseNumber: '',
                representativeName: '',
                representativeRole: '',
                phone: '',
                email: '',
                province: 'Maputo Cidade',
                city: '',
                address: '',
                plan: 'Enterprise',
                status: 'Ativa',
                publicPortalPublished: true,
                createdAt: new Date().toISOString().split('T')[0],
                branches: []
              } as Institution,
              ...resolvedInsts
            ]);
          }
        }
        if (
          allowedInstIds.includes(COLEGIO_CEU_AZUL_INSTITUTION.id) &&
          !resolvedInsts.some((i) => i.id === COLEGIO_CEU_AZUL_INSTITUTION.id)
        ) {
          resolvedInsts = deduplicateInstitutions([
            ...resolvedInsts,
            COLEGIO_CEU_AZUL_INSTITUTION as Institution
          ]);
        }
      }

      allInstitutionsRef.current = resolvedInsts;
      setAllInstitutions(resolvedInsts);
      if (resolvedInsts.length > 0) {
        syncActiveInstitutionsToPublicCatalogCache(resolvedInsts);
      }
      const finalActiveInstId =
        effectiveInstId && resolvedInsts.some((i) => i.id === effectiveInstId)
          ? effectiveInstId
          : !isSuper && resolvedInsts.length === 1
          ? resolvedInsts[0].id
          : '';
      setActiveInstitutionId(finalActiveInstId);
      setActiveBranchId(effectiveBranchId);

      const activeInstObj = resolvedInsts.find((i) => i.id === finalActiveInstId);
      if (activeInstObj) {
        tenantManager.switchInstitution(activeInstObj.id, activeInstObj.name, activeInstObj.branches || []);
      }

      setAuthLoadingPhase('carregando_dados');
      const linkedStudentIds = Array.from(
        new Set(
          [
            ...((existing as any)?.studentId ? [(existing as any).studentId] : []),
            ...(Array.isArray((existing as any)?.studentIds) ? (existing as any).studentIds : [])
          ].filter(Boolean)
        )
      );
      await loadInstitutionTenantData(finalActiveInstId, effectiveBranchId, effectiveRole, user, linkedStudentIds);
    } catch (err) {
      console.warn('[AppContext] Erro ao atualizar sessão autenticada:', err);
    } finally {
      setAuthLoadingPhase('idle');
    }
  };

  const logout = async () => {
    try {
      ++latestTenantLoadRef.current;
      await signOutUser();
      authService.logout();
      setCurrentRoute('public_portal');
      setActiveRoleState('visitante');
      setAuthorizedRoles(['VISITANTE']);
      setHasSigarProfile(true);
      setUserProfile(null);
      setFirebaseUser(null);
      setActiveInstitutionId('');
      setActiveBranchId('todas');
      setPublicPortalIdentity(null);
      setActiveStudentPortalTab('inicio');
      setAllInstitutions([]);
      clearTenantData();
      tenantManager.clear();
      addNotification({
        title: 'Sessão Encerrada',
        message: 'A sua sessão e o contexto institucional foram encerrados com segurança.',
        type: 'system'
      });
      soundManager.playClick();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  // Contracts & Signatures (Strictly isolated per activeInstitution, zero demo seeds)
  const [contractTemplates, setContractTemplates] = useState<ContractTemplate[]>(() =>
    loadContractTemplatesForInstitution(activeInstitution?.id)
  );
  const [generatedContracts, setGeneratedContracts] = useState<GeneratedContract[]>(() =>
    loadGeneratedContractsForInstitution(activeInstitution?.id)
  );

  useEffect(() => {
    setContractTemplates(loadContractTemplatesForInstitution(activeInstitution?.id));
    setGeneratedContracts(loadGeneratedContractsForInstitution(activeInstitution?.id));
  }, [activeInstitution?.id]);

  useEffect(() => {
    if (activeInstitution?.id) {
      saveContractTemplatesForInstitution(activeInstitution.id, contractTemplates);
    }
  }, [activeInstitution?.id, contractTemplates]);

  useEffect(() => {
    if (activeInstitution?.id) {
      saveGeneratedContractsForInstitution(activeInstitution.id, generatedContracts);
    }
  }, [activeInstitution?.id, generatedContracts]);

  // Document Studio Templates (Strictly isolated per activeInstitution with non-destructive legacy cache backup)
  const [allStudioTemplates, setAllStudioTemplates] = useState<StudioTemplate[]>(() =>
    loadStudioTemplatesScoped(activeInstitution?.id)
  );

  useEffect(() => {
    setAllStudioTemplates(loadStudioTemplatesScoped(activeInstitution?.id));
  }, [activeInstitution?.id]);

  useEffect(() => {
    if (activeInstitution?.id) {
      saveStudioTemplatesForInstitution(activeInstitution.id, allStudioTemplates);
    }
  }, [activeInstitution?.id, allStudioTemplates]);

  // Helper to isolate legacy signatures/signers keys per institution with one-time reversible backup
  const readScopedLegacyList = <T extends { institutionId?: string }>(
    legacyKey: string,
    scopedPrefix: string,
    backupKey: string,
    instId: string | undefined,
    fallback: T[]
  ): T[] => {
    if (!instId) return [];
    try {
      const scopedRaw = localStorage.getItem(`${scopedPrefix}${instId}`);
      if (scopedRaw) {
        const parsed = JSON.parse(scopedRaw);
        return Array.isArray(parsed)
          ? (parsed as T[]).filter(item => item && (!item.institutionId || item.institutionId === instId))
          : [];
      }
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        if (!localStorage.getItem(backupKey)) {
          localStorage.setItem(backupKey, legacyRaw);
        }
        const parsed = JSON.parse(legacyRaw);
        if (Array.isArray(parsed)) {
          const matched = (parsed as T[]).filter(item => item && item.institutionId === instId);
          return matched.length > 0 ? matched : [];
        }
      }
    } catch (e) {
      console.warn(`Failed to parse scoped local storage for ${legacyKey}:`, e);
    }
    return fallback.filter(item => !item.institutionId || item.institutionId === instId);
  };

  // 23. SISTEMA DE ASSINATURAS ELETRÓNICAS E DIGITAIS (Isolado por institutionId)
  const [allSystemSignatures, setAllSystemSignatures] = useState<SystemSignature[]>(() =>
    readScopedLegacyList<SystemSignature>(
      'mtw_system_signatures',
      'sigar_system_signatures_',
      'mtw_system_signatures_legacy_backup_v1',
      activeInstitution?.id,
      INITIAL_SYSTEM_SIGNATURES
    )
  );

  useEffect(() => {
    setAllSystemSignatures(
      readScopedLegacyList<SystemSignature>(
        'mtw_system_signatures',
        'sigar_system_signatures_',
        'mtw_system_signatures_legacy_backup_v1',
        activeInstitution?.id,
        INITIAL_SYSTEM_SIGNATURES
      )
    );
  }, [activeInstitution?.id]);

  useEffect(() => {
    if (!activeInstitution?.id) return;
    try {
      const scopedOnly = allSystemSignatures.filter(s => s.institutionId === activeInstitution.id);
      localStorage.setItem(`sigar_system_signatures_${activeInstitution.id}`, JSON.stringify(scopedOnly));
    } catch (e) {
      console.warn('Failed to persist scoped system signatures:', e);
    }
  }, [activeInstitution?.id, allSystemSignatures]);

  const [officialSigners, setOfficialSigners] = useState<OfficialSigner[]>(() =>
    readScopedLegacyList<OfficialSigner>(
      'mtw_official_signers',
      'sigar_official_signers_',
      'mtw_official_signers_legacy_backup_v1',
      activeInstitution?.id,
      DEFAULT_OFFICIAL_SIGNERS
    )
  );

  useEffect(() => {
    setOfficialSigners(
      readScopedLegacyList<OfficialSigner>(
        'mtw_official_signers',
        'sigar_official_signers_',
        'mtw_official_signers_legacy_backup_v1',
        activeInstitution?.id,
        DEFAULT_OFFICIAL_SIGNERS
      )
    );
  }, [activeInstitution?.id]);

  useEffect(() => {
    if (!activeInstitution?.id) return;
    try {
      const scopedOnly = officialSigners.filter(s => !s.institutionId || s.institutionId === activeInstitution.id);
      localStorage.setItem(`sigar_official_signers_${activeInstitution.id}`, JSON.stringify(scopedOnly));
    } catch (e) {
      console.warn('Failed to persist scoped official signers:', e);
    }
  }, [activeInstitution?.id, officialSigners]);

  const systemSignatures = activeInstitutionId
    ? allSystemSignatures.filter(s => s.institutionId === activeInstitutionId)
    : [];

  const [signatures, setSignatures] = useState<DocumentSignature[]>([]);

  const [notifications, setNotifications] = useState<LiveNotification[]>(INITIAL_NOTIFICATIONS);

  const reportPersistenceFailure = (actionLabel: string, err: unknown) => {
    const rawMessage = err instanceof Error ? err.message : String(err || 'Erro desconhecido ao gravar no Firestore.');
    let displayDetail = rawMessage;
    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed && typeof parsed.error === 'string') {
        displayDetail = parsed.error;
      }
    } catch {
      // keep rawMessage
    }
    console.error(`[Firestore Persistence Error] ${actionLabel}:`, err);
    soundManager.playError();
    toastError(`Falha ao gravar ${actionLabel}`, displayDetail);
    setNotifications(prev => [
      {
        id: `notif-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Falha ao gravar ${actionLabel}`,
        message: displayDetail,
        type: 'system',
        timestamp: 'Agora mesmo',
        read: false
      },
      ...prev
    ]);
  };

  const reportPublicSyncSkipped = (actionLabel: string, reason?: string) => {
    const detail =
      reason ||
      'Sessão Firebase não autenticada ou sem sessão activa; a sincronização pública foi ignorada.';
    console.warn(`[Public Sync Skipped] ${actionLabel}:`, detail);
    toastWarning(`Sincronização pública ignorada (${actionLabel})`, detail);
    setNotifications(prev => [
      {
        id: `notif-skip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Sincronização pública ignorada: ${actionLabel}`,
        message: detail,
        type: 'warning',
        timestamp: 'Agora mesmo',
        read: false
      },
      ...prev
    ]);
  };

  const persistInstitutionAndPublicState = async (
    inst: Institution,
    privateLabel: string,
    publicLabel: string,
    successNotification?: {
      title: string;
      message: string;
      type?: LiveNotification['type'];
      showToast?: boolean;
    },
    onPrivateSaveFailed?: () => void
  ): Promise<PublicInstitutionSyncResult> => {
    const canonical = toCanonicalRole(activeRoleRef.current || activeRole);
    const isFullInstAdmin =
      canonical === 'SUPER_ADMIN' ||
      canonical === 'ADMIN_INSTITUICAO' ||
      canonical === 'DIRETOR' ||
      canonical === 'CEO';
    const isSecretariaRole = canonical === 'SECRETARIA';

    const isPortalOrCourseSync = /portal|curso|inscri/i.test(`${privateLabel} ${publicLabel}`);
    try {
      if (isFullInstAdmin) {
        await saveInstitutionToFirestore(inst);
      } else if (isSecretariaRole) {
        await saveInstitutionPublicConfigToFirestore(inst.id, {
          onlineRegistrationConfig: inst.onlineRegistrationConfig,
          phone: inst.phone,
          whatsapp: inst.whatsapp,
          email: inst.email,
          ...(inst.slug ? { slug: inst.slug } : {}),
          ...(inst.publicPortalPublished !== undefined
            ? { publicPortalPublished: inst.publicPortalPublished }
            : {})
        });
      }
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err || '');
      const isPermOrMissing = /permission-denied|missing or insufficient permissions|not-found|no document to update/i.test(msg);

      // Se um admin/diretor tentou salvar os cursos/portal mas não tinha acesso de escrita total
      // ao documento privado /institutions/{id}, tenta apenas os campos permitidos para publicação pública.
      if (isFullInstAdmin && isPortalOrCourseSync && isPermOrMissing) {
        try {
          await saveInstitutionPublicConfigToFirestore(inst.id, {
            onlineRegistrationConfig: inst.onlineRegistrationConfig,
            phone: inst.phone,
            whatsapp: inst.whatsapp,
            email: inst.email,
            ...(inst.slug ? { slug: inst.slug } : {}),
            ...(inst.publicPortalPublished !== undefined
              ? { publicPortalPublished: inst.publicPortalPublished }
              : {})
          });
        } catch (fallbackErr: any) {
          const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr || '');
          console.warn('[persistInstitutionAndPublicState] Fallback parcial privado indisponível; prosseguindo para sincronização pública:', fbMsg);
        }
      } else {
        // Se o documento privado /institutions/{id} ainda não foi criado por um Admin/SuperAdmin,
        // a Secretaria ainda pode publicar cursos e catálogo no portal público /publicInstitutions/{slug}.
        const isSecretariaNotFound = isSecretariaRole && /not-found|no document to update/i.test(msg);
        if (!isSecretariaNotFound) {
          if (onPrivateSaveFailed) {
            onPrivateSaveFailed();
          }
          reportPersistenceFailure(privateLabel, err);
          return {
            status: 'error',
            error: msg
          };
        }
        console.warn('[persistInstitutionAndPublicState] Documento privado ainda ausente para Secretaria; prosseguindo para portal público.');
      }
    }

    const normalizedStatus = String(inst.status || '').trim().toLowerCase();
    const shouldBePublic =
      inst.publicPortalPublished !== false &&
      normalizedStatus !== 'suspensa' &&
      normalizedStatus !== 'suspenso' &&
      normalizedStatus !== 'inativa' &&
      normalizedStatus !== 'inativo' &&
      normalizedStatus !== 'inactiva' &&
      normalizedStatus !== 'inactivo' &&
      normalizedStatus !== 'bloqueada' &&
      normalizedStatus !== 'bloqueado';
    const syncRes = shouldBePublic
      ? await syncPublicInstitutionMetadata(inst)
      : await unpublishPublicInstitution(inst);

    if (syncRes.status === 'success') {
      syncActiveInstitutionsToPublicCatalogCache([inst]);
      if (syncRes.localSyncedOnly) {
        const localTitle = 'Sincronizado Apenas no Catálogo Local';
        const localMsg = `Os dados de ${publicLabel} foram gravados na instituição, mas o servidor Firestore bloqueou a escrita remota em publicInstitutions/${syncRes.slug || 'portal'} — o curso/portal ficou apenas no catálogo local.`;
        addNotification({
          title: localTitle,
          message: localMsg,
          type: 'system'
        });
        toastWarning(localTitle, localMsg);
        return syncRes;
      }
      if (successNotification) {
        addNotification({
          title: successNotification.title,
          message: successNotification.message,
          type: successNotification.type || 'system'
        });
        if (successNotification.showToast) {
          toastSuccess(successNotification.title, successNotification.message);
        }
        soundManager.playSuccess();
      }
      return syncRes;
    }

    if (syncRes.status === 'skipped_no_auth') {
      reportPublicSyncSkipped(publicLabel, syncRes.reason);
      return syncRes;
    }

    reportPersistenceFailure(publicLabel, syncRes.error || 'Erro desconhecido na sincronização pública.');
    return syncRes;
  };

  // Online Registration Applications State (Strictly tenant-loaded; starts EMPTY)
  const [allApplications, setAllApplications] = useState<RegistrationApplication[]>([]);
  const [applicationsError, setApplicationsError] = useState<string | null>(null);
  const [isLoadingApplications, setIsLoadingApplications] = useState<boolean>(false);
  const lastApplicationsErrorToastRef = useRef<string>('');

  // ==========================================
  // MULTI-TENANT STRICT DATA ISOLATION FILTERS
  // ==========================================
  const scopedInstId = activeInstitution.id;
  const isSuperAdminActive =
    toCanonicalRole(activeRole) === 'SUPER_ADMIN' ||
    (authorizedRoles || []).some(r => toCanonicalRole(r) === 'SUPER_ADMIN');

  // Rule: Non-superadmin users ONLY see their authorized institution(s)
  const institutions = isSuperAdminActive
    ? allInstitutions
    : (scopedInstId ? [activeInstitution] : []);

  // Studio Templates isolated by activeInstitution (allowing built-in default models without institutionId)
  const studioTemplates = scopedInstId
    ? allStudioTemplates.filter(tpl => !tpl.institutionId || tpl.institutionId === scopedInstId)
    : [];

  // Candidates & Applications belonging strictly to activeInstitution (with public portal multi-branch visibility)
  const applications = scopedInstId
    ? filterScopedApplications({
        applications: allApplications.filter(app => {
          if (app.institutionId !== scopedInstId) return false;
          return true;
        }),
        institutionId: scopedInstId,
        activeBranchId,
        institutionBranches: activeInstitution?.branches
      })
    : [];

  const refreshApplications = async (instId?: string): Promise<RegistrationApplication[]> => {
    const targetInstId = instId || activeInstitutionIdRef.current || activeInstitution?.id;
    if (!targetInstId) return [];
    setIsLoadingApplications(true);
    setApplicationsError(null);
    try {
      const cloudApps = await getApplicationsByInstitution(targetInstId);
      setAllApplications(prev => {
        const otherInstApps = prev.filter(a => a.institutionId !== targetInstId);
        return [...(cloudApps || []), ...otherInstApps];
      });
      setApplicationsError(null);
      lastApplicationsErrorToastRef.current = '';
      return cloudApps || [];
    } catch (err) {
      const errMsg = formatApplicationsReadError(err);
      setApplicationsError(errMsg);
      console.error('[AppContext] Falha ao actualizar candidaturas:', err);
      toastError('Erro ao Carregar Candidaturas', errMsg);
      throw err instanceof Error ? err : new Error(errMsg);
    } finally {
      setIsLoadingApplications(false);
    }
  };

  useEffect(() => {
    if (!firebaseUser?.uid || !scopedInstId) {
      setIsLoadingApplications(false);
      return;
    }
    const canonical = toCanonicalRole(String(activeRole || ''));
    const canViewApps =
      isSuperAdminActive ||
      ['SUPER_ADMIN', 'ADMIN_INSTITUICAO', 'DIRETOR', 'CEO', 'SECRETARIA'].includes(canonical);
    if (!canViewApps) {
      setIsLoadingApplications(false);
      return;
    }

    setIsLoadingApplications(true);
    const unsubscribe = subscribeApplicationsByInstitution(
      scopedInstId,
      (cloudApps) => {
        setAllApplications(prev => {
          const otherInstApps = prev.filter(a => a.institutionId !== scopedInstId);
          return [...(cloudApps || []), ...otherInstApps];
        });
        setApplicationsError(null);
        setIsLoadingApplications(false);
        lastApplicationsErrorToastRef.current = '';
      },
      (err) => {
        const errMsg = formatApplicationsReadError(err);
        setApplicationsError(errMsg);
        setIsLoadingApplications(false);
        const toastKey = `${scopedInstId}:${errMsg}`;
        if (lastApplicationsErrorToastRef.current !== toastKey) {
          lastApplicationsErrorToastRef.current = toastKey;
          toastError('Erro de Leitura de Candidaturas', errMsg);
        }
      }
    );

    return () => unsubscribe();
  }, [firebaseUser?.uid, scopedInstId, activeRole, isSuperAdminActive]);

  // Online Registration Configuration for the active institution (strictly isolated, never falls back to CFTPM)
  const onlineRegistrationConfig: OnlineRegistrationConfig = useMemo(() => {
    if (activeInstitution?.onlineRegistrationConfig) {
      return activeInstitution.onlineRegistrationConfig;
    }
    return createEmptyOnlineRegistrationConfig(activeInstitution);
  }, [activeInstitution]);

  // Students belonging strictly to activeInstitution and activeBranch (if selected)
  const students = scopedInstId
    ? allStudents.filter(s => {
        if (s.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && s.branchId && s.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Period-scoped Enrollments strictly isolated by activeInstitution and activeBranch
  const studentEnrollments = scopedInstId
    ? allStudentEnrollments.filter(e => {
        if (e.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && e.branchId && e.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Courses belonging strictly to activeInstitution
  const courses = scopedInstId
    ? allCourses.filter(c => c.institutionId === scopedInstId)
    : [];

  // Classes belonging strictly to activeInstitution and activeBranch (if selected)
  const classes = scopedInstId
    ? allClasses.filter(c => {
        if (c.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && c.branchId && c.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Student Transfers belonging strictly to activeInstitution and activeBranch (if selected)
  const classTransfers = scopedInstId
    ? allClassTransfers.filter(t => {
        if (t.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && t.branchId && t.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Schedules belonging strictly to activeInstitution and activeBranch (if selected)
  const schedules = scopedInstId
    ? allSchedules.filter(sch => {
        if (sch.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && sch.branchId && sch.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Teachers belonging strictly to activeInstitution and activeBranch (if selected)
  const teachers = scopedInstId
    ? allTeachers.filter(t => {
        if (t.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && t.branchId && t.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  const activeTeacher = teachers.find(t => t.id === activeTeacherId) || teachers[0] || null;

  // Escopo Estrito do Docente: "Professor deve ver apenas aquilo que lhe foi atribuído" (Titular OU Substituto por disciplina)
  const teacherAssignedClasses = classes.filter(c => {
    if (!activeTeacher) return true;
    const secondWord = activeTeacher.fullName?.split(' ')[1]?.toLowerCase() || '';
    const fullNameLower = (activeTeacher.fullName || '').trim().toLowerCase();
    const matchesDisciplineAssignment = Array.isArray(c.disciplineAssignments) && c.disciplineAssignments.some(da => {
      if (da.titularTeacherId && da.titularTeacherId === activeTeacher.id) return true;
      if (da.substituteTeacherId && da.substituteTeacherId === activeTeacher.id) return true;
      if (fullNameLower && (da.titularTeacherName?.toLowerCase() === fullNameLower || da.substituteTeacherName?.toLowerCase() === fullNameLower)) return true;
      if (secondWord && (da.titularTeacherName?.toLowerCase().includes(secondWord) || da.substituteTeacherName?.toLowerCase().includes(secondWord))) return true;
      return false;
    });
    return (
      (activeTeacher.classGroupIds && activeTeacher.classGroupIds.includes(c.id)) ||
      (c.teacherId && c.teacherId === activeTeacher.id) ||
      (secondWord && c.teacherName && c.teacherName.toLowerCase().includes(secondWord)) ||
      matchesDisciplineAssignment
    );
  });

  // Carregar Ocorrências e Anotações Internas isoladas por scopedInstId
  useEffect(() => {
    if (!scopedInstId) {
      setStudentOccurrences([]);
      setTeamSharedNotes([]);
      return;
    }
    try {
      const savedOcc = localStorage.getItem(`sigar_occurrences_v1_${scopedInstId}`);
      setStudentOccurrences(savedOcc ? JSON.parse(savedOcc) : []);
    } catch {
      setStudentOccurrences([]);
    }
    try {
      const savedNotes = localStorage.getItem(`sigar_team_notes_v1_${scopedInstId}`);
      setTeamSharedNotes(savedNotes ? JSON.parse(savedNotes) : []);
    } catch {
      setTeamSharedNotes([]);
    }
  }, [scopedInstId]);

  const addStudentOccurrence = (data: Omit<StudentOccurrence, 'id' | 'createdAt' | 'institutionId'>): StudentOccurrence => {
    const newOcc: StudentOccurrence = {
      ...data,
      id: `occ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      institutionId: scopedInstId,
      createdAt: new Date().toISOString()
    };
    setStudentOccurrences(prev => {
      const next = [newOcc, ...prev];
      if (scopedInstId) {
        try {
          localStorage.setItem(`sigar_occurrences_v1_${scopedInstId}`, JSON.stringify(next));
        } catch (e) { console.warn('Failed to persist occurrence:', e); }
      }
      return next;
    });
    soundManager.playNotification();
    return newOcc;
  };

  const deleteStudentOccurrence = (occurrenceId: string) => {
    setStudentOccurrences(prev => {
      const next = prev.filter(o => o.id !== occurrenceId);
      if (scopedInstId) {
        try {
          localStorage.setItem(`sigar_occurrences_v1_${scopedInstId}`, JSON.stringify(next));
        } catch (e) { console.warn('Failed to persist occurrence deletion:', e); }
      }
      return next;
    });
  };

  const addTeamSharedNote = (data: Omit<TeamSharedNote, 'id' | 'createdAt' | 'institutionId'>): TeamSharedNote => {
    const newNote: TeamSharedNote = {
      ...data,
      id: `tnote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      institutionId: scopedInstId,
      createdAt: new Date().toISOString()
    };
    setTeamSharedNotes(prev => {
      const next = [newNote, ...prev];
      if (scopedInstId) {
        try {
          localStorage.setItem(`sigar_team_notes_v1_${scopedInstId}`, JSON.stringify(next));
        } catch (e) { console.warn('Failed to persist team note:', e); }
      }
      return next;
    });
    soundManager.playSuccess();
    return newNote;
  };

  const toggleTeamNoteShowOnHome = (noteId: string) => {
    setTeamSharedNotes(prev => {
      const next = prev.map(n => n.id === noteId ? { ...n, showOnHome: !n.showOnHome } : n);
      if (scopedInstId) {
        try {
          localStorage.setItem(`sigar_team_notes_v1_${scopedInstId}`, JSON.stringify(next));
        } catch (e) { console.warn('Failed to update team note:', e); }
      }
      return next;
    });
  };

  const deleteTeamSharedNote = (noteId: string) => {
    setTeamSharedNotes(prev => {
      const next = prev.filter(n => n.id !== noteId);
      if (scopedInstId) {
        try {
          localStorage.setItem(`sigar_team_notes_v1_${scopedInstId}`, JSON.stringify(next));
        } catch (e) { console.warn('Failed to delete team note:', e); }
      }
      return next;
    });
  };

  const addSaasExpense = (data: Omit<SaasAdminExpense, 'id' | 'createdAt'>): SaasAdminExpense => {
    const exp: SaasAdminExpense = {
      ...data,
      id: `saas-exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    setSaasExpenses(prev => [exp, ...prev]);
    soundManager.playSuccess();
    return exp;
  };

  const updateSaasExpense = (id: string, updates: Partial<SaasAdminExpense>) => {
    setSaasExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  };

  const deleteSaasExpense = (id: string) => {
    setSaasExpenses(prev => prev.filter(e => e.id !== id));
  };

  const teacherAssignedStudents = students.filter(s => {
    if (!activeTeacher) return true;
    return teacherAssignedClasses.some(c => c.id === s.classGroupId);
  });

  const teacherAssignedSchedules = schedules.filter(sch => {
    if (!activeTeacher) return true;
    const secondWord = activeTeacher.fullName?.split(' ')[1]?.toLowerCase() || '';
    return (
      teacherAssignedClasses.some(c => c.id === sch.classGroupId) ||
      (secondWord && sch.teacherName && sch.teacherName.toLowerCase().includes(secondWord))
    );
  });

  // Cash sessions belonging strictly to activeInstitution and activeBranch (if selected)
  const cashSessions = scopedInstId
    ? allCashSessions.filter(s => {
        if (s.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && s.branchId && s.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  const activeCashSession = cashSessions.find(s => s.status === 'aberto') || cashSessions[0] || {
    id: `cx-sess-${scopedInstId || 'none'}-default`,
    institutionId: scopedInstId,
    branchId: activeBranchId !== 'todas' ? activeBranchId : 'default',
    operator: 'Tesouraria',
    openedAt: new Date().toLocaleString('pt-MZ'),
    openingBalance: 0,
    currentBalance: 0,
    status: 'fechado',
    transactions: []
  };

  // Lessons belonging strictly to activeInstitution
  const lessons = scopedInstId
    ? allLessons.filter(l => {
        if (l.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && l.branchId && l.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  const teacherAssignedLessons = lessons.filter(l => {
    if (!activeTeacher) return true;
    const secondWord = activeTeacher.fullName?.split(' ')[1]?.toLowerCase() || '';
    return (
      teacherAssignedClasses.some(c => c.id === l.classGroupId) ||
      (secondWord && l.teacherName && l.teacherName.toLowerCase().includes(secondWord))
    );
  });

  // Access Logs belonging strictly to activeInstitution
  const accessLogs = scopedInstId
    ? allAccessLogs.filter(a => {
        if (a.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && a.branchId && a.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 53. AUDITORIA: Audit Logs belonging strictly to activeInstitution
  const auditLogs = scopedInstId
    ? allAuditLogs.filter(log => log.institutionId === scopedInstId)
    : [];

  // 17. Evaluations belonging strictly to activeInstitution and activeBranch (if selected)
  const evaluations = scopedInstId
    ? allEvaluations.filter(ev => {
        if (ev.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && ev.branchId && ev.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // Calculation formulas belonging to activeInstitution (or default global)
  const calculationFormulas = scopedInstId
    ? allCalculationFormulas.filter(f => !f.institutionId || f.institutionId === scopedInstId)
    : [];

  // 18. Pauta Homologations belonging to activeInstitution and activeBranch (if selected)
  const pautaHomologations = scopedInstId
    ? allPautaHomologations.filter(h => {
        if (h.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && h.branchId && h.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 20. Internships belonging strictly to activeInstitution and activeBranch (if selected)
  const internships = scopedInstId
    ? allInternships.filter(intern => {
        if (intern.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && intern.branchId && intern.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 51. Certificados isolados por Instituição e Filial
  const certificates = scopedInstId
    ? allCertificates.filter(cert => {
        if (cert.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && cert.branchId && cert.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 29. Contas a Receber e Contas a Pagar
  const contasReceber = scopedInstId
    ? allContasReceber.filter(item => {
        if (item.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && item.branchId && item.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  const contasPagar = scopedInstId
    ? allContasPagar.filter(item => {
        if (item.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && item.branchId && item.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 30. Pagamentos do Portal (Filtrados por instituição e filial)
  const paymentRecords = scopedInstId
    ? allPaymentRecords.filter(item => {
        if (item.institutionId !== scopedInstId) return false;
        if (activeBranchId !== 'todas' && item.branchId && item.branchId !== activeBranchId) return false;
        return true;
      })
    : [];

  // 35. CAMADA DE INTEGRAÇÃO WHATSAPP (ISOLADO ESTATUTARIAMENTE POR INSTITUIÇÃO)
  const whatsAppTemplates = scopedInstId
    ? allWhatsAppTemplates.filter(item => item.institutionId === scopedInstId)
    : [];

  const whatsAppCampaigns = scopedInstId
    ? allWhatsAppCampaigns.filter(item => item.institutionId === scopedInstId)
    : [];

  const whatsAppAutomations = scopedInstId
    ? allWhatsAppAutomations.filter(item => item.institutionId === scopedInstId)
    : [];

  const whatsAppLogs = scopedInstId
    ? allWhatsAppLogs.filter(item => item.institutionId === scopedInstId)
    : [];

  const whatsAppConsents = scopedInstId
    ? allWhatsAppConsents.filter(item => item.institutionId === scopedInstId)
    : [];

  // Independent WhatsApp Config per Institution
  const whatsappConfig: WhatsAppConnection = activeInstitution.whatsAppConfig || INITIAL_INSTITUTION_WHATSAPP_CONFIG[scopedInstId] || {
    institutionId: scopedInstId,
    status: 'desconectado',
    isConnected: false,
    instanceName: scopedInstId ? `${activeInstitution.code}_WhatsApp` : 'WhatsApp',
    phoneNumber: activeInstitution.whatsapp || activeInstitution.phone || '',
    batteryLevel: 100,
    isCharging: false,
    deviceModel: 'Dispositivo WhatsApp Business',
    dailyMessagesSent: 0,
    dailyLimit: 500,
    minDelaySeconds: 3,
    maxDelaySeconds: 8,
    allowedStartHour: 8,
    allowedEndHour: 20,
    appendOptOutNotice: true,
    optOutText: 'Para não receber comunicados desta instituição, responda PARAR.',
    lastSync: '',
    authorizedBy: activeInstitution.representativeName || ''
  };

  // Independent Financial Settings per Institution
  const financialSettings: FinancialSettings = activeInstitution.financialSettings || {
    fineAmount: 0,
    interestRateDaily: 0,
    bankInfo: '',
    pixKey: activeInstitution.phone || '',
    dueDay: 10
  };

  const navigate = (route: AppRoute, params: Record<string, any> = {}) => {
    setCurrentRoute(route);
    setRouteParams(params);
    if (route === 'portal_aluno' && typeof params.tab === 'string' && params.tab.trim()) {
      setActiveStudentPortalTab(params.tab.trim());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      if (typeof window !== 'undefined' && window.history) {
        const url = new URL(window.location.href);
        url.hash = '';

        if (route === 'inscricao_publica') {
          url.searchParams.delete('route');
          url.searchParams.delete('inst');
          if (params.inst) {
            url.pathname = `/i/${encodeURIComponent(String(params.inst))}`;
          } else {
            url.pathname = '/';
            url.searchParams.set('route', 'inscricao_publica');
          }
        } else if (route === 'vagas_publicas') {
          url.searchParams.delete('route');
          url.searchParams.delete('inst');
          url.searchParams.delete('course');
          url.pathname = params.inst ? `/i/${encodeURIComponent(String(params.inst))}/vagas` : '/vagas';
        } else if (route === 'ativar_conta') {
          url.pathname = '/ativar-conta';
          url.searchParams.delete('route');
          if (params.token) url.searchParams.set('token', String(params.token));
        } else if (route === 'public_portal') {
          url.pathname = '/';
          url.searchParams.delete('route');
          url.searchParams.delete('inst');
          url.searchParams.delete('course');
          url.searchParams.delete('token');
        } else {
          if (url.pathname.startsWith('/i/') || url.pathname.startsWith('/vagas') || url.pathname.startsWith('/empregos') || url.pathname.startsWith('/ativar-conta') || url.pathname.startsWith('/verify')) {
            url.pathname = '/';
          }
          url.searchParams.set('route', route);
          if (params.inst) {
            url.searchParams.set('inst', params.inst);
          } else if (route !== 'portal_pagamentos') {
            url.searchParams.delete('inst');
          }
        }

        if (params.course) {
          url.searchParams.set('course', String(params.course));
        } else {
          url.searchParams.delete('course');
        }
        window.history.pushState(null, '', url.toString());
      }
    } catch (e) {
      // Ignore URL state errors
    }
  };

  // Switch Institution with strict Multi-Tenant Permission check and full tenant data reload
  const setActiveInstitution = (inst: Institution) => {
    const canSwitch =
      isSuperAdminActive ||
      inst.id === activeInstitutionId ||
      (userProfile?.institutionId && inst.id === userProfile.institutionId) ||
      (Array.isArray(userProfile?.institutionIds) && userProfile.institutionIds.includes(inst.id)) ||
      (Array.isArray(userProfile?.ownedInstitutions) && userProfile.ownedInstitutions.includes(inst.id));

    if (!canSwitch) {
      addNotification({
        title: 'Acesso Negado (Multi-Tenant)',
        message: 'Apenas Super Administradores podem alternar entre instituições. Os dados de cada escola permanecem isolados.',
        type: 'system'
      });
      return;
    }

    if (inst?.id) {
      setAllInstitutions(prev => {
        const next = deduplicateInstitutions(
          prev.some(i => i.id === inst.id) ? prev.map(i => (i.id === inst.id ? inst : i)) : [inst, ...prev]
        );
        allInstitutionsRef.current = next;
        return next;
      });
      setActiveInstitutionId(inst.id);
      setActiveBranchId('todas');
      tenantManager.switchInstitution(inst.id, inst.name, inst.branches || []);
      void loadInstitutionTenantData(inst.id, 'todas', activeRoleRef.current || activeRole, firebaseUser, undefined, inst);
    } else {
      setActiveInstitutionId('');
      setActiveBranchId('todas');
      tenantManager.clear();
      clearTenantData();
    }
    soundManager.playClick();
  };

  const addInstitution = (newInstData: Omit<Institution, 'id' | 'code' | 'createdAt'>): Institution => {
    const prevInstitutionId = activeInstitutionId;
    const prevBranchId = activeBranchId;
    const instId = `inst-${Date.now()}`;
    const typePrefix = newInstData.type === 'centro_formacao' ? 'CF' : newInstData.type === 'empresa' ? 'EMP' : 'INST';
    const randomNum = String(allInstitutions.length + 1).padStart(4, '0');
    const code = `MTW-${typePrefix}-${randomNum}`;
    const computedSlug =
      normalizeSlug(newInstData.slug || newInstData.sigla || newInstData.shortName || newInstData.name || code) ||
      normalizeSlug(code);
    const newInstBase: Institution = {
      ...newInstData,
      id: instId,
      code,
      slug: computedSlug,
      createdAt: new Date().toISOString().split('T')[0],
      branches: (newInstData.branches || [
        {
          id: `branch-${Date.now()}-main`,
          institutionId: instId,
          name: 'Sede Principal',
          code: 'SEDE-01',
          phone: newInstData.phone,
          email: newInstData.email,
          address: newInstData.address,
          city: newInstData.city,
          province: newInstData.province,
          directorName: newInstData.representativeName,
          isMainBranch: true,
          createdAt: new Date().toISOString()
        }
      ]).map(b => ({ ...b, institutionId: instId })),
      prefixes: newInstData.prefixes || {
        studentPrefix: `${code}-AL`,
        certificatePrefix: `${code}-CERT`,
        receiptPrefix: `${code}-REC`,
        contractPrefix: `${code}-CTR`
      },
      financialSettings: newInstData.financialSettings || {
        fineAmount: 50,
        interestRateDaily: 1,
        bankInfo: 'Conta Bancária Principal',
        pixKey: newInstData.phone,
        dueDay: 10
      },
      financialAccounts: newInstData.financialAccounts || [],
      publicPortalPublished:
        newInstData.publicPortalPublished ?? (newInstData.status !== 'Suspensa')
    };
    const newInst: Institution = {
      ...newInstBase,
      onlineRegistrationConfig: newInstData.onlineRegistrationConfig || {
        ...createEmptyOnlineRegistrationConfig(newInstBase),
        isOpen: newInstData.status !== 'Suspensa'
      }
    };

    setAllInstitutions(prev => deduplicateInstitutions([newInst, ...prev]));
    setActiveInstitutionId(newInst.id);
    setActiveBranchId('todas');

    // Async persist to Firestore and atomic public portal sync; revert optimistic state on persistence failure
    void persistInstitutionAndPublicState(
      newInst,
      'instituição no Firestore',
      'portal público da instituição',
      {
        title: `Nova Instituição Registrada: ${newInst.name}`,
        message: `Ambiente independente ${code} provisionado e publicado com sucesso no Moztechwave Core.`,
        type: 'system',
        showToast: true
      },
      () => {
        setAllInstitutions(prev => prev.filter(inst => inst.id !== newInst.id));
        setActiveInstitutionId(prevInstitutionId);
        setActiveBranchId(prevBranchId);
      }
    );

    return newInst;
  };

  const updateInstitution = async (
    instId: string,
    updates: Partial<Institution>
  ): Promise<PublicInstitutionSyncResult> => {
    const baseInst =
      allInstitutions.find(inst => inst.id === instId) ||
      (activeInstitution?.id === instId ? activeInstitution : null);

    if (!baseInst) {
      const msg = `Instituição "${instId}" não encontrada.`;
      reportPersistenceFailure('dados da instituição no Firestore', msg);
      return { status: 'error', error: msg };
    }

    const derivedPublished =
      updates.publicPortalPublished !== undefined
        ? updates.publicPortalPublished
        : updates.status === 'Suspensa'
        ? false
        : updates.status === 'Ativa' && baseInst.status === 'Suspensa'
        ? true
        : baseInst.publicPortalPublished;

    const updatedObj: Institution = {
      ...baseInst,
      ...updates,
      ...(derivedPublished !== undefined ? { publicPortalPublished: derivedPublished } : {}),
      financialSettings: updates.financialSettings
        ? { ...(baseInst.financialSettings || {}), ...updates.financialSettings }
        : baseInst.financialSettings
    };

    setAllInstitutions(prev =>
      prev.map(inst => (inst.id === instId ? updatedObj : inst))
    );

    return await persistInstitutionAndPublicState(
      updatedObj,
      'dados da instituição no Firestore',
      'identidade pública da instituição',
      {
        title: 'Configurações Institucionais Salvas',
        message: 'Os dados cadastrais, estado público e parâmetros operacionais da instituição foram actualizados.',
        type: 'system'
      },
      () => {
        setAllInstitutions(prev =>
          prev.map(inst => (inst.id === instId ? baseInst : inst))
        );
      }
    );
  };

  const unpublishInstitutionPublicPortal = async (
    instId: string
  ): Promise<PublicInstitutionSyncResult> => {
    const targetInst =
      allInstitutions.find(inst => inst.id === instId) ||
      (activeInstitution?.id === instId ? activeInstitution : null);

    if (!targetInst) {
      const msg = `Instituição "${instId}" não encontrada para despublicação.`;
      reportPersistenceFailure('despublicação do portal público', msg);
      return { status: 'error', error: msg };
    }

    const res = await unpublishPublicInstitution(targetInst);
    if (res.status === 'success') {
      setAllInstitutions(prev =>
        prev.map(inst =>
          inst.id === instId ? { ...inst, publicPortalPublished: false } : inst
        )
      );
      addNotification({
        title: 'Portal Público Despublicado',
        message: `A instituição "${targetInst.name}" foi removida da vitrine pública com sucesso.`,
        type: 'system'
      });
      toastSuccess(
        'Portal Público Despublicado',
        `A instituição "${targetInst.name}" foi removida do catálogo público.`
      );
      soundManager.playSuccess();
      return res;
    }

    if (res.status === 'skipped_no_auth') {
      reportPublicSyncSkipped('despublicação do portal público', res.reason);
      return res;
    }

    reportPersistenceFailure(
      'despublicação do portal público',
      res.error || 'Falha ao despublicar portal público.'
    );
    return res;
  };

  const updateInstitutionModules = (
    institutionId: string, 
    modules: Partial<InstitutionFeatureModules>,
    teacherPerms?: Partial<TeacherPortalPermissions>,
    studentPerms?: Partial<StudentPortalPermissions>
  ) => {
    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === institutionId) {
        const updated: Institution = {
          ...inst,
          enabledModules: {
            ...(inst.enabledModules || {
              secretaria: true,
              portal_aluno: true,
              portal_professor: true,
              portaria: true,
              financeiro: true,
              pedagogico: true,
              certificados: true,
              estagios: true,
              comunicados: true,
              relatorios_academicos: true,
              relatorios_administrativos: true,
              auditoria: true
            }),
            ...modules
          },
          teacherPermissions: teacherPerms ? { ...(inst.teacherPermissions || {}), ...teacherPerms } : inst.teacherPermissions,
          studentPermissions: studentPerms ? { ...(inst.studentPermissions || {}), ...studentPerms } : inst.studentPermissions
        };
        return updated;
      }
      return inst;
    }));

    logCriticalAction({
      action: 'mudanca_permissoes',
      entity: 'Instituição',
      entityId: institutionId,
      relevantValues: {
        summary: `Atualização de módulos ativados e permissões granulares dos portais para a instituição.`,
        newValue: { modules, teacherPerms, studentPerms }
      },
      severity: 'critico'
    });

    addNotification({
      title: 'Módulos e Permissões Atualizados',
      message: 'As ferramentas ativas e permissões dos portais foram salvas com sucesso.',
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const logCriticalAction = (entry: {
    action: CriticalAuditAction;
    actionLabel?: string;
    entity: string;
    entityId: string;
    relevantValues: {
      summary: string;
      previousValue?: any;
      newValue?: any;
      metadata?: Record<string, any>;
    };
    severity?: 'info' | 'aviso' | 'critico';
    ipAddress?: string;
    userId?: string;
    userName?: string;
    userRole?: string;
  }): AuditLogEntry => {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0];
    const randomHash = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);

    const actionLabels: Record<CriticalAuditAction, string> = {
      login: 'Autenticação de Sessão (Login)',
      logout: 'Encerramento de Sessão (Logout)',
      criacao: 'Criação de Registo Institucional',
      alteracao: 'Alteração de Dados / Cadastral',
      aprovacao: 'Aprovação / Homologação Oficial',
      rejeicao: 'Rejeição Administrativa',
      exclusao_logica: 'Exclusão Lógica / Baixa Cadastral',
      emissao: 'Emissão de Documento Oficial',
      revogacao: 'Revogação de Documento / Certidão',
      alteracao_nota: 'Alteração de Nota / Pauta',
      alteracao_financeira: 'Alteração Financeira / Pagamento',
      mudanca_permissoes: 'Mudança de Permissões RBAC'
    };

    const newLog: AuditLogEntry = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: entry.userId || (currentUser as any)?.id || 'usr-central',
      userName: entry.userName || (currentUser as any)?.name || 'Operador Institucional',
      userRole: entry.userRole || activeRole,
      action: entry.action,
      actionLabel: entry.actionLabel || actionLabels[entry.action] || entry.action,
      date: dateStr,
      time: timeStr,
      timestamp: now.toISOString(),
      ipAddress: entry.ipAddress || '197.249.12.84',
      entity: entry.entity,
      entityId: entry.entityId,
      relevantValues: entry.relevantValues,
      institutionId: activeInstitutionId,
      branchId: activeBranchId !== 'todas' ? activeBranchId : undefined,
      severity: entry.severity || (['exclusao_logica', 'revogacao', 'mudanca_permissoes'].includes(entry.action) ? 'critico' : ['alteracao_nota', 'alteracao_financeira', 'rejeicao'].includes(entry.action) ? 'aviso' : 'info'),
      integrityHash: randomHash
    };

    setAllAuditLogs(prev => [newLog, ...prev]);
    return newLog;
  };

  const purgeAuditLogs = (): { success: boolean; message: string } => {
    // "Não permitir que utilizador comum apague logs."
    if (activeRole !== 'SUPER_ADMIN' && activeRole !== 'superadmin') {
      logCriticalAction({
        action: 'mudanca_permissoes',
        entity: 'Permissões RBAC',
        entityId: 'AUDIT_PURGE_DENIED',
        relevantValues: {
          summary: `Tentativa não autorizada de eliminação de logs por utilizador comum (${(currentUser as any)?.name || activeRole}). Ação bloqueada pelo sistema.`,
          metadata: { attemptedBy: (currentUser as any)?.name, role: activeRole }
        },
        severity: 'critico'
      });
      return {
        success: false,
        message: 'Acesso negado! O sistema não permite que utilizadores comuns apaguem registos de auditoria.'
      };
    }

    logCriticalAction({
      action: 'exclusao_logica',
      entity: 'Auditoria do Sistema',
      entityId: 'AUDIT_ARCHIVE_SUPERADMIN',
      relevantValues: {
        summary: 'Arquivo autorizado e purga controlada de logs históricos realizada pelo Super Administrador.',
        metadata: { authorizedBy: (currentUser as any)?.name }
      },
      severity: 'critico'
    });

    return {
      success: true,
      message: 'Trilha de auditoria arquivada com sucesso pelo Super Administrador.'
    };
  };

  const logoutStudent = () => {
    if (authenticatedStudent) {
      logCriticalAction({
        action: 'logout',
        entity: 'Aluno',
        entityId: authenticatedStudent.code,
        userName: authenticatedStudent.fullName,
        userRole: 'ALUNO',
        relevantValues: {
          summary: `Encerramento de sessão do formando ${authenticatedStudent.fullName} (${authenticatedStudent.code}).`
        },
        severity: 'info'
      });
    }
    setAuthenticatedStudent(null);
  };

  const addBranch = (branchData: Omit<Branch, 'id' | 'institutionId' | 'createdAt'>): Branch => {
    const newBranch: Branch = {
      ...branchData,
      id: `branch-${Date.now()}`,
      institutionId: activeInstitution.id,
      createdAt: new Date().toISOString()
    };

    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          branches: [...(inst.branches || []), newBranch]
        };
      }
      return inst;
    }));

    addNotification({
      title: `Nova Filial / Campus: ${newBranch.name}`,
      message: `Filial com código ${newBranch.code} vinculada com sucesso à ${activeInstitution.name}.`,
      type: 'system'
    });

    soundManager.playSuccess();
    return newBranch;
  };

  const updateInstitutionPrefixes = (prefixes: Partial<InstitutionPrefixes>) => {
    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          prefixes: {
            ...inst.prefixes,
            ...prefixes
          } as InstitutionPrefixes
        };
      }
      return inst;
    }));

    addNotification({
      title: 'Prefixos & Numeração Atualizados',
      message: 'Prefixos independentes de alunos, recibos e certificados salvos para a instituição.',
      type: 'system'
    });

    soundManager.playClick();
  };

  const updateInstitutionFinancialSettings = (settings: Partial<FinancialSettings>) => {
    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          financialSettings: {
            ...inst.financialSettings,
            ...settings
          } as FinancialSettings
        };
      }
      return inst;
    }));

    addNotification({
      title: 'Parâmetros Financeiros Salvos',
      message: 'Taxas de multas, juros diários e vencimento configurados para esta instituição.',
      type: 'payment'
    });

    soundManager.playClick();
  };

  const addInstitutionBankAccount = (account: Omit<InstitutionBankAccount, 'id'>) => {
    const newAcc: InstitutionBankAccount = {
      ...account,
      id: `acc-bank-${Date.now()}`
    };

    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          financialAccounts: [...(inst.financialAccounts || []), newAcc]
        };
      }
      return inst;
    }));

    addNotification({
      title: 'Nova Conta Financeira Registrada',
      message: `Conta ${newAcc.bankName} (${newAcc.accountNumber}) vinculada aos recebimentos da instituição.`,
      type: 'payment'
    });

    soundManager.playSuccess();
  };

  const removeInstitutionBankAccount = (accountId: string) => {
    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          financialAccounts: (inst.financialAccounts || []).filter(a => a.id !== accountId)
        };
      }
      return inst;
    }));

    addNotification({
      title: 'Conta Bancária Removida',
      message: 'A conta selecionada foi removida da instituição.',
      type: 'system'
    });
  };

  // 63. SISTEMA DE PLANOS E LIMITES (SUPER ADMIN)
  const updatePlanDefinition = (planId: PlanId, updates: Partial<PlanDefinition>) => {
    setSystemPlans(prev => prev.map(p => {
      if (p.id === planId) {
        return {
          ...p,
          ...updates,
          limits: { ...p.limits, ...(updates.limits || {}) }
        };
      }
      return p;
    }));

    addNotification({
      title: 'Plano Atualizado com Sucesso',
      message: `Configurações e limites de recursos do plano foram recalculados.`,
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const updateInstitutionPlan = (
    instId: string, 
    planName: PlanName, 
    customOverrides?: Partial<PlanLimits>,
    notes?: string
  ) => {
    const targetPlan = systemPlans.find(p => p.name === planName) || systemPlans[0];

    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === instId) {
        const updatedInst: Institution = {
          ...inst,
          plan: planName,
          customLimits: customOverrides !== undefined ? customOverrides : inst.customLimits,
          sivecEnabled: customOverrides?.sivecEnabled !== undefined ? customOverrides.sivecEnabled : targetPlan.limits.sivecEnabled,
          subscription: {
            planId: targetPlan.id,
            planName: targetPlan.name,
            status: 'active',
            billingCycle: inst.subscription?.billingCycle || 'mensal',
            priceMZN: targetPlan.priceMZN,
            startDate: inst.subscription?.startDate || new Date().toISOString().split('T')[0],
            renewalDate: inst.subscription?.renewalDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            customLimitsOverride: customOverrides !== undefined ? customOverrides : inst.subscription?.customLimitsOverride,
            notes: notes || inst.subscription?.notes,
            managedBySuperAdmin: true,
            usage: inst.subscription?.usage || {
              students: inst.totalStudents || 0,
              users: inst.totalTeachers || 0,
              branches: inst.branches?.length || 1,
              storageGB: 5,
              monthlyCertificates: 20,
              whatsappMonthlyMessages: 0,
              sivecMonthlyVerifications: 0,
              onlineClassesMonthlyHours: 0,
              aiMonthlyPrompts: 0,
              lastUpdated: new Date().toISOString().split('T')[0]
            }
          }
        };
        return updatedInst;
      }
      return inst;
    }));

    addNotification({
      title: 'Plano Institucional Atualizado',
      message: `A instituição agora opera sob o plano ${planName} com limites atualizados pelo Super Admin.`,
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const getEffectivePlanLimits = (inst: Institution): PlanLimits => {
    const planName = inst.plan || 'BÁSICO';
    return getEffectiveLimits(planName, inst.customLimits || inst.subscription?.customLimitsOverride);
  };

  const checkResourceUsage = (
    inst: Institution, 
    resource: keyof PlanLimits, 
    currentVal?: number
  ) => {
    const limits = getEffectivePlanLimits(inst);
    const limitValue = limits[resource];

    let current = currentVal;
    if (current === undefined) {
      const usage = inst.subscription?.usage;
      if (resource === 'maxStudents') current = inst.totalStudents || usage?.students || 0;
      else if (resource === 'maxUsers') current = (inst.totalTeachers || 0) + 2;
      else if (resource === 'maxBranches') current = inst.branches?.length || 1;
      else if (resource === 'storageGB') current = usage?.storageGB || 2.5;
      else if (resource === 'monthlyCertificates') current = usage?.monthlyCertificates || 15;
      else if (resource === 'whatsappMonthlyLimit') current = usage?.whatsappMonthlyMessages || 0;
      else if (resource === 'sivecMonthlyVerifications') current = usage?.sivecMonthlyVerifications || 0;
      else if (resource === 'onlineClassesMaxHours') current = usage?.onlineClassesMonthlyHours || 0;
      else if (resource === 'aiMonthlyPrompts') current = usage?.aiMonthlyPrompts || 0;
      else current = 0;
    }

    if (typeof limitValue === 'boolean') {
      return {
        allowed: limitValue,
        current: limitValue ? 1 : 0,
        max: 1,
        percentage: limitValue ? 100 : 0,
        isUnlimited: false,
        status: limitValue ? ('normal' as const) : ('exceeded' as const)
      };
    }

    const calc = calculateUsagePercentage(current, limitValue);
    return {
      allowed: limitValue === -1 || current <= limitValue,
      current,
      max: limitValue,
      percentage: calc.percentage,
      isUnlimited: calc.isUnlimited,
      status: calc.status
    };
  };

  const normalizeIdentityToken = (val?: string | null): string =>
    String(val || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  const extractReadablePersistenceError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || 'Erro desconhecido ao gravar no servidor.');
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') return parsed.error;
    } catch {
      // ignore non-json
    }
    return raw;
  };

  const buildStudentEntity = (studentData: Omit<Student, 'id' | 'code'>): Student => {
    const targetInst = allInstitutions.find(i => i.id === studentData.institutionId) || activeInstitution;
    const randomSeq = Math.floor(1000 + Math.random() * 9000);
    const prefix = targetInst.prefixes?.studentPrefix || `${targetInst.code}-AL`;
    const code = `${prefix}-2026-${randomSeq}`;
    const targetBranch =
      studentData.branchId ||
      (activeBranchId !== 'todas' ? activeBranchId : (targetInst.branches?.[0]?.id || 'branch-default'));

    return {
      ...studentData,
      id: `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      institutionId: studentData.institutionId || targetInst.id,
      branchId: targetBranch
    };
  };

  const assertNoDuplicateStudentEnrollment = (studentData: Omit<Student, 'id' | 'code'>) => {
    const targetInstId = studentData.institutionId || activeInstitution.id;
    const normDoc = normalizeIdentityToken(studentData.documentNumber);
    if (normDoc.length < 4 || !studentData.courseId) return;

    const duplicate = allStudents.find(
      s =>
        s.institutionId === targetInstId &&
        s.courseId === studentData.courseId &&
        s.status !== 'Inativo' &&
        s.status !== 'Baixado' &&
        s.status !== 'Desistente' &&
        normalizeIdentityToken(s.documentNumber) === normDoc
    );
    if (duplicate) {
      throw new Error(
        `Já existe uma matrícula activa neste curso (${duplicate.courseName}) para o documento "${studentData.documentNumber}" (processo ${duplicate.code}).`
      );
    }
  };

  // Student CRUD (Scoped to Institution & Branch) + Decoupled Enrollments
  const findDuplicateStudents = (params: {
    documentNumber?: string;
    fullName?: string;
    birthDate?: string;
    institutionId?: string;
    excludeStudentId?: string;
  }): DuplicateStudentMatch[] => {
    const targetInstId = params.institutionId || activeInstitution.id;
    return findPotentialDuplicateStudents({
      institutionId: targetInstId,
      students: allStudents,
      documentNumber: params.documentNumber,
      fullName: params.fullName,
      birthDate: params.birthDate,
      excludeStudentId: params.excludeStudentId
    });
  };

  const buildInitialEnrollmentForStudent = (
    student: Student,
    options?: {
      academicYear?: string;
      period?: string;
      classLevel?: string;
      room?: string;
      status?: EnrollmentStatus;
      isRenewal?: boolean;
      previousEnrollmentId?: string;
      notes?: string;
    }
  ): StudentEnrollment => {
    const nowIso = new Date().toISOString();
    const enrollmentDate = student.enrollmentDate || nowIso.slice(0, 10);
    const academicYear = options?.academicYear?.trim() || deriveAcademicYearFromDate(enrollmentDate);
    return {
      id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: student.id,
      studentCode: student.code,
      ...(student.userId ? { userId: student.userId } : {}),
      institutionId: student.institutionId,
      ...(student.branchId ? { branchId: student.branchId } : {}),
      academicYear,
      period: options?.period?.trim() || 'Anual',
      courseId: student.courseId || undefined,
      courseName: student.courseName || undefined,
      ...(options?.classLevel ? { classLevel: options.classLevel } : {}),
      ...(options?.room ? { room: options.room } : {}),
      classGroupId: student.classGroupId || undefined,
      classGroupName: student.classGroupName || undefined,
      regime: student.regime || undefined,
      enrollmentDate,
      status: options?.status || mapStudentStatusToEnrollmentStatus(student.status, student.termination?.reason),
      isRenewal: Boolean(options?.isRenewal),
      ...(options?.previousEnrollmentId ? { previousEnrollmentId: options.previousEnrollmentId } : {}),
      notes: options?.notes || student.notes,
      createdAt: nowIso,
      updatedAt: nowIso
    };
  };

  const createStudentEnrollment = async (params: {
    studentId: string;
    academicYear: string;
    period?: string;
    courseId?: string;
    courseName?: string;
    classLevel?: string;
    room?: string;
    classGroupId?: string;
    classGroupName?: string;
    regime?: string;
    enrollmentDate?: string;
    status?: EnrollmentStatus;
    notes?: string;
    actorName?: string;
  }): Promise<StudentEnrollment> => {
    const targetStudent = allStudents.find(s => s.id === params.studentId);
    if (!targetStudent) {
      throw new Error('Cadastro permanente do aluno não encontrado.');
    }

    const validation = validateNewEnrollmentForStudent({
      student: targetStudent,
      existingEnrollments: allStudentEnrollments,
      academicYear: params.academicYear,
      period: params.period,
      courseId: params.courseId
    });

    if (!validation.allowed) {
      throw new Error(validation.reason || 'Já existe uma matrícula ativa ou pendente para este período.');
    }

    // Preserve legacy enrollment in Firestore before adding subsequent period enrollments
    const hasExplicitEnrollments = allStudentEnrollments.some(
      e => e.studentId === targetStudent.id && e.institutionId === targetStudent.institutionId
    );
    let legacyBaselineToSave: StudentEnrollment | null = null;
    if (!hasExplicitEnrollments) {
      const legacyDerived = buildLegacyDerivedEnrollment(targetStudent);
      legacyBaselineToSave = {
        ...legacyDerived,
        id: `enr-legacy-${targetStudent.id}`,
        legacyDerived: false
      };
    }

    const nowIso = new Date().toISOString();
    const enrollmentDate = params.enrollmentDate || nowIso.slice(0, 10);
    const chosenCourse = params.courseId
      ? allCourses.find(c => c.id === params.courseId && c.institutionId === targetStudent.institutionId)
      : undefined;
    const chosenClass = params.classGroupId
      ? allClasses.find(c => c.id === params.classGroupId && c.institutionId === targetStudent.institutionId)
      : undefined;

    const newEnrollment: StudentEnrollment = {
      id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: targetStudent.id,
      studentCode: targetStudent.code,
      ...(targetStudent.userId ? { userId: targetStudent.userId } : {}),
      institutionId: targetStudent.institutionId,
      ...(targetStudent.branchId ? { branchId: targetStudent.branchId } : {}),
      academicYear: params.academicYear.trim(),
      period: params.period?.trim() || 'Anual',
      courseId: params.courseId || targetStudent.courseId || undefined,
      courseName: params.courseName || chosenCourse?.name || targetStudent.courseName || undefined,
      ...(params.classLevel?.trim() ? { classLevel: params.classLevel.trim() } : {}),
      ...(params.room?.trim() || chosenClass?.room ? { room: (params.room || chosenClass?.room || '').trim() } : {}),
      classGroupId: params.classGroupId || undefined,
      classGroupName: params.classGroupName || chosenClass?.name || undefined,
      regime: params.regime || targetStudent.regime || undefined,
      enrollmentDate,
      status: params.status || 'Ativa',
      isRenewal: validation.isRenewal,
      ...(legacyBaselineToSave
        ? { previousEnrollmentId: legacyBaselineToSave.id }
        : validation.previousEnrollmentId
          ? { previousEnrollmentId: validation.previousEnrollmentId }
          : {}),
      ...(params.notes?.trim() ? { notes: params.notes.trim() } : {}),
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const existingForStudent = resolveEffectiveEnrollmentsForStudent(targetStudent, allStudentEnrollments);
    const combinedSorted = [
      ...(legacyBaselineToSave
        ? [legacyBaselineToSave]
        : existingForStudent),
      newEnrollment
    ].sort(compareEnrollmentsChronologically);
    const isLatestEnrollment =
      combinedSorted[combinedSorted.length - 1]?.id === newEnrollment.id;

    const actor = params.actorName || activeInstitution.representativeName || 'Secretaria Académica';
    const historyEvent: StudentHistoryEvent = {
      id: `he-enr-${Date.now()}`,
      date: enrollmentDate,
      title: newEnrollment.isRenewal
        ? `Renovação de Matrícula (${newEnrollment.academicYear})`
        : `Matrícula Registada (${newEnrollment.academicYear})`,
      category: 'matrícula',
      description: `${newEnrollment.isRenewal ? 'Nova matrícula reutilizando ficha permanente' : 'Matrícula inicial'} para ${newEnrollment.academicYear}${newEnrollment.classLevel ? ` • ${newEnrollment.classLevel}` : ''}${newEnrollment.courseName ? ` • ${newEnrollment.courseName}` : ''} — Estado: ${newEnrollment.status}.`,
      recordedBy: actor
    };

    const auditEntry: StudentAuditEntry = {
      id: `aud-enr-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ'),
      actorName: actor,
      actorRole: 'Secretaria / Direção',
      action: newEnrollment.isRenewal ? 'RENOVACAO_MATRICULA' : 'NOVA_MATRICULA',
      details: `Matrícula ${newEnrollment.id} criada para o período ${newEnrollment.academicYear} no cadastro ${targetStudent.code}.`
    };

    const updatedStudent: Student = {
      ...targetStudent,
      ...(isLatestEnrollment
        ? {
            courseId: newEnrollment.courseId || targetStudent.courseId,
            courseName: newEnrollment.courseName || targetStudent.courseName,
            classGroupId: newEnrollment.classGroupId ?? targetStudent.classGroupId,
            classGroupName: newEnrollment.classGroupName ?? targetStudent.classGroupName,
            regime: newEnrollment.regime || targetStudent.regime,
            enrollmentDate: newEnrollment.enrollmentDate,
            status: mapEnrollmentStatusToStudentStatus(newEnrollment.status),
            updatedAt: nowIso
          }
        : {}),
      historyEvents: [historyEvent, ...(targetStudent.historyEvents || [])],
      auditTrail: [auditEntry, ...(targetStudent.auditTrail || [])]
    };

    setAllStudentEnrollments(prev => {
      const additions = legacyBaselineToSave ? [legacyBaselineToSave, newEnrollment] : [newEnrollment];
      return [...additions, ...prev];
    });
    setAllStudents(prev => prev.map(s => (s.id === targetStudent.id ? updatedStudent : s)));

    try {
      if (legacyBaselineToSave) {
        await saveEnrollmentToFirestore(legacyBaselineToSave);
      }
      await saveEnrollmentToFirestore(newEnrollment);
      await saveStudentToFirestore(updatedStudent);

      addNotification({
        title: `${newEnrollment.isRenewal ? 'Matrícula Renovada' : 'Nova Matrícula'}: ${targetStudent.fullName}`,
        message: `Período ${newEnrollment.academicYear}${newEnrollment.classLevel ? ` • ${newEnrollment.classLevel}` : ''} (${newEnrollment.status}) ligado ao cadastro ${targetStudent.code}.`,
        type: 'registration'
      });
      soundManager.playSuccess();
      return newEnrollment;
    } catch (err) {
      setAllStudentEnrollments(prev =>
        prev.filter(
          e =>
            e.id !== newEnrollment.id &&
            (!legacyBaselineToSave || e.id !== legacyBaselineToSave.id)
        )
      );
      setAllStudents(prev => prev.map(s => (s.id === targetStudent.id ? targetStudent : s)));
      reportPersistenceFailure(`matrícula de "${targetStudent.fullName}"`, err);
      throw new Error(extractReadablePersistenceError(err));
    }
  };

  const updateStudentEnrollmentStatus = async (
    enrollmentId: string,
    newStatus: EnrollmentStatus,
    reason?: string,
    actorName?: string
  ): Promise<StudentEnrollment | null> => {
    const actor = actorName || activeInstitution.representativeName || 'Secretaria Académica';
    const nowIso = new Date().toISOString();

    let targetEnrollment = allStudentEnrollments.find(e => e.id === enrollmentId) || null;
    let targetStudent: Student | null = targetEnrollment
      ? allStudents.find(s => s.id === targetEnrollment!.studentId) || null
      : null;

    let materializedLegacyId = enrollmentId;
    if (!targetEnrollment && enrollmentId.startsWith('legacy-enr-')) {
      const legacyStudentId = enrollmentId.slice('legacy-enr-'.length);
      targetStudent = allStudents.find(s => s.id === legacyStudentId) || null;
      if (targetStudent) {
        const baseline = buildLegacyDerivedEnrollment(targetStudent);
        materializedLegacyId = `enr-legacy-${targetStudent.id}`;
        targetEnrollment = {
          ...baseline,
          id: materializedLegacyId,
          legacyDerived: false
        };
      }
    }

    if (!targetEnrollment || !targetStudent) return null;

    const previousEnrollment = targetEnrollment;
    const updatedEnrollment: StudentEnrollment = {
      ...targetEnrollment,
      status: newStatus,
      statusReason: reason?.trim() || targetEnrollment.statusReason,
      statusUpdatedAt: nowIso,
      statusUpdatedBy: actor,
      updatedAt: nowIso,
      legacyDerived: false
    };

    const effectiveAfterUpdate = resolveEffectiveEnrollmentsForStudent(
      targetStudent,
      [
        ...allStudentEnrollments.filter(
          e => e.id !== previousEnrollment.id && e.id !== enrollmentId
        ),
        updatedEnrollment
      ]
    );
    const isLatestEnrollment =
      effectiveAfterUpdate[effectiveAfterUpdate.length - 1]?.id === updatedEnrollment.id;

    const historyEvent: StudentHistoryEvent = {
      id: `he-enr-st-${Date.now()}`,
      date: nowIso.slice(0, 10),
      title: `Matrícula ${updatedEnrollment.academicYear}: ${newStatus}`,
      category: newStatus === 'Concluída' ? 'certificação' : 'matrícula',
      description: `Estado da matrícula (${updatedEnrollment.academicYear}${updatedEnrollment.classLevel ? ` • ${updatedEnrollment.classLevel}` : ''}) alterado para "${newStatus}" por ${actor}.${reason ? ` Motivo: ${reason}` : ''} Histórico integral preservado.`,
      recordedBy: actor
    };

    const auditEntry: StudentAuditEntry = {
      id: `aud-enr-st-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ'),
      actorName: actor,
      actorRole: 'Secretaria / Direção',
      action: 'ATUALIZACAO_ESTADO_MATRICULA',
      details: `Matrícula ${updatedEnrollment.id} (${updatedEnrollment.academicYear}) marcada como ${newStatus}.`
    };

    const updatedStudent: Student = {
      ...targetStudent,
      ...(isLatestEnrollment
        ? {
            status: mapEnrollmentStatusToStudentStatus(newStatus),
            updatedAt: nowIso
          }
        : {}),
      historyEvents: [historyEvent, ...(targetStudent.historyEvents || [])],
      auditTrail: [auditEntry, ...(targetStudent.auditTrail || [])]
    };

    const previousEnrollmentsSnapshot = allStudentEnrollments;
    const previousStudentSnapshot = targetStudent;

    setAllStudentEnrollments(prev => {
      const exists = prev.some(e => e.id === updatedEnrollment.id);
      if (exists) {
        return prev.map(e => (e.id === updatedEnrollment.id ? updatedEnrollment : e));
      }
      return [updatedEnrollment, ...prev];
    });
    setAllStudents(prev => prev.map(s => (s.id === targetStudent!.id ? updatedStudent : s)));

    try {
      await saveEnrollmentToFirestore(updatedEnrollment);
      await saveStudentToFirestore(updatedStudent);
      addNotification({
        title: `Matrícula ${updatedEnrollment.academicYear} → ${newStatus}`,
        message: `${targetStudent.fullName}: estado da matrícula atualizado sem apagar histórico.`,
        type: 'system'
      });
      soundManager.playClick();
      return updatedEnrollment;
    } catch (err) {
      setAllStudentEnrollments(previousEnrollmentsSnapshot);
      setAllStudents(prev =>
        prev.map(s => (s.id === previousStudentSnapshot.id ? previousStudentSnapshot : s))
      );
      reportPersistenceFailure(`estado da matrícula de "${targetStudent.fullName}"`, err);
      return null;
    }
  };

  const addStudentAsync = async (
    studentData: Omit<Student, 'id' | 'code'> & {
      academicYear?: string;
      enrollmentPeriod?: string;
      classLevel?: string;
      room?: string;
      enrollmentStatus?: EnrollmentStatus;
      allowDuplicateConfirmed?: boolean;
    }
  ): Promise<Student> => {
    if (!studentData.fullName || studentData.fullName.trim().length < 2) {
      throw new Error('O nome completo do formando deve ter pelo menos 2 caracteres.');
    }
    const {
      academicYear,
      enrollmentPeriod,
      classLevel,
      room,
      enrollmentStatus,
      allowDuplicateConfirmed,
      ...pureStudentPayload
    } = studentData;

    if (!allowDuplicateConfirmed) {
      assertNoDuplicateStudentEnrollment(pureStudentPayload);
    }

    const newStudent = buildStudentEntity(pureStudentPayload);
    const targetInst = allInstitutions.find(i => i.id === newStudent.institutionId) || activeInstitution;
    const chosenClass = newStudent.classGroupId
      ? allClasses.find(c => c.id === newStudent.classGroupId && c.institutionId === newStudent.institutionId)
      : undefined;
    const initialEnrollment = buildInitialEnrollmentForStudent(newStudent, {
      academicYear,
      period: enrollmentPeriod,
      classLevel,
      room: room || chosenClass?.room,
      status: enrollmentStatus
    });

    setAllStudents(prev => (prev.some(s => s.id === newStudent.id) ? prev : [newStudent, ...prev]));
    setAllStudentEnrollments(prev =>
      prev.some(e => e.id === initialEnrollment.id) ? prev : [initialEnrollment, ...prev]
    );

    try {
      await saveStudentToFirestore(newStudent);
      await saveEnrollmentToFirestore(initialEnrollment);
      addNotification({
        title: `Novo Aluno Matriculado: ${newStudent.fullName}`,
        message: `Processo ${newStudent.code} (${initialEnrollment.academicYear}) registrado sob a instituição ${targetInst.name}.`,
        type: 'registration',
        metadata: { code: newStudent.code, name: newStudent.fullName }
      });
      soundManager.playNotification();
      return newStudent;
    } catch (err) {
      setAllStudents(prev => prev.filter(s => s.id !== newStudent.id));
      setAllStudentEnrollments(prev => prev.filter(e => e.id !== initialEnrollment.id));
      reportPersistenceFailure(`matrícula do aluno "${newStudent.fullName}"`, err);
      throw new Error(extractReadablePersistenceError(err));
    }
  };

  const addStudent = (studentData: Omit<Student, 'id' | 'code'>): Student => {
    const newStudent = buildStudentEntity(studentData);
    const targetInst = allInstitutions.find(i => i.id === newStudent.institutionId) || activeInstitution;
    const initialEnrollment = buildInitialEnrollmentForStudent(newStudent);

    setAllStudents(prev => [newStudent, ...prev]);
    setAllStudentEnrollments(prev => [initialEnrollment, ...prev]);

    Promise.all([
      saveStudentToFirestore(newStudent),
      saveEnrollmentToFirestore(initialEnrollment)
    ])
      .then(() => {
        addNotification({
          title: `Novo Aluno Matriculado: ${newStudent.fullName}`,
          message: `Processo ${newStudent.code} registrado sob a instituição ${targetInst.name}.`,
          type: 'registration',
          metadata: { code: newStudent.code, name: newStudent.fullName }
        });
        soundManager.playNotification();
      })
      .catch(err => {
        setAllStudents(prev => prev.filter(s => s.id !== newStudent.id));
        setAllStudentEnrollments(prev => prev.filter(e => e.id !== initialEnrollment.id));
        reportPersistenceFailure(`matrícula do aluno "${newStudent.fullName}"`, err);
      });

    return newStudent;
  };

  // Online Registration & Candidates Workflow
  const updateOnlineRegistrationConfig = async (
    configUpdates: Partial<OnlineRegistrationConfig>
  ): Promise<PublicInstitutionSyncResult> => {
    const baseInst = activeInstitution;
    if (!baseInst?.id) {
      const msg = 'Nenhuma instituição activa seleccionada.';
      reportPersistenceFailure('configuração de inscrições no Firestore', msg);
      return { status: 'error', error: msg };
    }

    const currentCfg = baseInst.onlineRegistrationConfig || createEmptyOnlineRegistrationConfig(baseInst);
    const updatedConfig: OnlineRegistrationConfig = {
      ...currentCfg,
      ...configUpdates,
      institutionId: baseInst.id
    };

    const updatedInst: Institution = {
      ...baseInst,
      onlineRegistrationConfig: updatedConfig,
      ...(configUpdates.contactPhone !== undefined ? { phone: configUpdates.contactPhone } : {}),
      ...(configUpdates.contactWhatsapp !== undefined ? { whatsapp: configUpdates.contactWhatsapp } : {}),
      ...(configUpdates.contactEmail !== undefined ? { email: configUpdates.contactEmail } : {})
    };

    setAllInstitutions(prev =>
      prev.map(inst => (inst.id === baseInst.id ? updatedInst : inst))
    );

    return await persistInstitutionAndPublicState(
      updatedInst,
      'configuração de inscrições no Firestore',
      'portal público de inscrições',
      {
        title: 'Configuração de Inscrições Atualizada',
        message: 'Parâmetros da página pública de inscrições salvos e sincronizados com sucesso.',
        type: 'system'
      },
      () => {
        setAllInstitutions(prev =>
          prev.map(inst => (inst.id === baseInst.id ? baseInst : inst))
        );
      }
    );
  };

  const incrementCourseFilledVacancy = async (
    courseId: string,
    institutionId?: string
  ): Promise<boolean> => {
    const targetInstId = institutionId || activeInstitution.id;
    if (!courseId || !targetInstId) return false;

    const targetInst = allInstitutions.find(i => i.id === targetInstId) || activeInstitution;
    const existingCourse = allCourses.find(
      c => c.id === courseId && c.institutionId === targetInstId
    );
    const existingPortalCfg = targetInst?.onlineRegistrationConfig?.coursesConfig?.find(
      c => c.courseId === courseId
    );

    const vacancySource = existingCourse || existingPortalCfg;
    if (vacancySource && isCourseSoldOut(vacancySource)) {
      reportPersistenceFailure(
        'vaga do curso',
        `As vagas para "${(existingCourse?.name || existingPortalCfg?.courseName || courseId)}" encontram-se esgotadas.`
      );
      return false;
    }

    const currentFilled = Math.max(
      typeof existingCourse?.filledVacancies === 'number' ? existingCourse.filledVacancies : 0,
      typeof existingPortalCfg?.filledVacancies === 'number' ? existingPortalCfg.filledVacancies : 0
    );
    const nextFilled = currentFilled + 1;

    try {
      const callable = httpsCallable<{ institutionId: string; courseId: string }, { ok: boolean; filledVacancies?: number }>(
        functions,
        'confirmEnrollmentVacancyCallable'
      );
      const res = await callable({ institutionId: targetInstId, courseId });
      if (res.data?.ok) {
        const finalFilled = typeof res.data.filledVacancies === 'number' ? res.data.filledVacancies : nextFilled;
        setAllCourses(prev =>
          prev.map(c => (c.id === courseId && c.institutionId === targetInstId ? { ...c, filledVacancies: finalFilled } : c))
        );
        setAllInstitutions(prev =>
          prev.map(inst => {
            if (inst.id !== targetInstId || !inst.onlineRegistrationConfig?.coursesConfig) return inst;
            return {
              ...inst,
              onlineRegistrationConfig: {
                ...inst.onlineRegistrationConfig,
                coursesConfig: inst.onlineRegistrationConfig.coursesConfig.map(c =>
                  c.courseId === courseId ? { ...c, filledVacancies: finalFilled } : c
                )
              }
            };
          })
        );
        return true;
      }
    } catch (fnErr: any) {
      const code = String(fnErr?.code || '');
      if (code.includes('failed-precondition') || code.includes('permission-denied')) {
        reportPersistenceFailure('vaga do curso', fnErr?.message || fnErr);
        return false;
      }
      // Fallback directo ao Firestore quando a Cloud Function não está publicada localmente
    }

    if (existingCourse) {
      try {
        await incrementCourseFilledVacancyInFirestore(courseId, nextFilled);
        setAllCourses(prev =>
          prev.map(c => (c.id === courseId && c.institutionId === targetInstId ? { ...c, filledVacancies: nextFilled } : c))
        );
      } catch (err) {
        reportPersistenceFailure(`vagas do curso "${existingCourse.name}"`, err);
        return false;
      }
    }

    if (targetInst?.onlineRegistrationConfig?.coursesConfig?.some(c => c.courseId === courseId)) {
      const updatedInst: Institution = {
        ...targetInst,
        onlineRegistrationConfig: {
          ...targetInst.onlineRegistrationConfig,
          coursesConfig: targetInst.onlineRegistrationConfig.coursesConfig.map(c =>
            c.courseId === courseId ? { ...c, filledVacancies: nextFilled } : c
          )
        }
      };
      setAllInstitutions(prev => prev.map(inst => (inst.id === targetInstId ? updatedInst : inst)));

      const canonical = toCanonicalRole(activeRole);
      const canWriteInstitutionDoc =
        canonical === 'SUPER_ADMIN' ||
        canonical === 'ADMIN_INSTITUICAO' ||
        canonical === 'DIRETOR' ||
        canonical === 'CEO' ||
        canonical === 'SECRETARIA';
      if (canWriteInstitutionDoc) {
        await persistInstitutionAndPublicState(
          updatedInst,
          'vagas do curso na instituição',
          'vagas do curso no portal público'
        );
      }
    }

    return true;
  };

  const buildApplicationEntity = (
    newApp: Omit<RegistrationApplication, 'id' | 'code' | 'createdAt'> &
      Partial<Pick<RegistrationApplication, 'id' | 'code' | 'createdAt'>> & {
        skipFirestoreSync?: boolean;
      }
  ): { application: RegistrationApplication; skipFirestoreSync: boolean } => {
    const targetInst = allInstitutions.find(i => i.id === newApp.institutionId) || activeInstitution;
    const randomSeq = Math.floor(1000 + Math.random() * 9000);
    const prefix = targetInst?.prefixes?.candidatePrefix || `${targetInst?.code || 'SIGAR'}-CAND`;
    const code = newApp.code || `${prefix}-2026-${randomSeq}`;
    const targetBranch = newApp.branchId || (targetInst?.branches?.[0]?.id || 'branch-main');
    const createdAt = newApp.createdAt || new Date().toLocaleString('pt-MZ');
    const { skipFirestoreSync, ...appPayload } = newApp;

    const application: RegistrationApplication = {
      ...appPayload,
      id: newApp.id || `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      institutionId: newApp.institutionId || targetInst?.id || '',
      branchId: targetBranch,
      createdAt,
      updatedAt: createdAt,
      status: newApp.status || 'submetida',
      confirmationSent: newApp.confirmationSent || {
        email: false,
        sms: false,
        whatsapp: false,
        sentAt: '',
        recipientPhone: newApp.phone,
        recipientEmail: newApp.email
      }
    };
    return { application, skipFirestoreSync: Boolean(skipFirestoreSync) };
  };

  const assertNoDuplicateApplication = (app: RegistrationApplication) => {
    const normDoc = normalizeIdentityToken(app.documentNumber);
    if (normDoc.length < 4 || !app.courseId) return;

    const duplicate = allApplications.find(
      existing =>
        existing.id !== app.id &&
        existing.institutionId === app.institutionId &&
        existing.courseId === app.courseId &&
        existing.status !== 'Rejeitada' &&
        normalizeIdentityToken(existing.documentNumber) === normDoc
    );
    if (duplicate) {
      throw new Error(
        `Já existe uma inscrição activa (#${duplicate.code}) para este curso com o mesmo número de documento.`
      );
    }
  };

  const addApplicationAsync = async (
    newApp: Omit<RegistrationApplication, 'id' | 'code' | 'createdAt'> &
      Partial<Pick<RegistrationApplication, 'id' | 'code' | 'createdAt'>> & {
        skipFirestoreSync?: boolean;
      }
  ): Promise<RegistrationApplication> => {
    if (!newApp.fullName || newApp.fullName.trim().length < 2) {
      throw new Error('O nome completo do candidato deve ter pelo menos 2 caracteres.');
    }

    const { application, skipFirestoreSync } = buildApplicationEntity(newApp);
    if (!skipFirestoreSync) {
      assertNoDuplicateApplication(application);
    }

    setAllApplications(prev => (prev.some(a => a.id === application.id) ? prev : [application, ...prev]));

    if (!skipFirestoreSync) {
      try {
        await createApplicationInFirestore(application);
        addNotification({
          title: `Nova Inscrição: ${application.fullName}`,
          message: `Candidato #${application.code} registado para ${application.courseName}.`,
          type: 'registration',
          metadata: { code: application.code, name: application.fullName, phone: application.phone }
        });
        soundManager.playSuccess();
      } catch (err) {
        setAllApplications(prev => prev.filter(a => a.id !== application.id));
        reportPersistenceFailure(`candidatura "${application.fullName}"`, err);
        throw new Error(extractReadablePersistenceError(err));
      }
    } else {
      addNotification({
        title: `Nova Inscrição Online: ${application.fullName}`,
        message: `Candidato #${application.code} submeteu inscrição para ${application.courseName}.`,
        type: 'registration',
        metadata: { code: application.code, name: application.fullName, phone: application.phone }
      });
      soundManager.playSuccess();
    }

    return application;
  };

  const addApplication = (
    newApp: Omit<RegistrationApplication, 'id' | 'code' | 'createdAt'> &
      Partial<Pick<RegistrationApplication, 'id' | 'code' | 'createdAt'>> & {
        skipFirestoreSync?: boolean;
      }
  ): RegistrationApplication => {
    const { application, skipFirestoreSync } = buildApplicationEntity(newApp);

    setAllApplications(prev => (prev.some(a => a.id === application.id) ? prev : [application, ...prev]));

    if (!skipFirestoreSync) {
      void (async () => {
        try {
          assertNoDuplicateApplication(application);
          await createApplicationInFirestore(application);
          addNotification({
            title: `Nova Inscrição: ${application.fullName}`,
            message: `Candidato #${application.code} registado para ${application.courseName}.`,
            type: 'registration',
            metadata: { code: application.code, name: application.fullName, phone: application.phone }
          });
          soundManager.playSuccess();
        } catch (err) {
          setAllApplications(prev => prev.filter(a => a.id !== application.id));
          reportPersistenceFailure(`candidatura "${application.fullName}"`, err);
        }
      })();
    } else {
      addNotification({
        title: `Nova Inscrição Online: ${application.fullName}`,
        message: `Candidato #${application.code} submeteu inscrição para ${application.courseName}.`,
        type: 'registration',
        metadata: { code: application.code, name: application.fullName, phone: application.phone }
      });
      soundManager.playSuccess();
    }

    return application;
  };

  const updateApplication = async (id: string, updates: Partial<RegistrationApplication>): Promise<boolean> => {
    const existing = allApplications.find(app => app.id === id);
    if (!existing) {
      reportPersistenceFailure('actualização da candidatura', `Candidatura "${id}" não encontrada.`);
      return false;
    }

    const updatedApp: RegistrationApplication = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    setAllApplications(prev => prev.map(app => (app.id === id ? updatedApp : app)));

    try {
      await saveApplicationToFirestore(updatedApp);
      await syncApplicationStatusToSubcollections(updatedApp);
      return true;
    } catch (err) {
      setAllApplications(prev => prev.map(app => (app.id === id ? existing : app)));
      reportPersistenceFailure(`actualização da candidatura "${existing.fullName}"`, err);
      return false;
    }
  };

  const approveApplication = async (
    id: string,
    notes: string,
    actorName = 'Secretaria Acadêmica'
  ): Promise<boolean> => {
    const existing = allApplications.find(app => app.id === id);
    if (!existing) {
      reportPersistenceFailure('aprovação da candidatura', `Candidatura "${id}" não encontrada.`);
      return false;
    }

    const timestamp = new Date().toLocaleString('pt-MZ');
    const approvedCandidate: RegistrationApplication = {
      ...existing,
      status: 'Aprovada',
      analysisNotes: notes,
      analyzedBy: actorName,
      analyzedAt: timestamp,
      updatedAt: new Date().toISOString()
    };

    setAllApplications(prev => prev.map(app => (app.id === id ? approvedCandidate : app)));

    try {
      await saveApplicationToFirestore(approvedCandidate);
      await syncApplicationStatusToSubcollections(approvedCandidate);
      addNotification({
        title: `Candidatura Aprovada: ${approvedCandidate.fullName}`,
        message: `Inscrição ${approvedCandidate.code} deferida pela secretaria. Candidato liberado para matrícula.`,
        type: 'system'
      });
      soundManager.playSuccess();
      return true;
    } catch (err) {
      setAllApplications(prev => prev.map(app => (app.id === id ? existing : app)));
      reportPersistenceFailure(`aprovação da candidatura "${existing.fullName}"`, err);
      return false;
    }
  };

  const rejectApplication = async (
    id: string,
    rejectionReason: string,
    notes = '',
    actorName = 'Secretaria Acadêmica'
  ): Promise<boolean> => {
    const existing = allApplications.find(app => app.id === id);
    if (!existing) {
      reportPersistenceFailure('rejeição da candidatura', `Candidatura "${id}" não encontrada.`);
      return false;
    }

    const timestamp = new Date().toLocaleString('pt-MZ');
    const rejectedCandidate: RegistrationApplication = {
      ...existing,
      status: 'Rejeitada',
      rejectionReason,
      analysisNotes: notes,
      analyzedBy: actorName,
      analyzedAt: timestamp,
      updatedAt: new Date().toISOString()
    };

    setAllApplications(prev => prev.map(app => (app.id === id ? rejectedCandidate : app)));

    try {
      await saveApplicationToFirestore(rejectedCandidate);
      await syncApplicationStatusToSubcollections(rejectedCandidate);
      addNotification({
        title: `Candidatura Indeferida: ${rejectedCandidate.fullName}`,
        message: `Motivo registrado: ${rejectionReason}`,
        type: 'system'
      });
      soundManager.playClick();
      return true;
    } catch (err) {
      setAllApplications(prev => prev.map(app => (app.id === id ? existing : app)));
      reportPersistenceFailure(`indeferimento da candidatura "${existing.fullName}"`, err);
      return false;
    }
  };

  const convertCandidateToStudent = async (
    candidateId: string,
    classId: string,
    initialStatus: StudentStatus = 'Matriculado',
    targetRegime?: string
  ): Promise<Student | null> => {
    const candidate = allApplications.find(a => a.id === candidateId);
    if (!candidate) return null;

    const targetInstId = candidate.institutionId || activeInstitution.id;
    const targetInst = allInstitutions.find(i => i.id === targetInstId) || activeInstitution;
    const targetClass = classes.find(c => c.id === classId);

    const existingStudent = allStudents.find(s =>
      s.institutionId === targetInstId &&
      (
        (s.documentNumber && candidate.documentNumber && s.documentNumber.trim().toLowerCase() === candidate.documentNumber.trim().toLowerCase()) ||
        (s.email && candidate.email && s.email.trim().toLowerCase() === candidate.email.trim().toLowerCase())
      )
    );

    if (existingStudent) {
      const targetAcademicYear =
        String((candidate as any).academicYear || targetInst?.onlineRegistrationConfig?.academicYear || '').match(/\d{4}/)?.[0] ||
        String(new Date().getFullYear());
      const canEnrollInPeriod = validateNewEnrollmentForStudent({
        student: existingStudent,
        existingEnrollments: allStudentEnrollments,
        academicYear: targetAcademicYear,
        courseId: candidate.courseId
      });

      let reusedWithNewEnrollment = existingStudent;
      if (canEnrollInPeriod.allowed && candidate.courseId) {
        try {
          await createStudentEnrollment({
            studentId: existingStudent.id,
            academicYear: targetAcademicYear,
            courseId: candidate.courseId,
            courseName: candidate.courseName,
            room: targetClass?.room,
            classGroupId: classId,
            classGroupName: targetClass?.name || 'Turma Designada',
            regime: targetRegime || candidate.regime || existingStudent.regime,
            status: mapStudentStatusToEnrollmentStatus(initialStatus),
            notes: `Matrícula originada da candidatura online ${candidate.code}.`
          });
          reusedWithNewEnrollment = allStudents.find(s => s.id === existingStudent.id) || existingStudent;
        } catch (enrErr) {
          console.warn('Enrollment creation on candidate reuse note:', enrErr);
        }
      }

      const updatedExistingApp: RegistrationApplication = {
        ...candidate,
        status: 'Matriculado',
        convertedStudentId: existingStudent.id,
        convertedStudentCode: existingStudent.code,
        convertedAt: new Date().toLocaleString('pt-MZ'),
        convertedClassId: classId || existingStudent.classGroupId,
        convertedClassName: targetClass?.name || existingStudent.classGroupName || 'Turma Designada',
        updatedAt: new Date().toISOString()
      };

      setAllApplications(prev => prev.map(app => (app.id === candidateId ? updatedExistingApp : app)));

      try {
        await saveApplicationToFirestore(updatedExistingApp);
        await syncApplicationStatusToSubcollections(updatedExistingApp);
        addNotification({
          title: 'Candidato Associado ao Cadastro Permanente',
          message: `${candidate.fullName} já possui cadastro permanente (${existingStudent.code}). Nova matrícula registada sem duplicar o aluno.`,
          type: 'system'
        });
        return reusedWithNewEnrollment;
      } catch (err) {
        setAllApplications(prev => prev.map(app => (app.id === candidateId ? candidate : app)));
        reportPersistenceFailure(`associação do candidato "${candidate.fullName}"`, err);
        return null;
      }
    }

    // Verificar disponibilidade de vaga no curso antes de efectivar matrícula
    const targetCourse = allCourses.find(c => c.id === candidate.courseId && c.institutionId === targetInstId);
    const targetPortalCourse = targetInst?.onlineRegistrationConfig?.coursesConfig?.find(
      c => c.courseId === candidate.courseId
    );
    const vacancyModel = targetCourse || targetPortalCourse;
    if (vacancyModel && isCourseSoldOut(vacancyModel)) {
      reportPersistenceFailure(
        'conversão em matrícula',
        `Não é possível matricular "${candidate.fullName}": as vagas do curso "${candidate.courseName}" estão esgotadas.`
      );
      return null;
    }

    const attachedDocs: StudentAttachedDocument[] = (candidate.documents || []).map((d, idx) => ({
      id: `doc-std-${Date.now()}-${idx}`,
      name: d.name,
      type: (d.type as any) || 'Outro',
      url: d.url || '#',
      size: d.fileSize || '1.0 MB',
      uploadDate: d.uploadedAt || new Date().toISOString().split('T')[0],
      status: d.verified ? 'Verificado' : 'Pendente'
    }));

    const randomSeq = Math.floor(1000 + Math.random() * 9000);
    const prefix = targetInst.prefixes?.studentPrefix || `${targetInst.code || 'SIGAR'}-AL`;
    const studentCode = `${prefix}-2026-${randomSeq}`;
    const targetBranch = candidate.branchId || (activeBranchId !== 'todas' ? activeBranchId : (targetInst.branches?.[0]?.id || 'branch-default'));

    const createdStudent: Student = {
      id: `std-${Date.now()}`,
      code: studentCode,
      institutionId: targetInstId,
      branchId: targetBranch,
      fullName: candidate.fullName,
      documentType: candidate.documentType,
      documentNumber: candidate.documentNumber,
      birthDate: candidate.birthDate,
      gender: candidate.gender,
      phone: candidate.phone,
      email: candidate.email,
      province: candidate.province,
      city: candidate.city,
      address: candidate.address || 'Residência não especificada',
      guardianName: candidate.guardianName,
      guardianPhone: candidate.guardianPhone,
      emergencyContact: candidate.guardianPhone || candidate.phone,
      attendancePercentage: 100,
      averageGrade: 0,
      photoUrl: candidate.photoUrl || '',
      courseId: candidate.courseId,
      courseName: candidate.courseName,
      classGroupId: classId,
      classGroupName: targetClass?.name || 'Turma Designada',
      regime: (targetRegime || candidate.regime || 'Pós-Laboral') as any,
      status: initialStatus,
      enrollmentDate: new Date().toISOString().split('T')[0],
      paymentStatus: candidate.paymentStatus === 'Pago' ? 'Pago' : 'Pendente',
      balanceOwing: candidate.paymentStatus === 'Pago' ? 0 : (candidate.paymentAmount || 1500),
      assessments: [],
      attachedDocuments: attachedDocs,
      auditTrail: [
        {
          id: `aud-${Date.now()}`,
          timestamp: new Date().toLocaleString('pt-MZ'),
          action: 'Efetivação de Matrícula Online',
          actorName: 'Secretaria Acadêmica',
          actorRole: 'secretaria',
          details: `Convertido com sucesso a partir da candidatura digital código ${candidate.code}.`
        }
      ],
      historyEvents: [
        {
          id: `he-conv-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          title: 'Matrícula Oficial Concluída',
          category: 'matrícula',
          description: `Aluno admitido e matriculado na ${targetClass?.name || classId} a partir do processo de inscrição online ${candidate.code}.`,
          recordedBy: 'Secretaria Geral'
        }
      ],
      receipts: candidate.paymentStatus === 'Pago' ? [
        {
          id: `rec-cand-${Date.now()}`,
          receiptNumber: candidate.paymentReference || `REC-${Date.now()}`,
          amount: candidate.paymentAmount || 1500,
          date: new Date().toISOString().split('T')[0],
          description: `Taxa de Inscrição & Candidatura Online (${candidate.courseName})`,
          paymentMethod: (candidate.paymentMethod as any) || 'M-Pesa',
          status: 'Emitido',
          qrVerificationCode: `SIVERC-REC-CAND-${Date.now()}`
        }
      ] : []
    };

    const initialCandidateEnrollment = buildInitialEnrollmentForStudent(createdStudent, {
      academicYear:
        String((candidate as any).academicYear || targetInst?.onlineRegistrationConfig?.academicYear || '').match(/\d{4}/)?.[0] ||
        deriveAcademicYearFromDate(createdStudent.enrollmentDate),
      room: targetClass?.room,
      status: mapStudentStatusToEnrollmentStatus(initialStatus),
      notes: `Matrícula inicial gerada a partir da candidatura ${candidate.code}.`
    });

    const updatedApp: RegistrationApplication = {
      ...candidate,
      status: 'Matriculado',
      convertedStudentId: createdStudent.id,
      convertedStudentCode: createdStudent.code,
      convertedAt: new Date().toLocaleString('pt-MZ'),
      convertedClassId: classId,
      convertedClassName: targetClass?.name || 'Turma Designada',
      updatedAt: new Date().toISOString()
    };

    setAllStudents(prev => [createdStudent, ...prev]);
    setAllStudentEnrollments(prev => [initialCandidateEnrollment, ...prev]);
    setAllApplications(prev => prev.map(app => (app.id === candidateId ? updatedApp : app)));

    try {
      if (candidate.courseId) {
        const vacancyConfirmed = await incrementCourseFilledVacancy(candidate.courseId, targetInstId);
        if (!vacancyConfirmed) {
          setAllStudents(prev => prev.filter(s => s.id !== createdStudent.id));
          setAllStudentEnrollments(prev => prev.filter(e => e.id !== initialCandidateEnrollment.id));
          setAllApplications(prev => prev.map(app => (app.id === candidateId ? candidate : app)));
          return null;
        }
      }
      await saveStudentToFirestore(createdStudent);
      await saveEnrollmentToFirestore(initialCandidateEnrollment);
      await saveApplicationToFirestore(updatedApp);
      await syncApplicationStatusToSubcollections(updatedApp);

      addNotification({
        title: `Candidato Convertido em Aluno com Sucesso!`,
        message: `${candidate.fullName} matriculado(a) com código oficial ${createdStudent.code}.`,
        type: 'registration',
        metadata: { code: createdStudent.code, name: createdStudent.fullName }
      });

      soundManager.playSuccess();
      return createdStudent;
    } catch (err) {
      setAllStudents(prev => prev.filter(s => s.id !== createdStudent.id));
      setAllStudentEnrollments(prev => prev.filter(e => e.id !== initialCandidateEnrollment.id));
      setAllApplications(prev => prev.map(app => (app.id === candidateId ? candidate : app)));
      reportPersistenceFailure(`matrícula de "${candidate.fullName}"`, err);
      return null;
    }
  };

  const deleteApplication = async (id: string): Promise<boolean> => {
    const existingIndex = allApplications.findIndex(app => app.id === id);
    const existing = existingIndex >= 0 ? allApplications[existingIndex] : undefined;
    if (!existing) {
      reportPersistenceFailure('remoção da candidatura', `Candidatura "${id}" não encontrada.`);
      return false;
    }

    setAllApplications(prev => prev.filter(app => app.id !== id));

    try {
      await deleteApplicationFromFirestore(id);
      addNotification({
        title: 'Candidatura Removida',
        message: 'O processo de inscrição do candidato foi removido com sucesso.',
        type: 'system'
      });
      soundManager.playClick();
      return true;
    } catch (err) {
      setAllApplications(prev => {
        if (prev.some(a => a.id === id)) return prev;
        const restored = [...prev];
        const insertAt = Math.min(Math.max(existingIndex, 0), restored.length);
        restored.splice(insertAt, 0, existing);
        return restored;
      });
      reportPersistenceFailure(`remoção da candidatura "${existing.fullName}"`, err);
      return false;
    }
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    const previousStudent = allStudents.find(s => s.id === id) || null;
    if (!previousStudent) return;
    const updatedStudent: Student = { ...previousStudent, ...updates };
    setAllStudents(prev => prev.map(s => (s.id === id ? updatedStudent : s)));
    saveStudentToFirestore(updatedStudent).catch(err => {
      setAllStudents(prev => prev.map(s => (s.id === id ? previousStudent : s)));
      reportPersistenceFailure(`actualização do aluno "${previousStudent.fullName}"`, err);
    });
  };

  const deleteStudent = (id: string) => {
    setAllStudents(prev => prev.filter(s => s.id !== id));
  };

  const terminateStudent = (studentId: string, terminationData: StudentTermination) => {
    const completeTermination: StudentTermination = {
      ...terminationData,
      historyPreserved: true,
      paymentsPreserved: true,
      gradesPreserved: true,
      attendancePreserved: true,
      documentsPreserved: true
    };

    const historyEvent: StudentHistoryEvent = {
      id: `he-term-${Date.now()}`,
      date: terminationData.date || new Date().toISOString().split('T')[0],
      title: `Baixa no Processo Escolar (${terminationData.reason})`,
      category: 'baixa',
      description: `Baixa administrativa homologada por ${terminationData.authorizedBy}. Motivo registrado: "${terminationData.reason}". Parecer: ${terminationData.notes || 'Sem notas adicionais'}. Situação acadêmica: ${terminationData.academicSituation}. Situação financeira: ${terminationData.financialSituation}. Todos os registros históricos, notas, frequência, documentos e pagamentos 100% preservados.`,
      recordedBy: terminationData.authorizedBy
    };

    const auditEntry: StudentAuditEntry = {
      id: `aud-term-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ'),
      actorName: terminationData.authorizedBy,
      actorRole: terminationData.authorizedRole || 'Diretoria / Gestão',
      action: 'HOMOLOGACAO_BAIXA_ALUNO',
      details: `Homologação de baixa sob o motivo "${terminationData.reason}". O aluno NÃO foi apagado do sistema; histórico, notas, propinas e documentos integralmente mantidos.`,
      ipAddress: '197.249.10.1'
    };

    let targetStudent: Student | null = null;

    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        targetStudent = {
          ...s,
          status: 'Baixado',
          termination: completeTermination,
          // Preservar estritamente histórico, notas, pagamentos, frequência, documentos
          historyEvents: [historyEvent, ...(s.historyEvents || [])],
          auditTrail: [auditEntry, ...(s.auditTrail || [])],
          attachedDocuments: s.attachedDocuments || [],
          receipts: s.receipts || [],
          assessments: s.assessments || [],
          attendancePercentage: s.attendancePercentage,
          averageGrade: s.averageGrade,
          paymentStatus: s.paymentStatus,
          balanceOwing: s.balanceOwing
        };
        return targetStudent;
      }
      return s;
    }));

    if (targetStudent) {
      saveStudentToFirestore(targetStudent).catch(err => console.warn('Firestore sync terminate:', err));
    }

    addNotification({
      title: `Baixa Homologada: ${targetStudent?.fullName || studentId}`,
      message: `Desligamento por "${terminationData.reason}". O cadastro NÃO foi excluído; histórico, notas e pagamentos preservados no SIGAR.`,
      type: 'system'
    });

    soundManager.playNotification();
  };

  const reactivateStudent = (studentId: string, newStatus: StudentStatus = 'Ativo', reactivationReason: string, responsibleUser: string) => {
    const historyEvent: StudentHistoryEvent = {
      id: `he-react-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      title: `Reativação de Processo Escolar (${newStatus})`,
      category: 'matrícula',
      description: `Processo reativado por ${responsibleUser}. Novo estado: ${newStatus}. Justificativa: ${reactivationReason}.`,
      recordedBy: responsibleUser
    };

    const auditEntry: StudentAuditEntry = {
      id: `aud-react-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ'),
      actorName: responsibleUser,
      actorRole: 'Diretoria / Gestão',
      action: 'REATIVACAO_PROCESSO_ALUNO',
      details: `Reativação de aluno homologada. Status alterado de Baixado para ${newStatus}. Justificativa: ${reactivationReason}`,
      ipAddress: '197.249.10.1'
    };

    let targetStudent: Student | null = null;

    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const currentTermination = s.termination;
        const updatedTermination: StudentTermination | undefined = currentTermination ? {
          ...currentTermination,
          reactivated: true,
          reactivatedAt: new Date().toISOString(),
          reactivatedBy: responsibleUser,
          reactivationReason: reactivationReason
        } : undefined;

        targetStudent = {
          ...s,
          status: newStatus,
          termination: updatedTermination,
          historyEvents: [historyEvent, ...(s.historyEvents || [])],
          auditTrail: [auditEntry, ...(s.auditTrail || [])]
        };
        return targetStudent;
      }
      return s;
    }));

    if (targetStudent) {
      saveStudentToFirestore(targetStudent).catch(err => console.warn('Firestore sync reactivate:', err));
    }

    addNotification({
      title: `Aluno Reativado: ${targetStudent?.fullName || studentId}`,
      message: `Processo reativado com sucesso para estado "${newStatus}". Histórico anterior preservado.`,
      type: 'system'
    });

    soundManager.playSuccess();
  };

  const changeStudentStatus = (studentId: string, newStatus: StudentStatus, justification?: string, responsibleUser?: string) => {
    const actor = responsibleUser || activeInstitution.representativeName;
    const historyEvent: StudentHistoryEvent = {
      id: `he-stat-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      title: `Alteração de Estado para ${newStatus}`,
      category: newStatus === 'Concluído' ? 'certificação' : 'acadêmico',
      description: `Estado atualizado para "${newStatus}" por ${actor}.${justification ? ` Justificativa: ${justification}` : ''}`,
      recordedBy: actor
    };

    const auditEntry: StudentAuditEntry = {
      id: `aud-stat-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ'),
      actorName: actor,
      actorRole: 'Secretaria / Direção',
      action: 'ALTERACAO_STATUS_ALUNO',
      details: `Estado alterado para ${newStatus}.${justification ? ` Observação: ${justification}` : ''}`
    };

    let targetStudent: Student | null = null;

    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        targetStudent = {
          ...s,
          status: newStatus,
          historyEvents: [historyEvent, ...(s.historyEvents || [])],
          auditTrail: [auditEntry, ...(s.auditTrail || [])]
        };
        return targetStudent;
      }
      return s;
    }));

    if (targetStudent) {
      saveStudentToFirestore(targetStudent).catch(err => console.warn('Firestore sync status change:', err));
    }

    addNotification({
      title: `Estado Atualizado: ${targetStudent?.fullName || studentId}`,
      message: `Novo estado definido como "${newStatus}".`,
      type: 'system'
    });

    soundManager.playClick();
  };

  const addStudentAuditEntry = (studentId: string, entry: Omit<StudentAuditEntry, 'id' | 'timestamp'>) => {
    const newEntry: StudentAuditEntry = {
      ...entry,
      id: `aud-${Date.now()}`,
      timestamp: new Date().toLocaleString('pt-MZ')
    };
    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const updated = { ...s, auditTrail: [newEntry, ...(s.auditTrail || [])] };
        saveStudentToFirestore(updated).catch(err => console.warn('Audit sync error:', err));
        return updated;
      }
      return s;
    }));
  };

  const addStudentHistoryEvent = (studentId: string, event: Omit<StudentHistoryEvent, 'id' | 'date'>) => {
    const newEvent: StudentHistoryEvent = {
      ...event,
      id: `he-${Date.now()}`,
      date: new Date().toISOString().split('T')[0]
    };
    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const updated = { ...s, historyEvents: [newEvent, ...(s.historyEvents || [])] };
        saveStudentToFirestore(updated).catch(err => console.warn('History sync error:', err));
        return updated;
      }
      return s;
    }));
    soundManager.playSuccess();
  };

  const addStudentDocument = (studentId: string, doc: Omit<StudentAttachedDocument, 'id' | 'uploadDate'>) => {
    const newDoc: StudentAttachedDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      uploadDate: new Date().toISOString().split('T')[0]
    };
    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const updated = { ...s, attachedDocuments: [...(s.attachedDocuments || []), newDoc] };
        saveStudentToFirestore(updated).catch(err => console.warn('Doc sync error:', err));
        return updated;
      }
      return s;
    }));
    addStudentAuditEntry(studentId, {
      actorName: activeInstitution.representativeName,
      actorRole: activeRole,
      action: 'DOCUMENTO_ANEXADO',
      details: `Documento "${newDoc.name}" (${newDoc.type}) foi anexado ao dossiê.`
    });
    soundManager.playSuccess();
  };

  const toggleDashboardTask = (taskId: string) => {
    setDashboardTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t));
    soundManager.playClick();
  };

  const addDashboardTask = (taskData: Omit<DashboardTask, 'id' | 'completed'>) => {
    const newTask: DashboardTask = {
      ...taskData,
      id: `tsk-${Date.now()}`,
      completed: false
    };
    setDashboardTasks(prev => [newTask, ...prev]);
    soundManager.playSuccess();
  };

  const addDashboardNotice = (noticeData: Omit<StudentNotice, 'id' | 'date'>) => {
    const newNotice: StudentNotice = {
      ...noticeData,
      id: `av-${Date.now()}`,
      date: new Date().toLocaleDateString('pt-MZ', { day: '2-digit', month: 'long', year: 'numeric' })
    };
    setDashboardNotices(prev => [newNotice, ...prev]);
    addNotification({
      title: `Novo Aviso: ${newNotice.title}`,
      message: newNotice.content.slice(0, 100) + '...',
      type: 'system'
    });
    soundManager.playNotification();
  };

  const refreshInstitutionCourses = async (instId?: string): Promise<Course[]> => {
    const targetInstId = instId || activeInstitutionIdRef.current || activeInstitution?.id;
    if (!targetInstId) return [];
    try {
      const cloudCourses = await getCoursesByInstitution(targetInstId);
      setAllCourses(prev => {
        const otherInstCourses = prev.filter(c => c.institutionId !== targetInstId);
        return [...(cloudCourses || []), ...otherInstCourses];
      });
      return cloudCourses || [];
    } catch (err) {
      console.warn('[AppContext] Falha ao actualizar lista de cursos:', err);
      return [];
    }
  };

  const syncCourseWithOnlinePortal = async (
    courseObj: Course | null,
    deletedCourseId?: string,
    forcePublishAll = false,
    coursesOverride?: Course[],
    explicitInstId?: string,
    institutionOverride?: Institution
  ): Promise<PublicInstitutionSyncResult> => {
    const targetInstId =
      explicitInstId || courseObj?.institutionId || activeInstitutionIdRef.current || activeInstitutionId || activeInstitution?.id;
    const baseInst =
      (institutionOverride && institutionOverride.id === targetInstId ? institutionOverride : null) ||
      allInstitutionsRef.current.find((i) => i.id === targetInstId) ||
      allInstitutions.find((i) => i.id === targetInstId) ||
      (activeInstitution?.id === targetInstId ? activeInstitution : null);
    if (!baseInst?.id || baseInst.id !== targetInstId) {
      return {
        status: 'error',
        error: 'Nenhuma instituição activa seleccionada para sincronizar cursos no portal público.'
      };
    }

    const currentCfg = baseInst.onlineRegistrationConfig || createEmptyOnlineRegistrationConfig(baseInst);
    const existingList = Array.isArray(currentCfg.coursesConfig) ? currentCfg.coursesConfig : [];
    let nextCoursesConfig = [...existingList];

    if (deletedCourseId) {
      nextCoursesConfig = nextCoursesConfig.filter(c => c.courseId !== deletedCourseId);
    }

    const instCoursePool = (coursesOverride ?? allCourses).filter(
      (c) => c.institutionId === baseInst.id && c.id !== deletedCourseId
    );
    const mergedMap = new Map<string, Course>();
    instCoursePool.forEach((c) => mergedMap.set(c.id, c));
    if (courseObj && courseObj.id !== deletedCourseId) {
      mergedMap.set(courseObj.id, courseObj);
    }

    mergedMap.forEach((c) => {
      const isCourseOpen =
        c.status !== 'Suspenso' &&
        c.status !== 'Em Planejamento' &&
        c.status !== 'Arquivado';
      const defaultRegimes: ('Laboral' | 'Pós-Laboral' | 'Online EAD' | 'Híbrido')[] =
        c.modality === 'Online EAD'
          ? ['Online EAD']
          : c.modality === 'Híbrido'
          ? ['Híbrido', 'Laboral']
          : ['Laboral', 'Pós-Laboral'];

      const safeReqs = (Array.isArray(c.requirements) ? c.requirements : []).slice(0, 5);
      const existingIdx = nextCoursesConfig.findIndex(item => item.courseId === c.id);
      if (existingIdx >= 0) {
        const prevItem = nextCoursesConfig[existingIdx];
        const nextActive = !isCourseOpen
          ? false
          : forcePublishAll || (courseObj && courseObj.id === c.id)
          ? true
          : prevItem.active !== false;
        nextCoursesConfig[existingIdx] = {
          courseId: c.id,
          courseName: c.name,
          category: c.category || prevItem.category || 'Geral',
          price: c.registrationFee ?? prevItem.price ?? 1500,
          monthlyFee: c.monthlyFee ?? c.feeMonthly ?? prevItem.monthlyFee ?? 0,
          duration: c.duration || prevItem.duration || '6 Meses',
          requirements: (safeReqs.length > 0 ? safeReqs : prevItem.requirements ?? []).slice(0, 5),
          vacancies: c.totalVacancies ?? prevItem.vacancies ?? 40,
          filledVacancies: c.filledVacancies ?? prevItem.filledVacancies ?? 0,
          regimes: (Array.isArray(prevItem.regimes) && prevItem.regimes.length > 0 ? prevItem.regimes : defaultRegimes).slice(0, 6),
          shifts: (Array.isArray(prevItem.shifts) && prevItem.shifts.length > 0 ? prevItem.shifts : ['Manhã', 'Tarde', 'Noite']).slice(0, 5),
          ...(Array.isArray(prevItem.documents) ? { documents: prevItem.documents.slice(0, 5) } : {}),
          active: nextActive
        };
      } else if (isCourseOpen || (courseObj && courseObj.id === c.id)) {
        nextCoursesConfig.push({
          courseId: c.id,
          courseName: c.name,
          category: c.category || 'Geral',
          active: isCourseOpen,
          price: c.registrationFee ?? 1500,
          monthlyFee: c.monthlyFee ?? c.feeMonthly ?? 0,
          duration: c.duration || '6 Meses',
          requirements: safeReqs,
          vacancies: c.totalVacancies ?? 40,
          filledVacancies: c.filledVacancies ?? 0,
          regimes: defaultRegimes.slice(0, 6),
          shifts: ['Manhã', 'Tarde', 'Noite']
        });
      }
    });

    nextCoursesConfig.sort((a, b) => Number(b.active !== false) - Number(a.active !== false));

    const isPublishingActiveCourse = Boolean(
      courseObj &&
        courseObj.status !== 'Suspenso' &&
        courseObj.status !== 'Em Planejamento' &&
        courseObj.status !== 'Arquivado'
    );
    const shouldEnsurePublicPortal = forcePublishAll || isPublishingActiveCourse;

    const updatedInst: Institution = {
      ...baseInst,
      publicPortalPublished: shouldEnsurePublicPortal ? true : baseInst.publicPortalPublished !== false,
      onlineRegistrationConfig: {
        ...currentCfg,
        institutionId: baseInst.id,
        isOpen: shouldEnsurePublicPortal ? true : currentCfg.isOpen !== false,
        coursesConfig: nextCoursesConfig
      }
    };

    setAllInstitutions(prev =>
      prev.some(inst => inst.id === baseInst.id)
        ? prev.map(inst => (inst.id === baseInst.id ? updatedInst : inst))
        : [updatedInst, ...prev]
    );

    return await persistInstitutionAndPublicState(
      updatedInst,
      'configuração de cursos da instituição',
      'cursos no portal público',
      undefined,
      () => {
        setAllInstitutions(prev =>
          prev.map(inst => (inst.id === baseInst.id ? baseInst : inst))
        );
      }
    );
  };

  const syncAllCoursesToOnlinePortal = async (
    explicitInstId?: string
  ): Promise<PublicInstitutionSyncResult> => {
    const targetInstId = explicitInstId || activeInstitutionIdRef.current || activeInstitution?.id;
    if (!targetInstId) {
      return {
        status: 'error',
        error: 'Nenhuma instituição activa seleccionada para publicar os cursos.'
      };
    }

    let instCourses = allCourses.filter((c) => c.institutionId === targetInstId);
    try {
      const cloudCourses = await getCoursesByInstitution(targetInstId);
      if (cloudCourses.length > 0) {
        const merged = new Map<string, Course>();
        instCourses.forEach((c) => merged.set(c.id, c));
        cloudCourses.forEach((c) => merged.set(c.id, c));
        instCourses = Array.from(merged.values());
        setAllCourses((prev) => {
          const otherInstCourses = prev.filter((c) => c.institutionId !== targetInstId);
          return [...instCourses, ...otherInstCourses];
        });
      }
    } catch (err) {
      console.warn('[AppContext] Aviso ao ler cursos do Firestore para publicação:', err);
    }

    return await syncCourseWithOnlinePortal(null, undefined, true, instCourses, targetInstId);
  };

  const addCourse = async (
    courseData: Omit<Course, 'id' | 'institutionId'>
  ): Promise<PublicInstitutionSyncResult & { course?: Course }> => {
    const newCourse: Course = {
      ...courseData,
      id: `crs-${Date.now()}`,
      institutionId: activeInstitution.id,
      ...(activeBranchId !== 'todas' ? { branchId: activeBranchId } : {})
    };

    setAllCourses(prev => [newCourse, ...prev]);

    try {
      await saveCourseToFirestore(newCourse);
    } catch (err) {
      setAllCourses(prev => prev.filter(c => c.id !== newCourse.id));
      reportPersistenceFailure(`curso "${newCourse.name}"`, err);
      return {
        status: 'error',
        error: err instanceof Error ? err.message : String(err)
      };
    }

    const syncRes = await syncCourseWithOnlinePortal(newCourse);
    if (syncRes.status === 'success') {
      if (syncRes.localSyncedOnly) {
        const localMsg = `O curso "${newCourse.name}" foi salvo em courses, mas ficou sincronizado apenas no catálogo local (a escrita remota em publicInstitutions foi bloqueada).`;
        addNotification({
          title: `Curso no Catálogo Local Apenas: ${newCourse.name}`,
          message: localMsg,
          type: 'system'
        });
        toastWarning('Sincronizado Apenas no Catálogo Local', localMsg);
      } else {
        addNotification({
          title: `Novo Curso Cadastrado: ${newCourse.name}`,
          message: `Curso vinculado com exclusividade à instituição ${activeInstitution.name} e publicado no catálogo.`,
          type: 'system'
        });
        toastSuccess(
          'Curso Cadastrado',
          `O curso "${newCourse.name}" foi criado e sincronizado com sucesso.`
        );
        soundManager.playSuccess();
      }
    }

    return { ...syncRes, course: newCourse };
  };

  const updateCourse = async (
    courseId: string,
    updates: Partial<Course>
  ): Promise<PublicInstitutionSyncResult> => {
    const existing = allCourses.find(c => c.id === courseId);
    if (!existing) {
      return { status: 'error', error: `Curso "${courseId}" não encontrado.` };
    }

    const updatedCourse: Course = { ...existing, ...updates };
    setAllCourses(prev => prev.map(c => (c.id === courseId ? updatedCourse : c)));

    try {
      await saveCourseToFirestore(updatedCourse);
    } catch (err) {
      setAllCourses(prev => prev.map(c => (c.id === courseId ? existing : c)));
      reportPersistenceFailure(`actualização do curso "${updatedCourse.name}"`, err);
      return { status: 'error', error: err instanceof Error ? err.message : String(err) };
    }

    const syncRes = await syncCourseWithOnlinePortal(updatedCourse);
    if (syncRes.status === 'success') {
      if (syncRes.localSyncedOnly) {
        addNotification({
          title: `Curso Actualizado (Catálogo Local Apenas): ${updatedCourse.name}`,
          message: 'Alterações guardadas na instituição, mas sincronizadas apenas no catálogo local (falha na escrita remota em publicInstitutions).',
          type: 'system'
        });
      } else {
        addNotification({
          title: `Curso Atualizado: ${updatedCourse.name}`,
          message: 'Estrutura curricular e parâmetros do curso salvos e sincronizados com sucesso.',
          type: 'system'
        });
        soundManager.playSuccess();
      }
    }
    return syncRes;
  };

  const deleteCourse = async (courseId: string): Promise<PublicInstitutionSyncResult> => {
    const existingIndex = allCourses.findIndex(c => c.id === courseId);
    const course = existingIndex >= 0 ? allCourses[existingIndex] : undefined;
    if (!course) {
      const msg = `Curso "${courseId}" não encontrado.`;
      reportPersistenceFailure(`remoção do curso "${courseId}"`, msg);
      return { status: 'error', error: msg };
    }

    setAllCourses(prev => prev.filter(c => c.id !== courseId));

    try {
      await deleteCourseFromFirestore(courseId);
    } catch (err) {
      setAllCourses(prev => {
        if (prev.some(c => c.id === courseId)) return prev;
        const restored = [...prev];
        const insertAt = Math.min(Math.max(existingIndex, 0), restored.length);
        restored.splice(insertAt, 0, course);
        return restored;
      });
      reportPersistenceFailure(`remoção do curso "${course.name}"`, err);
      return { status: 'error', error: err instanceof Error ? err.message : String(err) };
    }

    const syncRes = await syncCourseWithOnlinePortal(null, courseId);
    if (syncRes.status === 'success') {
      if (syncRes.localSyncedOnly) {
        addNotification({
          title: `Curso Removido (Catálogo Local Apenas): ${course.name}`,
          message: 'Removido do catálogo local; a escrita remota em publicInstitutions foi bloqueada.',
          type: 'system'
        });
      } else {
        addNotification({
          title: `Curso Removido: ${course.name}`,
          message: 'O curso foi desativado do catálogo institucional e público.',
          type: 'system'
        });
        soundManager.playClick();
      }
    }
    return syncRes;
  };

  const addModuleToCourse = (courseId: string, moduleData: Omit<CourseModule, 'id'>): CourseModule => {
    const newModule: CourseModule = {
      ...moduleData,
      id: `mod-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    };
    let updatedCourse: Course | null = null;
    setAllCourses(prev => prev.map(c => {
      if (c.id === courseId) {
        const modules = [...(c.modules || []), newModule];
        const totalWorkload = modules.reduce((acc, m) => acc + (Number(m.workloadHours) || 0), 0);
        const totalTheory = modules.reduce((acc, m) => acc + (Number(m.theoryHours) || 0), 0);
        const totalPractice = modules.reduce((acc, m) => acc + (Number(m.practiceHours) || 0), 0);
        updatedCourse = {
          ...c,
          modules,
          workloadHours: totalWorkload > 0 ? totalWorkload : c.workloadHours,
          theoryHours: totalTheory > 0 ? totalTheory : c.theoryHours,
          practiceHours: totalPractice > 0 ? totalPractice : c.practiceHours
        };
        return updatedCourse;
      }
      return c;
    }));
    if (updatedCourse) {
      saveCourseToFirestore(updatedCourse).catch(err => reportPersistenceFailure(`módulo do curso "${updatedCourse?.name || courseId}"`, err));
      addNotification({
        title: `Disciplina / Módulo Adicionado: ${newModule.name}`,
        message: `Módulo ${newModule.code} vinculado à matriz curricular do curso.`,
        type: 'system'
      });
      soundManager.playSuccess();
    }
    return newModule;
  };

  const updateCourseModule = (courseId: string, moduleId: string, updates: Partial<CourseModule>) => {
    let updatedCourse: Course | null = null;
    setAllCourses(prev => prev.map(c => {
      if (c.id === courseId) {
        const modules = (c.modules || []).map(m => m.id === moduleId ? { ...m, ...updates } : m);
        const totalWorkload = modules.reduce((acc, m) => acc + (Number(m.workloadHours) || 0), 0);
        const totalTheory = modules.reduce((acc, m) => acc + (Number(m.theoryHours) || 0), 0);
        const totalPractice = modules.reduce((acc, m) => acc + (Number(m.practiceHours) || 0), 0);
        updatedCourse = {
          ...c,
          modules,
          workloadHours: totalWorkload > 0 ? totalWorkload : c.workloadHours,
          theoryHours: totalTheory > 0 ? totalTheory : c.theoryHours,
          practiceHours: totalPractice > 0 ? totalPractice : c.practiceHours
        };
        return updatedCourse;
      }
      return c;
    }));
    if (updatedCourse) {
      saveCourseToFirestore(updatedCourse).catch(err => reportPersistenceFailure(`actualização de módulo do curso "${updatedCourse?.name || courseId}"`, err));
      soundManager.playClick();
    }
  };

  const deleteCourseModule = (courseId: string, moduleId: string) => {
    let updatedCourse: Course | null = null;
    setAllCourses(prev => prev.map(c => {
      if (c.id === courseId) {
        const modules = (c.modules || []).filter(m => m.id !== moduleId);
        const totalWorkload = modules.reduce((acc, m) => acc + (Number(m.workloadHours) || 0), 0);
        const totalTheory = modules.reduce((acc, m) => acc + (Number(m.theoryHours) || 0), 0);
        const totalPractice = modules.reduce((acc, m) => acc + (Number(m.practiceHours) || 0), 0);
        updatedCourse = {
          ...c,
          modules,
          workloadHours: totalWorkload,
          theoryHours: totalTheory,
          practiceHours: totalPractice
        };
        return updatedCourse;
      }
      return c;
    }));
    if (updatedCourse) {
      saveCourseToFirestore(updatedCourse).catch(err => reportPersistenceFailure(`remoção de módulo do curso "${updatedCourse?.name || courseId}"`, err));
      soundManager.playClick();
    }
  };

  const addClassGroup = (classData: Omit<ClassGroup, 'id' | 'institutionId'>): ClassGroup => {
    const newClassId = `grp-${Date.now()}`;
    const targetBranch = classData.branchId || (activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || 'branch-default'));
    const initialStudentIds = classData.studentIds || [];

    const newClass: ClassGroup = {
      ...classData,
      id: newClassId,
      institutionId: activeInstitution.id,
      branchId: targetBranch,
      capacity: Number(classData.capacity) || 25,
      studentIds: initialStudentIds,
      status: classData.status || 'Planejada'
    };

    setAllClasses(prev => [newClass, ...prev]);
    saveClassToFirestore(newClass).catch(err => console.warn('Firestore sync add class:', err));

    if (initialStudentIds.length > 0) {
      setAllStudents(prev => prev.map(s => {
        if (initialStudentIds.includes(s.id)) {
          const updatedStd = {
            ...s,
            classGroupId: newClassId,
            classGroupName: newClass.name,
            courseId: newClass.courseId,
            courseName: newClass.courseName
          };
          saveStudentToFirestore(updatedStd).catch(err => console.warn('Firestore sync student class:', err));
          return updatedStd;
        }
        return s;
      }));
    }

    addNotification({
      title: 'Turma Criada com Sucesso',
      message: `Turma "${newClass.name}" cadastrada com capacidade para ${newClass.capacity} alunos.`,
      type: 'system'
    });
    soundManager.playSuccess();

    return newClass;
  };

  const updateClassGroup = (classId: string, updates: Partial<ClassGroup>) => {
    let updatedClass: ClassGroup | null = null;
    setAllClasses(prev => prev.map(c => {
      if (c.id === classId) {
        updatedClass = {
          ...c,
          ...updates,
          capacity: updates.capacity !== undefined ? Number(updates.capacity) : c.capacity
        };
        return updatedClass;
      }
      return c;
    }));

    if (updatedClass) {
      saveClassToFirestore(updatedClass).catch(err => console.warn('Firestore sync update class:', err));
      if (updates.name) {
        setAllStudents(prev => prev.map(s => {
          if (s.classGroupId === classId) {
            return { ...s, classGroupName: updates.name! };
          }
          return s;
        }));
      }
      addNotification({
        title: 'Turma Atualizada',
        message: `Turma "${(updatedClass as ClassGroup).name}" atualizada com sucesso.`,
        type: 'system'
      });
      soundManager.playClick();
    }
  };

  const deleteClassGroup = (classId: string) => {
    const toDelete = allClasses.find(c => c.id === classId);
    setAllClasses(prev => prev.filter(c => c.id !== classId));
    deleteClassFromFirestore(classId).catch(err => console.warn('Firestore sync delete class:', err));

    setAllStudents(prev => prev.map(s => {
      if (s.classGroupId === classId) {
        return {
          ...s,
          classGroupId: undefined,
          classGroupName: 'Sem Turma Atribuída'
        };
      }
      return s;
    }));

    addNotification({
      title: 'Turma Removida',
      message: `A turma "${toDelete?.name || classId}" foi removida do sistema.`,
      type: 'system'
    });
    soundManager.playClick();
  };

  const transferStudent = (params: {
    studentId: string;
    fromClassId: string;
    toClassId: string;
    reason: string;
    authorizedBy: string;
    notes?: string;
    keepAcademicRecords?: boolean;
  }): StudentClassTransfer => {
    const student = allStudents.find(s => s.id === params.studentId);
    const fromClass = allClasses.find(c => c.id === params.fromClassId);
    const toClass = allClasses.find(c => c.id === params.toClassId);

    const now = new Date();
    const formattedDate = now.toISOString().split('T')[0];
    const timestampStr = now.toLocaleDateString('pt-MZ') + ' ' + now.toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit' });

    const transferRecord: StudentClassTransfer = {
      id: `trf-${Date.now()}`,
      institutionId: activeInstitution.id,
      branchId: toClass?.branchId || fromClass?.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      studentId: params.studentId,
      studentName: student?.fullName || 'Formando',
      studentCode: student?.code || 'S/N',
      fromClassId: params.fromClassId,
      fromClassName: fromClass?.name || 'Turma de Origem',
      fromCourseName: fromClass?.courseName || student?.courseName,
      toClassId: params.toClassId,
      toClassName: toClass?.name || 'Turma de Destino',
      toCourseName: toClass?.courseName || student?.courseName,
      transferDate: formattedDate,
      reason: params.reason,
      authorizedBy: params.authorizedBy,
      notes: params.notes,
      keepAcademicRecords: params.keepAcademicRecords ?? true,
      createdAt: timestampStr
    };

    // 1. Record transfer in history
    setAllClassTransfers(prev => [transferRecord, ...prev]);
    saveTransferToFirestore(transferRecord).catch(err => console.warn('Firestore sync transfer:', err));

    // 2. Update Student: new class, new course if different, append to student history
    setAllStudents(prev => prev.map(s => {
      if (s.id === params.studentId) {
        const historyEvent: StudentHistoryEvent = {
          id: `hist-trf-${Date.now()}`,
          date: formattedDate,
          title: `Transferência de Turma: ${transferRecord.fromClassName} ➜ ${transferRecord.toClassName}`,
          description: `Transferência autorizada por ${params.authorizedBy}. Motivo: ${params.reason}. ${params.notes ? `Observações: ${params.notes}` : ''}`,
          category: 'acadêmico',
          recordedBy: params.authorizedBy
        };

        const updatedStudent: Student = {
          ...s,
          classGroupId: params.toClassId,
          classGroupName: toClass?.name || s.classGroupName,
          courseId: toClass?.courseId || s.courseId,
          courseName: toClass?.courseName || s.courseName,
          status: 'Ativo',
          historyEvents: [historyEvent, ...(s.historyEvents || [])],
          ...(params.keepAcademicRecords === false ? {
            averageGrade: 0,
            attendancePercentage: 100,
            assessments: []
          } : {})
        };

        saveStudentToFirestore(updatedStudent).catch(err => console.warn('Firestore sync student transfer:', err));
        return updatedStudent;
      }
      return s;
    }));

    // 3. Update both classes' studentIds array
    setAllClasses(prev => prev.map(c => {
      if (c.id === params.fromClassId) {
        const updated = {
          ...c,
          studentIds: (c.studentIds || []).filter(id => id !== params.studentId)
        };
        saveClassToFirestore(updated).catch(err => console.warn('Firestore sync fromClass studentIds:', err));
        return updated;
      }
      if (c.id === params.toClassId) {
        const currentIds = c.studentIds || [];
        const updated = {
          ...c,
          studentIds: currentIds.includes(params.studentId) ? currentIds : [...currentIds, params.studentId]
        };
        saveClassToFirestore(updated).catch(err => console.warn('Firestore sync toClass studentIds:', err));
        return updated;
      }
      return c;
    }));

    addNotification({
      title: 'Transferência de Aluno Efetuada',
      message: `${student?.fullName || 'Formando'} transferido de "${fromClass?.name}" para "${toClass?.name}". Histórico oficial registrado.`,
      type: 'system'
    });
    soundManager.playSuccess();

    return transferRecord;
  };

  const addStudentToClass = (classId: string, studentId: string) => {
    const targetClass = allClasses.find(c => c.id === classId);
    if (!targetClass) return;

    setAllClasses(prev => prev.map(c => {
      if (c.id === classId) {
        const currentIds = c.studentIds || [];
        const updated = {
          ...c,
          studentIds: currentIds.includes(studentId) ? currentIds : [...currentIds, studentId]
        };
        saveClassToFirestore(updated).catch(err => console.warn('Firestore sync add student to class:', err));
        return updated;
      }
      return c;
    }));

    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId) {
        const updated = {
          ...s,
          classGroupId: classId,
          classGroupName: targetClass.name
        };
        saveStudentToFirestore(updated).catch(err => console.warn('Firestore sync student class assignment:', err));
        return updated;
      }
      return s;
    }));

    soundManager.playClick();
  };

  const removeStudentFromClass = (classId: string, studentId: string) => {
    setAllClasses(prev => prev.map(c => {
      if (c.id === classId) {
        const updated = {
          ...c,
          studentIds: (c.studentIds || []).filter(id => id !== studentId)
        };
        saveClassToFirestore(updated).catch(err => console.warn('Firestore sync remove student from class:', err));
        return updated;
      }
      return c;
    }));

    setAllStudents(prev => prev.map(s => {
      if (s.id === studentId && s.classGroupId === classId) {
        const updated = {
          ...s,
          classGroupId: undefined,
          classGroupName: 'Sem Turma Atribuída'
        };
        saveStudentToFirestore(updated).catch(err => console.warn('Firestore sync student unassign:', err));
        return updated;
      }
      return s;
    }));

    soundManager.playClick();
  };

  const duplicateClassGroup = (
    sourceClassId: string, 
    newName: string, 
    newShift: ClassGroup['shift'], 
    newRoom: string
  ): ClassGroup => {
    const sourceClass = allClasses.find(c => c.id === sourceClassId) || allClasses[0];
    const newClassId = `grp-${Date.now()}`;
    const targetBranch = activeBranchId !== 'todas' ? activeBranchId : (sourceClass.branchId || activeInstitution.branches?.[0]?.id || 'branch-default');

    const duplicated: ClassGroup = {
      id: newClassId,
      institutionId: activeInstitution.id,
      branchId: targetBranch,
      name: newName,
      courseId: sourceClass.courseId,
      courseName: sourceClass.courseName,
      period: sourceClass.period || 'Novo Ciclo Letivo',
      shift: newShift,
      schedule: sourceClass.schedule || '08:00 - 12:00',
      room: newRoom,
      teacherName: sourceClass.teacherName,
      capacity: sourceClass.capacity || 25,
      studentIds: [],
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 365*24*3600*1000).toISOString().split('T')[0],
      status: 'Em Curso'
    };

    setAllClasses(prev => [duplicated, ...prev]);

    // Async persist to Firestore
    saveClassToFirestore(duplicated).catch(err => console.warn('Firestore sync class:', err));

    // Associar alunos da turma antiga à nova turma com notas e faltas zeradas
    setAllStudents(prev => prev.map(s => {
      if (s.classGroupId === sourceClassId) {
        return {
          ...s,
          classGroupId: newClassId,
          classGroupName: newName,
          averageGrade: 0,
          attendancePercentage: 100,
          assessments: []
        };
      }
      return s;
    }));

    addNotification({
      title: 'Turma Duplicada com Sucesso',
      message: `Turma ${newName} criada para o novo ano letivo com alunos transferidos e pauta zerada.`,
      type: 'system'
    });

    soundManager.playSuccess();
    return duplicated;
  };

  // =======================================================
  // 13. HORÁRIOS & CALENDÁRIO ACADÊMICO (Detecção de Conflitos)
  // =======================================================
  const timeStringToMinutes = (timeStr: string): number => {
    if (!timeStr) return 0;
    const parts = timeStr.split(':');
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours * 60 + minutes;
  };

  const detectScheduleConflicts = (
    candidate: Omit<ClassScheduleSlot, 'id'>, 
    excludeSlotId?: string
  ): ConflictDetectionResult => {
    const conflicts: ScheduleConflict[] = [];
    const candStart = timeStringToMinutes(candidate.startTime);
    const candEnd = timeStringToMinutes(candidate.endTime);

    if (candEnd <= candStart) {
      return {
        hasConflict: true,
        conflicts: [{
          type: 'classGroup',
          title: 'Horário Inválido',
          message: 'O horário de término da aula deve ser posterior ao horário de início.',
          severity: 'bloqueante'
        }]
      };
    }

    const tenantId = candidate.institutionId || activeInstitution.id;
    const candidateBranch = candidate.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined);

    const relevantSlots = allSchedules.filter(existing => {
      if (excludeSlotId && existing.id === excludeSlotId) return false;
      if (existing.institutionId !== tenantId) return false;
      if (candidateBranch && existing.branchId && candidateBranch !== existing.branchId) return false;
      
      // Day of week match
      if (Number(candidate.dayOfWeek) !== Number(existing.dayOfWeek)) return false;

      // Date match if specified
      if (candidate.date && existing.date && candidate.date !== existing.date) return false;

      // Interval overlap check: startA < endB && endA > startB
      const existStart = timeStringToMinutes(existing.startTime);
      const existEnd = timeStringToMinutes(existing.endTime);
      return candStart < existEnd && candEnd > existStart;
    });

    for (const slot of relevantSlots) {
      // 1. Professor ocupado
      if (
        candidate.teacherName &&
        slot.teacherName &&
        candidate.teacherName.trim().toLowerCase() === slot.teacherName.trim().toLowerCase()
      ) {
        conflicts.push({
          type: 'teacher',
          title: 'Conflito de Docente (Professor Ocupado)',
          message: `O docente "${candidate.teacherName}" já está alocado à aula de "${slot.disciplineName}" na turma "${slot.classGroupName}" das ${slot.startTime} às ${slot.endTime} (${slot.room}).`,
          conflictingSlot: slot,
          severity: 'bloqueante'
        });
      }

      // 2. Sala ocupada
      if (
        candidate.room &&
        slot.room &&
        candidate.room.trim().toLowerCase() === slot.room.trim().toLowerCase()
      ) {
        conflicts.push({
          type: 'room',
          title: 'Conflito de Espaço (Sala Ocupada)',
          message: `A sala/laboratório "${candidate.room}" já está ocupada pela turma "${slot.classGroupName}" (${slot.disciplineName}) das ${slot.startTime} às ${slot.endTime}.`,
          conflictingSlot: slot,
          severity: 'bloqueante'
        });
      }

      // 3. Turma ocupada
      if (
        candidate.classGroupId &&
        slot.classGroupId &&
        candidate.classGroupId === slot.classGroupId
      ) {
        conflicts.push({
          type: 'classGroup',
          title: 'Conflito de Turma (Turma Ocupada)',
          message: `A turma "${candidate.classGroupName || 'Selecionada'}" já tem outra aula agendada neste horário: "${slot.disciplineName}" com ${slot.teacherName} (${slot.startTime} - ${slot.endTime}).`,
          conflictingSlot: slot,
          severity: 'bloqueante'
        });
      }
    }

    return {
      hasConflict: conflicts.length > 0,
      conflicts
    };
  };

  const addScheduleSlot = (slotData: Omit<ClassScheduleSlot, 'id' | 'institutionId'>) => {
    const fullCandidate = {
      ...slotData,
      institutionId: activeInstitution.id,
      branchId: slotData.branchId || (activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || undefined))
    };

    const conflictCheck = detectScheduleConflicts(fullCandidate);
    
    const newSlot: ClassScheduleSlot = {
      id: `sch-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ...fullCandidate,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setAllSchedules(prev => [newSlot, ...prev]);
    saveScheduleSlotToFirestore(newSlot).catch(err => console.warn('Firestore schedule save:', err));

    if (conflictCheck.hasConflict) {
      addNotification({
        title: 'Alerta: Conflito de Horário Detectado',
        message: conflictCheck.conflicts[0].message,
        type: 'system'
      });
      soundManager.playError?.();
    } else {
      addNotification({
        title: 'Aula Agendada no Calendário',
        message: `${newSlot.disciplineName} (${newSlot.classGroupName}) agendada para ${newSlot.startTime} - ${newSlot.endTime} na ${newSlot.room}.`,
        type: 'system'
      });
      soundManager.playSuccess();
    }

    return {
      success: true,
      conflict: conflictCheck.conflicts[0],
      conflicts: conflictCheck.conflicts
    };
  };

  const updateScheduleSlot = (id: string, updates: Partial<ClassScheduleSlot>) => {
    const existing = allSchedules.find(s => s.id === id);
    if (!existing) return { success: false, conflicts: [] };

    const merged: ClassScheduleSlot = { ...existing, ...updates };
    const conflictCheck = detectScheduleConflicts(merged, id);

    setAllSchedules(prev => prev.map(s => s.id === id ? merged : s));
    saveScheduleSlotToFirestore(merged).catch(err => console.warn('Firestore schedule update:', err));

    if (conflictCheck.hasConflict) {
      addNotification({
        title: 'Atenção: Horário Atualizado com Conflito',
        message: conflictCheck.conflicts[0].message,
        type: 'system'
      });
      soundManager.playError?.();
    } else {
      addNotification({
        title: 'Horário Atualizado',
        message: `Aula de ${merged.disciplineName} atualizada para ${merged.startTime} - ${merged.endTime}.`,
        type: 'system'
      });
      soundManager.playClick();
    }

    return {
      success: true,
      conflict: conflictCheck.conflicts[0],
      conflicts: conflictCheck.conflicts
    };
  };

  const deleteScheduleSlot = (id: string) => {
    setAllSchedules(prev => prev.filter(s => s.id !== id));
    deleteScheduleSlotFromFirestore(id).catch(err => console.warn('Firestore schedule delete:', err));
    addNotification({
      title: 'Horário Removido',
      message: 'A aula foi removida do calendário acadêmico.',
      type: 'system'
    });
    soundManager.playClick();
  };

  // Caixa Escolar (Abertura, Sangria, Reforço, Transferência, Lançamentos, Fechamento)
  const addCashTransaction = (transaction: Omit<CashTransaction, 'id' | 'timestamp'>) => {
    const now = new Date();
    const time = now.toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit' });
    const date = now.toLocaleDateString('pt-MZ');
    const newTx: CashTransaction = {
      ...transaction,
      id: `cxt-${Date.now()}`,
      timestamp: now.toISOString(),
      time: transaction.time || time,
      date: transaction.date || date
    };

    let updatedSession: CashRegisterSession | null = null;
    setAllCashSessions(prev => prev.map(session => {
      if (session.status === 'aberto' && session.institutionId === activeInstitution.id) {
        // Delta de acordo com o tipo do movimento:
        // Entrada ou Reforço aumenta o saldo em caixa
        // Saída, Sangria ou Transferência retira do saldo em caixa
        const isAddition = transaction.type === 'entrada' || transaction.type === 'reforco';
        const delta = isAddition ? transaction.amount : -transaction.amount;
        
        const newBalance = Math.max(0, session.currentBalance + delta);
        updatedSession = {
          ...session,
          currentBalance: newBalance,
          transactions: [newTx, ...session.transactions]
        };
        return updatedSession;
      }
      return session;
    }));

    if (updatedSession) {
      saveCashSessionToFirestore(updatedSession).catch(err => console.warn('Firestore sync cash session:', err));
    }

    addNotification({
      title: `Movimentação de Caixa: ${transaction.type.toUpperCase()}`,
      message: `${transaction.description} • ${transaction.amount.toLocaleString('pt-MZ')} MT`,
      type: 'payment'
    });

    soundManager.playClick();
  };

  const openCashRegister = (initialAmount: number, operatorName: string) => {
    const targetBranch = activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || 'branch-default');
    const newSession: CashRegisterSession = {
      id: `cx-sess-${Date.now()}`,
      institutionId: activeInstitution.id,
      branchId: targetBranch,
      operator: operatorName,
      openedAt: new Date().toLocaleString('pt-MZ'),
      openingBalance: initialAmount,
      currentBalance: initialAmount,
      status: 'aberto',
      transactions: []
    };

    setAllCashSessions(prev => [
      newSession, 
      ...prev.map(s => (s.institutionId === activeInstitution.id ? { ...s, status: 'fechado' as const } : s))
    ]);

    saveCashSessionToFirestore(newSession).catch(err => console.warn('Firestore sync open cash:', err));

    addNotification({
      title: 'Caixa Escolar Aberto',
      message: `Operador ${operatorName} abriu o caixa com fundo de ${initialAmount.toLocaleString('pt-MZ')} MT.`,
      type: 'system'
    });

    soundManager.playSuccess();
  };

  const closeCashRegister = (notes: string, reportedAmount?: number) => {
    let closedSession: CashRegisterSession | null = null;
    setAllCashSessions(prev => prev.map(session => {
      if (session.status === 'aberto' && session.institutionId === activeInstitution.id) {
        const totalEntradas = session.transactions
          .filter(t => t.type === 'entrada')
          .reduce((acc, t) => acc + t.amount, 0);

        const totalReforcos = session.transactions
          .filter(t => t.type === 'reforco')
          .reduce((acc, t) => acc + t.amount, 0);

        const totalSaidas = session.transactions
          .filter(t => t.type === 'saida')
          .reduce((acc, t) => acc + t.amount, 0);

        const totalSangrias = session.transactions
          .filter(t => t.type === 'sangria')
          .reduce((acc, t) => acc + t.amount, 0);

        const totalTransferencias = session.transactions
          .filter(t => t.type === 'transferencia')
          .reduce((acc, t) => acc + t.amount, 0);

        const expectedBalance = session.openingBalance + totalEntradas + totalReforcos - totalSaidas - totalSangrias - totalTransferencias;
        const finalReported = reportedAmount !== undefined ? reportedAmount : expectedBalance;
        const differenceAmount = finalReported - expectedBalance;

        closedSession = {
          ...session,
          status: 'fechado',
          closedAt: new Date().toLocaleString('pt-MZ'),
          closingNotes: notes,
          expectedBalance,
          reportedBalance: finalReported,
          differenceAmount,
          totalEntradas,
          totalSaidas,
          totalSangrias,
          totalReforcos,
          totalTransferencias
        };
        return closedSession;
      }
      return session;
    }));

    if (closedSession) {
      saveCashSessionToFirestore(closedSession).catch(err => console.warn('Firestore sync close cash:', err));
    }

    addNotification({
      title: 'Caixa Escolar Encerrado',
      message: `Fecho de caixa homologado com saldo apurado e relatório de quebra gerado.`,
      type: 'system'
    });

    soundManager.playSuccess();
  };

  // 14. Professores & Formadores
  const addTeacher = (teacherData: Omit<Teacher, 'id' | 'code' | 'createdAt'>): Teacher => {
    const targetBranch = activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || 'branch-default');
    const prefix = teacherData.type === 'formador' ? 'FORM' : 'PROF';
    const code = `${prefix}-2026-${String(allTeachers.length + 1).padStart(3, '0')}`;
    const newTeacher: Teacher = {
      ...teacherData,
      id: `teach-${Date.now()}`,
      code,
      institutionId: activeInstitution.id,
      branchId: targetBranch,
      createdAt: new Date().toISOString()
    };

    setAllTeachers(prev => [newTeacher, ...prev]);
    saveTeacherToFirestore(newTeacher).catch(err => console.warn('Firestore sync teacher:', err));

    addNotification({
      title: 'Docente Cadastrado',
      message: `${newTeacher.fullName} (${code}) foi cadastrado com sucesso.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return newTeacher;
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>) => {
    let updated: Teacher | null = null;
    setAllTeachers(prev => prev.map(t => {
      if (t.id === id) {
        updated = { ...t, ...updates };
        return updated;
      }
      return t;
    }));

    if (updated) {
      saveTeacherToFirestore(updated).catch(err => console.warn('Firestore update teacher:', err));
      addNotification({
        title: 'Dados do Docente Atualizados',
        message: `Ficha cadastral de ${updated.fullName} sincronizada.`,
        type: 'system'
      });
      soundManager.playClick();
    }
  };

  const deleteTeacher = (id: string) => {
    const teacher = allTeachers.find(t => t.id === id);
    setAllTeachers(prev => prev.filter(t => t.id !== id));
    deleteTeacherFromFirestore(id).catch(err => console.warn('Firestore delete teacher:', err));
    if (activeTeacherId === id) {
      setActiveTeacherId(null);
    }
    addNotification({
      title: 'Docente Removido',
      message: teacher ? `O docente ${teacher.fullName} foi desvinculado.` : 'Docente removido.',
      type: 'system'
    });
    soundManager.playClick();
  };

  // Diário e Aulas
  const addLesson = (lessonData: Omit<ClassLesson, 'id'>) => {
    const targetBranch = activeBranchId !== 'todas' ? activeBranchId : (activeInstitution.branches?.[0]?.id || 'branch-default');
    const newL: ClassLesson = {
      ...lessonData,
      id: `lsn-${Date.now()}`,
      institutionId: activeInstitution.id,
      branchId: targetBranch
    };
    setAllLessons(prev => [newL, ...prev]);

    saveLessonToFirestore(newL).catch(err => console.warn('Firestore sync lesson:', err));

    addNotification({
      title: 'Nova Aula Registrada no Diário',
      message: `"${newL.title}" foi adicionada à turma ${newL.classGroupName}.`,
      type: 'system'
    });

    soundManager.playSuccess();
  };

  const updateLesson = (lessonId: string, updates: Partial<ClassLesson>) => {
    let updated: ClassLesson | null = null;
    setAllLessons(prev => prev.map(l => {
      if (l.id === lessonId) {
        updated = { ...l, ...updates };
        return updated;
      }
      return l;
    }));

    if (updated) {
      saveLessonToFirestore(updated).catch(err => console.warn('Firestore update lesson:', err));
      addNotification({
        title: 'Aula Atualizada',
        message: `As informações da aula "${updated.title}" foram atualizadas.`,
        type: 'system'
      });
      soundManager.playClick();
    }
  };

  const deleteLesson = (lessonId: string) => {
    const target = allLessons.find(l => l.id === lessonId);
    setAllLessons(prev => prev.filter(l => l.id !== lessonId));
    deleteLessonFromFirestore(lessonId).catch(err => console.warn('Firestore delete lesson:', err));
    addNotification({
      title: 'Aula Removida',
      message: target ? `A aula "${target.title}" foi removida do diário.` : 'Aula removida.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const addAttendanceAuditEntry = (entry: Omit<LessonAttendanceAuditLog, 'id' | 'timestamp'>) => {
    const fullLog: LessonAttendanceAuditLog = {
      ...entry,
      id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: new Date().toLocaleString('pt-MZ')
    };
    setAllAttendanceAudits(prev => [fullLog, ...prev]);
    saveAttendanceAuditToFirestore(fullLog).catch(err => console.warn('Firestore sync audit:', err));
  };

  const unlockLessonAttendance = (lessonId: string, reason: string, authorizedBy?: string): boolean => {
    let success = false;
    const target = allLessons.find(l => l.id === lessonId);
    if (!target) return false;

    const actor = authorizedBy || firebaseUser?.displayName || firebaseUser?.email || 'Coordenação Pedagógica';
    const auditEntry: LessonAttendanceAuditLog = {
      id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      lessonId: target.id,
      lessonTitle: target.title,
      classGroupId: target.classGroupId,
      classGroupName: target.classGroupName,
      disciplineName: target.disciplineName,
      studentId: 'TURMA',
      studentName: 'Desbloqueio Oficial de Chamada Homologada',
      previousStatus: 'bloqueado',
      newStatus: 'presente',
      reason: reason || 'Autorização formal para retificação de chamada no diário de classe',
      actorName: actor,
      actorRole: activeRole.toUpperCase(),
      actorEmail: firebaseUser?.email || '',
      timestamp: new Date().toLocaleString('pt-MZ'),
      actionType: 'desbloqueio'
    };

    setAllAttendanceAudits(prev => [auditEntry, ...prev]);
    saveAttendanceAuditToFirestore(auditEntry).catch(e => console.warn(e));

    setAllLessons(prev => prev.map(l => {
      if (l.id === lessonId) {
        success = true;
        const updated: ClassLesson = {
          ...l,
          isAttendanceLocked: false,
          auditLogs: [auditEntry, ...(l.auditLogs || [])],
          updatedAt: new Date().toLocaleString('pt-MZ')
        };
        saveLessonToFirestore(updated).catch(e => console.warn(e));
        return updated;
      }
      return l;
    }));

    addNotification({
      title: 'Chamada Desbloqueada para Retificação',
      message: `Permissão validada. Justificativa registrada: "${reason}".`,
      type: 'system'
    });
    soundManager.playClick();
    return success;
  };

  const saveAttendance = (
    lessonId: string, 
    attendances: { [studentId: string]: AttendanceStatus | boolean },
    options?: {
      isCorrection?: boolean;
      correctionReason?: string;
      actionType?: 'registro_inicial' | 'marcar_todos_presentes' | 'correcao' | 'desbloqueio';
      notes?: { [studentId: string]: string };
      lockAttendance?: boolean;
    }
  ) => {
    let updatedLsn: ClassLesson | null = null;
    const nowStr = new Date().toLocaleString('pt-MZ');
    const actorName = firebaseUser?.displayName || firebaseUser?.email || 'Docente Responsável';

    // Contadores de presença
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let justifiedCount = 0;

    Object.values(attendances).forEach(val => {
      if (val === 'presente' || val === true) presentCount++;
      else if (val === 'ausente' || val === false) absentCount++;
      else if (val === 'atraso') lateCount++;
      else if (val === 'justificado') justifiedCount++;
    });

    const targetLesson = allLessons.find(l => l.id === lessonId);
    const newAudits: LessonAttendanceAuditLog[] = [];

    // Gerar auditoria para a ação realizada
    if (targetLesson) {
      if (options?.actionType === 'marcar_todos_presentes') {
        const auditLog: LessonAttendanceAuditLog = {
          id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          lessonId: targetLesson.id,
          lessonTitle: targetLesson.title,
          classGroupId: targetLesson.classGroupId,
          classGroupName: targetLesson.classGroupName,
          disciplineName: targetLesson.disciplineName,
          studentId: 'ALL',
          studentName: 'Todos os Alunos da Turma',
          previousStatus: 'pendente',
          newStatus: 'presente',
          reason: options?.correctionReason || 'Acionamento rápido do botão "MARCAR TODOS PRESENTES"',
          actorName: actorName,
          actorRole: activeRole.toUpperCase(),
          actorEmail: firebaseUser?.email || '',
          timestamp: nowStr,
          actionType: 'marcar_todos_presentes'
        };
        newAudits.push(auditLog);
      } else if (options?.isCorrection || options?.actionType === 'correcao') {
        // Identificar estudantes que tiveram status alterado
        const prevAttendances = targetLesson.attendances || {};
        Object.entries(attendances).forEach(([stdId, newSt]) => {
          const prevSt = prevAttendances[stdId];
          const prevStr = prevSt === true ? 'presente' : prevSt === false ? 'ausente' : prevSt || 'pendente';
          const newStr = newSt === true ? 'presente' : newSt === false ? 'ausente' : newSt;
          if (prevStr !== newStr) {
            const studentObj = allStudents.find(s => s.id === stdId);
            const auditLog: LessonAttendanceAuditLog = {
              id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              lessonId: targetLesson.id,
              lessonTitle: targetLesson.title,
              classGroupId: targetLesson.classGroupId,
              classGroupName: targetLesson.classGroupName,
              disciplineName: targetLesson.disciplineName,
              studentId: stdId,
              studentName: studentObj?.fullName || stdId,
              studentCode: studentObj?.code,
              previousStatus: prevStr as AttendanceStatus,
              newStatus: newStr as AttendanceStatus,
              reason: options?.correctionReason || 'Retificação individual de frequência',
              actorName: actorName,
              actorRole: activeRole.toUpperCase(),
              actorEmail: firebaseUser?.email || '',
              timestamp: nowStr,
              actionType: 'correcao'
            };
            newAudits.push(auditLog);
          }
        });
      } else {
        // Registro inicial
        const auditLog: LessonAttendanceAuditLog = {
          id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          lessonId: targetLesson.id,
          lessonTitle: targetLesson.title,
          classGroupId: targetLesson.classGroupId,
          classGroupName: targetLesson.classGroupName,
          disciplineName: targetLesson.disciplineName,
          studentId: 'TURMA',
          studentName: 'Chamada da Turma Consolidada',
          newStatus: 'presente',
          reason: options?.correctionReason || 'Lançamento e consolidação de presenças no diário',
          actorName: actorName,
          actorRole: activeRole.toUpperCase(),
          actorEmail: firebaseUser?.email || '',
          timestamp: nowStr,
          actionType: options?.actionType || 'registro_inicial'
        };
        newAudits.push(auditLog);
      }
    }

    if (newAudits.length > 0) {
      setAllAttendanceAudits(prev => [...newAudits, ...prev]);
      newAudits.forEach(aud => {
        saveAttendanceAuditToFirestore(aud).catch(err => console.warn('Audit firestore save:', err));
      });
    }

    setAllLessons(prev => prev.map(l => {
      if (l.id === lessonId) {
        updatedLsn = { 
          ...l, 
          attendances,
          attendanceNotes: options?.notes ? { ...(l.attendanceNotes || {}), ...options.notes } : l.attendanceNotes,
          totalPresent: presentCount,
          totalAbsent: absentCount,
          totalLate: lateCount,
          totalJustified: justifiedCount,
          isAttendanceLocked: options?.lockAttendance !== undefined ? options.lockAttendance : true,
          attendanceFinalizedAt: nowStr,
          attendanceFinalizedBy: actorName,
          auditLogs: [...newAudits, ...(l.auditLogs || [])],
          updatedAt: nowStr
        };
        return updatedLsn;
      }
      return l;
    }));

    if (updatedLsn) {
      saveLessonToFirestore(updatedLsn).catch(err => console.warn('Firestore sync attendance:', err));
    }

    // Recalcular percentual de frequência dos alunos no SIGAR
    setAllStudents(prev => prev.map(student => {
      const studentLessons = allLessons.filter(l => (l.id === lessonId ? attendances[student.id] : l.attendances[student.id]) !== undefined);
      if (studentLessons.length === 0) return student;
      
      let presences = 0;
      let totalCounted = 0;
      studentLessons.forEach(l => {
        const val = l.id === lessonId ? attendances[student.id] : l.attendances[student.id];
        if (val === 'presente' || val === true) {
          presences += 1;
          totalCounted += 1;
        } else if (val === 'atraso') {
          presences += 0.8;
          totalCounted += 1;
        } else if (val === 'ausente' || val === false) {
          totalCounted += 1;
        } else if (val === 'justificado') {
          // Justified absence does not lower student attendance penalty
          presences += 1;
          totalCounted += 1;
        }
      });
      const rate = totalCounted > 0 ? Math.round((presences / totalCounted) * 100) : 100;
      return { ...student, attendancePercentage: rate };
    }));

    addNotification({
      title: options?.isCorrection ? 'Frequência Corrigida & Auditada' : 'Chamada Homologada com Sucesso',
      message: options?.isCorrection 
        ? `Retificação registrada para ${newAudits.length} registro(s) com trilha de auditoria formal.`
        : `${presentCount} presentes, ${absentCount} ausentes, ${lateCount} atrasos, ${justifiedCount} justificados.`,
      type: 'system'
    });

    soundManager.playClick();
  };

  const saveStudentAssessmentScore = (params: {
    classGroupId: string;
    studentId: string;
    assessmentTitle: string;
    moduleName: string;
    weight: number;
    maxScore: number;
    score: number;
    date: string;
    teacherName?: string;
  }) => {
    let studentUpdated: Student | null = null;
    setAllStudents(prev => prev.map(student => {
      if (student.id === params.studentId) {
        const existingAssessments = student.assessments || [];
        const existingIndex = existingAssessments.findIndex(
          a => a.title.toLowerCase() === params.assessmentTitle.toLowerCase() && a.moduleName.toLowerCase() === params.moduleName.toLowerCase()
        );

        let newAssessments = [...existingAssessments];
        const newRecord: AssessmentRecord = {
          id: existingIndex >= 0 ? existingAssessments[existingIndex].id : `ass-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          title: params.assessmentTitle,
          moduleName: params.moduleName,
          weight: params.weight,
          maxScore: params.maxScore,
          score: params.score,
          date: params.date,
          teacher: params.teacherName || activeTeacher?.fullName || 'Professor / Formador'
        };

        if (existingIndex >= 0) {
          newAssessments[existingIndex] = newRecord;
        } else {
          newAssessments.push(newRecord);
        }

        // Recalcular média ponderada
        const totalWeight = newAssessments.reduce((sum, a) => sum + (a.weight || 1), 0);
        const weightedScore = newAssessments.reduce((sum, a) => sum + ((a.score / (a.maxScore || 20)) * 20 * (a.weight || 1)), 0);
        const avg = totalWeight > 0 ? Math.round((weightedScore / totalWeight) * 10) / 10 : 0;

        studentUpdated = {
          ...student,
          assessments: newAssessments,
          averageGrade: avg
        };
        return studentUpdated;
      }
      return student;
    }));

    if (studentUpdated) {
      saveStudentToFirestore(studentUpdated)
        .then(() => {
          addNotification({
            title: 'Nota Gravada no Servidor',
            message: `Nota ${params.score}/${params.maxScore} confirmada para "${params.assessmentTitle}".`,
            type: 'system'
          });
          soundManager.playSuccess();
        })
        .catch(err => {
          console.error('Falha ao gravar nota no Firestore:', err);
          addNotification({
            title: 'Erro ao Gravar Nota no Servidor',
            message: `A nota ${params.score}/${params.maxScore} foi mantida apenas localmente; a gravação no Firestore falhou.`,
            type: 'error'
          });
        });
    } else {
      addNotification({
        title: 'Aluno Não Encontrado',
        message: 'Não foi possível localizar o estudante para gravar a nota.',
        type: 'warning'
      });
    }
  };

  // ==========================================================
  // 17. MOTOR DE AVALIAÇÕES E FÓRMULAS DE CÁLCULO
  // ==========================================================
  const addEvaluation = (item: Omit<EvaluationItem, 'id' | 'createdAt'>): string => {
    const id = `eval-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newEval: EvaluationItem = {
      ...item,
      id,
      institutionId: item.institutionId || activeInstitution.id,
      branchId: item.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      scores: item.scores || {},
      createdAt: new Date().toISOString().split('T')[0]
    };
    setAllEvaluations(prev => [newEval, ...prev]);
    addNotification({
      title: 'Nova Avaliação Criada',
      message: `"${newEval.name}" (${newEval.discipline}) cadastrada com peso ${newEval.weight}%.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return id;
  };

  const updateEvaluation = (id: string, updates: Partial<EvaluationItem>) => {
    setAllEvaluations(prev => prev.map(ev => {
      if (ev.id === id) {
        return { ...ev, ...updates };
      }
      return ev;
    }));
    addNotification({
      title: 'Avaliação Atualizada',
      message: 'Parâmetros da avaliação salvos com sucesso.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteEvaluation = (id: string) => {
    setAllEvaluations(prev => prev.filter(ev => ev.id !== id));
    addNotification({
      title: 'Avaliação Excluída',
      message: 'A avaliação foi removida da pauta.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const saveEvaluationScore = (
    evaluationId: string,
    studentId: string,
    score: number,
    maxScore?: number,
    notes?: string
  ) => {
    const student = allStudents.find(s => s.id === studentId);
    const time = new Date().toLocaleString('pt-MZ');
    
    setAllEvaluations(prev => prev.map(ev => {
      if (ev.id === evaluationId) {
        const actualMax = maxScore !== undefined ? maxScore : ev.maxScore;
        const clampedScore = Math.max(0, Math.min(actualMax, score));
        return {
          ...ev,
          scores: {
            ...ev.scores,
            [studentId]: {
              studentId,
              studentName: student?.fullName || studentId,
              score: clampedScore,
              maxScore: actualMax,
              notes: notes !== undefined ? notes : ev.scores[studentId]?.notes,
              updatedAt: time,
              gradedBy: activeTeacher?.fullName || 'Docente'
            }
          }
        };
      }
      return ev;
    }));

    // Sincronizar também no histórico e pauta resumida do aluno
    const targetEval = allEvaluations.find(ev => ev.id === evaluationId);
    if (targetEval && student) {
      saveStudentAssessmentScore({
        classGroupId: targetEval.classGroupId,
        studentId,
        assessmentTitle: targetEval.name,
        moduleName: targetEval.discipline,
        weight: targetEval.weight,
        maxScore: targetEval.maxScore,
        score,
        date: targetEval.date,
        teacherName: targetEval.teacher
      });
    }
  };

  const saveBulkEvaluationScores = (
    evaluationId: string,
    scores: Record<string, { score: number; notes?: string }>
  ) => {
    const time = new Date().toLocaleString('pt-MZ');
    const targetEval = allEvaluations.find(ev => ev.id === evaluationId);
    if (!targetEval) return;

    if (targetEval.status === 'homologada') {
      addNotification({
        title: 'Avaliação Homologada (Bloqueada)',
        message: `Não é permitido alterar notas em lote numa avaliação já homologada ("${targetEval.name}").`,
        type: 'warning'
      });
      return;
    }

    let validCount = 0;
    setAllEvaluations(prev => prev.map(ev => {
      if (ev.id === evaluationId) {
        const nextScores = { ...ev.scores };
        Object.entries(scores).forEach(([stdId, data]) => {
          if (data === null || data === undefined || typeof data.score !== 'number' || Number.isNaN(data.score)) {
            return;
          }
          const student = allStudents.find(s => s.id === stdId);
          const clamped = Math.max(0, Math.min(ev.maxScore, data.score));
          nextScores[stdId] = {
            studentId: stdId,
            studentName: student?.fullName || stdId,
            score: clamped,
            maxScore: ev.maxScore,
            notes: data.notes !== undefined ? data.notes : nextScores[stdId]?.notes,
            updatedAt: time,
            gradedBy: firebaseUser?.displayName || firebaseUser?.email || activeTeacher?.fullName || 'Docente'
          };
          validCount += 1;

          // Atualizar rascunho no registro do estudante (sem homologar automaticamente)
          if (student) {
            saveStudentAssessmentScore({
              classGroupId: targetEval.classGroupId,
              studentId: stdId,
              assessmentTitle: targetEval.name,
              moduleName: targetEval.discipline,
              weight: targetEval.weight,
              maxScore: targetEval.maxScore,
              score: clamped,
              date: targetEval.date,
              teacherName: targetEval.teacher
            });
          }
        });
        return { ...ev, scores: nextScores, status: 'em_lancamento' };
      }
      return ev;
    }));

    addNotification({
      title: 'Rascunho de Notas Guardado',
      message: `${validCount} nota(s) guardada(s) em rascunho ("em lançamento") para "${targetEval.name}". A homologação oficial exige aprovação da Direcção.`,
      type: 'system'
    });
    soundManager.playClick();
  };

  const addCalculationFormula = (formula: Omit<CalculationFormula, 'id' | 'createdAt'>): string => {
    const id = `formula-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newFormula: CalculationFormula = {
      ...formula,
      id,
      institutionId: formula.institutionId || activeInstitution.id,
      createdAt: new Date().toISOString().split('T')[0]
    };

    if (newFormula.isDefault) {
      setAllCalculationFormulas(prev => prev.map(f => ({ ...f, isDefault: false })));
    }

    setAllCalculationFormulas(prev => [newFormula, ...prev]);
    addNotification({
      title: 'Fórmula de Cálculo Registrada',
      message: `Fórmula "${newFormula.name}" adicionada ao motor.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return id;
  };

  const updateCalculationFormula = (id: string, updates: Partial<CalculationFormula>) => {
    setAllCalculationFormulas(prev => prev.map(f => {
      if (f.id === id) {
        return { ...f, ...updates };
      }
      if (updates.isDefault && f.id !== id) {
        return { ...f, isDefault: false };
      }
      return f;
    }));
    addNotification({
      title: 'Fórmula Atualizada',
      message: 'Parâmetros de cálculo gravados.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteCalculationFormula = (id: string) => {
    setAllCalculationFormulas(prev => prev.filter(f => f.id !== id));
    addNotification({
      title: 'Fórmula Removida',
      message: 'Fórmula excluída do motor de avaliações.',
      type: 'system'
    });
    soundManager.playClick();
  };

  // Motor de Cálculo Automático:
  // Executa o cálculo da nota final do aluno baseado nas regras da fórmula selecionada (ou padrão)
  const calculateStudentFinalGrade = (
    studentId: string,
    classGroupId: string,
    discipline?: string,
    period?: string,
    formulaId?: string
  ): StudentCalculatedGrade | null => {
    const student = allStudents.find(s => s.id === studentId);
    if (!student) return null;

    // Localizar fórmula aplicável
    let formula = calculationFormulas.find(f => f.id === formulaId);
    if (!formula && discipline) {
      formula = calculationFormulas.find(f => f.discipline === discipline);
    }
    if (!formula && classGroupId) {
      formula = calculationFormulas.find(f => f.classGroupId === classGroupId);
    }
    if (!formula) {
      formula = calculationFormulas.find(f => f.isDefault) || calculationFormulas[0] || INITIAL_CALCULATION_FORMULAS[0];
    }
    if (!formula) return null;

    // Buscar avaliações da mesma instituição e turma
    let classEvals = evaluations.filter(
      ev => ev.institutionId === activeInstitution.id && ev.classGroupId === classGroupId
    );
    if (discipline && discipline !== 'todas') {
      classEvals = classEvals.filter(ev => ev.discipline === discipline);
    }
    if (period && period !== 'todos') {
      classEvals = classEvals.filter(ev => ev.period === period);
    }

    const componentScores: Record<string, {
      type: AssessmentType;
      label: string;
      weight: number;
      averageScore: number;
      weightedContribution: number;
      count: number;
    }> = {};

    let totalWeightedScore = 0;
    const assessmentsList: {
      id: string;
      name: string;
      type: AssessmentType;
      score: number;
      maxScore: number;
      weight: number;
    }[] = [];

    formula.components.forEach(comp => {
      const matchingEvals = classEvals.filter(ev => ev.type === comp.type);
      let totalNormalized = 0;
      let count = 0;

      matchingEvals.forEach(ev => {
        const studentScore = ev.scores[studentId];
        if (studentScore !== undefined && studentScore.score !== undefined) {
          const normalized = (studentScore.score / (ev.maxScore || 20)) * 20;
          totalNormalized += normalized;
          count += 1;
          assessmentsList.push({
            id: ev.id,
            name: ev.name,
            type: ev.type,
            score: studentScore.score,
            maxScore: ev.maxScore,
            weight: ev.weight
          });
        }
      });

      const avgScore = count > 0 ? totalNormalized / count : 0;
      const contribution = (avgScore * comp.weight) / 100;
      totalWeightedScore += contribution;

      componentScores[comp.type] = {
        type: comp.type,
        label: comp.label || comp.type,
        weight: comp.weight,
        averageScore: Math.round(avgScore * 10) / 10,
        weightedContribution: Math.round(contribution * 100) / 100,
        count
      };
    });

    // Sem avaliações efectivamente lançadas para este aluno: retornar null (NÃO 0 / Reprovado!)
    if (assessmentsList.length === 0) {
      return null;
    }

    const finalScore = Math.round(totalWeightedScore * 10) / 10;

    let status: 'Aprovado' | 'Dispensado' | 'Recurso' | 'Reprovado';
    if (finalScore >= formula.examExemptionScore) {
      status = 'Dispensado';
    } else if (finalScore >= formula.minPassingScore) {
      status = 'Aprovado';
    } else if (finalScore >= (formula.recourseMinScore || 7.0)) {
      status = 'Recurso';
    } else {
      status = 'Reprovado';
    }

    return {
      studentId,
      studentName: student.fullName,
      studentCode: student.code,
      finalScore,
      status,
      componentScores,
      assessmentsList
    };
  };

  // ==========================================================
  // 18. PAUTAS ACADÊMICAS & HOMOLOGAÇÃO
  // ==========================================================
  const homologatePauta = (data: Omit<PautaHomologationRecord, 'id' | 'homologatedAt'>) => {
    const nowStr = new Date().toLocaleString('pt-MZ');
    const existingIndex = allPautaHomologations.findIndex(h => h.pautaKey === data.pautaKey);
    
    if (existingIndex >= 0) {
      setAllPautaHomologations(prev => prev.map((item, idx) => {
        if (idx === existingIndex) {
          return {
            ...item,
            ...data,
            homologatedAt: nowStr
          };
        }
        return item;
      }));
    } else {
      const newRecord: PautaHomologationRecord = {
        ...data,
        id: `homol-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        institutionId: data.institutionId || activeInstitution.id,
        branchId: data.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
        homologatedAt: nowStr
      };
      setAllPautaHomologations(prev => [newRecord, ...prev]);
    }

    addNotification({
      title: data.status === 'HOMOLOGADA' ? 'Pauta Homologada (Apenas Local)' : 'Estado da Pauta Atualizado (Local)',
      message: `A pauta "${data.pautaKey}" foi registada localmente por ${data.homologatedBy || firebaseUser?.displayName || firebaseUser?.email || 'Utilizador autenticado'}. Nota: persistência oficial no servidor Firebase pendente de publicação.`,
      type: 'warning'
    });
    soundManager.playClick();
  };

  const overrideStudentPautaSituation = (
    pautaKey: string,
    studentId: string,
    newSituation: PautaSituacao,
    justification: string,
    previousSituation?: PautaSituacao
  ) => {
    const nowStr = new Date().toLocaleString('pt-MZ');
    const student = allStudents.find(s => s.id === studentId);
    const existingRecord = allPautaHomologations.find(h => h.pautaKey === pautaKey);
    const realActor = firebaseUser?.displayName || firebaseUser?.email || 'Utilizador autenticado';

    const resolvedPrevious: PautaSituacao =
      previousSituation ||
      existingRecord?.overriddenStudents?.[studentId]?.newSituation ||
      'PENDENTE';

    const overrideEntry = {
      studentId,
      previousSituation: resolvedPrevious,
      newSituation,
      justification,
      authorizedBy: realActor,
      authorizedRole: activeRole.toUpperCase(),
      authorizedAt: nowStr
    };

    if (existingRecord) {
      setAllPautaHomologations(prev => prev.map(h => {
        if (h.pautaKey === pautaKey) {
          return {
            ...h,
            overriddenStudents: {
              ...(h.overriddenStudents || {}),
              [studentId]: overrideEntry
            }
          };
        }
        return h;
      }));
    } else {
      const newRecord: PautaHomologationRecord = {
        id: `homol-${Date.now()}`,
        institutionId: activeInstitution.id,
        branchId: activeBranchId !== 'todas' ? activeBranchId : undefined,
        pautaKey,
        scope: 'por_turma',
        status: 'PENDENTE',
        homologatedBy: realActor,
        homologatedRole: activeRole.toUpperCase(),
        homologatedAt: nowStr,
        approvalNotes: 'Deliberação administrativa registada localmente (pendente de homologação e validação no Firebase).',
        overriddenStudents: {
          [studentId]: overrideEntry
        }
      };
      setAllPautaHomologations(prev => [newRecord, ...prev]);
    }

    addNotification({
      title: 'Deliberação Registada (Apenas Local)',
      message: `Situação do formando ${student?.fullName || studentId} alterada de "${resolvedPrevious}" para "${newSituation}". Persistência oficial no servidor Firebase ainda pendente.`,
      type: 'warning'
    });
    soundManager.playClick();
  };

  // ==========================================================
  // 20. MÓDULO DE ESTÁGIOS
  // ==========================================================
  const addInternship = (item: Omit<InternshipContract, 'id' | 'createdAt'>): string => {
    const id = `intern-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newInternship: InternshipContract = {
      ...item,
      id,
      institutionId: item.institutionId || activeInstitution.id,
      branchId: item.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      createdAt: new Date().toISOString().split('T')[0]
    };

    setAllInternships(prev => [newInternship, ...prev]);
    addNotification({
      title: 'Estágio Registado',
      message: `Formando ${newInternship.studentName} vinculado à empresa "${newInternship.company.name}".`,
      type: 'system'
    });
    soundManager.playSuccess();
    return id;
  };

  const updateInternship = (id: string, updates: Partial<InternshipContract>) => {
    setAllInternships(prev => prev.map(intern => {
      if (intern.id === id) {
        return {
          ...intern,
          ...updates,
          updatedAt: new Date().toISOString().split('T')[0]
        };
      }
      return intern;
    }));
    addNotification({
      title: 'Estágio Atualizado',
      message: 'Os dados do processo de estágio foram salvos.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteInternship = (id: string) => {
    setAllInternships(prev => prev.filter(intern => intern.id !== id));
    addNotification({
      title: 'Estágio Removido',
      message: 'O registo de estágio foi excluído do sistema.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const evaluateInternship = (id: string, evaluation: InternshipEvaluation) => {
    setAllInternships(prev => prev.map(intern => {
      if (intern.id === id) {
        const isApproved = evaluation.score >= 10;
        return {
          ...intern,
          evaluation,
          status: isApproved ? 'concluído' : 'concluído',
          updatedAt: new Date().toISOString().split('T')[0],
          generatedDocuments: {
            ...(intern.generatedDocuments || {}),
            fichaAvaliacaoDate: evaluation.evaluationDate,
            ...(isApproved ? { declaracaoConclusaoDate: evaluation.evaluationDate } : {})
          }
        };
      }
      return intern;
    }));

    addNotification({
      title: 'Avaliação de Estágio Registada',
      message: `Nota final de ${evaluation.score}/20 atribuída pelo supervisor da empresa. Parecer: ${evaluation.recommendation}.`,
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const changeInternshipStatus = (id: string, newStatus: InternshipStatus) => {
    setAllInternships(prev => prev.map(intern => {
      if (intern.id === id) {
        return {
          ...intern,
          status: newStatus,
          updatedAt: new Date().toISOString().split('T')[0]
        };
      }
      return intern;
    }));
    addNotification({
      title: 'Estado do Estágio Atualizado',
      message: `Processo de estágio alterado para "${newStatus.toUpperCase()}".`,
      type: 'system'
    });
    soundManager.playClick();
  };

  // ==========================================================
  // 29. MÓDULO FINANCEIRO (CONTAS A RECEBER E CONTAS A PAGAR)
  // ==========================================================
  const addContaReceber = (item: Omit<ContaReceber, 'id' | 'createdAt'>): string => {
    const id = `cr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newConta: ContaReceber = {
      ...item,
      id,
      institutionId: item.institutionId || activeInstitution.id,
      branchId: item.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      totalAmount: (item.amount || 0) + (item.fine || 0) + (item.interest || 0) - (item.discount || 0),
      createdAt: new Date().toISOString()
    };
    setAllContasReceber(prev => [newConta, ...prev]);
    createContaReceberInFirestore(newConta).catch(err => console.warn('Firestore sync contaReceber note:', err));
    addNotification({
      title: 'Conta a Receber Criada',
      message: `${newConta.description} no valor de ${newConta.totalAmount.toLocaleString('pt-MZ')} MTn registrado.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return id;
  };

  const updateContaReceber = (id: string, updates: Partial<ContaReceber>) => {
    setAllContasReceber(prev => prev.map(c => {
      if (c.id === id) {
        const amount = updates.amount !== undefined ? updates.amount : c.amount;
        const fine = updates.fine !== undefined ? updates.fine : c.fine;
        const interest = updates.interest !== undefined ? updates.interest : c.interest;
        const discount = updates.discount !== undefined ? updates.discount : c.discount;
        const totalAmount = amount + fine + interest - discount;
        return {
          ...c,
          ...updates,
          totalAmount,
          updatedAt: new Date().toISOString()
        };
      }
      return c;
    }));
    addNotification({
      title: 'Lançamento Financeiro Atualizado',
      message: 'Dados da conta a receber atualizados com sucesso.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteContaReceber = (id: string) => {
    setAllContasReceber(prev => prev.filter(c => c.id !== id));
    addNotification({
      title: 'Conta a Receber Cancelada/Excluída',
      message: 'O lançamento a receber foi removido do sistema.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const receiveContaPayment = (id: string, paymentData: {
    paidAmount: number;
    paymentMethod: 'Dinheiro' | 'M-Pesa' | 'e-Mola' | 'Ponto24' | 'Transferência Bancária' | 'POS';
    receiptNumber?: string;
    notes?: string;
    registerInCash?: boolean;
    operator?: string;
  }) => {
    const target = allContasReceber.find(c => c.id === id);
    if (!target) return;

    const receipt = paymentData.receiptNumber || `REC-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const today = new Date().toISOString().split('T')[0];

    setAllContasReceber(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          paidAmount: paymentData.paidAmount,
          status: 'pago',
          paymentDate: today,
          paymentMethod: paymentData.paymentMethod,
          receiptNumber: receipt,
          notes: paymentData.notes ? `${c.notes || ''} | ${paymentData.notes}` : c.notes,
          updatedAt: new Date().toISOString()
        };
      }
      return c;
    }));

    // Se o pagamento for registrado em caixa
    if (paymentData.registerInCash !== false) {
      const categoryMap: Record<string, string> = {
        mensalidade: 'Propinas',
        matricula: 'Matrículas',
        inscricao: 'Inscrições',
        cracha: 'Documentos & Crachás',
        certificado: 'Certificados & Diplomas',
        manual: 'Material & Livros',
        uniforme: 'Uniformes & Fardas',
        declaracao: 'Declarações',
        avaliacao: 'Exames & Provas',
        multa: 'Multas & Penalidades',
        outros: 'Outras Receitas'
      };

      const cashMethod = paymentData.paymentMethod === 'Transferência Bancária' 
        ? 'Transferência' 
        : (paymentData.paymentMethod === 'Ponto24' ? 'POS' : paymentData.paymentMethod);

      addCashTransaction({
        institutionId: target.institutionId,
        branchId: target.branchId,
        type: 'entrada',
        amount: paymentData.paidAmount,
        description: `Recebimento: ${target.description} (${target.studentName || target.debtorName || 'Avulso'})`,
        category: categoryMap[target.category] || 'Outros',
        operator: paymentData.operator || firebaseUser?.displayName || 'Tesouraria',
        paymentMethod: cashMethod as any,
        studentName: target.studentName || target.debtorName,
        documentRef: receipt
      });
    }

    if (target.institutionId) {
      const receiptId = target.receiptId || `rcp-${target.id}`;
      settleContaReceberInFirestore(
        target,
        {
          id: receiptId,
          institutionId: target.institutionId,
          contaReceberId: target.id,
          paymentId: target.paymentRecordId || target.id,
          receiptNumber: receipt,
          studentId: target.studentId || 'avulso',
          studentName: target.studentName || target.debtorName || 'Utente',
          studentCode: target.studentCode || 'AVULSO',
          ...(target.studentUserId ? { studentUserId: target.studentUserId } : {}),
          ...(target.guardianUserId ? { guardianUserId: target.guardianUserId } : {}),
          ...(target.guardianUids ? { guardianUids: target.guardianUids } : {}),
          ...(target.guardianEmail ? { guardianEmail: target.guardianEmail } : {}),
          serviceItem: target.category,
          serviceDescription: target.description || target.title,
          amount: paymentData.paidAmount,
          network: paymentData.paymentMethod,
          transactionCode: receipt,
          issuedAt: new Date().toISOString(),
          issuedBy: paymentData.operator || firebaseUser?.displayName || 'Tesouraria',
          issuedByUid: firebaseUser?.uid,
          qrVerificationCode: `SIVERC-REC-${target.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12)}`,
          reprintCount: 0,
          status: 'Emitido'
        },
        {
          paidAmount: paymentData.paidAmount,
          paymentMethod: paymentData.paymentMethod,
          notes: paymentData.notes
        }
      ).catch(err => console.warn('Firestore sync settleContaReceber note:', err));
    }

    addNotification({
      title: 'Pagamento Liquidado com Sucesso',
      message: `Recibo ${receipt} emitido. Valor de ${paymentData.paidAmount.toLocaleString('pt-MZ')} MTn confirmado via ${paymentData.paymentMethod}.`,
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  const addContaPagar = (item: Omit<ContaPagar, 'id' | 'createdAt'>): string => {
    const id = `cp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newConta: ContaPagar = {
      ...item,
      id,
      institutionId: item.institutionId || activeInstitution.id,
      branchId: item.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      createdAt: new Date().toISOString()
    };
    setAllContasPagar(prev => [newConta, ...prev]);
    addNotification({
      title: 'Conta a Pagar Lançada',
      message: `Despesa "${newConta.despesa}" no valor de ${newConta.valor.toLocaleString('pt-MZ')} MTn agendada para ${newConta.data}.`,
      type: 'payment'
    });
    soundManager.playSuccess();
    return id;
  };

  const updateContaPagar = (id: string, updates: Partial<ContaPagar>) => {
    setAllContasPagar(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          ...updates,
          updatedAt: new Date().toISOString()
        };
      }
      return c;
    }));
    addNotification({
      title: 'Conta a Pagar Atualizada',
      message: 'Informações da despesa atualizadas.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteContaPagar = (id: string) => {
    setAllContasPagar(prev => prev.filter(c => c.id !== id));
    addNotification({
      title: 'Despesa Excluída',
      message: 'A conta a pagar foi removida.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const payContaPagar = (id: string, paymentData: {
    paymentMethod: 'Transferência Bancária' | 'M-Pesa' | 'e-Mola' | 'Dinheiro (Caixa)' | 'Cheque' | 'POS';
    paymentDate?: string;
    invoiceNumber?: string;
    notes?: string;
    deductFromCash?: boolean;
    paidBy?: string;
  }) => {
    const target = allContasPagar.find(c => c.id === id);
    if (!target) return;

    const today = paymentData.paymentDate || new Date().toISOString().split('T')[0];

    setAllContasPagar(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'pago',
          paymentDate: today,
          paymentMethod: paymentData.paymentMethod,
          invoiceNumber: paymentData.invoiceNumber || c.invoiceNumber,
          notes: paymentData.notes ? `${c.notes || ''} | ${paymentData.notes}` : c.notes,
          paidBy: paymentData.paidBy || firebaseUser?.displayName || 'Tesouraria',
          updatedAt: new Date().toISOString()
        };
      }
      return c;
    }));

    if (paymentData.deductFromCash || paymentData.paymentMethod === 'Dinheiro (Caixa)') {
      addCashTransaction({
        institutionId: target.institutionId,
        branchId: target.branchId,
        type: 'saida',
        amount: target.valor,
        description: `Saída p/ Pagamento: ${target.despesa} (${target.fornecedor || target.funcionario || target.servico || target.categoria})`,
        category: target.categoria || 'Despesas Gerais',
        operator: paymentData.paidBy || firebaseUser?.displayName || 'Tesoureiro',
        paymentMethod: 'Dinheiro',
        documentRef: paymentData.invoiceNumber || target.invoiceNumber || `DESP-${Date.now().toString().slice(-5)}`
      });
    }

    addNotification({
      title: 'Pagamento Efetuado',
      message: `Despesa "${target.despesa}" liquidada no valor de ${target.valor.toLocaleString('pt-MZ')} MTn via ${paymentData.paymentMethod}.`,
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  // ==========================================================
  // 30. MÓDULO DE PAGAMENTOS (PORTAL EFETUAR PAGAMENTO)
  // ==========================================================
  const submitPayment = (data: Omit<PaymentRecord, 'id' | 'createdAt' | 'status' | 'serviceReleased' | 'auditTrail'>): string => {
    const id = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const resolvedStudent = allStudents.find(s => s.id === data.studentId || s.code === data.studentCode);
    const newRecord: PaymentRecord = {
      ...data,
      id,
      institutionId: data.institutionId || activeInstitution.id,
      branchId: data.branchId || (activeBranchId !== 'todas' ? activeBranchId : undefined),
      studentUserId: data.studentUserId || resolvedStudent?.userId || (toCanonicalRole(activeRole) === 'ALUNO' ? firebaseUser?.uid : undefined),
      guardianUserId: data.guardianUserId || (resolvedStudent as any)?.guardianUserId || (toCanonicalRole(activeRole) === 'RESPONSAVEL' ? firebaseUser?.uid : undefined),
      guardianUids: data.guardianUids || (resolvedStudent as any)?.guardianUids,
      guardianEmail: data.guardianEmail || (resolvedStudent as any)?.guardianEmail,
      submittedByUid: data.submittedByUid || firebaseUser?.uid,
      status: 'PENDENTE DE CONFIRMAÇÃO',
      createdAt: now,
      serviceReleased: false,
      auditTrail: [
        {
          id: `aud-${Date.now()}-1`,
          timestamp: now,
          actorName: data.studentName,
          actorRole: toCanonicalRole(activeRole) === 'RESPONSAVEL' ? 'Encarregado de Educação' : 'Aluno / Formando',
          action: 'Submissão de Pagamento',
          details: `Pagamento submetido via portal: ${data.serviceItem || 'taxa'} (${data.amount.toLocaleString('pt-MZ')} MT via ${data.network}). Código da transação: ${data.transactionCode}. Data: ${data.date} às ${data.time}.`
        }
      ]
    };

    setAllPaymentRecords(prev => [newRecord, ...prev]);

    createPortalPaymentSubmission(newRecord).catch(err =>
      console.warn('Firestore sync submitPayment note:', err)
    );

    addNotification({
      title: 'Pagamento Submetido com Sucesso',
      message: `Comprovativo de ${data.serviceItem || 'pagamento'} (${data.amount.toLocaleString('pt-MZ')} MT via ${data.network}) submetido. Estado: PENDENTE DE CONFIRMAÇÃO.`,
      type: 'payment'
    });
    soundManager.playSuccess();
    return id;
  };

  const approvePayment = (id: string, notes?: string, actorName?: string) => {
    const target = allPaymentRecords.find(p => p.id === id);
    if (!target) return;
    // Garantia idempotente: nunca duplicar recibo nem lançamento para pagamento já aprovado
    if (target.status === 'PAGO' && target.receiptNumber) {
      return;
    }

    const operator = actorName || firebaseUser?.displayName || 'Administrador Financeiro';
    const now = new Date().toISOString();
    const today = now.split('T')[0];
    const receiptNum = target.receiptNumber || `REC-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const receiptId = target.receiptId || `rcp-${target.id}`;

    // 1. Encontrar o aluno para atualizar saldo, adicionar recibo e auditoria
    const student = allStudents.find(s => s.id === target.studentId || s.code === target.studentCode);
    const balanceBefore = student?.balanceOwing ?? 0;
    const balanceAfter = Math.max(0, balanceBefore - target.amount);

    const serviceMessage = target.serviceDescription || (target.serviceItem ? PAYMENT_SERVICE_CATALOG[target.serviceItem]?.serviceReleaseDetail : undefined) || `Serviço "${target.serviceItem || 'pagamento'}" liberado com sucesso.`;

    const approvalAuditEntry: PaymentAuditEntry = {
      id: `aud-${Date.now()}-app`,
      timestamp: now,
      actorName: operator,
      actorRole: 'Administrador Financeiro',
      action: 'Aprovação de Pagamento & Liberação de Serviço',
      details: `Pagamento homologado: ${target.serviceItem || 'serviço'} no valor de ${target.amount.toLocaleString('pt-MZ')} MT (${target.network} - Tx: ${target.transactionCode}). Recibo ${receiptNum} gerado. Saldo discente atualizado de ${balanceBefore} MT para ${balanceAfter} MT. Serviço liberado: ${serviceMessage}. ${notes ? 'Obs: ' + notes : ''}`
    };
    const nextAuditTrail = [approvalAuditEntry, ...(target.auditTrail || [])];

    // 2. Atualizar o registro do pagamento
    setAllPaymentRecords(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          status: 'PAGO',
          reviewedBy: operator,
          reviewedAt: now,
          receiptNumber: receiptNum,
          receiptId,
          serviceReleased: true,
          serviceReleasedAt: now,
          serviceReleaseMessage: serviceMessage,
          balanceBefore,
          balanceAfter,
          ...(notes ? { adminNotes: notes } : {}),
          auditTrail: nextAuditTrail
        };
      }
      return p;
    }));

    // 3. Atualizar aluno (saldo, recibos, auditoria)
    if (student) {
      const studentReceipt: StudentReceiptRecord = {
        id: receiptId,
        receiptNumber: receiptNum,
        date: target.date || today,
        amount: target.amount,
        description: `Pagamento de ${target.serviceItem || 'serviço'} via ${target.network} (Tx: ${target.transactionCode})`,
        paymentMethod: target.network === 'M-Pesa' ? 'M-Pesa' : target.network === 'e-Mola' ? 'e-Mola' : (target.network as any),
        status: 'Emitido',
        qrVerificationCode: `SIVERC-REC-${target.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12)}`
      };

      const studentAudit: StudentAuditEntry = {
        id: `aud-stu-${Date.now()}`,
        timestamp: now,
        actorName: operator,
        actorRole: 'Administrador Financeiro',
        action: 'Homologação de Pagamento e Liberação de Serviço',
        details: `Pagamento de ${target.serviceItem || 'serviço'} no valor de ${target.amount.toLocaleString('pt-MZ')} MT (Rede: ${target.network}, Tx: ${target.transactionCode}) APROVADO. Recibo ${receiptNum} emitido. Saldo atualizado de ${balanceBefore} MT para ${balanceAfter} MT.`
      };

      setAllStudents(prev => prev.map(s => {
        if (s.id === student.id) {
          const newBalance = Math.max(0, (s.balanceOwing || 0) - target.amount);
          const alreadyHasReceipt = (s.receipts || []).some(r => r.id === receiptId || r.receiptNumber === receiptNum);
          return {
            ...s,
            balanceOwing: newBalance,
            paymentStatus: newBalance === 0 ? 'Pago' : (s.paymentStatus === 'Atrasado' ? 'Pendente' : s.paymentStatus),
            receipts: alreadyHasReceipt ? (s.receipts || []) : [studentReceipt, ...(s.receipts || [])],
            auditTrail: [studentAudit, ...(s.auditTrail || [])]
          };
        }
        return s;
      }));
    }

    // 4. Registrar no Caixa Escolar do Dia apenas se não existir movimento para este recibo
    const categoryMap: Record<string, string> = {
      mensalidade: 'Propinas',
      inscrição: 'Inscrições',
      crachá: 'Documentos & Crachás',
      certificado: 'Certificados & Diplomas',
      manual: 'Material & Livros',
      uniforme: 'Uniformes & Fardas',
      declaração: 'Declarações',
      avaliação: 'Exames & Provas',
      multa: 'Multas & Penalidades',
      outros: 'Outras Receitas'
    };

    const existingCashTx = (allCashSessions || []).some(sess =>
      (sess.transactions || []).some(tx => tx.documentRef === receiptNum)
    );
    if (!existingCashTx) {
      addCashTransaction({
        institutionId: target.institutionId,
        branchId: target.branchId,
        type: 'entrada',
        amount: target.amount,
        description: `Pagamento Homologado: ${target.serviceItem || 'serviço'} - ${target.studentName} (${target.network} Tx: ${target.transactionCode})`,
        category: (target.serviceItem && categoryMap[target.serviceItem]) || 'Outros',
        operator,
        paymentMethod: target.network === 'M-Pesa' ? 'M-Pesa' : target.network === 'e-Mola' ? 'e-Mola' : (target.network as any),
        studentName: target.studentName,
        documentRef: receiptNum
      });
    }

    // 5. Se houver Conta a Receber pendente correspondente (por contaReceberId ou studentId+category), dar baixa
    let matchedContaId = target.contaReceberId;
    setAllContasReceber(prev => prev.map(c => {
      const isDirectMatch = matchedContaId ? c.id === matchedContaId : (c.studentId === target.studentId && c.status === 'pendente' && c.category === target.serviceItem);
      if (isDirectMatch && c.status !== 'pago') {
        matchedContaId = c.id;
        return {
          ...c,
          status: 'pago',
          paidAmount: target.amount,
          paymentDate: today,
          paymentMethod: target.network,
          receiptNumber: receiptNum,
          receiptId,
          paymentRecordId: target.id,
          notes: `${c.notes || ''} | Baixa automática via aprovação (${target.transactionCode})`,
          updatedAt: now
        };
      }
      return c;
    }));

    approvePortalPaymentIdempotent({
      payment: { ...target, ...(matchedContaId ? { contaReceberId: matchedContaId } : {}) },
      operatorName: operator,
      operatorUid: firebaseUser?.uid,
      receiptNumber: receiptNum,
      serviceReleaseMessage: serviceMessage,
      balanceBefore,
      balanceAfter,
      auditTrail: nextAuditTrail,
      notes
    }).catch(err => console.warn('Firestore sync approvePayment note:', err));

    addNotification({
      title: 'Pagamento Aprovado e Serviço Liberado',
      message: `Recibo ${receiptNum} emitido com sucesso para ${target.studentName}. Saldo atualizado e serviço "${target.serviceItem || 'pagamento'}" liberado.`,
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  const rejectPayment = (id: string, rejectionReason: string, actorName?: string) => {
    const target = allPaymentRecords.find(p => p.id === id);
    if (!target) return;

    const operator = actorName || firebaseUser?.displayName || 'Administrador Financeiro';
    const now = new Date().toISOString();

    const rejectAuditEntry: PaymentAuditEntry = {
      id: `aud-${Date.now()}-rej`,
      timestamp: now,
      actorName: operator,
      actorRole: 'Administrador Financeiro',
      action: 'Rejeição de Pagamento',
      details: `Pagamento de ${target.serviceItem || 'serviço'} (${target.amount.toLocaleString('pt-MZ')} MT) foi REJEITADO. Motivo formal: "${rejectionReason}".`
    };
    const nextAuditTrail = [rejectAuditEntry, ...(target.auditTrail || [])];

    setAllPaymentRecords(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          status: 'REJEITADO',
          reviewedBy: operator,
          reviewedAt: now,
          rejectionReason,
          auditTrail: nextAuditTrail
        };
      }
      return p;
    }));

    rejectPortalPayment(target, rejectionReason, operator, nextAuditTrail).catch(err =>
      console.warn('Firestore sync rejectPayment note:', err)
    );

    // Auditoria no aluno
    const student = allStudents.find(s => s.id === target.studentId);
    if (student) {
      const studentAudit: StudentAuditEntry = {
        id: `aud-stu-${Date.now()}`,
        timestamp: now,
        actorName: operator,
        actorRole: 'Administrador Financeiro',
        action: 'Rejeição de Comprovativo de Pagamento',
        details: `Submissão de pagamento (${target.serviceItem || 'serviço'}, ${target.amount.toLocaleString('pt-MZ')} MT) rejeitada por inconsistência. Motivo: ${rejectionReason}`
      };
      setAllStudents(prev => prev.map(s => s.id === student.id ? { ...s, auditTrail: [studentAudit, ...(s.auditTrail || [])] } : s));
    }

    addNotification({
      title: 'Pagamento Rejeitado',
      message: `A submissão de ${target.studentName} (${target.serviceItem || 'pagamento'}) foi marcada como REJEITADA. Motivo: ${rejectionReason}`,
      type: 'payment'
    });
    soundManager.playError();
  };

  const requestPaymentCorrection = (id: string, correctionNotes: string, actorName?: string) => {
    const target = allPaymentRecords.find(p => p.id === id);
    if (!target) return;

    const operator = actorName || firebaseUser?.displayName || 'Administrador Financeiro';
    const now = new Date().toISOString();

    const correctionAuditEntry: PaymentAuditEntry = {
      id: `aud-${Date.now()}-cor`,
      timestamp: now,
      actorName: operator,
      actorRole: 'Administrador Financeiro',
      action: 'Solicitação de Correção de Pagamento',
      details: `Solicitada correção ao formando para ${target.serviceItem || 'serviço'} (${target.amount.toLocaleString('pt-MZ')} MT). Instruções: "${correctionNotes}".`
    };
    const nextAuditTrail = [correctionAuditEntry, ...(target.auditTrail || [])];

    setAllPaymentRecords(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          status: 'CORREÇÃO SOLICITADA',
          reviewedBy: operator,
          reviewedAt: now,
          correctionNotes,
          auditTrail: nextAuditTrail
        };
      }
      return p;
    }));

    requestCorrectionPortalPayment(target, correctionNotes, operator, nextAuditTrail).catch(err =>
      console.warn('Firestore sync requestCorrection note:', err)
    );

    // Auditoria no aluno
    const student = allStudents.find(s => s.id === target.studentId);
    if (student) {
      const studentAudit: StudentAuditEntry = {
        id: `aud-stu-${Date.now()}`,
        timestamp: now,
        actorName: operator,
        actorRole: 'Administrador Financeiro',
        action: 'Solicitação de Correção em Comprovativo',
        details: `Solicitada retificação do comprovativo de ${target.serviceItem || 'serviço'}. Instruções da tesouraria: ${correctionNotes}`
      };
      setAllStudents(prev => prev.map(s => s.id === student.id ? { ...s, auditTrail: [studentAudit, ...(s.auditTrail || [])] } : s));
    }

    addNotification({
      title: 'Correção de Pagamento Solicitada',
      message: `Orientação de retificação enviada para ${target.studentName}. O estado foi atualizado para CORREÇÃO SOLICITADA.`,
      type: 'payment'
    });
    soundManager.playClick();
  };

  const resubmitPayment = (id: string, updates: { transactionCode: string; amount: number; date: string; time: string; network: PaymentNetwork; proofUrl?: string; proofFileName?: string }) => {
    const target = allPaymentRecords.find(p => p.id === id);
    const now = new Date().toISOString();
    let nextAuditTrail: PaymentAuditEntry[] | undefined;

    setAllPaymentRecords(prev => prev.map(p => {
      if (p.id === id) {
        const audit: PaymentAuditEntry = {
          id: `aud-${Date.now()}-resub`,
          timestamp: now,
          actorName: p.studentName,
          actorRole: toCanonicalRole(activeRole) === 'RESPONSAVEL' ? 'Encarregado de Educação' : 'Aluno / Formando',
          action: 'Reenvio de Pagamento com Correção',
          details: `Pagamento retificado pelo formando. Novo código: ${updates.transactionCode}, Valor: ${updates.amount} MT, Rede: ${updates.network}. Estado retornado para PENDENTE DE CONFIRMAÇÃO.`
        };
        nextAuditTrail = [audit, ...(p.auditTrail || [])];
        return {
          ...p,
          ...updates,
          status: 'PENDENTE DE CONFIRMAÇÃO',
          correctionNotes: undefined,
          reviewedBy: undefined,
          reviewedAt: undefined,
          auditTrail: nextAuditTrail
        };
      }
      return p;
    }));

    if (target?.institutionId) {
      resubmitPortalPayment(id, {
        institutionId: target.institutionId,
        studentId: target.studentId,
        studentUserId: target.studentUserId,
        guardianUserId: target.guardianUserId,
        ...updates,
        auditTrail: nextAuditTrail
      }).catch(err => console.warn('Firestore sync resubmitPayment note:', err));
    }

    addNotification({
      title: 'Pagamento Retificado e Reenviado',
      message: 'Os novos dados foram salvos. O pagamento voltou para PENDENTE DE CONFIRMAÇÃO pela tesouraria.',
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  const deletePaymentRecord = (id: string) => {
    setAllPaymentRecords(prev => prev.filter(p => p.id !== id));
    addNotification({
      title: 'Registro de Pagamento Removido',
      message: 'O registro foi excluído do histórico.',
      type: 'system'
    });
  };

  const recordReceiptReprint = (id: string, operatorName?: string) => {
    const target = allPaymentRecords.find(p => p.id === id);
    const now = new Date().toISOString();
    const operator = operatorName || firebaseUser?.displayName || 'Operador da Tesouraria';
    let nextCountResolved = (target?.reprintCount || 0) + 1;
    let nextAuditTrail: PaymentAuditEntry[] = target?.auditTrail || [];

    setAllPaymentRecords(prev => prev.map(p => {
      if (p.id === id) {
        const nextCount = (p.reprintCount || 0) + 1;
        nextCountResolved = nextCount;
        const audit: PaymentAuditEntry = {
          id: `aud-${Date.now()}-reprint`,
          timestamp: now,
          actorName: operator,
          actorRole: 'Tesouraria Escolar',
          action: 'Reimpressão de Recibo Oficial (2ª Via)',
          details: `Emissão de 2ª via do recibo oficial por ${operator}. Reimpressão #${nextCount} autorizada sem alteração de valores ou duplicação de pagamento.`
        };
        nextAuditTrail = [audit, ...(p.auditTrail || [])];
        return {
          ...p,
          reprintCount: nextCount,
          lastReprintedAt: now,
          lastReprintedBy: operator,
          auditTrail: nextAuditTrail
        };
      }
      return p;
    }));

    if (target?.institutionId) {
      incrementReceiptReprint(target, operator, nextCountResolved, nextAuditTrail).catch(err =>
        console.warn('Firestore sync reprint note:', err)
      );
    }
  };

  // Portaria & Controlo de Acesso (com Fuso Africa/Maputo, WhatsApp honesto e tratamento de falha Firestore)
  const logGateAccess = (
    studentId: string, 
    type: 'entrada' | 'saida' | 'barrado',
    customLocation?: string,
    customOperator?: string,
    _sendNotification: boolean = true,
    customMessage?: string,
    blockReason?: string
  ): GateAccessLog | null => {
    const student = allStudents.find(s => s.id === studentId && s.institutionId === activeInstitution.id);
    if (!student) return null;

    const maputoNow = getMaputoDateTimeInfo();
    const dateStr = maputoNow.ddMmYyyy;
    const timeStr = maputoNow.timeStr;
    const hourOnly = maputoNow.timeStr.slice(0, 5);
    const fullTimestamp = `${dateStr} ${timeStr}`;

    const targetBranch = activeBranchId !== 'todas' ? activeBranchId : (student.branchId || activeInstitution.branches?.[0]?.id || 'branch-default');
    const centerName = resolveInstitutionIdentity(activeInstitution).officialName || activeInstitution.name;
    const guardian = getStudentGuardianContact(student);
    const generatedNotif = buildGateWhatsAppNotification({
      student,
      institutionName: centerName,
      action: type,
      timeStr: hourOnly,
      monthLabel: maputoNow.monthLabel,
      blockReason
    });

    const notificationMessage = customMessage || generatedNotif.message;

    const operatorName = customOperator || firebaseUser?.displayName || (activeRole === 'superadmin' ? 'Super Administrador' : 'Portaria / Secretaria');
    const locationName = customLocation || 'Portão Principal';
    const logId = `acc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const log: GateAccessLog = {
      id: logId,
      institutionId: activeInstitution.id,
      institutionName: centerName,
      branchId: targetBranch,
      location: locationName,
      studentId: student.id,
      studentCode: student.code,
      studentName: student.fullName,
      courseName: student.courseName,
      classGroupName: student.classGroupName,
      photoUrl: student.photoUrl || '',
      guardianPhone: guardian.guardianPhone,
      guardianName: guardian.guardianName,
      date: dateStr,
      time: timeStr,
      timestamp: fullTimestamp,
      type,
      ...(blockReason ? { blockReason } : {}),
      operator: operatorName,
      operatorRole: activeRole,
      whatsappStatus: 'pendente',
      notificationSent: false,
      notificationMessage,
      persistenceStatus: 'local_only',
      confirmed: type !== 'barrado'
    };

    setAllAccessLogs(prev => [log, ...prev]);

    saveAccessLogToFirestore(log)
      .then(() => {
        setAllAccessLogs(prev =>
          prev.map(item => (item.id === logId ? { ...item, persistenceStatus: 'saved' } : item))
        );
      })
      .catch(err => {
        const errMsg = err?.message || 'Sem ligação ou permissão Firestore insuficiente ao gravar movimento.';
        console.warn('Firestore sync gate access failed:', err);
        setAllAccessLogs(prev =>
          prev.map(item =>
            item.id === logId
              ? { ...item, persistenceStatus: 'error', persistenceError: errMsg }
              : item
          )
        );
        addNotification({
          title: 'Falha ao Sincronizar Portaria no Servidor',
          message: `Movimento de ${student.fullName} guardado apenas localmente (${errMsg}).`,
          type: 'alert'
        });
      });

    addNotification({
      title:
        type === 'entrada'
          ? 'Portaria: Entrada Confirmada'
          : type === 'saida'
          ? 'Portaria: Saída Registada'
          : 'Portaria: Acesso Barrado (Mensalidade)',
      message: notificationMessage,
      type: type === 'barrado' ? 'alert' : 'system'
    });

    if (type === 'barrado') {
      soundManager.playError();
    } else {
      soundManager.playSuccess();
    }
    return log;
  };

  const markGateWhatsAppLinkOpened = (logId: string) => {
    if (!logId) return;
    let updatedRecord: GateAccessLog | null = null;
    setAllAccessLogs(prev =>
      prev.map(item => {
        if (item.id !== logId) return item;
        updatedRecord = {
          ...item,
          whatsappStatus: 'link_aberto',
          notificationSent: true
        };
        return updatedRecord;
      })
    );

    if (updatedRecord) {
      saveAccessLogToFirestore(updatedRecord).catch(err =>
        console.warn('Firestore update WhatsApp link status note:', err)
      );
    }

    setAllInstitutions(prev =>
      prev.map(inst => {
        if (inst.id === activeInstitution.id && inst.whatsAppConfig) {
          return {
            ...inst,
            whatsAppConfig: {
              ...inst.whatsAppConfig,
              dailyMessagesSent: inst.whatsAppConfig.dailyMessagesSent + 1,
              lastSync: 'Agora mesmo'
            }
          };
        }
        return inst;
      })
    );
  };

  const confirmStudentEntry = (studentId: string) => {
    return logGateAccess(studentId, 'entrada');
  };

  const updateWhatsAppConfig = (updates: Partial<WhatsAppConnection>) => {
    setAllInstitutions(prev => prev.map(inst => {
      if (inst.id === activeInstitution.id) {
        return {
          ...inst,
          whatsAppConfig: {
            ...(inst.whatsAppConfig || {
              institutionId: inst.id,
              status: 'conectado',
              instanceName: `${inst.code}_WhatsApp`,
              phoneNumber: inst.phone,
              dailyMessagesSent: 0,
              lastSync: 'Agora mesmo'
            }),
            ...updates
          }
        };
      }
      return inst;
    }));

    addNotification({
      title: 'Configurações do WhatsApp Atualizadas',
      message: 'Instância da instituição e parâmetros de envio salvos.',
      type: 'system'
    });
  };

  // 35. CAMADA DE INTEGRAÇÃO WHATSAPP & POLÍTICAS DO PROVEDOR
  const sendDirectWhatsAppMessage = (params: { 
    recipientPhone: string; 
    recipientName: string; 
    recipientType?: 'aluno' | 'encarregado' | 'professor' | 'funcionario' | 'outro'; 
    category: WhatsAppTemplateCategory; 
    message: string; 
    source?: 'manual' | 'campanha' | 'automacao' | 'portaria' | 'tesouraria'; 
    documentAttachment?: { name: string; type: string; url?: string }; 
    openDirectlyInWeb?: boolean 
  }): { success: boolean; error?: string } => {
    // 1. Verificar conexão do WhatsApp da instituição
    const isConn = whatsappConfig.isConnected ?? (whatsappConfig.status === 'conectado');
    if (!isConn) {
      const err = `A instituição "${activeInstitution.name}" não possui dispositivo WhatsApp conectado. Conecte o WhatsApp na aba Conexão.`;
      addNotification({
        title: 'Falha no Disparo WhatsApp',
        message: err,
        type: 'system'
      });
      return { success: false, error: err };
    }

    // 2. Verificar Consentimento / Opt-out
    const cleanPhone = params.recipientPhone.replace(/[^0-9+]/g, '');
    const consent = allWhatsAppConsents.find(c => 
      c.institutionId === activeInstitution.id && 
      (c.phone.replace(/[^0-9]/g, '') === cleanPhone.replace(/[^0-9]/g, ''))
    );
    if (consent && !consent.optIn) {
      const err = `Envio cancelado: o número ${params.recipientPhone} solicitou opt-out e bloqueio de notificações desta instituição.`;
      const logEntry: WhatsAppMessageLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        institutionId: activeInstitution.id,
        recipientName: params.recipientName,
        recipientPhone: params.recipientPhone,
        recipientType: params.recipientType || 'aluno',
        category: params.category,
        message: params.message,
        status: 'opt_out',
        sentAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
        source: params.source || 'manual',
        errorReason: 'Opt-out solicitado pelo destinatário'
      };
      setAllWhatsAppLogs(prev => [logEntry, ...prev]);
      return { success: false, error: err };
    }

    // 3. Verificar limite diário de mensagens (proteção contra ban)
    const currentSent = whatsappConfig.dailyMessagesSent || 0;
    const limit = whatsappConfig.dailyLimit || 500;
    if (currentSent >= limit) {
      const err = `Limite seguro diário atingido (${currentSent}/${limit} mensagens enviadas hoje). Para evitar bloqueio do provedor, aguarde o próximo dia.`;
      addNotification({
        title: 'Limite Diário do WhatsApp Atingido',
        message: err,
        type: 'system'
      });
      return { success: false, error: err };
    }

    // 4. Montar mensagem final com rodapé de opt-out (se configurado)
    let finalMessage = params.message;
    if (whatsappConfig.appendOptOutNotice && whatsappConfig.optOutText) {
      finalMessage = `${finalMessage}\n\n_${whatsappConfig.optOutText}_`;
    }

    // 5. Registrar Log de Sucesso
    const newLog: WhatsAppMessageLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      institutionId: activeInstitution.id,
      recipientName: params.recipientName,
      recipientPhone: params.recipientPhone,
      recipientType: params.recipientType || 'aluno',
      category: params.category,
      message: finalMessage,
      status: 'enviado',
      sentAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      source: params.source || 'manual',
      documentAttachment: params.documentAttachment
    };
    setAllWhatsAppLogs(prev => [newLog, ...prev]);

    // 6. Atualizar contador diário da instituição
    updateWhatsAppConfig({
      dailyMessagesSent: currentSent + 1,
      lastSync: 'Hoje às ' + new Date().toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit' })
    });

    // 7. Se solicitado abrir no Web/App
    if (params.openDirectlyInWeb) {
      openWhatsAppMessage(params.recipientPhone, finalMessage);
    }

    try {
      soundManager?.playSuccess?.();
    } catch {
      // ignore
    }
    return { success: true };
  };

  const createWhatsAppTemplate = (template: Omit<WhatsAppMessageTemplate, 'id' | 'updatedAt' | 'institutionId'>) => {
    const newTmpl: WhatsAppMessageTemplate = {
      ...template,
      id: `tmpl-${Date.now()}`,
      institutionId: activeInstitution.id,
      updatedAt: new Date().toISOString().substring(0, 10)
    };
    setAllWhatsAppTemplates(prev => [...prev, newTmpl]);
    addNotification({
      title: 'Template WhatsApp Salvo',
      message: `O modelo "${template.name}" foi registrado com sucesso.`,
      type: 'system'
    });
  };

  const updateWhatsAppTemplate = (id: string, updates: Partial<WhatsAppMessageTemplate>) => {
    setAllWhatsAppTemplates(prev => prev.map(t => {
      if (t.id === id) {
        return {
          ...t,
          ...updates,
          updatedAt: new Date().toISOString().substring(0, 10)
        };
      }
      return t;
    }));
  };

  const deleteWhatsAppTemplate = (id: string) => {
    setAllWhatsAppTemplates(prev => prev.filter(t => t.id !== id));
    addNotification({
      title: 'Template Removido',
      message: 'O modelo de mensagem foi excluído.',
      type: 'system'
    });
  };

  const createWhatsAppCampaign = (campaign: Omit<WhatsAppCampaign, 'id' | 'createdAt' | 'sentCount' | 'failedCount' | 'status' | 'institutionId'>) => {
    const newCamp: WhatsAppCampaign = {
      ...campaign,
      id: `camp-${Date.now()}`,
      institutionId: activeInstitution.id,
      sentCount: 0,
      failedCount: 0,
      status: 'rascunho',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAllWhatsAppCampaigns(prev => [newCamp, ...prev]);
    addNotification({
      title: 'Campanha Criada',
      message: `Campanha "${campaign.title}" salva como rascunho.`,
      type: 'system'
    });
  };

  const executeWhatsAppCampaign = async (campaignId: string): Promise<{ sent: number; failed: number }> => {
    const campaign = allWhatsAppCampaigns.find(c => c.id === campaignId);
    if (!campaign) return { sent: 0, failed: 0 };

    setAllWhatsAppCampaigns(prev => prev.map(c => c.id === campaignId ? { ...c, status: 'enviando' } : c));

    // Filtrar destinatários conforme o público-alvo
    let targets: { name: string; phone: string; type: 'aluno' | 'encarregado' | 'professor' | 'funcionario' | 'outro' }[] = [];
    if (campaign.targetAudience === 'inadimplentes') {
      targets = students.filter(s => s.paymentStatus === 'Atrasado' || s.paymentStatus === 'Pendente').map(s => ({
        name: s.fullName,
        phone: s.guardianPhone || s.phone,
        type: 'aluno'
      }));
    } else if (campaign.targetAudience === 'aniversariantes') {
      targets = students.slice(0, 5).map(s => ({
        name: s.fullName,
        phone: s.phone,
        type: 'aluno'
      }));
    } else if (campaign.targetAudience === 'professores') {
      targets = teachers.map(t => ({
        name: t.fullName,
        phone: t.phone,
        type: 'professor'
      }));
    } else {
      targets = students.map(s => ({
        name: s.fullName,
        phone: s.phone,
        type: 'aluno'
      }));
    }

    let sent = 0;
    let failed = 0;

    for (const target of targets) {
      const vars = {
        nome: target.name,
        instituicao: activeInstitution.name,
        valor: '4.500 MT',
        mes: 'Setembro/2026',
        telefone_instituicao: activeInstitution.phone,
        chave_pagamento: activeInstitution.phone
      };
      const text = interpolateWhatsAppVariables(campaign.messageText, vars);
      const res = sendDirectWhatsAppMessage({
        recipientName: target.name,
        recipientPhone: target.phone,
        recipientType: target.type,
        category: campaign.category,
        message: text,
        source: 'campanha'
      });
      if (res.success) {
        sent++;
      } else {
        failed++;
      }
    }

    setAllWhatsAppCampaigns(prev => prev.map(c => c.id === campaignId ? {
      ...c,
      status: 'concluido',
      totalRecipients: targets.length,
      sentCount: sent,
      failedCount: failed,
      completedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    } : c));

    addNotification({
      title: 'Campanha Concluída',
      message: `Campanha "${campaign.title}": ${sent} enviadas, ${failed} falhas/bloqueios.`,
      type: 'system'
    });

    return { sent, failed };
  };

  const createWhatsAppAutomation = (rule: Omit<WhatsAppAutomationRule, 'id' | 'institutionId' | 'totalTriggeredCount'>) => {
    const newRule: WhatsAppAutomationRule = {
      ...rule,
      id: `auto-${Date.now()}`,
      institutionId: activeInstitution.id,
      totalTriggeredCount: 0
    };
    setAllWhatsAppAutomations(prev => [...prev, newRule]);
    addNotification({
      title: 'Automação Registrada',
      message: `A regra "${rule.title}" foi configurada com sucesso.`,
      type: 'system'
    });
  };

  const toggleWhatsAppAutomation = (id: string, enabled: boolean) => {
    setAllWhatsAppAutomations(prev => prev.map(a => a.id === id ? { ...a, enabled } : a));
  };

  const runWhatsAppAutomationNow = async (ruleId: string): Promise<{ triggeredCount: number }> => {
    const rule = allWhatsAppAutomations.find(r => r.id === ruleId);
    if (!rule) return { triggeredCount: 0 };

    let count = 0;
    if (rule.triggerType === 'aniversario_dia') {
      const bdays = students.slice(0, 3);
      for (const s of bdays) {
        const text = interpolateWhatsAppVariables(
          rule.customMessage || 'Feliz aniversário, {{nome}}! A {{instituicao}} deseja-lhe um excelente dia.',
          { nome: s.fullName, instituicao: activeInstitution.name }
        );
        sendDirectWhatsAppMessage({
          recipientName: s.fullName,
          recipientPhone: s.phone,
          category: 'aniversario',
          message: text,
          source: 'automacao'
        });
        count++;
      }
    } else if (rule.triggerType === 'cobranca_vencido' || rule.triggerType === 'cobranca_vencendo' || rule.triggerType === 'cobranca_preventiva') {
      const late = students.filter(s => s.paymentStatus === 'Atrasado');
      for (const s of late) {
        const text = interpolateWhatsAppVariables(
          rule.customMessage || 'Olá {{nome}}, informamos que existe uma mensalidade pendente no valor de {{valor}}.',
          { nome: s.fullName, valor: '4.500 MT', instituicao: activeInstitution.name }
        );
        sendDirectWhatsAppMessage({
          recipientName: s.fullName,
          recipientPhone: s.guardianPhone || s.phone,
          category: 'cobranca',
          message: text,
          source: 'automacao'
        });
        count++;
      }
    } else {
      count = 2; // Simula disparo para outros gatilhos elegíveis
    }

    setAllWhatsAppAutomations(prev => prev.map(r => r.id === ruleId ? {
      ...r,
      totalTriggeredCount: r.totalTriggeredCount + count,
      lastExecutedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    } : r));

    addNotification({
      title: 'Automação Executada',
      message: `Regra "${rule.title}" acionou ${count} disparos automáticos.`,
      type: 'system'
    });

    return { triggeredCount: count };
  };

  const updateWhatsAppConsent = (phone: string, name: string, optIn: boolean, reason?: string) => {
    setAllWhatsAppConsents(prev => {
      const cleanPhone = phone.replace(/[^0-9+]/g, '');
      const filtered = prev.filter(c => c.phone !== cleanPhone);
      return [
        ...filtered,
        {
          id: `cst-${Date.now()}`,
          institutionId: activeInstitution.id,
          phone: cleanPhone,
          name,
          optIn,
          updatedAt: new Date().toISOString().substring(0, 10),
          reason
        }
      ];
    });
    addNotification({
      title: 'Consentimento Atualizado',
      message: `Número ${phone} definido como ${optIn ? 'Autorizado (Opt-in)' : 'Bloqueado (Opt-out)'}.`,
      type: 'system'
    });
  };

  const simulateWhatsAppPairing = async (method: 'qr' | 'code', phoneNumber?: string): Promise<{ success: boolean; pairingCode?: string }> => {
    if (method === 'code') {
      const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      let code = '';
      for (let i = 0; i < 8; i++) {
        if (i === 4) code += '-';
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      updateWhatsAppConfig({
        status: 'pareando_codigo',
        pairingCode: code,
        phoneNumber: phoneNumber || activeInstitution.phone
      });
      return { success: true, pairingCode: code };
    }

    // QR Code simulation
    updateWhatsAppConfig({
      status: 'aguardando_qr'
    });
    return { success: true };
  };

  const disconnectWhatsAppDevice = () => {
    updateWhatsAppConfig({
      status: 'desconectado',
      isConnected: false,
      pairingCode: undefined
    });
    addNotification({
      title: 'Sessão WhatsApp Encerrada',
      message: `A instância de ${activeInstitution.name} foi desconectada com segurança.`,
      type: 'system'
    });
  };

  const updateFinancialSettings = (settings: Partial<FinancialSettings>) => {
    updateInstitutionFinancialSettings(settings);
  };

  // ==========================================================
  // 21. MÓDULO DE CONTRATOS & TERMOS OFICIAIS
  // ==========================================================
  const saveContractTemplate = (template: ContractTemplate) => {
    if (!activeInstitution?.id) return;
    if (!hasActivePermission('contratos.template_manage') && !hasActivePermission('contratos.edit')) {
      addNotification({
        title: 'Sem Permissão',
        message: 'O seu perfil não pode alterar modelos de contrato.',
        type: 'system'
      });
      return;
    }
    if (template.institutionId && template.institutionId !== activeInstitution.id) {
      addNotification({
        title: 'Isolamento Multi-Tenant',
        message: 'Não é permitido alterar modelos de contrato de outra instituição.',
        type: 'system'
      });
      return;
    }
    const isSharedDefault = !template.institutionId || template.isDefault;
    const scopedTemplate: ContractTemplate = isSharedDefault
      ? {
          ...template,
          id: `tpl-${activeInstitution.id}-${Date.now()}`,
          institutionId: activeInstitution.id,
          isDefault: false,
          version: 'v1.0',
          updatedAt: new Date().toISOString().split('T')[0]
        }
      : { ...template, institutionId: activeInstitution.id };

    setContractTemplates(prev => {
      const exists = prev.some(t => t.id === scopedTemplate.id);
      if (exists) {
        return prev.map(t => t.id === scopedTemplate.id ? scopedTemplate : t);
      }
      return [scopedTemplate, ...prev];
    });

    addNotification({
      title: `Modelo de Contrato Atualizado`,
      message: `"${scopedTemplate.name}" foi salvo na versão ${scopedTemplate.version}.`,
      type: 'system'
    });
  };

  const createContractTemplate = (templateData: Omit<ContractTemplate, 'id' | 'versionHistory' | 'updatedAt'>): string => {
    const id = `tpl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowStr = new Date().toISOString().split('T')[0];
    const initialVersion = templateData.version || 'v1.0';

    const newTemplate: ContractTemplate = {
      ...templateData,
      id,
      institutionId: templateData.institutionId || activeInstitution.id,
      version: initialVersion,
      updatedAt: nowStr,
      createdAt: nowStr,
      author: templateData.author || firebaseUser?.displayName || 'Gabinete Jurídico',
      isDefault: templateData.isDefault || false,
      versionHistory: [
        {
          version: initialVersion,
          title: templateData.title,
          content: templateData.content,
          savedAt: nowStr,
          savedBy: firebaseUser?.displayName || 'Direção Geral',
          changeNotes: 'Criação inicial do modelo de documento oficial.'
        }
      ]
    };

    setContractTemplates(prev => [newTemplate, ...prev]);

    addNotification({
      title: 'Novo Modelo Criado',
      message: `O modelo "${newTemplate.name}" (${initialVersion}) foi registrado no repositório oficial.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return id;
  };

  const hasActivePermission = (perm: Permission): boolean => {
    const canonical = toCanonicalRole(activeRole);
    if (canonical === 'SUPER_ADMIN') return true;
    const rolePerms = ROLE_DEFINITIONS[canonical]?.permissions || [];
    return rolePerms.includes(perm);
  };

  const updateContractTemplateWithVersion = (
    templateId: string,
    updates: Partial<ContractTemplate>,
    changeNotes?: string,
    newVersion?: string
  ): ContractTemplate | null => {
    if (!activeInstitution?.id) {
      addNotification({ title: 'Ação Bloqueada', message: 'Nenhuma instituição activa validada.', type: 'system' });
      return null;
    }
    if (!hasActivePermission('contratos.template_manage') && !hasActivePermission('contratos.edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode alterar modelos de contrato.', type: 'system' });
      return null;
    }

    const nowStr = new Date().toISOString().split('T')[0];
    const author = firebaseUser?.displayName || 'Secretaria Acadêmica';
    const existing = contractTemplates.find(t => t.id === templateId);
    if (!existing) return null;

    // Fork automático quando se tenta editar um modelo padrão global
    if (!existing.institutionId || existing.isDefault) {
      const forked: ContractTemplate = {
        ...existing,
        ...updates,
        id: `tpl-${activeInstitution.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        institutionId: activeInstitution.id,
        isDefault: false,
        name: existing.name.includes('(Personalizado)') ? existing.name : `${existing.name} (Personalizado)`,
        version: 'v1.0',
        createdAt: nowStr,
        updatedAt: nowStr,
        author,
        versionHistory: [
          {
            version: 'v1.0',
            title: updates.title || existing.title,
            content: updates.content || existing.content,
            savedAt: nowStr,
            savedBy: author,
            changeNotes: changeNotes || `Cópia isolada criada a partir do modelo padrão "${existing.name}".`
          }
        ]
      };
      setContractTemplates(prev => [forked, ...prev]);
      addNotification({
        title: 'Cópia Institucional Criada',
        message: `O modelo padrão "${existing.name}" foi preservado. As alterações foram guardadas numa cópia da instituição.`,
        type: 'system'
      });
      soundManager.playSuccess();
      return forked;
    }

    if (existing.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Isolamento Multi-Tenant', message: 'Não é permitido alterar modelos de outra instituição.', type: 'system' });
      return null;
    }

    const previousVersionSnapshot: ContractTemplateVersion = {
      version: existing.version,
      title: existing.title,
      content: existing.content,
      savedAt: existing.updatedAt || nowStr,
      savedBy: existing.author || author,
      changeNotes: changeNotes || 'Atualização de cláusulas do documento.'
    };

    let calculatedVersion = newVersion;
    if (!calculatedVersion) {
      const vMatch = existing.version.match(/v?(\d+)(\.(\d+))?/);
      if (vMatch) {
        const major = parseInt(vMatch[1] || '1', 10);
        const minor = parseInt(vMatch[3] || '0', 10) + 1;
        calculatedVersion = `v${major}.${minor}`;
      } else {
        calculatedVersion = `${existing.version}.1`;
      }
    }

    const updatedTemplate: ContractTemplate = {
      ...existing,
      ...updates,
      institutionId: activeInstitution.id,
      version: calculatedVersion,
      updatedAt: nowStr,
      author,
      versionHistory: [previousVersionSnapshot, ...(existing.versionHistory || [])]
    };

    setContractTemplates(prev => prev.map(tpl => (tpl.id === templateId ? updatedTemplate : tpl)));

    addNotification({
      title: 'Modelo Atualizado com Nova Versão',
      message: `Versão anterior (${existing.version}) preservada. Nova versão: ${calculatedVersion}.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return updatedTemplate;
  };

  const restoreContractTemplateVersion = (
    templateId: string,
    targetVersion: string
  ): ContractTemplate | null => {
    if (!activeInstitution?.id) return null;
    if (!hasActivePermission('contratos.template_manage') && !hasActivePermission('contratos.edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode restaurar versões de contrato.', type: 'system' });
      return null;
    }

    const existing = contractTemplates.find(t => t.id === templateId);
    if (!existing || !existing.institutionId || existing.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Ação Bloqueada', message: 'Apenas modelos pertencentes à instituição activa podem ser restaurados.', type: 'system' });
      return null;
    }

    const foundVersion = existing.versionHistory?.find(v => v.version === targetVersion);
    if (!foundVersion) return null;

    const nowStr = new Date().toISOString().split('T')[0];
    const author = firebaseUser?.displayName || 'Administrador';
    const currentSnapshot: ContractTemplateVersion = {
      version: existing.version,
      title: existing.title,
      content: existing.content,
      savedAt: existing.updatedAt || nowStr,
      savedBy: existing.author || author,
      changeNotes: `Snapshot antes de restaurar a versão ${targetVersion}`
    };

    const restoredTemplate: ContractTemplate = {
      ...existing,
      title: foundVersion.title,
      content: foundVersion.content,
      version: `${targetVersion}-restaurado`,
      updatedAt: nowStr,
      author,
      versionHistory: [currentSnapshot, ...(existing.versionHistory || [])]
    };

    setContractTemplates(prev => prev.map(tpl => (tpl.id === templateId ? restoredTemplate : tpl)));

    addNotification({
      title: 'Versão Anterior Restaurada',
      message: `O conteúdo da versão ${targetVersion} foi recuperado. Nenhuma versão anterior foi excluída.`,
      type: 'system'
    });
    soundManager.playClick();
    return restoredTemplate;
  };

  const generateContractWithVariables = (params: {
    templateId: string;
    studentId: string;
    customVariables?: Record<string, string | number>;
    notes?: string;
    autoSignDirector?: boolean;
  }): GeneratedContract => {
    const student = allStudents.find(
      s => s.id === params.studentId && s.institutionId === activeInstitution.id
    );
    if (!student) {
      throw new Error('Isolamento multi-instituição: formando não pertence à instituição activa.');
    }
    const template = contractTemplates.find(t => t.id === params.templateId);
    if (!template) {
      throw new Error('Modelo de contrato não encontrado para esta instituição.');
    }

    const targetCourse = allCourses.find(
      c => (c.id === student.courseId || c.name === student.courseName) && (!c.institutionId || c.institutionId === activeInstitution.id)
    );
    const targetClass = allClasses.find(
      cl => cl.id === student.classGroupId && (!cl.institutionId || cl.institutionId === activeInstitution.id)
    );

    // As 8 Variáveis Requeridas (sem valores fictícios)
    const varNomeAluno = String(params.customVariables?.nome_aluno ?? student.fullName ?? '').trim();
    const varCurso = String(params.customVariables?.curso ?? student.courseName ?? targetCourse?.name ?? '').trim();
    const varTurma = String(params.customVariables?.turma ?? student.classGroupName ?? targetClass?.name ?? '').trim();
    const rawFee = params.customVariables?.valor !== undefined && String(params.customVariables.valor).trim() !== ''
      ? params.customVariables.valor
      : (targetCourse?.monthlyFee ?? targetCourse?.feeMonthly ?? targetCourse?.price ?? '');
    const numericFee = typeof rawFee === 'number' ? rawFee : Number(String(rawFee).replace(/[^\d.,-]/g, '').replace(',', '.'));
    const hasNumericFee = rawFee !== '' && Number.isFinite(numericFee);
    const varValor = hasNumericFee ? numericFee.toLocaleString('pt-MZ') : String(rawFee || '');
    const varData = String(params.customVariables?.data || new Date().toLocaleDateString('pt-MZ'));
    const varDuracao = String(params.customVariables?.duracao ?? targetCourse?.duration ?? '').trim();
    const instIdentity = resolveInstitutionIdentity(activeInstitution);
    const varInstituicao = String(params.customVariables?.instituicao || instIdentity.officialName || '').trim();
    const varDiretor = String(params.customVariables?.diretor || instIdentity.representativeName || instIdentity.signatoryName || '').trim();

    // Variáveis complementares
    const varBi = student.documentNumber ? `${student.documentType || 'BI'} nº ${student.documentNumber}` : '';
    const varTelefone = student.phone || instIdentity.phone || '';
    const varEmail = student.email || instIdentity.email || '';
    const varEndereco = student.address || instIdentity.address || '';
    const instPrefix = instIdentity.code || 'SIGAR';
    const varCodigoAluno = student.code || '';
    const varRegime = student.regime || '';

    let content = template.content;

    // Substituição das 8 variáveis requeridas
    content = content
      .replace(/{{nome_aluno}}/g, varNomeAluno)
      .replace(/{{curso}}/g, varCurso)
      .replace(/{{turma}}/g, varTurma)
      .replace(/{{valor}}/g, varValor)
      .replace(/{{data}}/g, varData)
      .replace(/{{duracao}}/g, varDuracao)
      .replace(/{{instituicao}}/g, varInstituicao)
      .replace(/{{diretor}}/g, varDiretor)
      // Substituições de suporte e compatibilidade
      .replace(/{{bi}}/g, varBi)
      .replace(/{{codigo_aluno}}/g, varCodigoAluno)
      .replace(/{{telefone}}/g, varTelefone)
      .replace(/{{email}}/g, varEmail)
      .replace(/{{endereco}}/g, varEndereco)
      .replace(/{{regime}}/g, varRegime)
      .replace(/{{valor_mensalidade}}/g, varValor)
      .replace(/{{data_atual}}/g, varData)
      .replace(/{{nuit_instituicao}}/g, instIdentity.nuit || '')
      .replace(/{{endereco_instituicao}}/g, instIdentity.address || '');

    // Injeção de variáveis personalizadas adicionais se fornecidas
    if (params.customVariables) {
      Object.entries(params.customVariables).forEach(([key, val]) => {
        const regex = new RegExp(`{{${key}}}`, 'g');
        content = content.replace(regex, String(val));
      });
    }

    const prefix = activeInstitution.prefixes?.contractPrefix || `${instPrefix}-CTR`;
    const randNum = Math.floor(1000 + Math.random() * 9000);
    const refNumber = `${prefix}-2026-${randNum}`;
    const nowIso = new Date().toISOString().split('T')[0];
    const nowDateTime = new Date().toLocaleString('pt-MZ');

    // Regra estrita: nunca permitir auto-assinatura do aluno na emissão.
    const signDirectorNow = Boolean(params.autoSignDirector && hasActivePermission('contratos.sign_director'));

    const newContract: GeneratedContract = {
      id: `cnt-${Date.now()}`,
      institutionId: activeInstitution.id,
      branchId: activeBranchId !== 'todas' ? activeBranchId : student.branchId,
      templateId: template.id,
      templateName: template.name,
      templateVersion: template.version,
      studentId: params.studentId,
      studentName: varNomeAluno,
      studentCode: varCodigoAluno,
      studentDocumentNumber: student.documentNumber,
      courseId: student.courseId,
      courseName: varCurso,
      classGroupId: student.classGroupId,
      classGroupName: varTurma,
      value: hasNumericFee ? numericFee : 0,
      valueFormatted: varValor ? `${varValor} MT` : '',
      duration: varDuracao,
      date: varData,
      institutionName: varInstituicao,
      directorName: varDiretor,
      referenceNumber: refNumber,
      content,
      status: 'ativo',
      statusHistory: [
        {
          id: `csh-${Date.now()}`,
          status: 'ativo',
          changedAt: nowDateTime,
          changedBy: firebaseUser?.displayName || 'Secretaria Acadêmica',
          reason: 'Contrato gerado e emitido com assinaturas pendentes de validação.'
        }
      ],
      signedByStudent: false,
      signedByDirector: signDirectorNow,
      signatures: {
        student: {
          signed: false,
          signerName: varNomeAluno,
          signedAt: undefined,
          documentNumber: student?.documentNumber,
          role: 'Formando'
        },
        director: {
          signed: signDirectorNow,
          signerName: varDiretor,
          signedAt: signDirectorNow ? nowDateTime : undefined,
          role: 'Diretor Geral',
          hasStamp: signDirectorNow
        }
      },
      generatedDate: nowIso,
      createdAt: nowIso,
      notes: params.notes
    };

    setGeneratedContracts(prev => [newContract, ...prev]);

    addNotification({
      title: `Contrato Gerado: #${refNumber}`,
      message: `Documento compilado para ${varNomeAluno} (${varCurso}). Status: ATIVO.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return newContract;
  };

  const generateContractForStudent = (studentId: string, templateId: string): GeneratedContract => {
    return generateContractWithVariables({ templateId, studentId });
  };

  const updateContractStatus = (contractId: string, newStatus: ContractStatus, reason?: string) => {
    if (!activeInstitution?.id) return;
    if (newStatus === 'cancelado' && !hasActivePermission('contratos.cancel')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode cancelar contratos.', type: 'system' });
      return;
    }
    if (newStatus !== 'cancelado' && !hasActivePermission('contratos.edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode alterar o estado de contratos.', type: 'system' });
      return;
    }

    const target = generatedContracts.find(c => c.id === contractId);
    if (!target || target.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Isolamento Multi-Tenant', message: 'Contrato não pertence à instituição activa.', type: 'system' });
      return;
    }
    if (target.status === 'cancelado' || target.status === 'encerrado') {
      addNotification({ title: 'Transição Bloqueada', message: `Um contrato já ${target.status} não pode mudar de estado.`, type: 'system' });
      return;
    }

    const nowDateTime = new Date().toLocaleString('pt-MZ');
    const author = firebaseUser?.displayName || 'Secretaria Geral';

    setGeneratedContracts(prev => prev.map(cnt => {
      if (cnt.id !== contractId || cnt.institutionId !== activeInstitution.id) return cnt;

      const newHistoryEntry: ContractStatusHistoryEntry = {
        id: `csh-${Date.now()}`,
        status: newStatus,
        changedAt: nowDateTime,
        changedBy: author,
        reason: reason || `Status do contrato alterado para ${newStatus.toUpperCase()}.`
      };

      return {
        ...cnt,
        status: newStatus,
        statusHistory: [newHistoryEntry, ...(cnt.statusHistory || [])],
        updatedAt: nowDateTime,
        cancellationReason: newStatus === 'cancelado' ? reason : cnt.cancellationReason,
        closureReason: newStatus === 'encerrado' ? reason : cnt.closureReason
      };
    }));

    addNotification({
      title: `Estado do Contrato Alterado`,
      message: `Contrato atualizado para "${newStatus.toUpperCase()}". Motivo registrado no histórico.`,
      type: 'system'
    });
    soundManager.playClick();
  };

  const renewContract = (
    contractId: string,
    newDuration?: string,
    newValue?: number,
    notes?: string
  ): GeneratedContract | null => {
    if (!activeInstitution?.id) return null;
    if (!hasActivePermission('contratos.renew')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não tem autorização para renovar contratos.', type: 'system' });
      return null;
    }

    const existing = generatedContracts.find(
      c => c.id === contractId && c.institutionId === activeInstitution.id
    );
    if (!existing) return null;
    if (existing.status === 'cancelado') {
      addNotification({ title: 'Renovação Bloqueada', message: 'Contratos cancelados não podem ser renovados.', type: 'system' });
      return null;
    }

    const nowIso = new Date().toISOString().split('T')[0];
    const nowDateTime = new Date().toLocaleString('pt-MZ');
    const author = firebaseUser?.displayName || 'Secretaria Acadêmica';

    // 1. Marca contrato anterior como 'renovado'
    const newContractId = `cnt-${Date.now()}`;
    const newRefNumber = `${existing.referenceNumber}-REN`;

    setGeneratedContracts(prev => prev.map(c => {
      if (c.id === contractId) {
        return {
          ...c,
          status: 'renovado' as ContractStatus,
          renewedByContractId: newContractId,
          statusHistory: [
            {
              id: `csh-${Date.now()}-ren`,
              status: 'renovado' as ContractStatus,
              changedAt: nowDateTime,
              changedBy: author,
              reason: `Contrato original renovado através do novo termo #${newRefNumber}. ${notes || ''}`
            },
            ...(c.statusHistory || [])
          ]
        };
      }
      return c;
    }));

    // 2. Gera novo contrato com status 'ativo' vinculado ao anterior
    const duration = newDuration || existing.duration;
    const value = newValue !== undefined ? newValue : existing.value;

    const renewedContract: GeneratedContract = {
      ...existing,
      id: newContractId,
      referenceNumber: newRefNumber,
      status: 'ativo',
      duration,
      value,
      valueFormatted: `${value.toLocaleString('pt-MZ')} MT`,
      renewalOfContractId: existing.id,
      generatedDate: nowIso,
      createdAt: nowIso,
      notes: notes || `Renovação de ciclo do contrato original #${existing.referenceNumber}`,
      statusHistory: [
        {
          id: `csh-${Date.now()}-new`,
          status: 'ativo',
          changedAt: nowDateTime,
          changedBy: author,
          reason: `Contrato ativo gerado por renovação do contrato #${existing.referenceNumber}.`
        }
      ],
      signedByStudent: false,
      signedByDirector: false,
      signatures: {
        student: { ...existing.signatures.student, signed: false, signedAt: undefined },
        director: { ...existing.signatures.director, signed: false, signedAt: undefined }
      }
    };

    setGeneratedContracts(prev => [renewedContract, ...prev]);

    addNotification({
      title: 'Contrato Renovado com Sucesso',
      message: `Novo contrato ativo #${newRefNumber} criado em continuidade ao #${existing.referenceNumber}.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return renewedContract;
  };

  const signContract = (
    contractId: string,
    party: 'student' | 'director',
    details: { signerName: string; signatureDataUrl?: string; documentNumber?: string }
  ) => {
    if (!activeInstitution?.id) return;
    const requiredPerm: Permission = party === 'director' ? 'contratos.sign_director' : 'contratos.sign_student';
    if (!hasActivePermission(requiredPerm)) {
      addNotification({
        title: 'Assinatura Bloqueada',
        message: party === 'director'
          ? 'Apenas a Direção/Administração pode aplicar a assinatura institucional.'
          : 'O seu perfil não possui autorização para registar a assinatura do formando.',
        type: 'system'
      });
      return;
    }

    const target = generatedContracts.find(c => c.id === contractId);
    if (!target || target.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Isolamento Multi-Tenant', message: 'Contrato não pertence à instituição activa.', type: 'system' });
      return;
    }
    if (target.status === 'cancelado' || target.status === 'encerrado') {
      addNotification({ title: 'Assinatura Bloqueada', message: `Não é possível assinar um contrato ${target.status}.`, type: 'system' });
      return;
    }

    const nowDateTime = new Date().toLocaleString('pt-MZ');

    setGeneratedContracts(prev => prev.map(cnt => {
      if (cnt.id !== contractId || cnt.institutionId !== activeInstitution.id) return cnt;

      const currentSignatures = cnt.signatures || {
        student: { signed: false, signerName: cnt.studentName },
        director: { signed: false, signerName: cnt.directorName }
      };

      if (party === 'student') {
        const nextSignedStudent = {
          signed: true,
          signerName: details.signerName || cnt.studentName,
          signedAt: nowDateTime,
          signatureDataUrl: details.signatureDataUrl,
          documentNumber: details.documentNumber || cnt.studentDocumentNumber,
          role: 'Formando'
        };
        return {
          ...cnt,
          signedByStudent: true,
          signatures: {
            ...currentSignatures,
            student: nextSignedStudent
          }
        };
      } else {
        const nextSignedDirector = {
          signed: true,
          signerName: details.signerName || cnt.directorName,
          signedAt: nowDateTime,
          signatureDataUrl: details.signatureDataUrl,
          role: 'Diretor Geral',
          hasStamp: true
        };
        return {
          ...cnt,
          signedByDirector: true,
          signatures: {
            ...currentSignatures,
            director: nextSignedDirector
          }
        };
      }
    }));

    addNotification({
      title: 'Assinatura Registada',
      message: `Assinatura de ${party === 'student' ? 'Formando' : 'Diretor Geral'} registada localmente.`,
      type: 'system'
    });
    soundManager.playSuccess();
  };

  // ==========================================================
  // 22. DOCUMENT STUDIO - GESTÃO DE MODELOS GRÁFICOS
  // ==========================================================
  const saveStudioTemplate = (template: StudioTemplate): StudioTemplate | null => {
    if (!activeInstitution?.id) {
      addNotification({
        title: 'Ação Bloqueada',
        message: 'Nenhuma instituição activa validada para guardar o modelo.',
        type: 'system'
      });
      return null;
    }
    if (!hasActivePermission('studio.template_edit') && !hasActivePermission('studio.template_create')) {
      addNotification({
        title: 'Sem Permissão',
        message: 'O seu perfil não possui autorização para editar modelos do Document Studio.',
        type: 'system'
      });
      return null;
    }

    const author = firebaseUser?.displayName || activeInstitution.name || 'Secretaria Académica';

    // Nunca alterar modelos globais SIGAR PRO: cria automaticamente uma cópia isolada para a instituição.
    if (template.isSystemDefault || !template.institutionId || template.origin === 'system') {
      const forked = forkSystemTemplateForInstitution(template, activeInstitution.id, author);
      setAllStudioTemplates(prev => [forked, ...prev]);
      addNotification({
        title: 'Cópia Institucional Criada',
        message: `O modelo global "${template.name}" foi preservado. As alterações foram guardadas numa cópia isolada.`,
        type: 'system'
      });
      soundManager.playSuccess();
      return forked;
    }

    if (template.institutionId !== activeInstitution.id) {
      addNotification({
        title: 'Isolamento Multi-Tenant',
        message: 'Não é permitido editar modelos pertencentes a outra instituição.',
        type: 'system'
      });
      return null;
    }

    const existing = allStudioTemplates.find(t => t.id === template.id);
    if (existing && existing.institutionId === activeInstitution.id) {
      const versioned = appendTemplateVersion(
        existing,
        { ...template, institutionId: activeInstitution.id },
        author,
        'Atualização guardada no Document Studio (versão anterior preservada).'
      );
      setAllStudioTemplates(prev => prev.map(t => (t.id === template.id ? versioned : t)));
      addNotification({
        title: 'Modelo Gráfico Salvo',
        message: `"${versioned.name}" (${versioned.version}) foi salvo com histórico de versões preservado.`,
        type: 'system'
      });
      soundManager.playSuccess();
      return versioned;
    }

    const nowStr = new Date().toISOString().split('T')[0];
    const saved: StudioTemplate = { ...template, institutionId: activeInstitution.id, updatedAt: nowStr };
    setAllStudioTemplates(prev => [saved, ...prev]);
    addNotification({
      title: 'Modelo Gráfico Salvo',
      message: `"${saved.name}" foi salvo com sucesso.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return saved;
  };

  const createStudioTemplate = (templateData: Partial<StudioTemplate>): StudioTemplate => {
    const id = `tpl-studio-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowStr = new Date().toISOString().split('T')[0];
    const initialVersion = templateData.version || 'v1.0';

    const defaultBg: DocumentBackground = {
      color: '#FFFFFF',
      pattern: 'guilloche',
      borderColor: '#B45309',
      borderWidth: 6,
      borderStyle: 'ornamental_cantos',
      watermarkText: activeInstitution.name,
      watermarkOpacity: 0.05,
      cornerOrnaments: true
    };

    const bgFrente = templateData.backgroundFrente || defaultBg;
    const bgVerso = templateData.backgroundVerso || defaultBg;
    const format = templateData.format || 'A4_Horizontal';
    const frenteElements = templateData.frenteElements || [];
    const versoElements = templateData.versoElements || [];

    const newTemplate: StudioTemplate = {
      id,
      institutionId: templateData.institutionId || activeInstitution.id,
      name: templateData.name || 'Novo Modelo de Documento',
      category: templateData.category || 'certificado',
      format,
      description: templateData.description || 'Modelo gráfico criado no Document Studio.',
      hasBackSide: templateData.hasBackSide || false,
      isActive: true,
      version: initialVersion,
      createdAt: nowStr,
      updatedAt: nowStr,
      author: firebaseUser?.displayName || 'Secretaria Acadêmica',
      backgroundFrente: bgFrente,
      backgroundVerso: bgVerso,
      frenteElements,
      versoElements,
      versionHistory: [
        {
          version: initialVersion,
          savedAt: nowStr,
          savedBy: firebaseUser?.displayName || 'Secretaria Acadêmica',
          changeNotes: 'Criação inicial do modelo gráfico no Document Studio.',
          format,
          frenteElements,
          versoElements,
          backgroundFrente: bgFrente,
          backgroundVerso: bgVerso
        }
      ]
    };

    setAllStudioTemplates(prev => [newTemplate, ...prev]);

    addNotification({
      title: 'Novo Modelo Criado',
      message: `O modelo "${newTemplate.name}" foi registrado com sucesso.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return newTemplate;
  };

  const duplicateStudioTemplate = (templateId: string): StudioTemplate => {
    if (!activeInstitution?.id) {
      throw new Error('Nenhuma instituição activa validada para duplicar modelo.');
    }
    if (!hasActivePermission('studio.template_create')) {
      throw new Error('Sem permissão para duplicar ou criar modelos no Document Studio.');
    }
    const source = allStudioTemplates.find(
      t => t.id === templateId && (t.isSystemDefault || t.institutionId === null || t.institutionId === activeInstitution.id)
    );
    if (!source) {
      throw new Error(`Modelo ${templateId} não encontrado ou fora da instituição activa.`);
    }

    const author = firebaseUser?.displayName || activeInstitution.name || 'Secretaria Acadêmica';
    const cloned = forkSystemTemplateForInstitution(source, activeInstitution.id, author);
    cloned.name = `${source.name} (Cópia)`;

    setAllStudioTemplates(prev => [cloned, ...prev]);

    addNotification({
      title: 'Modelo Duplicado',
      message: `"${cloned.name}" foi duplicado e isolado nesta instituição.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return cloned;
  };

  const toggleActiveStudioTemplate = (templateId: string) => {
    if (!activeInstitution?.id) return;
    if (!hasActivePermission('studio.template_publish') && !hasActivePermission('studio.template_edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode ativar/desativar modelos.', type: 'system' });
      return;
    }

    const target = allStudioTemplates.find(t => t.id === templateId);
    if (!target) return;
    if (target.isSystemDefault || target.origin === 'system' || !target.institutionId) {
      addNotification({
        title: 'Modelo Global Protegido',
        message: 'Modelos globais SIGAR PRO não podem ser desativados. Duplique para personalizar.',
        type: 'system'
      });
      return;
    }
    if (target.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Isolamento Multi-Tenant', message: 'Não é permitido alterar modelos de outra instituição.', type: 'system' });
      return;
    }

    setAllStudioTemplates(prev => prev.map(t => {
      if (t.id === templateId && t.institutionId === activeInstitution.id) {
        const nextActive = !t.isActive;
        addNotification({
          title: nextActive ? 'Modelo Ativado' : 'Modelo Desativado',
          message: `O modelo "${t.name}" foi ${nextActive ? 'ativado' : 'desativado'} para emissões.`,
          type: 'system'
        });
        return { ...t, isActive: nextActive, archivedAt: nextActive ? undefined : t.archivedAt };
      }
      return t;
    }));
    soundManager.playClick();
  };

  // Arquivamento lógico obrigatório: preserva integralmente o histórico e versões anteriores
  const deleteStudioTemplate = (templateId: string) => {
    if (!activeInstitution?.id) return;
    if (!hasActivePermission('studio.template_archive') && !hasActivePermission('studio.template_edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode arquivar modelos.', type: 'system' });
      return;
    }

    const target = allStudioTemplates.find(t => t.id === templateId);
    if (!target) return;
    if (target.isSystemDefault || target.origin === 'system' || !target.institutionId) {
      addNotification({
        title: 'Modelo Global Protegido',
        message: 'Modelos globais SIGAR PRO não podem ser arquivados ou removidos.',
        type: 'system'
      });
      return;
    }
    if (target.institutionId !== activeInstitution.id) {
      addNotification({ title: 'Isolamento Multi-Tenant', message: 'Não é permitido arquivar modelos de outra instituição.', type: 'system' });
      return;
    }

    const nowIso = new Date().toISOString();
    const author = firebaseUser?.displayName || activeInstitution.name || 'Administrador';
    setAllStudioTemplates(prev =>
      prev.map(t =>
        t.id === templateId && t.institutionId === activeInstitution.id
          ? { ...t, isActive: false, archivedAt: nowIso, archivedBy: author }
          : t
      )
    );
    addNotification({
      title: 'Modelo Arquivado',
      message: `O modelo "${target.name}" foi desativado e arquivado com todo o seu histórico preservado.`,
      type: 'system'
    });
    soundManager.playClick();
  };

  const restoreStudioTemplateVersion = (templateId: string, versionNumber: string): StudioTemplate | null => {
    if (!activeInstitution?.id) return null;
    if (!hasActivePermission('studio.template_edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode restaurar versões de modelos.', type: 'system' });
      return null;
    }

    const target = allStudioTemplates.find(t => t.id === templateId);
    if (!target) return null;
    if (target.isSystemDefault || target.origin === 'system' || target.institutionId !== activeInstitution.id) {
      addNotification({
        title: 'Ação Bloqueada',
        message: 'Apenas modelos pertencentes à instituição activa podem ser restaurados.',
        type: 'system'
      });
      return null;
    }

    const historical = target.versionHistory?.find(v => v.version === versionNumber);
    if (!historical) {
      addNotification({
        title: 'Versão não Encontrada',
        message: `Não foi possível encontrar o snapshot ${versionNumber}.`,
        type: 'system'
      });
      return null;
    }

    // Regra: "Não apagar versões anteriores" - salva o estado atual antes de restaurar
    const nowStr = new Date().toISOString().split('T')[0];
    const currentSnapshot: StudioTemplateVersion = {
      version: target.version,
      savedAt: nowStr,
      savedBy: firebaseUser?.displayName || 'Secretaria Acadêmica',
      changeNotes: `Snapshot de segurança gravado antes da restauração da ${versionNumber}.`,
      format: target.format,
      frenteElements: JSON.parse(JSON.stringify(target.frenteElements || [])),
      versoElements: JSON.parse(JSON.stringify(target.versoElements || [])),
      backgroundFrente: JSON.parse(JSON.stringify(target.backgroundFrente)),
      backgroundVerso: JSON.parse(JSON.stringify(target.backgroundVerso))
    };

    const restoredTemplate: StudioTemplate = {
      ...target,
      version: `${versionNumber}-restaurada`,
      updatedAt: nowStr,
      format: historical.format || target.format,
      frenteElements: JSON.parse(JSON.stringify(historical.frenteElements || [])),
      versoElements: JSON.parse(JSON.stringify(historical.versoElements || [])),
      backgroundFrente: historical.backgroundFrente ? JSON.parse(JSON.stringify(historical.backgroundFrente)) : target.backgroundFrente,
      backgroundVerso: historical.backgroundVerso ? JSON.parse(JSON.stringify(historical.backgroundVerso)) : target.backgroundVerso,
      versionHistory: [currentSnapshot, ...(target.versionHistory || [])]
    };

    setAllStudioTemplates(prev => prev.map(t => (t.id === templateId ? restoredTemplate : t)));

    addNotification({
      title: 'Versão Restaurada',
      message: `O modelo "${target.name}" foi restaurado para a versão ${versionNumber}. O histórico foi integralmente preservado.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return restoredTemplate;
  };

  const createStudioTemplateVersion = (templateId: string, versionNumber: string, notes: string): StudioTemplate | null => {
    if (!activeInstitution?.id) return null;
    if (!hasActivePermission('studio.template_edit')) {
      addNotification({ title: 'Sem Permissão', message: 'O seu perfil não pode criar revisões de modelos.', type: 'system' });
      return null;
    }

    const t = allStudioTemplates.find(item => item.id === templateId);
    if (!t) return null;
    if (t.isSystemDefault || t.origin === 'system' || t.institutionId !== activeInstitution.id) {
      addNotification({
        title: 'Ação Bloqueada',
        message: 'Modelos globais SIGAR PRO não podem ser versionados directamente. Duplique primeiro.',
        type: 'system'
      });
      return null;
    }

    const nowStr = new Date().toISOString().split('T')[0];
    const author = firebaseUser?.displayName || 'Secretaria Acadêmica';

    const anteriorSnapshot = {
      version: t.version,
      name: t.name,
      format: t.format,
      elementsCount: (t.frenteElements?.length || 0) + (t.versoElements?.length || 0),
      frenteElements: JSON.parse(JSON.stringify(t.frenteElements || [])),
      versoElements: JSON.parse(JSON.stringify(t.versoElements || [])),
      backgroundFrente: JSON.parse(JSON.stringify(t.backgroundFrente)),
      backgroundVerso: JSON.parse(JSON.stringify(t.backgroundVerso))
    };

    const atualSnapshot = {
      version: versionNumber,
      name: t.name,
      format: t.format,
      elementsCount: (t.frenteElements?.length || 0) + (t.versoElements?.length || 0),
      frenteElements: JSON.parse(JSON.stringify(t.frenteElements || [])),
      versoElements: JSON.parse(JSON.stringify(t.versoElements || [])),
      backgroundFrente: JSON.parse(JSON.stringify(t.backgroundFrente)),
      backgroundVerso: JSON.parse(JSON.stringify(t.backgroundVerso))
    };

    const newSnapshot: StudioTemplateVersion = {
      version: versionNumber,
      savedAt: nowStr,
      savedBy: author,
      changeNotes: notes,
      format: t.format,
      frenteElements: JSON.parse(JSON.stringify(t.frenteElements || [])),
      versoElements: JSON.parse(JSON.stringify(t.versoElements || [])),
      backgroundFrente: JSON.parse(JSON.stringify(t.backgroundFrente)),
      backgroundVerso: JSON.parse(JSON.stringify(t.backgroundVerso)),
      documentoAnterior: anteriorSnapshot,
      documentoAtual: atualSnapshot
    };

    const versioned: StudioTemplate = {
      ...t,
      version: versionNumber,
      updatedAt: nowStr,
      versionHistory: [newSnapshot, ...(t.versionHistory || [])]
    };

    setAllStudioTemplates(prev => prev.map(item => (item.id === templateId ? versioned : item)));

    addNotification({
      title: 'Nova Versão Registrada',
      message: `A versão ${versionNumber} foi gravada na linha do tempo do modelo.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return versioned;
  };

  // ==========================================
  // 23. SISTEMA DE ASSINATURAS DIGITAIS & SEGURANÇA
  // ==========================================

  const signDocumentSignature = (
    signatureId: string, 
    signatureDataUrl?: string, 
    customSignerName?: string
  ): { success: boolean; message: string } => {
    const target = allSystemSignatures.find(s => s.id === signatureId);
    if (!target) {
      return { success: false, message: 'Assinatura não encontrada no sistema.' };
    }

    // 1. Rigorous Authorization check:
    const currentUserContext = {
      id: firebaseUser?.uid,
      email: firebaseUser?.email || undefined,
      name: firebaseUser?.displayName || (activeRole === 'superadmin' ? 'Super Administrador' : 'Diretor(a)'),
      role: activeRole
    };

    const authCheck = checkUserSignatureAuthorization(target, currentUserContext);

    if (!authCheck.authorized) {
      const blockedMsg = authCheck.reason || 'Você não tem autorização para assinar ou alterar este documento por outro utilizador.';
      
      // Registrar tentativa não autorizada na trilha de auditoria para segurança jurídica
      const auditLog: SignatureAuditEntry = {
        id: `aud-block-${Date.now()}`,
        action: 'tentativa_nao_autorizada',
        timestamp: new Date().toLocaleString('pt-MZ'),
        actorId: currentUserContext.id || 'anon',
        actorName: currentUserContext.name,
        actorEmail: currentUserContext.email,
        actorRole: currentUserContext.role,
        details: `Tentativa não autorizada bloqueada: ${currentUserContext.name} (${currentUserContext.role}) tentou assinar o documento "${target.document.title}" atribuído a ${target.signerName} (${target.signerTitle}).`,
        wasBlocked: true
      };

      setAllSystemSignatures(prev => prev.map(s => {
        if (s.id === signatureId) {
          return {
            ...s,
            auditTrail: [auditLog, ...(s.auditTrail || [])]
          };
        }
        return s;
      }));

      addNotification({
        title: 'Bloqueio de Segurança: Acesso Negado',
        message: blockedMsg,
        type: 'system'
      });
      soundManager.playError();
      return { success: false, message: blockedMsg };
    }

    // 2. Assinatura autorizada:
    const nowStr = new Date().toLocaleString('pt-MZ');
    const actualSignerName = customSignerName || target.signerName;
    const seal = generateDigitalSeal(target.role, activeInstitution.code);
    const hash = generateVerificationHash(target.document.documentId, actualSignerName, target.role, nowStr);

    const successAudit: SignatureAuditEntry = {
      id: `aud-sign-${Date.now()}`,
      action: 'assinada',
      timestamp: nowStr,
      actorId: currentUserContext.id || 'local-actor',
      actorName: currentUserContext.name,
      actorEmail: currentUserContext.email,
      actorRole: currentUserContext.role,
      details: `Documento assinado com sucesso por ${actualSignerName} (${target.signerTitle}). Selo gerado: ${seal}. ${authCheck.isSupervisorOverride ? '[Assinatura homologada sob supervisão administrativa]' : ''}`
    };

    setAllSystemSignatures(prev => prev.map(s => {
      if (s.id === signatureId) {
        return {
          ...s,
          status: 'Assinado' as const,
          signedAt: nowStr,
          signerName: actualSignerName,
          signedByUserId: currentUserContext.id,
          signedByUserName: currentUserContext.name,
          signedByUserEmail: currentUserContext.email,
          signedByRole: currentUserContext.role,
          digitalSeal: seal,
          verificationHash: hash,
          signatureDataUrl: signatureDataUrl || s.signatureDataUrl,
          stampType: s.stampType || 'oficial',
          auditTrail: [successAudit, ...(s.auditTrail || [])]
        };
      }
      return s;
    }));

    addNotification({
      title: 'Assinatura Registrada com Sucesso',
      message: `O documento ${target.document.documentNumber} foi assinado por ${actualSignerName} e autenticado digitalmente.`,
      type: 'system'
    });
    soundManager.playSuccess();

    return { success: true, message: 'Assinatura digital registrada e autenticada com sucesso.' };
  };

  const rejectDocumentSignature = (signatureId: string, reason: string): { success: boolean; message: string } => {
    const target = allSystemSignatures.find(s => s.id === signatureId);
    if (!target) return { success: false, message: 'Assinatura não encontrada.' };

    const currentUserContext = {
      id: firebaseUser?.uid,
      email: firebaseUser?.email || undefined,
      name: firebaseUser?.displayName || 'Utilizador do Sistema',
      role: activeRole
    };

    const authCheck = checkUserSignatureAuthorization(target, currentUserContext);
    if (!authCheck.authorized) {
      const msg = 'Você não possui permissão para rejeitar ou alterar a assinatura de outro signatário.';
      addNotification({ title: 'Acesso Negado', message: msg, type: 'system' });
      soundManager.playError();
      return { success: false, message: msg };
    }

    const nowStr = new Date().toLocaleString('pt-MZ');
    const rejectAudit: SignatureAuditEntry = {
      id: `aud-rej-${Date.now()}`,
      action: 'rejeitada',
      timestamp: nowStr,
      actorId: currentUserContext.id || 'local-actor',
      actorName: currentUserContext.name,
      actorEmail: currentUserContext.email,
      actorRole: currentUserContext.role,
      details: `Assinatura rejeitada. Motivo: "${reason}".`
    };

    setAllSystemSignatures(prev => prev.map(s => {
      if (s.id === signatureId) {
        return {
          ...s,
          status: 'Rejeitado' as const,
          rejectionReason: reason,
          auditTrail: [rejectAudit, ...(s.auditTrail || [])]
        };
      }
      return s;
    }));

    addNotification({
      title: 'Assinatura Rejeitada',
      message: `A assinatura do documento ${target.document.documentNumber} foi rejeitada com justificativa formal registrada.`,
      type: 'system'
    });
    soundManager.playClick();
    return { success: true, message: 'Assinatura rejeitada com sucesso.' };
  };

  const revokeDocumentSignature = (signatureId: string, reason: string): { success: boolean; message: string } => {
    const target = allSystemSignatures.find(s => s.id === signatureId);
    if (!target) return { success: false, message: 'Assinatura não encontrada.' };

    const currentUserContext = {
      id: firebaseUser?.uid,
      email: firebaseUser?.email || undefined,
      name: firebaseUser?.displayName || 'Diretor/Admin',
      role: activeRole
    };

    // Apenas diretores ou superadmins podem revogar assinaturas oficiais
    const authCheck = checkUserSignatureAuthorization(target, currentUserContext);
    if (!authCheck.authorized && !authCheck.isSupervisorOverride) {
      const msg = 'Apenas Administradores ou a Direção podem revogar uma assinatura já firmada.';
      addNotification({ title: 'Acesso Negado', message: msg, type: 'system' });
      soundManager.playError();
      return { success: false, message: msg };
    }

    const nowStr = new Date().toLocaleString('pt-MZ');
    const revokeAudit: SignatureAuditEntry = {
      id: `aud-rev-${Date.now()}`,
      action: 'revogada',
      timestamp: nowStr,
      actorId: currentUserContext.id || 'admin',
      actorName: currentUserContext.name,
      actorEmail: currentUserContext.email,
      actorRole: currentUserContext.role,
      details: `Assinatura formalmente revogada. Motivo: "${reason}".`
    };

    setAllSystemSignatures(prev => prev.map(s => {
      if (s.id === signatureId) {
        return {
          ...s,
          status: 'Revogado' as const,
          revocationReason: reason,
          revokedAt: nowStr,
          revokedBy: currentUserContext.name,
          auditTrail: [revokeAudit, ...(s.auditTrail || [])]
        };
      }
      return s;
    }));

    addNotification({
      title: 'Assinatura Revogada',
      message: `A assinatura do documento ${target.document.documentNumber} foi revogada.`,
      type: 'system'
    });
    soundManager.playClick();
    return { success: true, message: 'Assinatura revogada com sucesso.' };
  };

  const createSignatureRequest = (data: Partial<SystemSignature>): SystemSignature => {
    const nowStr = new Date().toLocaleString('pt-MZ');
    const role: SignerRole = data.role || 'Diretor';
    const signerTitle = data.signerTitle || (data.customRoleTitle || role);
    const newId = `sig-${Date.now()}`;

    const newSig: SystemSignature = {
      id: newId,
      institutionId: activeInstitutionId,
      branchId: activeBranchId,
      role,
      customRoleTitle: data.customRoleTitle,
      signerName: data.signerName || 'Signatário a Designar',
      signerTitle,
      createdAt: nowStr,
      deadlineDate: data.deadlineDate,
      status: 'Pendente',
      document: data.document || {
        documentId: `doc-${Date.now()}`,
        documentType: 'Certificado',
        documentNumber: `DOC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        title: 'Documento Académico Oficial',
        recipientName: 'Destinatário',
        issueDate: nowStr
      },
      allowedRoles: data.allowedRoles || [role.toUpperCase(), 'DIRETOR', 'SUPER_ADMIN'],
      assignedUserId: data.assignedUserId,
      assignedUserEmail: data.assignedUserEmail,
      digitalSeal: `SIVERC-SIG-${role.toUpperCase()}-PENDING`,
      verificationHash: '',
      stampType: data.stampType || 'oficial',
      notes: data.notes,
      auditTrail: [
        {
          id: `aud-req-${Date.now()}`,
          action: 'solicitacao_criada',
          timestamp: nowStr,
          actorId: firebaseUser?.uid || 'actor',
          actorName: firebaseUser?.displayName || 'Secretaria / Direção',
          actorRole: activeRole,
          details: `Solicitação de assinatura criada para ${data.signerName || role} (${signerTitle}).`
        }
      ]
    };

    setAllSystemSignatures(prev => [newSig, ...prev]);

    addNotification({
      title: 'Solicitação de Assinatura Criada',
      message: `Solicitação emitida para ${newSig.signerName} referente ao documento ${newSig.document.documentNumber}.`,
      type: 'system'
    });
    soundManager.playSuccess();

    return newSig;
  };

  const addOfficialSigner = (signer: Omit<OfficialSigner, 'id' | 'registeredAt'>): OfficialSigner => {
    const nowStr = new Date().toISOString().split('T')[0];
    const newSigner: OfficialSigner = {
      ...signer,
      institutionId: activeInstitution.id,
      id: `signer-${Date.now()}`,
      registeredAt: nowStr
    };
    setOfficialSigners(prev => [newSigner, ...prev]);
    addNotification({
      title: 'Signatário Registrado',
      message: `${newSigner.name} foi cadastrado como signatário oficial (${newSigner.role}).`,
      type: 'system'
    });
    soundManager.playSuccess();
    return newSigner;
  };

  const updateOfficialSigner = (id: string, updates: Partial<OfficialSigner>) => {
    setOfficialSigners(prev =>
      prev.map(s =>
        s.id === id && s.institutionId === activeInstitution.id
          ? { ...s, ...updates, institutionId: activeInstitution.id }
          : s
      )
    );
    addNotification({
      title: 'Signatário Atualizado',
      message: 'Os dados do signatário oficial foram salvos.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const deleteOfficialSigner = (id: string) => {
    setOfficialSigners(prev =>
      prev.filter(s => !(s.id === id && s.institutionId === activeInstitution.id))
    );
    addNotification({
      title: 'Signatário Removido',
      message: 'O signatário foi removido do diretório oficial da instituição.',
      type: 'system'
    });
    soundManager.playClick();
  };

  const toggleSignature = (role: DocumentSignature['role']) => {
    setSignatures(prev => prev.map(s => {
      if (s.role === role) {
        const nextSigned = !s.signed;
        return {
          ...s,
          signed: nextSigned,
          signedAt: nextSigned ? new Date().toLocaleString('pt-MZ') : undefined
        };
      }
      return s;
    }));

    soundManager.playClick();
  };

  const addNotification = (notif: Omit<LiveNotification, 'id' | 'timestamp' | 'read'>) => {
    const newN: LiveNotification = {
      ...notif,
      id: `notif-${Date.now()}`,
      timestamp: 'Agora mesmo',
      read: false
    };
    setNotifications(prev => [newN, ...prev]);
  };

  const markAllNotificationsAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const openWhatsAppMessage = (phone: string, text: string) => {
    let cleanPhone = (phone || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('00')) cleanPhone = cleanPhone.slice(2);
    if (cleanPhone.length === 9 && cleanPhone.startsWith('8')) cleanPhone = `258${cleanPhone}`;
    if (!cleanPhone) return;
    const encoded = encodeURIComponent(text);
    const url = `https://wa.me/${cleanPhone}?text=${encoded}`;
    openExternalLink(url);
  };

  // 36. TAREFAS - USUÁRIO ATUAL & MÉTODOS DO MÓDULO
  const currentUser = {
    id: firebaseUser?.uid || 'user-current',
    email: firebaseUser?.email || undefined,
    name: firebaseUser?.displayName || (activeRole === 'superadmin' || activeRole === 'SUPER_ADMIN' ? 'Super Administrador' : activeRole === 'director' || activeRole === 'DIRETOR' ? 'Diretor Geral' : (activeRole as string) === 'admin' || activeRole === 'ADMIN_INSTITUICAO' ? 'Administrador' : activeRole === 'professor' || activeRole === 'PROFESSOR' || (activeRole as string) === 'teacher' ? 'Professor(a)' : 'Utilizador Autorizado'),
    role: activeRole
  };

  const tasks = allTasks.filter(t => 
    activeRole === 'superadmin' ? true : t.institutionId === activeInstitution.id
  );

  const addTask = (taskData: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt' | 'institutionId'>): TaskItem => {
    const newTask: TaskItem = {
      ...taskData,
      id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      institutionId: activeInstitution.id,
      attachments: taskData.attachments || [],
      notes: taskData.notes || [],
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAllTasks(prev => [newTask, ...prev]);
    addNotification({
      title: 'Tarefa Criada',
      message: `A tarefa "${newTask.title}" foi registrada com sucesso.`,
      type: 'system'
    });
    return newTask;
  };

  const updateTask = (taskId: string, updates: Partial<TaskItem>) => {
    setAllTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const isNowCompleted = updates.state === 'concluído' && t.state !== 'concluído';
        return {
          ...t,
          ...updates,
          completedAt: isNowCompleted ? new Date().toISOString().replace('T', ' ').substring(0, 16) : (updates.completedAt !== undefined ? updates.completedAt : t.completedAt),
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return t;
    }));
  };

  const deleteTask = (taskId: string) => {
    setAllTasks(prev => prev.filter(t => t.id !== taskId));
    addNotification({
      title: 'Tarefa Excluída',
      message: 'A tarefa foi removida com sucesso.',
      type: 'system'
    });
  };

  const changeTaskState = (taskId: string, newState: TaskState) => {
    updateTask(taskId, {
      state: newState,
      completedAt: newState === 'concluído' ? new Date().toISOString().replace('T', ' ').substring(0, 16) : undefined
    });
    addNotification({
      title: 'Estado da Tarefa Atualizado',
      message: `A tarefa foi movida para "${newState.toUpperCase()}".`,
      type: 'system'
    });
  };

  const addTaskNote = (taskId: string, noteData: { content: string; visibility: TaskNoteVisibility; authorizedRoles?: string[] }) => {
    const currentUserName = currentUser.name;
    const currentUserRole = currentUser.role;
    const newNote: TaskNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      authorId: currentUser.id,
      authorName: currentUserName,
      authorRole: currentUserRole,
      content: noteData.content,
      visibility: noteData.visibility,
      authorizedRoles: noteData.authorizedRoles || ['superadmin', 'director', 'admin', 'coordenador'],
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setAllTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          notes: [...(t.notes || []), newNote],
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return t;
    }));

    addNotification({
      title: noteData.visibility === 'privada' ? 'Nota Privada Registrada' : 'Nota Registrada',
      message: noteData.visibility === 'privada' 
        ? 'Nota gravada sob sigilo (visível apenas para si).' 
        : 'Nota gravada e visível para utilizadores autorizados.',
      type: 'system'
    });
  };

  const deleteTaskNote = (taskId: string, noteId: string) => {
    setAllTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          notes: (t.notes || []).filter(n => n.id !== noteId),
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return t;
    }));
  };

  const addTaskAttachment = (taskId: string, attachment: Omit<TaskAttachment, 'id' | 'uploadedAt' | 'uploadedBy'>) => {
    const newAttachment: TaskAttachment = {
      ...attachment,
      id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      uploadedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      uploadedBy: currentUser.name
    };

    setAllTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          attachments: [...(t.attachments || []), newAttachment],
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return t;
    }));

    addNotification({
      title: 'Anexo Adicionado',
      message: `Arquivo "${newAttachment.name}" anexado à tarefa.`,
      type: 'system'
    });
  };

  const removeTaskAttachment = (taskId: string, attachmentId: string) => {
    setAllTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          attachments: (t.attachments || []).filter(a => a.id !== attachmentId),
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return t;
    }));
  };

  // 37. MÓDULO DE CALENDÁRIO GERAL - MÉTODOS
  const calendarEvents = allCalendarEvents.filter(ev => 
    activeRole === 'superadmin' ? true : ev.institutionId === activeInstitution.id
  );

  const addCalendarEvent = (eventData: Omit<CalendarCustomEvent, 'id' | 'createdAt' | 'updatedAt' | 'institutionId'>): CalendarCustomEvent => {
    const newEvent: CalendarCustomEvent = {
      ...eventData,
      id: `cal-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      institutionId: activeInstitution.id,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAllCalendarEvents(prev => [newEvent, ...prev]);
    addNotification({
      title: 'Evento Agendado',
      message: `"${newEvent.title}" foi adicionado com sucesso ao calendário geral.`,
      type: 'system'
    });
    return newEvent;
  };

  const updateCalendarEvent = (id: string, updates: Partial<CalendarCustomEvent>) => {
    setAllCalendarEvents(prev => prev.map(ev => {
      if (ev.id === id) {
        return {
          ...ev,
          ...updates,
          updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return ev;
    }));
    addNotification({
      title: 'Evento Atualizado',
      message: 'As alterações do calendário foram salvas.',
      type: 'system'
    });
  };

  const deleteCalendarEvent = (id: string) => {
    setAllCalendarEvents(prev => prev.filter(ev => ev.id !== id));
    addNotification({
      title: 'Evento Removido',
      message: 'O evento foi excluído do calendário.',
      type: 'system'
    });
  };

  // 50. COMUNICADOS (MÓDULO DE COMUNICADOS INSTITUCIONAIS) - MÉTODOS
  const announcements = allAnnouncements.filter(a => 
    activeRole === 'superadmin' ? true : a.institutionId === activeInstitution.id
  );

  const addAnnouncement = (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt' | 'readCount' | 'confirmedCount'>): Announcement => {
    const newAnn: Announcement = {
      ...data,
      id: `ann-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      institutionId: activeInstitution.id,
      branchId: activeBranchId !== 'todas' ? activeBranchId : undefined,
      readCount: 0,
      confirmedCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setAllAnnouncements(prev => [newAnn, ...prev]);

    if (newAnn.status === 'publicado') {
      addNotification({
        title: `Novo Comunicado: ${newAnn.title}`,
        message: newAnn.summary || newAnn.content.slice(0, 100),
        type: 'system'
      });
    } else if (newAnn.status === 'agendado') {
      addNotification({
        title: `Comunicado Agendado`,
        message: `O comunicado "${newAnn.title}" foi programado para publicação em ${newAnn.scheduledFor || 'data futura'}.`,
        type: 'system'
      });
    }

    soundManager.playSuccess();
    return newAnn;
  };

  const updateAnnouncement = (id: string, updates: Partial<Announcement>) => {
    setAllAnnouncements(prev => prev.map(a => 
      a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a
    ));
    addNotification({
      title: 'Comunicado Atualizado',
      message: 'As alterações do comunicado foram salvas.',
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const deleteAnnouncement = (id: string) => {
    setAllAnnouncements(prev => prev.filter(a => a.id !== id));
    addNotification({
      title: 'Comunicado Removido',
      message: 'O comunicado foi excluído com sucesso.',
      type: 'system'
    });
    soundManager.playNotification();
  };

  const publishAnnouncementNow = (id: string) => {
    setAllAnnouncements(prev => prev.map(a => {
      if (a.id === id) {
        return {
          ...a,
          status: 'publicado',
          publishDate: new Date().toISOString().slice(0, 16).replace('T', ' '),
          updatedAt: new Date().toISOString()
        };
      }
      return a;
    }));
    addNotification({
      title: 'Comunicado Publicado',
      message: 'O comunicado agendado foi publicado com sucesso no mural!',
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const markAnnouncementAsRead = (id: string) => {
    setAllAnnouncements(prev => prev.map(a => 
      a.id === id ? { ...a, readCount: (a.readCount || 0) + 1 } : a
    ));
  };

  const confirmAnnouncementAttendance = (id: string) => {
    setAllAnnouncements(prev => prev.map(a => 
      a.id === id ? { ...a, confirmedCount: (a.confirmedCount || 0) + 1 } : a
    ));
    addNotification({
      title: 'Confirmação Registrada',
      message: 'A sua confirmação de presença/leitura foi registrada com sucesso.',
      type: 'system'
    });
    soundManager.playSuccess();
  };

  // ==========================================
  // 86. MOZCOIN — CARTEIRAS & REGRAS DE ISOLAMENTO
  // ==========================================
  // Carteira do utilizador atual (ou Super Admin se superadmin)
  const activeUserWallet = useMemo(() => {
    const userEmail = firebaseUser?.email || (activeRole === 'superadmin' ? 'admin-core@moztechwave.co.mz' : undefined);
    const userId = firebaseUser?.uid || (activeRole === 'superadmin' ? 'usr-superadmin' : currentUser.id);
    
    // Procura por ID do utilizador ou email
    let found = allMozcoinWallets.find(w => w.ownerType === 'user' && (w.ownerId === userId || (userEmail && w.ownerEmail === userEmail)));
    if (!found) {
      if (activeRole === 'superadmin') {
        found = allMozcoinWallets.find(w => w.id === 'wlt-superadmin-01');
      } else {
        found = allMozcoinWallets.find(w => w.ownerType === 'user');
      }
    }
    return found || null;
  }, [allMozcoinWallets, firebaseUser, activeRole, currentUser.id]);

  // Carteira Institucional Ativa
  const activeInstitutionWallet = useMemo(() => {
    return allMozcoinWallets.find(w => w.ownerType === 'institution' && w.ownerId === activeInstitution.id) || null;
  }, [allMozcoinWallets, activeInstitution.id]);

  // Carteiras visíveis (Super Admin vê todas; outros veem a pessoal + institucional)
  const mozcoinWallets = useMemo(() => {
    if (activeRole === 'superadmin') return allMozcoinWallets;
    return allMozcoinWallets.filter(w => 
      (activeUserWallet && w.id === activeUserWallet.id) || 
      (activeInstitutionWallet && w.id === activeInstitutionWallet.id)
    );
  }, [activeRole, allMozcoinWallets, activeUserWallet, activeInstitutionWallet]);

  // Transações visíveis
  const mozcoinTransactions = useMemo(() => {
    if (activeRole === 'superadmin') return allMozcoinTransactions;
    const allowedWalletIds = new Set(mozcoinWallets.map(w => w.id));
    return allMozcoinTransactions.filter(tx => allowedWalletIds.has(tx.walletId) || tx.ownerId === activeInstitution.id);
  }, [activeRole, allMozcoinTransactions, mozcoinWallets, activeInstitution.id]);

  // Pedidos de compra visíveis
  const mozcoinPurchases = useMemo(() => {
    if (activeRole === 'superadmin') return allMozcoinPurchases;
    return allMozcoinPurchases.filter(p => 
      p.userId === currentUser.id || 
      p.userEmail === firebaseUser?.email || 
      p.institutionId === activeInstitution.id
    );
  }, [activeRole, allMozcoinPurchases, currentUser.id, firebaseUser, activeInstitution.id]);

  // 86.1 Compra de MOZCOIN (Criação de Pedido Pendente)
  const requestMozcoinPurchase = (params: {
    targetWallet: 'user' | 'institution';
    mozcoinAmount: number;
    paymentMethod: MozcoinPaymentMethod;
    transactionCode: string;
    paymentDate: string;
    paymentTime: string;
    network: string;
    proofUrl?: string;
    proofFileName?: string;
  }): MozcoinPurchaseRequest => {
    const now = new Date().toISOString();
    const newRequest: MozcoinPurchaseRequest = {
      id: `pur-mc-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name || 'Utilizador do Sistema',
      userEmail: currentUser.email || 'utilizador@moztechwave.co.mz',
      userRole: activeRole,
      institutionId: activeInstitution.id,
      institutionName: activeInstitution.name,
      targetWallet: params.targetWallet,
      mozcoinAmount: params.mozcoinAmount,
      fiatAmount: params.mozcoinAmount, // 1 MTn = 1 MOZCOIN
      rate: 1,
      paymentMethod: params.paymentMethod,
      transactionCode: params.transactionCode.trim().toUpperCase(),
      paymentDate: params.paymentDate,
      paymentTime: params.paymentTime,
      network: params.network,
      proofUrl: params.proofUrl,
      proofFileName: params.proofFileName,
      status: 'pendente',
      createdAt: now,
      updatedAt: now
    };

    setAllMozcoinPurchases(prev => [newRequest, ...prev]);

    // Atualiza saldo pendente da carteira destino
    const targetWalletId = params.targetWallet === 'institution' && activeInstitutionWallet 
      ? activeInstitutionWallet.id 
      : activeUserWallet?.id;

    if (targetWalletId) {
      setAllMozcoinWallets(prev => prev.map(w => 
        w.id === targetWalletId ? { ...w, pendingPurchases: (w.pendingPurchases || 0) + params.mozcoinAmount } : w
      ));
    }

    addNotification({
      title: 'Pedido de MOZCOIN Submetido',
      message: `Solicitação de ${params.mozcoinAmount.toLocaleString()} MOZCOIN enviada. Aguardando aprovação administrativa.`,
      type: 'payment'
    });
    soundManager.playSuccess();

    return newRequest;
  };

  // 86.2 Aprovação de Compra pelo Super Admin / CEO
  const approveMozcoinPurchase = (purchaseId: string, actorName = 'Super Admin / CEO') => {
    const purchase = allMozcoinPurchases.find(p => p.id === purchaseId);
    if (!purchase || purchase.status === 'aprovado') return;

    const now = new Date();
    const nowStr = now.toISOString().replace('T', ' ').substring(0, 19);

    // Identificar carteira de destino
    let targetWallet = allMozcoinWallets.find(w => {
      if (purchase.targetWallet === 'institution') {
        return w.ownerType === 'institution' && w.ownerId === purchase.institutionId;
      }
      return w.ownerType === 'user' && (w.ownerId === purchase.userId || w.ownerEmail === purchase.userEmail);
    });

    let updatedWallets = [...allMozcoinWallets];
    if (!targetWallet) {
      const newWallet: MozcoinWallet = {
        id: `wlt-${purchase.targetWallet}-${purchase.targetWallet === 'institution' ? purchase.institutionId : purchase.userId}`,
        ownerType: purchase.targetWallet,
        ownerId: (purchase.targetWallet === 'institution' ? purchase.institutionId : purchase.userId) || 'anon',
        ownerName: (purchase.targetWallet === 'institution' ? purchase.institutionName : purchase.userName) || 'Carteira Mozcoin',
        ownerEmail: purchase.userEmail,
        institutionId: purchase.institutionId,
        balance: 0,
        totalCredited: 0,
        totalDebited: 0,
        pendingPurchases: 0,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      };
      targetWallet = newWallet;
      updatedWallets.push(newWallet);
    }

    const prevBalance = targetWallet.balance;
    const newBalance = prevBalance + purchase.mozcoinAmount;
    const newPending = Math.max(0, (targetWallet.pendingPurchases || 0) - purchase.mozcoinAmount);

    // 1. Atualizar carteira
    const finalWallets = updatedWallets.map(w => {
      if (w.id === targetWallet!.id) {
        return {
          ...w,
          balance: newBalance,
          totalCredited: (w.totalCredited || 0) + purchase.mozcoinAmount,
          pendingPurchases: newPending,
          lastTransactionAt: nowStr,
          updatedAt: now.toISOString()
        };
      }
      return w;
    });
    setAllMozcoinWallets(finalWallets);

    // 2. Extrato imutável de movimentação
    const newTx: MozcoinTransaction = {
      id: `tx-mc-${Date.now()}`,
      walletId: targetWallet.id,
      ownerId: targetWallet.ownerId,
      ownerName: targetWallet.ownerName,
      ownerType: targetWallet.ownerType,
      type: 'compra',
      amount: purchase.mozcoinAmount,
      previousBalance: prevBalance,
      newBalance: newBalance,
      origin: `${purchase.network} #${purchase.transactionCode}`,
      destination: targetWallet.ownerName,
      status: 'concluido',
      description: `Compra de ${purchase.mozcoinAmount.toLocaleString()} MOZCOIN confirmada por ${actorName}.`,
      timestamp: nowStr,
      operator: actorName,
      referenceCode: purchase.id
    };
    setAllMozcoinTransactions(prev => [newTx, ...prev]);

    // 3. Atualizar status do pedido
    setAllMozcoinPurchases(prev => prev.map(p => 
      p.id === purchaseId ? {
        ...p,
        status: 'aprovado',
        reviewedBy: actorName,
        reviewedAt: now.toISOString(),
        updatedAt: now.toISOString()
      } : p
    ));

    addNotification({
      title: 'MOZCOIN Creditada!',
      message: `${purchase.mozcoinAmount.toLocaleString()} MOZCOIN creditadas com sucesso na carteira de ${targetWallet.ownerName}.`,
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  // Rejeitar compra
  const rejectMozcoinPurchase = (purchaseId: string, reason: string, actorName = 'Super Admin / CEO') => {
    const purchase = allMozcoinPurchases.find(p => p.id === purchaseId);
    if (!purchase) return;

    setAllMozcoinWallets(prev => prev.map(w => {
      const match = purchase.targetWallet === 'institution' 
        ? (w.ownerType === 'institution' && w.ownerId === purchase.institutionId)
        : (w.ownerType === 'user' && (w.ownerId === purchase.userId || w.ownerEmail === purchase.userEmail));
      if (match) {
        return {
          ...w,
          pendingPurchases: Math.max(0, (w.pendingPurchases || 0) - purchase.mozcoinAmount)
        };
      }
      return w;
    }));

    setAllMozcoinPurchases(prev => prev.map(p => 
      p.id === purchaseId ? {
        ...p,
        status: 'rejeitado',
        rejectionReason: reason,
        reviewedBy: actorName,
        reviewedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } : p
    ));

    addNotification({
      title: 'Pedido de MOZCOIN Não Aprovado',
      message: `O pedido de compra #${purchase.transactionCode} foi recusado: ${reason}`,
      type: 'system'
    });
    soundManager.playError();
  };

  // Solicitar correção
  const requestPurchaseCorrection = (purchaseId: string, notes: string, actorName = 'Super Admin / CEO') => {
    setAllMozcoinPurchases(prev => prev.map(p => 
      p.id === purchaseId ? {
        ...p,
        status: 'correcao_solicitada',
        correctionNotes: notes,
        reviewedBy: actorName,
        reviewedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } : p
    ));

    addNotification({
      title: 'Correção de Pedido Solicitada',
      message: `Por favor revise os dados do pedido de MOZCOIN: ${notes}`,
      type: 'system'
    });
    soundManager.playWarning();
  };

  // Reenviar dados corrigidos
  const resubmitPurchaseCorrection = (
    purchaseId: string, 
    updates: { transactionCode: string; proofUrl?: string; proofFileName?: string; network?: string; paymentDate?: string }
  ) => {
    setAllMozcoinPurchases(prev => prev.map(p => 
      p.id === purchaseId ? {
        ...p,
        ...updates,
        transactionCode: updates.transactionCode.trim().toUpperCase(),
        status: 'pendente',
        correctionNotes: undefined,
        updatedAt: new Date().toISOString()
      } : p
    ));

    addNotification({
      title: 'Pedido Reenviado para Análise',
      message: 'Os dados foram atualizados e o pedido retornou à fila de aprovação.',
      type: 'payment'
    });
    soundManager.playSuccess();
  };

  // 86.4 & 86.5 Consumo de Serviços em MOZCOIN & Planos Antecipados
  const consumeMozcoinService = (params: {
    walletId: string;
    serviceId: string;
    quantity?: number;
    referenceNotes?: string;
    advanceMonths?: number;
  }): { success: boolean; error?: string; transaction?: MozcoinTransaction } => {
    const wallet = allMozcoinWallets.find(w => w.id === params.walletId);
    if (!wallet) {
      return { success: false, error: 'Carteira não encontrada.' };
    }

    const service = mozcoinEcosystemServices.find(s => s.id === params.serviceId);
    if (!service) {
      return { success: false, error: 'Serviço não encontrado no catálogo do ecossistema.' };
    }

    const qty = params.quantity || 1;
    let baseCost = service.costMozcoin * qty;

    // Regra de Desconto por Plano Antecipado (86.5)
    let appliedDiscountRule: MozcoinDiscountRule | null = null;
    let bonusGranted = 0;

    if (params.advanceMonths && params.advanceMonths >= 3) {
      const rule = mozcoinDiscountRules
        .filter(r => r.isActive && r.monthsAdvance <= params.advanceMonths!)
        .sort((a, b) => b.monthsAdvance - a.monthsAdvance)[0];

      if (rule) {
        appliedDiscountRule = rule;
        const discountVal = (baseCost * rule.discountPercentage) / 100;
        baseCost = Math.round(baseCost - discountVal);
        bonusGranted = rule.bonusMozcoins || 0;
      }
    }

    if (wallet.balance < baseCost) {
      return {
        success: false,
        error: `Saldo insuficiente na carteira. Necessário: ${baseCost} MOZCOIN. Disponível: ${wallet.balance} MOZCOIN.`
      };
    }

    const now = new Date();
    const nowStr = now.toISOString().replace('T', ' ').substring(0, 19);
    const prevBalance = wallet.balance;
    const finalBalance = prevBalance - baseCost + bonusGranted;

    // Atualizar carteira
    setAllMozcoinWallets(prev => prev.map(w => {
      if (w.id === wallet.id) {
        return {
          ...w,
          balance: finalBalance,
          totalDebited: (w.totalDebited || 0) + baseCost,
          totalCredited: (w.totalCredited || 0) + bonusGranted,
          lastTransactionAt: nowStr,
          updatedAt: now.toISOString()
        };
      }
      return w;
    }));

    // Extrato imutável
    const newTx: MozcoinTransaction = {
      id: `tx-mc-${Date.now()}`,
      walletId: wallet.id,
      ownerId: wallet.ownerId,
      ownerName: wallet.ownerName,
      ownerType: wallet.ownerType,
      type: appliedDiscountRule ? 'plano_antecipado' : 'consumo_servico',
      amount: -baseCost,
      previousBalance: prevBalance,
      newBalance: finalBalance,
      origin: wallet.ownerName,
      destination: service.name,
      serviceRef: service.code,
      status: 'concluido',
      description: appliedDiscountRule 
        ? `Aquisição antecipada (${params.advanceMonths} meses) com ${appliedDiscountRule.discountPercentage}% desc. + ${bonusGranted} bonus: ${service.name}`
        : `Consumo de ${qty}x ${service.name}. ${params.referenceNotes || ''}`,
      timestamp: nowStr,
      operator: currentUser.name || 'Utilizador',
      referenceCode: `SVC-${Date.now().toString(36).toUpperCase()}`
    };

    setAllMozcoinTransactions(prev => [newTx, ...prev]);

    addNotification({
      title: 'Serviço Consumido com MOZCOIN',
      message: `Foram debitadas ${baseCost} MOZCOIN para "${service.name}". Saldo restante: ${finalBalance} MOZCOIN.`,
      type: 'payment'
    });
    soundManager.playSuccess();

    return { success: true, transaction: newTx };
  };

  // Gestão de Regras de Desconto (Super Admin)
  const updateDiscountRule = (ruleId: string, updates: Partial<MozcoinDiscountRule>) => {
    setMozcoinDiscountRules(prev => prev.map(r => 
      r.id === ruleId ? { ...r, ...updates, updatedAt: new Date().toISOString().substring(0, 10) } : r
    ));
    addNotification({
      title: 'Regra de Desconto Atualizada',
      message: 'As condições promocionais de planos antecipados foram salvas.',
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const addDiscountRule = (rule: Omit<MozcoinDiscountRule, 'id' | 'createdAt' | 'updatedAt'>): MozcoinDiscountRule => {
    const now = new Date().toISOString().substring(0, 10);
    const newRule: MozcoinDiscountRule = {
      ...rule,
      id: `rule-${Date.now()}`,
      createdAt: now,
      updatedAt: now
    };
    setMozcoinDiscountRules(prev => [...prev, newRule]);
    addNotification({
      title: 'Nova Regra Promocional Criada',
      message: `Regra de ${newRule.monthsAdvance} meses com ${newRule.discountPercentage}% de desconto ativa.`,
      type: 'system'
    });
    soundManager.playSuccess();
    return newRule;
  };

  const deleteDiscountRule = (ruleId: string) => {
    setMozcoinDiscountRules(prev => prev.filter(r => r.id !== ruleId));
    addNotification({
      title: 'Regra Removida',
      message: 'A regra de desconto foi eliminada do sistema.',
      type: 'system'
    });
  };

  // ==========================================
  // 87. MOZTECHWAVE ID — LOGIN UNIFICADO & FLUXO
  // ==========================================
  const loginWithMoztechwaveId = (params: {
    role: UserRole;
    institutionId: string;
    branchId: string;
    authMethod: string;
  }) => {
    if (!firebaseUser) {
      addNotification({
        title: 'Autenticação Obrigatória',
        message: 'É necessário iniciar sessão com Firebase Auth.',
        type: 'warning'
      });
      return;
    }

    const isVerifiedSuper = firebaseUser.email === 'moztechwavenacala8@gmail.com' && firebaseUser.emailVerified === true;
    const requestedCanonical = toCanonicalRole(params.role);
    const allowedCanonicals = (authorizedRoles || []).map(r => toCanonicalRole(r));

    let grantedRole = params.role;
    if (!isVerifiedSuper && (requestedCanonical === 'SUPER_ADMIN' || !allowedCanonicals.includes(requestedCanonical))) {
      grantedRole = activeRole;
      addNotification({
        title: 'Proteção Anti-Escalação Ativa',
        message: 'Perfil não autorizado para esta conta.',
        type: 'system'
      });
      return;
    }

    setActiveRole(grantedRole);

    const targetInst = isVerifiedSuper
      ? allInstitutions.find(i => i.id === params.institutionId)
      : activeInstitution;

    if (isVerifiedSuper) {
      if (targetInst) {
        setActiveInstitution(targetInst);
      }
      setActiveBranchId(params.branchId);
    }

    const roleLower = grantedRole.toLowerCase();
    let targetRoute: AppRoute = 'admin_dashboard';

    if (roleLower === 'super_admin' || roleLower === 'superadmin') {
      targetRoute = 'experiencia_superadmin';
    } else if (roleLower === 'diretor' || roleLower === 'director') {
      targetRoute = 'experiencia_diretor';
    } else if (roleLower === 'secretaria') {
      targetRoute = 'experiencia_secretaria';
    } else if (roleLower === 'financeiro') {
      targetRoute = 'experiencia_financeiro';
    } else if (roleLower === 'professor' || roleLower === 'formador') {
      targetRoute = 'experiencia_professor';
    } else if (roleLower === 'porteiro') {
      targetRoute = 'experiencia_porteiro';
    } else if (roleLower === 'aluno' || roleLower === 'responsavel') {
      targetRoute = 'experiencia_aluno';
    } else if (roleLower === 'empresa') {
      targetRoute = 'experiencia_empresa';
    }

    navigate(targetRoute);

    addNotification({
      title: 'MOZTECHWAVE ID Conectado',
      message: `Sessão iniciada como ${grantedRole} em ${targetInst?.name || 'SIGAR'}.`,
      type: 'system'
    });
    soundManager.playSuccess();
  };

  const selectedStudent = routeParams.id 
    ? students.find(s => s.id === routeParams.id) || null 
    : null;

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        themePreset,
        setThemePreset,
        themeVariables,
        userThemePreference: userThemePref,
        saveThemePreference,
        resetThemeToDefault,
        isAppearanceModalOpen,
        setIsAppearanceModalOpen,
        openAppearanceModal,
        closeAppearanceModal,
        themeMode,
        setThemeMode,
        toggleThemeMode,
        currentRoute,
        routeParams,
        navigate,
        activeStudentPortalTab,
        setActiveStudentPortalTab,
        publicPortalIdentity,
        setPublicPortalIdentity,
        activeRole,
        setActiveRole,
        authorizedRoles,
        switchRole,
        hasSigarProfile,
        setHasSigarProfile,
        userProfile,
        firebaseUser,
        isFirebaseConnected,
        isSyncing,
        loginWithGoogle,
        refreshAuthSession,
        logout,
        institutions,
        allInstitutions,
        activeInstitution,
        setActiveInstitution,
        addInstitution,
        updateInstitution,
        unpublishInstitutionPublicPortal,
        activeBranchId,
        setActiveBranchId,
        activeBranch,
        addBranch,
        updateInstitutionPrefixes,
        updateInstitutionFinancialSettings,
        addInstitutionBankAccount,
        removeInstitutionBankAccount,
        systemPlans,
        updatePlanDefinition,
        updateInstitutionPlan,
        getEffectivePlanLimits,
        checkResourceUsage,
        students,
        selectedStudent,
        studentEnrollments,
        allStudentEnrollments,
        addStudent,
        addStudentAsync,
        updateStudent,
        deleteStudent,
        terminateStudent,
        reactivateStudent,
        changeStudentStatus,
        findDuplicateStudents,
        createStudentEnrollment,
        updateStudentEnrollmentStatus,
        courses,
        allCourses,
        addCourse,
        updateCourse,
        deleteCourse,
        refreshInstitutionCourses,
        syncAllCoursesToOnlinePortal,
        addModuleToCourse,
        updateCourseModule,
        deleteCourseModule,
        classes,
        allClasses,
        addClassGroup,
        updateClassGroup,
        deleteClassGroup,
        duplicateClassGroup,
        transferStudent,
        addStudentToClass,
        removeStudentFromClass,
        classTransfers,
        allClassTransfers,
        schedules,
        allSchedules,
        addScheduleSlot,
        updateScheduleSlot,
        deleteScheduleSlot,
        detectScheduleConflicts,
        teachers,
        allTeachers,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        activeTeacherId,
        setActiveTeacherId,
        activeTeacher,
        teacherAssignedClasses,
        teacherAssignedStudents,
        teacherAssignedSchedules,
        teacherAssignedLessons,
        cashSessions,
        activeCashSession,
        addCashTransaction,
        openCashRegister,
        closeCashRegister,
        lessons,
        attendanceAuditLogs: allAttendanceAudits,
        addLesson,
        updateLesson,
        deleteLesson,
        saveAttendance,
        unlockLessonAttendance,
        addAttendanceAuditEntry,
        saveStudentAssessmentScore,
        evaluations,
        allEvaluations,
        calculationFormulas,
        allCalculationFormulas,
        addEvaluation,
        updateEvaluation,
        deleteEvaluation,
        saveEvaluationScore,
        saveBulkEvaluationScores,
        addCalculationFormula,
        updateCalculationFormula,
        deleteCalculationFormula,
        calculateStudentFinalGrade,
        pautaHomologations,
        allPautaHomologations,
        homologatePauta,
        overrideStudentPautaSituation,
        internships,
        allInternships,
        addInternship,
        updateInternship,
        deleteInternship,
        evaluateInternship,
        changeInternshipStatus,
        certificates,
        allCertificates,
        addCertificate: (certData: Omit<CertificateData, 'id'>) => {
          console.warn('[Integridade] addCertificate adiciona apenas ao estado local; utilize saveCertificate() para persistir oficialmente no Firestore.');
          const newCert: CertificateData = {
            ...certData,
            id: `cert-${Date.now()}`
          };
          setAllCertificates(prev => [newCert, ...prev]);
          return newCert;
        },
        accessLogs,
        logGateAccess,
        markGateWhatsAppLinkOpened,
        confirmStudentEntry,
        whatsappConfig,
        updateWhatsAppConfig,
        whatsAppTemplates,
        allWhatsAppTemplates,
        whatsAppCampaigns,
        allWhatsAppCampaigns,
        whatsAppAutomations,
        allWhatsAppAutomations,
        whatsAppLogs,
        allWhatsAppLogs,
        whatsAppConsents,
        sendDirectWhatsAppMessage,
        createWhatsAppTemplate,
        updateWhatsAppTemplate,
        deleteWhatsAppTemplate,
        createWhatsAppCampaign,
        executeWhatsAppCampaign,
        createWhatsAppAutomation,
        toggleWhatsAppAutomation,
        runWhatsAppAutomationNow,
        updateWhatsAppConsent,
        simulateWhatsAppPairing,
        disconnectWhatsAppDevice,
        financialSettings,
        updateFinancialSettings,
        contractTemplates,
        generatedContracts,
        saveContractTemplate,
        createContractTemplate,
        updateContractTemplateWithVersion,
        restoreContractTemplateVersion,
        generateContractForStudent,
        generateContractWithVariables,
        updateContractStatus,
        renewContract,
        signContract,
        studioTemplates,
        allStudioTemplates,
        saveStudioTemplate,
        createStudioTemplate,
        duplicateStudioTemplate,
        toggleActiveStudioTemplate,
        deleteStudioTemplate,
        restoreStudioTemplateVersion,
        createStudioTemplateVersion,
        // 23. SISTEMA DE ASSINATURAS
        allSystemSignatures,
        systemSignatures,
        officialSigners,
        signDocumentSignature,
        rejectDocumentSignature,
        revokeDocumentSignature,
        createSignatureRequest,
        addOfficialSigner,
        updateOfficialSigner,
        deleteOfficialSigner,
        signatures,
        toggleSignature,
        dashboardTasks,
        toggleDashboardTask,
        addDashboardTask,
        dashboardNotices,
        addDashboardNotice,
        addStudentAuditEntry,
        addStudentHistoryEvent,
        addStudentDocument,
        notifications,
        unreadCount,
        markAllNotificationsAsRead,
        addNotification,
        clearNotifications,
        openWhatsAppMessage,
        applications,
        allApplications,
        applicationsError,
        isLoadingApplications,
        refreshApplications,
        onlineRegistrationConfig,
        updateOnlineRegistrationConfig,
        addApplication,
        addApplicationAsync,
        updateApplication,
        approveApplication,
        rejectApplication,
        convertCandidateToStudent,
        deleteApplication,
        incrementCourseFilledVacancy,
        // 29. FINANCEIRO (CONTAS A RECEBER E CONTAS A PAGAR)
        contasReceber,
        allContasReceber,
        contasPagar,
        allContasPagar,
        addContaReceber,
        updateContaReceber,
        deleteContaReceber,
        receiveContaPayment,
        addContaPagar,
        updateContaPagar,
        deleteContaPagar,
        payContaPagar,
        // 30. PAGAMENTOS (PORTAL EFETUAR PAGAMENTO)
        paymentRecords,
        allPaymentRecords,
        submitPayment,
        approvePayment,
        rejectPayment,
        requestPaymentCorrection,
        resubmitPayment,
        deletePaymentRecord,
        recordReceiptReprint,
        // 36. MÓDULO DE TAREFAS
        currentUser,
        tasks,
        allTasks,
        addTask,
        updateTask,
        deleteTask,
        changeTaskState,
        addTaskNote,
        deleteTaskNote,
        addTaskAttachment,
        removeTaskAttachment,
        // 37. MÓDULO DE CALENDÁRIO GERAL
        calendarEvents,
        allCalendarEvents,
        addCalendarEvent,
        updateCalendarEvent,
        deleteCalendarEvent,
        // 50. COMUNICADOS (MÓDULO DE COMUNICADOS INSTITUCIONAIS)
        announcements,
        allAnnouncements,
        addAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        publishAnnouncementNow,
        markAnnouncementAsRead,
        confirmAnnouncementAttendance,
        // 53. AUDITORIA (MÓDULO DE AUDITORIA CRÍTICA)
        auditLogs,
        allAuditLogs,
        logCriticalAction,
        purgeAuditLogs,
        updateInstitutionModules,
        authenticatedStudent,
        logoutStudent,
        // 86. MOZCOIN — ECONOMIA INTERNA
        mozcoinWallets,
        allMozcoinWallets,
        mozcoinTransactions,
        allMozcoinTransactions,
        mozcoinPurchases,
        allMozcoinPurchases,
        mozcoinDiscountRules,
        mozcoinEcosystemServices,
        activeUserWallet,
        activeInstitutionWallet,
        requestMozcoinPurchase,
        approveMozcoinPurchase,
        rejectMozcoinPurchase,
        requestPurchaseCorrection,
        resubmitPurchaseCorrection,
        consumeMozcoinService,
        updateDiscountRule,
        addDiscountRule,
        deleteDiscountRule,
        // 87. MOZTECHWAVE ID
        moztechwaveIdentities,
        activeMoztechwaveIdentity,
        loginWithMoztechwaveId,
        // PARTE 4 & 14: Progressive Auth Loading & Onboarding Tour
        authLoadingPhase,
        onboardingCompleted,
        completeOnboarding,
        restartOnboarding,
        // Ocorrências, Anotações Internas e Despesas SaaS
        studentOccurrences,
        addStudentOccurrence,
        deleteStudentOccurrence,
        teamSharedNotes,
        addTeamSharedNote,
        toggleTeamNoteShowOnHome,
        deleteTeamSharedNote,
        saasExpenses,
        addSaasExpense,
        updateSaasExpense,
        deleteSaasExpense
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
