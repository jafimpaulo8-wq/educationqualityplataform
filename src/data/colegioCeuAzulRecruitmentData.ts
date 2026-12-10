import {
  EvaluationRubric,
  Institution,
  JobConcursoNotice,
  JobContractType,
  JobRoleQuestion,
  JobVacancy,
  JobVacancyCategoryGroup
} from '../types';
import { OFFICIAL_INSTITUTION_LOGOS } from '../assets/institutionLogos';

export const COLEGIO_CEU_AZUL_INSTITUTION_ID = 'colegio-ceu-azul-nacala';
export const COLEGIO_CEU_AZUL_PORTAL_SLUG = 'colegio-ceu-azul';
export const COLEGIO_CEU_AZUL_CONCURSO_ID = 'concurso-ingresso-colegio-ceu-azul';
export const CONCURSO_APPLICATION_WINDOW_DAYS = 20;
export const CONCURSO_EXPECTED_TOTAL_VACANCIES = 40;

export const COLEGIO_CEU_AZUL_CONFIRMATION_MESSAGE =
  'A sua candidatura foi recebida com sucesso. Será analisada pela administração da instituição e, caso seja seleccionada, entraremos em contacto consigo pelo WhatsApp ou telefone.';

export interface RequiredConcursoDocumentDef {
  key: 'requerimento_notario' | 'cv' | 'bi' | 'certificado_habilitacoes' | 'nuit';
  label: string;
  shortLabel: string;
  allowImages: boolean;
  helperText: string;
}

export const COLEGIO_CEU_AZUL_OFFICIAL_AVISO = {
  dispatchDate: '2026-10-13',
  dispatchLabel: 'Despacho de 13/10/2026 do Director Geral do COLÉGIO CÉU AZUL S.U. LDA',
  publicationDate: '2026-11-16',
  deadline: '2026-12-06',
  contactPhone: '+258 83 576 8277',
  contactPhoneShort: '835768277',
  secretariaAddress: 'Secretaria-Geral, sita no Bairro Mathapuè, próximo do Mercado Endrissa (antiga Escolinha Girassol), Nacala',
  coordinatorName: 'Jafim Paulo Pereira Rupia',
  coordinatorRole: 'O Coordenador Geral',
  generalRequirements: [
    'a) Nacionalidade moçambicana;',
    'b) NUIT;',
    'c) Idade igual ou superior a 18 anos;',
    'd) Sanidade mental e capacidade física compatível com a actividade;',
    'e) Possuir nível mínimo de Licenciatura (para corpo directivo), nível mínimo de Médio Profissional (para corpo administrativo), e Básico (para agentes de serviço, cozinheiro(a) e promotores de vendas).'
  ]
} as const;

export const COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS: RequiredConcursoDocumentDef[] = [
  {
    key: 'requerimento_notario',
    label: 'Requerimento de pedido de ingresso dirigido ao Director do Colégio (reconhecido no Notário)',
    shortLabel: 'Requerimento Reconhecido no Notário',
    allowImages: true,
    helperText: 'Requerimento de pedido de ingresso dirigido ao Director do Colégio Céu Azul S.U. LDA, devidamente reconhecido pelo notário, com indicação da área a que concorre (PDF, DOC, DOCX, JPG ou PNG).'
  },
  {
    key: 'cv',
    label: 'Curriculum Vitae (CV)',
    shortLabel: 'Curriculum Vitae (CV)',
    allowImages: false,
    helperText: 'Curriculum Vitae actualizado e assinado em formato PDF, DOC ou DOCX.'
  },
  {
    key: 'bi',
    label: 'Cópia autenticada do Bilhete de Identidade (BI) / DIRE / Passaporte',
    shortLabel: 'Bilhete de Identidade (BI)',
    allowImages: true,
    helperText: 'Cópia autenticada e legível do Bilhete de Identidade / DIRE / Passaporte (PDF ou imagem nítida).'
  },
  {
    key: 'certificado_habilitacoes',
    label: 'Cópia autenticada do Certificado de Habilitações Literárias ou de Formação',
    shortLabel: 'Certificado de Habilitações',
    allowImages: true,
    helperText: 'Cópia autenticada do certificado de habilitações literárias ou de formação exigido para a função (PDF ou imagem).'
  },
  {
    key: 'nuit',
    label: 'Comprovativo de NUIT',
    shortLabel: 'Declaração / Cartão de NUIT',
    allowImages: true,
    helperText: 'Comprovativo do Número Único de Identificação Tributária (PDF ou imagem).'
  }
];

export const COLEGIO_CEU_AZUL_INSTITUTION: Institution = {
  id: COLEGIO_CEU_AZUL_INSTITUTION_ID,
  code: 'CCA-SU-001',
  accessCode: 'CCA-SU-001',
  name: 'COLÉGIO CÉU AZUL S.U. LDA',
  shortName: 'Colégio Céu Azul',
  sigla: 'CCA',
  type: 'instituicao_ensino',
  logoUrl: OFFICIAL_INSTITUTION_LOGOS['colegio-ceu-azul-nacala'],
  emblemUrl: OFFICIAL_INSTITUTION_LOGOS['colegio-ceu-azul-nacala'],
  faviconUrl: OFFICIAL_INSTITUTION_LOGOS['colegio-ceu-azul-nacala'],
  institutionalColors: {
    primary: '#0284c7',
    secondary: '#0f172a',
    accent: '#38bdf8'
  },
  nuit: '402029013',
  licenseNumber: 'ALV-CCA-NAC-2026/01',
  representativeName: 'Jafim Paulo Pereira Rupia',
  representativeRole: 'O Coordenador Geral — Administração e Finanças',
  directorName: 'Director Geral — Colégio Céu Azul S.U. LDA',
  phone: '+258 83 576 8277',
  phoneAlt: '+258 85 318 1189',
  whatsapp: '+258 83 576 8277',
  email: 'recrutamento@colegioceuazul.co.mz',
  province: 'Nampula',
  city: 'Nacala',
  address: 'Bairro Mathapuè, próximo do Mercado Endrissa (antiga Escolinha Girassol), Nacala',
  slogan: 'Excelência Académica, Rigor Pedagógico e Ética Profissional em Nacala.',
  plan: 'Profissional',
  status: 'Ativa',
  connectedSystem: 'SIGAR',
  sivecEnabled: true,
  totalStudents: 0,
  totalTeachers: 0,
  totalCourses: 3,
  createdAt: '2026-01-15',
  slug: COLEGIO_CEU_AZUL_PORTAL_SLUG,
  slugAliases: [
    'colegio-ceu-azul',
    'colegio-ceu-azul-nacala',
    'cca-nacala',
    'cca-su-001'
  ],
  publicPortalPublished: true,
  onlineRegistrationConfig: {
    institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
    isOpen: true,
    title: 'Inscrições & Admissões 2026/2027 — Colégio Céu Azul S.U. LDA',
    description:
      'Ensino Primário e Secundário Geral com rigor pedagógico em Nacala (Bairro Mathapuè, próximo do Mercado Endrissa). Garanta a matrícula escolar ou consulte o portal de recrutamento.',
    startDate: '2026-01-15',
    endDate: '2027-12-31',
    academicYear: '2026/2027',
    semester: 'Ano Lectivo Regular',
    contactPhone: '+258 83 576 8277',
    contactWhatsapp: '+258 83 576 8277',
    contactEmail: 'recrutamento@colegioceuazul.co.mz',
    requiredFields: {
      email: 'opcional',
      phone: 'obrigatorio',
      documentNumber: 'obrigatorio',
      birthDate: 'obrigatorio',
      gender: 'obrigatorio',
      province: 'obrigatorio',
      city: 'obrigatorio',
      address: 'opcional',
      guardianName: 'obrigatorio',
      guardianPhone: 'obrigatorio',
      guardianRelationship: 'opcional',
      authorizedPickupPersons: 'oculto',
      nuit: 'opcional',
      previousSchool: 'obrigatorio'
    },
    requiredDocuments: [
      'Cédula de Nascimento ou Bilhete de Identidade',
      'Certificado de Habilitações ou Declaração com Notas',
      'Fotografia tipo passe recente',
      'Bilhete de Identidade do Encarregado de Educação'
    ],
    customQuestions: [
      {
        id: 'q_cca_turno',
        question: 'Turno de preferência para frequência das aulas:',
        type: 'select',
        options: ['Manhã (07:00 - 12:00)', 'Tarde (12:30 - 17:30)'],
        required: true
      }
    ],
    coursesConfig: [
      {
        courseId: 'cca-ensino-primario',
        courseName: 'Ensino Primário Completo (1ª à 6ª Classe)',
        category: 'Ensino Geral',
        active: true,
        price: 1500,
        monthlyFee: 2800,
        duration: 'Ano Lectivo',
        requirements: ['Cédula ou BI da Criança', 'Boletim / Declaração Escolar'],
        vacancies: 80,
        filledVacancies: 0,
        regimes: ['Laboral', 'Pós-Laboral'],
        shifts: ['Manhã', 'Tarde']
      },
      {
        courseId: 'cca-secundario-ciclo1',
        courseName: 'Ensino Secundário Geral — 1º Ciclo (7ª à 10ª Classe)',
        category: 'Ensino Geral',
        active: true,
        price: 1800,
        monthlyFee: 3400,
        duration: 'Ano Lectivo',
        requirements: ['Certificado / Declaração da Classe Anterior', 'BI ou Cédula'],
        vacancies: 90,
        filledVacancies: 0,
        regimes: ['Laboral', 'Pós-Laboral'],
        shifts: ['Manhã', 'Tarde']
      },
      {
        courseId: 'cca-secundario-ciclo2',
        courseName: 'Ensino Secundário Geral — 2º Ciclo (11ª e 12ª Classe)',
        category: 'Ensino Geral',
        active: true,
        price: 2000,
        monthlyFee: 3900,
        duration: 'Ano Lectivo',
        requirements: ['Certificado da 10ª Classe Concluída', 'Bilhete de Identidade (BI)'],
        vacancies: 60,
        filledVacancies: 0,
        regimes: ['Laboral', 'Pós-Laboral'],
        shifts: ['Manhã', 'Tarde']
      }
    ],
    autoApproveOnPayment: false,
    confirmationMessageTemplate:
      'Prezado(a) {NOME}, a sua pré-inscrição para {CURSO} no Colégio Céu Azul S.U. LDA foi registada com sucesso! Código: {CODIGO}.'
  },
  branches: [
    {
      id: 'branch-colegio-ceu-azul-nacala',
      institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
      name: 'Sede Principal — Colégio Céu Azul (Nacala)',
      code: 'CCA-NAC',
      phone: '+258 83 576 8277',
      email: 'administracao@colegioceuazul.co.mz',
      address: 'Bairro Mathapuè, próximo do Mercado Endrissa (antiga Escolinha Girassol), Nacala',
      city: 'Nacala',
      province: 'Nampula',
      directorName: 'Administração e Finanças',
      isMainBranch: true,
      status: 'active',
      createdAt: '2026-01-15'
    }
  ],
  prefixes: {
    studentPrefix: 'CCA-AL',
    candidatePrefix: 'CCA-CAND',
    certificatePrefix: 'CCA-CERT',
    receiptPrefix: 'CCA-REC',
    contractPrefix: 'CCA-CTR'
  }
};

/**
 * Calcula automaticamente a data de encerramento (YYYY-MM-DD) adicionando exactamente N dias
 * à data efectiva de publicação configurada pela administração. Nunca inventa datas.
 */
export function computeConcursoDeadline(
  publicationDate: string,
  windowDays = CONCURSO_APPLICATION_WINDOW_DAYS
): string {
  const clean = String(publicationDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const [y, m, d] = clean.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  if (Number.isNaN(utc)) return '';
  const closing = new Date(utc + Math.max(1, windowDays) * 86400000);
  return closing.toISOString().slice(0, 10);
}

export function getTodayMaputoDate(nowMs = Date.now()): string {
  return new Date(nowMs + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Verifica se o concurso está efectivamente aberto para candidaturas:
 * - Estado === 'publicada'
 * - Validado pela instituição
 * - Data de publicação configurada (não vazia) e <= hoje
 * - Data de encerramento válida e >= hoje
 */
export function isConcursoOpenForApplications(
  concurso: Pick<JobConcursoNotice, 'status' | 'validatedByInstitution' | 'publicationDate' | 'deadline'> | null | undefined,
  nowMs = Date.now()
): { open: boolean; reason?: string } {
  if (!concurso) {
    return { open: false, reason: 'Concurso não configurado.' };
  }
  if (!concurso.validatedByInstitution) {
    return { open: false, reason: 'O aviso de concurso aguarda validação formal pela instituição.' };
  }
  if (concurso.status !== 'publicada') {
    return {
      open: false,
      reason:
        concurso.status === 'suspensa'
          ? 'O concurso encontra-se temporariamente suspenso.'
          : concurso.status === 'encerrada'
            ? 'O concurso encontra-se encerrado.'
            : 'O concurso ainda está em rascunho e aguarda publicação oficial.'
    };
  }
  const pub = String(concurso.publicationDate || '').trim();
  const dead = String(concurso.deadline || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pub) || !/^\d{4}-\d{2}-\d{2}$/.test(dead)) {
    return {
      open: false,
      reason: 'A data efectiva de publicação do aviso ainda não foi definida pela administração.'
    };
  }
  const today = getTodayMaputoDate(nowMs);
  if (pub > today) {
    return {
      open: false,
      reason: `O período de candidaturas inicia apenas em ${pub}.`
    };
  }
  if (dead < today) {
    return {
      open: false,
      reason: `O prazo de 20 dias do concurso terminou em ${dead}.`
    };
  }
  return { open: true };
}

export function createColegioCeuAzulConcursoDraft(): JobConcursoNotice {
  const nowIso = new Date().toISOString();
  return {
    id: COLEGIO_CEU_AZUL_CONCURSO_ID,
    institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
    institutionName: COLEGIO_CEU_AZUL_INSTITUTION.name,
    institutionSlug: COLEGIO_CEU_AZUL_PORTAL_SLUG,
    title: 'Concurso de Ingresso – Colégio Céu Azul',
    responsibleDepartment: 'Administração e Finanças',
    location: 'Nacala',
    concursoType: 'Concurso público de ingresso',
    dispatchDate: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.dispatchDate,
    secretariaAddress: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.secretariaAddress,
    contactPhone: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.contactPhone,
    coordinatorName: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.coordinatorName,
    coordinatorRole: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.coordinatorRole,
    generalRequirements: [...COLEGIO_CEU_AZUL_OFFICIAL_AVISO.generalRequirements],
    selectionModalities: [
      'Avaliação curricular',
      'Entrevista profissional',
      'Avaliação técnica e situacional, conforme a função'
    ],
    totalVacancies: CONCURSO_EXPECTED_TOTAL_VACANCIES,
    applicationWindowDays: CONCURSO_APPLICATION_WINDOW_DAYS,
    publicationDate: '',
    deadline: '',
    status: 'rascunho',
    validatedByInstitution: false,
    noticeSummary:
      'De acordo com o despacho de 13/10/2026, do Director Geral do COLÉGIO CÉU AZUL S.U. LDA (Departamento de Administração e Finanças), está aberto o concurso público de ingresso para 40 vagas (Corpo de Professores, Corpo Directivo e Corpo Administrativo) na modalidade de avaliação curricular, seguida de entrevista profissional. Entrega online ou na Secretaria-Geral (Bairro Mathapuè, próximo do Mercado Endrissa, antiga Escolinha Girassol — Nacala) no período de 20 dias.',
    requiredDocuments: COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS.map((d) => d.label),
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

/**
 * Instância oficial validada e publicada conforme o Aviso de Abertura de Concurso de Ingresso
 * assinado em Nacala aos 16 de Novembro de 2026 (Despacho de 13/10/2026).
 */
export function createPublishedColegioCeuAzulOfficialConcurso(): JobConcursoNotice {
  const pubDate = COLEGIO_CEU_AZUL_OFFICIAL_AVISO.publicationDate;
  const deadline = computeConcursoDeadline(pubDate, CONCURSO_APPLICATION_WINDOW_DAYS);
  const pubIso = `${pubDate}T08:00:00.000Z`;
  return {
    ...createColegioCeuAzulConcursoDraft(),
    publicationDate: pubDate,
    deadline,
    status: 'publicada',
    validatedByInstitution: true,
    validatedAt: pubIso,
    validatedByUid: 'colegio-ceu-azul-coordenador-geral',
    validatedByName: COLEGIO_CEU_AZUL_OFFICIAL_AVISO.coordinatorName,
    createdAt: pubIso,
    updatedAt: pubIso
  };
}

export interface ColegioVacancySeedDef {
  id: string;
  orderIndex: number;
  roleKey: string;
  categoryGroup: JobVacancyCategoryGroup;
  department: string;
  title: string;
  vacanciesCount: number;
  location: string;
  contractType: JobContractType;
  qualifications: string;
  experienceRequired: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
}

export const COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS: ColegioVacancySeedDef[] = [
  // CORPO DE PROFESSORES (12 funções — 22 vagas)
  {
    id: 'cca-vaga-01',
    orderIndex: 1,
    roleKey: 'prof_regime_geral_10_1',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Professor de regime geral (10ª classe + 1)',
    vacanciesCount: 4,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Formação de Professores 10ª Classe + 1 ano concluída (IFP / Magistério)',
    experienceRequired: 'Experiência lectiva no Ensino Primário valorizada; recém-graduados elegíveis.',
    description:
      'Docência em regime de monodocência no Ensino Primário, assegurando alfabetização, literacia, numeracia, acompanhamento contínuo dos alunos e comunicação construtiva com os encarregados de educação.',
    responsibilities: [
      'Planificar e leccionar aulas das disciplinas curriculares do ensino primário conforme o plano nacional.',
      'Aplicar avaliações diagnósticas, formativas e sumativas com registo rigoroso em pautas e cadernetas.',
      'Acompanhar dificuldades de aprendizagem e desenvolver estratégias de reforço pedagógico em sala.',
      'Manter diálogo regular e ético com encarregados de educação e coordenação pedagógica.'
    ],
    requirements: [
      'Certificado de Formação de Professores (10ª classe + 1) válido',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Curriculum Vitae actualizado e Bilhete de Identidade',
      'Domínio da Língua Portuguesa e metodologias activas do Ensino Primário'
    ]
  },
  {
    id: 'cca-vaga-02',
    orderIndex: 2,
    roleKey: 'prof_regime_geral_12_3',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Professor de regime geral (12ª classe + 3)',
    vacanciesCount: 3,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Formação de Professores 12ª Classe + 3 anos concluída (IFP)',
    experienceRequired: 'Experiência mínima de 1 ano no Ensino Primário ou em projectos pedagógicos.',
    description:
      'Leccionação integral no Ensino Primário com abordagem diferenciada, preparação de materiais didácticos, liderança de turma e suporte à coordenação de ciclo.',
    responsibilities: [
      'Conduzir o processo de ensino-aprendizagem no ciclo primário garantindo inclusão e progressão dos alunos.',
      'Elaborar planos analíticos, planos de aula diários e instrumentos de avaliação padronizados.',
      'Organizar actividades educativas complementares e participar nos conselhos pedagógicos.',
      'Garantir assiduidade, disciplina formativa e preenchimento rigoroso de registos académicos.'
    ],
    requirements: [
      'Certificado de Formação de Professores (12ª classe + 3) válido',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio de didáctica geral e avaliação por competências',
      'Documentação completa conforme o aviso do concurso'
    ]
  },
  {
    id: 'cca-vaga-03',
    orderIndex: 3,
    roleKey: 'prof_portugues',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Português',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Português',
    experienceRequired: 'Experiência de docência no Ensino Secundário (mínimo 1 a 2 anos preferencial).',
    description:
      'Docência da disciplina de Língua Portuguesa no Ensino Secundário, desenvolvimento de competências de leitura crítica, produção textual, gramática aplicada e expressão oral.',
    responsibilities: [
      'Ministrar aulas de Língua Portuguesa alinhadas ao currículo do Ensino Secundário Geral.',
      'Promover oficinas de leitura, redacção argumentativa, interpretação literária e ortografia.',
      'Elaborar testes, exames e pautas cumprindo integralmente o calendário escolar.',
      'Apoiar projectos de oratória, biblioteca e revisão linguística institucional.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Português',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Excelência na expressão escrita e oral em Língua Portuguesa',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-04',
    orderIndex: 4,
    roleKey: 'prof_matematica',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Matemática',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Matemática',
    experienceRequired: 'Experiência de docência no Ensino Secundário Geral.',
    description:
      'Docência de Matemática no Ensino Secundário com foco em raciocínio lógico-dedutivo, resolução de problemas práticos, recuperação de lacunas e preparação para exames nacionais.',
    responsibilities: [
      'Leccionar Matemática nos níveis designados garantindo rigor conceptual e clareza metodológica.',
      'Conceber fichas práticas graduadas por nível de dificuldade e monitorizar progresso individual.',
      'Organizar sessões de apoio e preparação para exames da 10ª e 12ª classes.',
      'Registar avaliações e assiduidade com transparência perante a direcção pedagógica.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Matemática',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Capacidade de explicar conceitos abstractos com exemplos aplicáveis',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-05',
    orderIndex: 5,
    roleKey: 'prof_biologia',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Biologia',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Biologia',
    experienceRequired: 'Experiência lectiva e de condução de aulas práticas / laboratoriais.',
    description:
      'Docência da disciplina de Biologia e Ciências Naturais, integrando teoria científica, experiências práticas seguras em laboratório ou sala e educação ambiental.',
    responsibilities: [
      'Ministrar aulas de Biologia com apoio de demonstrações práticas e modelos didácticos.',
      'Zelar pela segurança, higiene e organização dos materiais de ciências e laboratório.',
      'Orientar projectos de saúde escolar, ecologia e feiras científicas.',
      'Cumprir planificação curricular, avaliações e prazos de entrega de pautas.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Biologia',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio de métodos experimentais e normas de segurança escolar',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-06',
    orderIndex: 6,
    roleKey: 'prof_historia_geografia',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de História e Geografia',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de História e Geografia',
    experienceRequired: 'Experiência no Ensino Secundário valorizada.',
    description:
      'Docência de História e Geografia com enfoque na cartografia, realidade histórica de Moçambique e do mundo, análise crítica de fontes e formação cívica.',
    responsibilities: [
      'Planificar e leccionar História e Geografia com recurso a mapas, linhas temporais e fontes documentais.',
      'Estimular o pensamento crítico, pesquisa orientada e compreensão socioespacial.',
      'Avaliar conhecimentos de forma objectiva e acompanhar alunos com dificuldades.',
      'Colaborar em datas comemorativas cívicas e visitas de estudo educativas.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de História e Geografia',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Conhecimento aprofundado da História e Geografia de Moçambique',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-07',
    orderIndex: 7,
    roleKey: 'prof_ingles',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Inglês',
    vacanciesCount: 2,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Inglês',
    experienceRequired: 'Experiência de docência comunicativa em Língua Inglesa.',
    description:
      'Docência de Língua Inglesa com metodologia comunicativa (listening, speaking, reading and writing), imersão progressiva e avaliação equilibrada das quatro competências.',
    responsibilities: [
      'Ministrar aulas dinâmicas de Inglês promovendo participação oral activa dos alunos.',
      'Aplicar avaliações equilibradas de compreensão oral, leitura, escrita e conversação.',
      'Adaptar actividades ao nível real da turma para reduzir receio de expressão em inglês.',
      'Organizar clubes ou semanas temáticas de língua inglesa no colégio.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Inglês',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Proficiência comprovada em Língua Inglesa (escrita e oralidade)',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-08',
    orderIndex: 8,
    roleKey: 'prof_frances',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Francês',
    vacanciesCount: 2,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Francês',
    experienceRequired: 'Experiência de ensino de Francês como Língua Estrangeira (FLE).',
    description:
      'Docência de Língua Francesa no Ensino Secundário com foco na comunicação funcional, fonética, compreensão textual e motivação estudantil.',
    responsibilities: [
      'Planificar e conduzir aulas de Francês com abordagem comunicativa e interacção constante.',
      'Desenvolver exercícios de pronúncia, vocabulário quotidiano e redacção guiada.',
      'Avaliar e apoiar alunos iniciantes garantindo progressão consistente ao longo do ano.',
      'Cumprir registos académicos e colaborar com o departamento de línguas.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Francês',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio oral e escrito da Língua Francesa e didáctica FLE',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-09',
    orderIndex: 9,
    roleKey: 'prof_informatica',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Informática',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Informática ou Ensino de Informática',
    experienceRequired: 'Experiência lectiva em TICs e gestão básica de laboratório informático.',
    description:
      'Docência de Tecnologias de Informação e Comunicação (TICs) e Informática educativa, bem como supervisão técnica preventiva do laboratório de informática do colégio.',
    responsibilities: [
      'Ministrar aulas práticas e teóricas de literacia digital, produtividade, lógica e segurança digital.',
      'Manter o inventário, organização e boas práticas de utilização dos computadores do laboratório.',
      'Apoiar docentes e secretaria na utilização segura das ferramentas digitais institucionais.',
      'Elaborar projectos práticos avaliando competências reais dos alunos.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Informática',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio de sistemas operativos, suites de escritório, redes básicas e didáctica',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-10',
    orderIndex: 10,
    roleKey: 'prof_educacao_fisica',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Ensino de Educação Física e Desporto',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Ensino de Educação Física e Desporto',
    experienceRequired: 'Experiência em docência desportiva escolar e segurança em actividade física.',
    description:
      'Docência de Educação Física e organização de modalidades desportivas escolares, promovendo saúde, inclusão motora, disciplina desportiva e prevenção de lesões.',
    responsibilities: [
      'Conduzir aulas práticas seguras, adaptadas às faixas etárias e condições físicas dos alunos.',
      'Assegurar inspecção prévia dos espaços e equipamentos desportivos antes de cada sessão.',
      'Promover jogos escolares, espírito de equipa e respeito entre turmas.',
      'Registar avaliações contínuas e reportar imediatamente qualquer ocorrência à direcção.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Ensino de Educação Física e Desporto',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Conhecimentos básicos de primeiros socorros escolares e segurança desportiva',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-11',
    orderIndex: 11,
    roleKey: 'prof_educacao_visual',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Licenciatura em Educação Visual',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura em Educação Visual / Artes Visuais',
    experienceRequired: 'Experiência pedagógica em desenho técnico, expressão plástica ou artes.',
    description:
      'Docência de Educação Visual e Desenho, estimulando percepção espacial, geometria descritiva escolar, criatividade artística e organização de exposições estudantis.',
    responsibilities: [
      'Ministrar aulas de desenho geométrico, perspectiva, teoria das cores e expressão plástica.',
      'Avaliar trabalhos práticos com critérios transparentes de técnica, rigor e criatividade.',
      'Planificar projectos com aproveitamento inteligente e sustentável de materiais acessíveis.',
      'Organizar mostras artísticas escolares e apoiar identidade visual educativa.'
    ],
    requirements: [
      'Diploma / Certificado de Licenciatura em Educação Visual',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio de desenho técnico e metodologias de expressão visual',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-12',
    orderIndex: 12,
    roleKey: 'tecnico_educacao_infancia',
    categoryGroup: 'CORPO DE PROFESSORES',
    department: 'Corpo de Professores',
    title: 'Técnico Médio em Educação da Infância',
    vacanciesCount: 4,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Curso Técnico Médio em Educação da Infância concluído',
    experienceRequired: 'Experiência ou estágio supervisionado com crianças em idade pré-escolar.',
    description:
      'Acompanhamento pedagógico e cuidado integral de crianças na educação pré-escolar, assegurando segurança, estimulação lúdica, hábitos de higiene e comunicação afectuosa com as famílias.',
    responsibilities: [
      'Conduzir rotinas pedagógicas, lúdicas, psicomotoras e de socialização infantil.',
      'Garantir vigilância permanente, segurança física, alimentação acompanhada e higiene das crianças.',
      'Observar e registar o desenvolvimento infantil em coordenação com a direcção e encarregados.',
      'Executar entregas seguras apenas às pessoas autorizadas pelos encarregados de educação.'
    ],
    requirements: [
      'Certificado de Técnico Médio em Educação da Infância',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Elevado sentido de protecção infantil, paciência e ética profissional',
      'Documentação completa exigida no aviso'
    ]
  },

  // CORPO DIRECTIVO (1 função — 1 vaga)
  {
    id: 'cca-vaga-13',
    orderIndex: 13,
    roleKey: 'director_adjunto_pedagogico',
    categoryGroup: 'CORPO DIRECTIVO',
    department: 'Corpo Directivo',
    title: 'Director-Adjunto Pedagógico',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura na área de Educação / Ensino ou Gestão Escolar',
    experienceRequired: 'Experiência comprovada em coordenação pedagógica ou gestão de ensino (mínimo 3 anos recomendados).',
    description:
      'Coordenação global do sector pedagógico do colégio, supervisão dos planos curriculares, acompanhamento docente, homologação de horários e pautas, e melhoria contínua do aproveitamento escolar.',
    responsibilities: [
      'Supervisionar o cumprimento dos programas curriculares, planificações quinzenais e horários lectivos.',
      'Orientar pedagogicamente o corpo docente através de assistência às aulas e formação contínua.',
      'Coordenar conselhos de notas, calendários de avaliações, recuperação escolar e homologação de pautas.',
      'Mediar questões pedagógicas complexas envolvendo alunos, professores e encarregados de educação.'
    ],
    requirements: [
      'Licenciatura em Ensino ou Ciências da Educação',
      'Experiência comprovada de liderança e coordenação pedagógica',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Capacidade analítica de indicadores escolares, ética e sigilo institucional'
    ]
  },

  // CORPO ADMINISTRATIVO (7 funções — 17 vagas)
  {
    id: 'cca-vaga-14',
    orderIndex: 14,
    roleKey: 'tecnico_admin_contabilista',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Administração e Finanças',
    title: 'Técnico Administrativo (Contabilista)',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Formação Técnica Média ou Licenciatura em Contabilidade / Gestão Financeira',
    experienceRequired: 'Experiência mínima de 2 anos em contabilidade, tesouraria ou obrigações fiscais.',
    description:
      'Execução contabilística e financeira do colégio, controlo de receitas de propinas e matrículas, reconciliações bancárias, obrigações fiscais e preparação de mapas financeiros para a Administração.',
    responsibilities: [
      'Efectuar lançamentos contabilísticos, reconciliação diária de caixa/bancos e controlo de documentos de suporte.',
      'Acompanhar contas a receber (mensalidades), contas a pagar a fornecedores e folhas salariais.',
      'Assegurar cumprimento tempestivo de obrigações fiscais (INSS, IRPS, IVA quando aplicável) e arquivo auditável.',
      'Elaborar relatórios financeiros mensais rigorosos para a Administração e Finanças.'
    ],
    requirements: [
      'Certificado / Licenciatura em Contabilidade, Auditoria ou Finanças',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio avançado de Excel e sistemas de gestão financeira',
      'Rigor ético, sigilo financeiro e documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-15',
    orderIndex: 15,
    roleKey: 'chefe_secretaria',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Secretaria Académica e Administrativa',
    title: 'Chefe da Secretaria',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Nível Médio ou Licenciatura em Administração, Gestão Escolar ou áreas afins',
    experienceRequired: 'Experiência comprovada na gestão de secretaria académica ou administrativa.',
    description:
      'Chefia e organização integral da secretaria escolar, gestão de matrículas, processos individuais de alunos e funcionários, emissão de documentos oficiais e coordenação da equipa de atendimento.',
    responsibilities: [
      'Supervisionar processos de inscrição, matrícula, transferência e emissão de declarações/certificados.',
      'Garantir organização física e digital do arquivo escolar com rastreabilidade e protecção de dados.',
      'Distribuir tarefas na secretaria, controlar prazos de resposta e manter padrão elevado de atendimento.',
      'Articular com a Direcção Pedagógica e Administração e Finanças o fluxo oficial de expedientes.'
    ],
    requirements: [
      'Formação em Administração, Secretariado Executivo ou Gestão',
      'Experiência anterior em chefia ou coordenação de secretaria',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Domínio de informática, redacção oficial e liderança de equipa'
    ]
  },
  {
    id: 'cca-vaga-16',
    orderIndex: 16,
    roleKey: 'nutricionista',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Alimentação e Bem-Estar Escolar',
    title: 'Nutricionista',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Licenciatura ou Formação Superior em Nutrição / Ciências da Nutrição',
    experienceRequired: 'Experiência em alimentação colectiva, infantil ou escolar valorizada.',
    description:
      'Planeamento nutricional das refeições escolares, elaboração de ementas equilibradas por faixa etária, fiscalização da higiene e segurança alimentar da cozinha e orientação sobre alergias/intolerâncias.',
    responsibilities: [
      'Elaborar ementas mensais equilibradas e adaptadas às necessidades nutricionais de crianças e jovens.',
      'Inspeccionar qualidade, validade, conservação de géneros alimentícios e higienização na cozinha.',
      'Controlar fichas técnicas de preparação para evitar desperdícios e garantir porções adequadas.',
      'Orientar a equipa de cozinha sobre boas práticas de manipulação alimentar e restrições dietéticas.'
    ],
    requirements: [
      'Certificado / Licenciatura em Nutrição',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Conhecimento de normas de segurança e higiene alimentar (boas práticas de manipulação)',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-17',
    orderIndex: 17,
    roleKey: 'recepcionista',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Atendimento e Recepção',
    title: 'Recepcionista',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: '12ª Classe concluída ou Formação em Secretariado / Atendimento ao Público',
    experienceRequired: 'Experiência em recepção, atendimento ao público ou telefonia.',
    description:
      'Primeiro ponto de contacto presencial e telefónico do colégio, acolhimento cortês de encarregados, candidatos e visitantes, encaminhamento de expedientes e registo de entradas de visitantes.',
    responsibilities: [
      'Recepcionar pais, alunos, fornecedores e visitantes com cordialidade, postura profissional e presteza.',
      'Atender chamadas e mensagens informando correctamente sobre cursos, horários e procedimentos.',
      'Registar entradas de visitantes e controlar entrega de correspondência protocolada.',
      'Encaminhar demandas à secretaria, finanças ou direcção respeitando a confidencialidade.'
    ],
    requirements: [
      'Certificado da 12ª Classe (ou formação equivalente em atendimento/secretariado)',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Excelente comunicação oral em Português e conhecimentos básicos de informática',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-18',
    orderIndex: 18,
    roleKey: 'cozinheiro',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Alimentação e Bem-Estar Escolar',
    title: 'Cozinheiro(a)',
    vacanciesCount: 1,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Formação básica / Formação profissional em Culinária ou Restauração escolar',
    experienceRequired: 'Experiência comprovada na confecção de refeições colectivas ou escolares.',
    description:
      'Preparação diária das refeições escolares seguindo rigorosamente a ementa definida pela nutrição, normas rigorosas de higiene, controlo de desperdício e cumprimento pontual dos horários de refeição.',
    responsibilities: [
      'Confeccionar pequenos-almoços, lanches e almoços saudáveis cumprindo a ementa e fichas técnicas.',
      'Manter limpeza absoluta de utensílios, bancadas, equipamentos e área de preparação alimentar.',
      'Controlar datas de validade, armazenamento correcto e racionamento eficiente de ingredientes.',
      'Comunicar à nutrição/administração necessidades de reposição de stock ou falhas de equipamento.'
    ],
    requirements: [
      'Certificado de habilitações literárias e/ou qualificação em culinária',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Conhecimentos práticos de higiene na manipulação de alimentos',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-19',
    orderIndex: 19,
    roleKey: 'agente_servico',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Serviços Gerais e Manutenção',
    title: 'Agentes de Serviço',
    vacanciesCount: 2,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: 'Habilitações literárias comprovadas (Ensino Básico/Secundário)',
    experienceRequired: 'Experiência em limpeza institucional, organização de espaços ou serviços gerais.',
    description:
      'Conservação diária, limpeza e higienização das salas de aula, instalações sanitárias, pátios, corredores e apoio logístico às actividades internas do colégio.',
    responsibilities: [
      'Executar limpeza e desinfecção diária das salas, casas de banho e áreas administrativas.',
      'Manusear produtos de limpeza de forma segura, mantendo-os fora do alcance das crianças.',
      'Apoiar a organização de salas para reuniões, eventos e movimentação segura de materiais.',
      'Reportar imediatamente avarias eléctricas, hidráulicas ou necessidades de reparação.'
    ],
    requirements: [
      'Certificado de Habilitações Literárias',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Zelo, pontualidade, discrição e espírito de equipa',
      'Documentação completa exigida no aviso'
    ]
  },
  {
    id: 'cca-vaga-20',
    orderIndex: 20,
    roleKey: 'promotor_vendas',
    categoryGroup: 'CORPO ADMINISTRATIVO',
    department: 'Comercial, Admissões e Comunicação',
    title: 'Promotores de Vendas',
    vacanciesCount: 10,
    location: 'Nacala',
    contractType: 'Tempo Inteiro',
    qualifications: '12ª Classe concluída ou Formação Técnica em Marketing / Vendas / Comunicação',
    experienceRequired: 'Experiência em promoção comercial, prospecção ou divulgação de serviços educativos valorizada.',
    description:
      'Divulgação ética dos serviços educativos e campanhas de matrícula do Colégio Céu Azul em Nacala, captação e orientação inicial de novos encarregados de educação, sem promessas enganosas.',
    responsibilities: [
      'Apresentar correctamente os níveis de ensino, condições e diferenciais do colégio a potenciais famílias.',
      'Participar em campanhas comunitárias, feiras e acções de proximidade em Nacala.',
      'Registar contactos interessados com transparência e encaminhá-los à secretaria para inscrição oficial.',
      'Cumprir metas semanais com integridade comunicacional e relatórios diários à coordenação.'
    ],
    requirements: [
      'Certificado de Habilitações Literárias (12ª Classe ou equivalente)',
      'Requerimento dirigido ao Director (reconhecido no Notário)',
      'Boa dicção, simpatia, capacidade de persuasão ética e orientação a resultados',
      'Documentação completa exigida no aviso'
    ]
  }
];

/**
 * Valida se a soma das vagas do concurso de ingresso corresponde exactamente a 40.
 */
export function validateConcursoTotalVacancies(
  vacancies: Array<{ vacanciesCount?: number }>
): { valid: boolean; total: number; expected: number; error?: string } {
  const total = vacancies.reduce((acc, v) => acc + Math.max(0, Number(v.vacanciesCount || 0)), 0);
  if (total !== CONCURSO_EXPECTED_TOTAL_VACANCIES) {
    return {
      valid: false,
      total,
      expected: CONCURSO_EXPECTED_TOTAL_VACANCIES,
      error: `A soma das vagas deve ser exactamente ${CONCURSO_EXPECTED_TOTAL_VACANCIES} (actualmente: ${total}).`
    };
  }
  return { valid: true, total, expected: CONCURSO_EXPECTED_TOTAL_VACANCIES };
}

/**
 * Constrói os objectos JobVacancy completos das 20 funções (total 40 vagas) para o Colégio Céu Azul.
 */
export function buildColegioCeuAzulVacancies(params: {
  publicationDate: string;
  deadline: string;
  status: JobVacancy['status'];
  actorUid: string;
  actorName: string;
  existingById?: Map<string, JobVacancy>;
}): JobVacancy[] {
  const nowIso = new Date().toISOString();
  return COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.map((def) => {
    const existing = params.existingById?.get(def.id);
    return {
      id: def.id,
      institutionId: COLEGIO_CEU_AZUL_INSTITUTION_ID,
      institutionName: COLEGIO_CEU_AZUL_INSTITUTION.name,
      institutionSlug: COLEGIO_CEU_AZUL_PORTAL_SLUG,
      institutionLogoUrl: COLEGIO_CEU_AZUL_INSTITUTION.logoUrl || '',
      branchId: 'branch-colegio-ceu-azul-nacala',
      concursoId: COLEGIO_CEU_AZUL_CONCURSO_ID,
      concursoTitle: 'Concurso de Ingresso – Colégio Céu Azul',
      publicationDate: params.publicationDate,
      categoryGroup: def.categoryGroup,
      roleKey: def.roleKey,
      orderIndex: def.orderIndex,
      title: def.title,
      department: def.department,
      description: def.description,
      responsibilities: def.responsibilities,
      requirements: def.requirements,
      qualifications: def.qualifications,
      experienceRequired: def.experienceRequired,
      location: def.location,
      contractType: def.contractType,
      vacanciesCount: def.vacanciesCount,
      deadline: params.deadline,
      requiredAttachments: COLEGIO_CEU_AZUL_REQUIRED_DOCUMENTS.map((d) => d.label),
      specificQuestions: getRoleSpecificQuestionnaire(def.roleKey),
      status: params.status,
      applicationsCount: existing?.applicationsCount ?? 0,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
      publishedAt: params.status === 'publicada' ? (existing?.publishedAt || nowIso) : existing?.publishedAt,
      closedAt: params.status === 'encerrada' ? nowIso : undefined,
      createdByUid: existing?.createdByUid || params.actorUid,
      createdByName: existing?.createdByName || params.actorName
    };
  });
}

// ============================================================================
// 10 CENÁRIOS COMPORTAMENTAIS E SITUACIONAIS (ÉTICOS E NÃO DISCRIMINATÓRIOS)
// ============================================================================
const COMMON_SITUATIONAL_QUESTIONS: JobRoleQuestion[] = [
  {
    id: 'sit_01_aluno_ritmo',
    section: 'comportamental_situacional',
    question: 'Como agiria se um aluno (ou utente sob sua responsabilidade) não estivesse a acompanhar o ritmo normal da turma ou actividade?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_02_divergencia_colega',
    section: 'comportamental_situacional',
    question: 'Como reagiria diante de uma divergência de opinião profissional com um colega ou superior hierárquico?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_03_erro_documento',
    section: 'comportamental_situacional',
    question: 'Como procederia se identificasse um erro grave num documento, registo ou processo oficial da escola?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_04_multiplas_tarefas',
    section: 'comportamental_situacional',
    question: 'Como organizaria o seu trabalho se recebesse várias tarefas urgentes e concorrentes ao mesmo tempo?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_05_prazos_recursos',
    section: 'comportamental_situacional',
    question: 'Como garantiria o cumprimento rigoroso de prazos mesmo em situações de recursos materiais limitados?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_06_reclamacao_encarregado',
    section: 'comportamental_situacional',
    question: 'Como lidaria com uma reclamação de um encarregado de educação ou utente num momento de elevada tensão emocional?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_07_incumprimento_regra',
    section: 'comportamental_situacional',
    question: 'Que atitude tomaria caso presenciasse o incumprimento de uma regra interna importante da instituição?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_08_apresentar_resultados',
    section: 'comportamental_situacional',
    question: 'Como se prepararia para apresentar resultados, metas ou relatórios da sua área perante a direcção do colégio?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_09_irregularidade_favorecimento',
    section: 'comportamental_situacional',
    question: 'Como procederia se detectasse uma tentativa de favorecimento ou irregularidade num processo escolar ou administrativo?',
    type: 'practical_situational',
    required: true
  },
  {
    id: 'sit_10_etica_sigilo',
    section: 'disponibilidade_etica',
    question: 'O que considera essencial para manter ética profissional, sigilo sobre dados de alunos/colegas e respeito mútuo num ambiente escolar?',
    type: 'open',
    required: true
  }
];

function qTechOpen(id: string, question: string, hint?: string): JobRoleQuestion {
  return { id, section: 'tecnica_funcao', question, type: 'open', required: true, ...(hint ? { hint } : {}) };
}

function qTechChoice(id: string, question: string, options: string[]): JobRoleQuestion {
  return { id, section: 'tecnica_funcao', question, type: 'multiple_choice', options, required: true };
}

function qTechPrac(id: string, question: string): JobRoleQuestion {
  return { id, section: 'tecnica_funcao', question, type: 'practical_situational', required: true };
}

// 10 Perguntas Técnicas Específicas para cada uma das 20 funções (total 20 perguntas >= 18 por função)
const ROLE_TECHNICAL_BANKS: Record<string, JobRoleQuestion[]> = {
  prof_regime_geral_10_1: [
    qTechOpen('rg10_1', 'Descreva como estrutura um plano diário de aula para alfabetização inicial numa turma do Ensino Primário.'),
    qTechChoice('rg10_2', 'Qual abordagem prioriza ao detectar alunos com ritmos diferentes de leitura na mesma sala?', [
      'Grupos de apoio diferenciados com actividades graduadas',
      'Avançar apenas com os alunos mais rápidos',
      'Repetir a mesma cópia sem adaptação metodológica'
    ]),
    qTechPrac('rg10_3', 'Um aluno da 2ª classe tem dificuldade persistente em associar sílabas. Que sequência prática aplicaria nas próximas 2 semanas?'),
    qTechOpen('rg10_4', 'Como ensina operações básicas de Matemática utilizando objectos concretos acessíveis em Nacala?'),
    qTechOpen('rg10_5', 'Que estratégias usa para manter a atenção e disciplina positiva sem recorrer a punições humilhantes?'),
    qTechChoice('rg10_6', 'Com que frequência deve o professor registar observações formativas na caderneta de turma?', [
      'Continuamente ao longo das semanas e após cada verificação',
      'Apenas no último dia do trimestre',
      'Somente quando solicitado pela secretaria'
    ]),
    qTechOpen('rg10_7', 'Como organiza o espaço físico da sala para facilitar trabalho em pares e leitura guiada?'),
    qTechPrac('rg10_8', 'Durante a entrega de resultados trimestrais, um encarregado questiona a nota do educando. Como conduz essa conversa?'),
    qTechOpen('rg10_9', 'Qual a importância da articulação entre língua portuguesa oral e escrita nos primeiros anos escolares?'),
    qTechChoice('rg10_10', 'Tem disponibilidade para leccionar em turnos matinal ou vespertino em Nacala e participar de formações pedagógicas?', [
      'Sim, total disponibilidade para ambos os turnos',
      'Disponibilidade preferencial de manhã com flexibilidade para reuniões',
      'Disponibilidade sujeita a confirmação horária'
    ])
  ],

  prof_regime_geral_12_3: [
    qTechOpen('rg12_1', 'Diferencie avaliação diagnóstica, formativa e sumativa dando um exemplo prático em classe primária.'),
    qTechChoice('rg12_2', 'Na preparação de um plano analítico trimestral, qual é o primeiro ponto de partida?', [
      'Objectivos do currículo nacional, competências-alvo e carga horária real',
      'Escolha aleatória de exercícios sem sequência',
      'Aplicação directa de testes antes da leccionação'
    ]),
    qTechPrac('rg12_3', 'Como planificaria uma semana de reforço para elevar o aproveitamento de uma turma com 35% de dificuldades em fracções?'),
    qTechOpen('rg12_4', 'Que métodos usa para integrar Ciências Naturais e Educação Moral e Cívica em projectos interdisciplinares?'),
    qTechOpen('rg12_5', 'Como acompanha a assiduidade e previne o abandono ou absentismo recorrente no Ensino Primário?'),
    qTechChoice('rg12_6', 'Qual procedimento adopta antes de lançar as notas finais na pauta oficial do colégio?', [
      'Conferência dupla das notas parciais, pesos e médias com o registo diário',
      'Estimativa aproximada sem conferência documental',
      'Delegar o cálculo a terceiros não autorizados'
    ]),
    qTechOpen('rg12_7', 'Como estimula hábitos de leitura autónoma em alunos entre a 4ª e a 6ª/7ª classes?'),
    qTechPrac('rg12_8', 'Recebe dois alunos transferidos a meio do trimestre com níveis académicos distintos. Como integra ambos?'),
    qTechOpen('rg12_9', 'Qual o papel do trabalho em equipa entre professores paralelos do mesmo ciclo?'),
    qTechChoice('rg12_10', 'Está apto(a) a assumir direcção de turma e reuniões periódicas com encarregados de educação?', [
      'Sim, totalmente apto(a)',
      'Sim, com apoio inicial da coordenação',
      'Prefiro apoio administrativo nas reuniões'
    ])
  ],

  prof_portugues: [
    qTechOpen('pt_1', 'Como estrutura uma aula de produção de texto argumentativo para o Ensino Secundário?'),
    qTechChoice('pt_2', 'Ao corrigir redacções com múltiplos erros ortográficos e de coesão, qual prática gera maior evolução?', [
      'Rubrica comentada por critérios (coesão, coerência, ortografia) com reescrita orientada',
      'Apenas atribuir nota numérica sem comentários',
      'Sublinhar erros sem explicar regras de correcção'
    ]),
    qTechPrac('pt_3', 'Elabore resumidamente uma sequência didáctica para trabalhar interpretação de textos literários moçambicanos em 2 aulas.'),
    qTechOpen('pt_4', 'Que estratégias utiliza para ensinar análise sintáctica de forma contextualizada e não apenas mecânica?'),
    qTechOpen('pt_5', 'Como desenvolve a oralidade e a capacidade de debate estruturado em turmas numerosas?'),
    qTechChoice('pt_6', 'Qual critério considera essencial na elaboração de uma matriz de exame de Português?', [
      'Equilíbrio entre compreensão textual, funcionamento da língua e produção escrita',
      'Focar exclusivamente em memorização de regras isoladas',
      'Utilizar textos sem relação com o programa leccionado'
    ]),
    qTechOpen('pt_7', 'Como trata a variação linguística em sala de aula valorizando o respeito cultural enquanto ensina a norma-padrão?'),
    qTechPrac('pt_8', 'Um aluno entrega um trabalho claramente copiado integralmente da internet. Como actua pedagogicamente?'),
    qTechOpen('pt_9', 'De que forma pode dinamizar um clube de leitura ou jornal escolar no Colégio Céu Azul?'),
    qTechChoice('pt_10', 'Tem disponibilidade para orientar preparação intensiva de exames nacionais de Português?', [
      'Sim, com experiência e disponibilidade',
      'Sim, disponível para preparar materiais e sessões',
      'Disponibilidade condicionada ao horário'
    ])
  ],

  prof_matematica: [
    qTechOpen('mat_1', 'Como introduz funções ou equações do 2º grau partindo de problemas reais do quotidiano dos estudantes?'),
    qTechChoice('mat_2', 'Quando a maioria da turma erra o mesmo tipo de questão numa avaliação contínua, o que faz?', [
      'Relecciona o tópico com abordagem alternativa antes de avançar no programa',
      'Ignora o resultado e passa para a unidade seguinte',
      'Reduz o tempo das próximas aulas sem revisão'
    ]),
    qTechPrac('mat_3', 'Um aluno resolve correctamente o cálculo final mas não sabe explicar o raciocínio. Como avalia e orienta esse aluno?'),
    qTechOpen('mat_4', 'Que métodos práticos adopta para superar o receio ou bloqueio emocional dos alunos face à Matemática?'),
    qTechOpen('mat_5', 'Como organiza fichas de exercícios com níveis progressivos (básico, intermédio e desafio)?'),
    qTechChoice('mat_6', 'Na correcção de provas de Matemática, como valoriza as etapas de resolução?', [
      'Atribuição parcial transparente por etapas lógicas correctas definidas em chave de correcção',
      'Considerar apenas o número final ignorando o desenvolvimento',
      'Corrigir sem grelha de cotação prévia'
    ]),
    qTechOpen('mat_7', 'Como trabalha geometria plana e espacial quando não há projectores multimédia disponíveis?'),
    qTechPrac('mat_8', 'Descreva como prepararia turmas da 10ª e 12ª classes nos últimos 30 dias antes dos exames finais.'),
    qTechOpen('mat_9', 'Que ferramentas digitais ou calculadoras científicas considera adequadas no ensino secundário?'),
    qTechChoice('mat_10', 'Tem disponibilidade para leccionar em regime integral e participar de olimpíadas escolares de Matemática?', [
      'Sim, total disponibilidade',
      'Sim, no turno laboral',
      'Disponível com ajuste prévio'
    ])
  ],

  prof_biologia: [
    qTechOpen('bio_1', 'Como transforma conteúdos abstractos de Biologia Celular ou Genética em aprendizagens compreensíveis sem microscópios avançados?'),
    qTechChoice('bio_2', 'Qual é a medida prioritária antes de realizar qualquer demonstração prática ou recolha biológica com alunos?', [
      'Avaliação de riscos, normas de biossegurança e supervisão directa permanente',
      'Permitir manuseamento livre sem instruções prévias',
      'Dispensar equipamentos básicos de higiene'
    ]),
    qTechPrac('bio_3', 'Planeie uma aula prática de baixo custo sobre ecossistemas locais ou fisiologia vegetal para realizar no recinto escolar.'),
    qTechOpen('bio_4', 'Como promove educação para saúde pública, higiene e prevenção de doenças endémicas em ambiente escolar?'),
    qTechOpen('bio_5', 'Que critérios utiliza na avaliação de relatórios de experiências ou trabalhos de pesquisa científica?'),
    qTechChoice('bio_6', 'Ao abordar tópicos sensíveis de educação sanitária e reprodutiva no currículo oficial, qual postura adopta?', [
      'Linguagem científica rigorosa, respeitosa, pedagógica e fiel ao currículo nacional',
      'Evitar totalmente leccionar a unidade curricular obrigatória',
      'Abordagem informal sem rigor científico'
    ]),
    qTechOpen('bio_7', 'Como integra educação ambiental e gestão de resíduos no Colégio Céu Azul?'),
    qTechPrac('bio_8', 'Um aluno derrama reagente doméstico inofensivo durante uma experiência demonstrativa. Qual protocolo segue?'),
    qTechOpen('bio_9', 'Como relaciona a Biologia com outras disciplinas como Química, Geografia e Educação Física?'),
    qTechChoice('bio_10', 'Está disponível para coordenar feiras de ciências e gestão de laboratório escolar?', [
      'Sim, com experiência e disponibilidade',
      'Sim, disponível para aprender os protocolos internos',
      'Disponível parcialmente'
    ])
  ],

  prof_historia_geografia: [
    qTechOpen('hg_1', 'Como orienta os alunos a interpretar criticamente mapas temáticos, gráficos demográficos e fontes históricas?'),
    qTechChoice('hg_2', 'Qual estratégia torna o ensino da História de Moçambique mais significativo para os estudantes?', [
      'Contextualização cronológica, debate sobre fontes locais e ligação ao património regional',
      'Leitura monótona de datas sem explicação de causas e consequências',
      'Eliminação de actividades cartográficas'
    ]),
    qTechPrac('hg_3', 'Descreva como organizaria um estudo orientado sobre a importância económica e portuária da cidade de Nacala.'),
    qTechOpen('hg_4', 'Como garante imparcialidade pedagógica e rigor científico ao leccionar acontecimentos históricos contemporâneos?'),
    qTechOpen('hg_5', 'Que recursos utiliza em sala para ensinar coordenadas geográficas, fusos horários e clima sem mapa digital?'),
    qTechChoice('hg_6', 'Na avaliação de respostas dissertativas de História e Geografia, o que pesa mais na sua grelha?', [
      'Clareza argumentativa, localização espaciotemporal correcta e uso de vocabulário científico',
      'Comprimento do texto mesmo sem conteúdo relevante',
      'Cópia literal palavra por palavra do manual'
    ]),
    qTechOpen('hg_7', 'Como articula conteúdos de Geografia Física com consciência climática e prevenção de riscos ambientais?'),
    qTechPrac('hg_8', 'Durante um debate sobre um tema histórico surgem opiniões exaltadas entre alunos. Como conduz a turma?'),
    qTechOpen('hg_9', 'Como acompanha alunos com dificuldade de memorização de sequências históricas?'),
    qTechChoice('hg_10', 'Possui disponibilidade para organizar visitas de estudo locais e actos cívicos escolares?', [
      'Sim, total disponibilidade',
      'Sim, quando planeado com antecedência',
      'Apenas em horário lectivo regular'
    ])
  ],

  prof_ingles: [
    qTechOpen('ing_1', 'How do you balance the four skills (listening, speaking, reading, writing) in a 45-minute English lesson? (Pode responder em Português ou Inglês)'),
    qTechChoice('ing_2', 'Which classroom practice best reduces student shyness when speaking English?', [
      'Scaffolded pair/group dialogues with supportive, constructive error correction',
      'Publicly interrupting every minor pronunciation mistake immediately',
      'Teaching English exclusively through silent grammar translation'
    ]),
    qTechPrac('ing_3', 'Uma turma da 9ª classe apresenta níveis muito díspares de vocabulário em Inglês. Como diferencia a aula na prática?'),
    qTechOpen('ing_4', 'Como avalia oralmente 40 alunos numa turma sem comprometer o tempo útil do trimestre?'),
    qTechOpen('ing_5', 'Descreva uma actividade comunicativa prática para ensinar tempos verbais no passado sem monotonia.'),
    qTechChoice('ing_6', 'What should be the primary language spoken by the teacher during an intermediate English class?', [
      'Mostly English, graded to student comprehension, with strategic Portuguese clarification only when needed',
      '100% Portuguese with only isolated English words',
      'No interaction with students'
    ]),
    qTechOpen('ing_7', 'Que recursos áudio ou visuais improvisaria se faltasse energia eléctrica durante uma aula de listening?'),
    qTechPrac('ing_8', 'Elabore 3 critérios objectivos que usaria numa rubrica de avaliação de redacção em Inglês.'),
    qTechOpen('ing_9', 'Como incentivaria a prática de Inglês fora da sala de aula no contexto de Nacala?'),
    qTechChoice('ing_10', 'Tem disponibilidade para integrar equipas de reforço de Inglês e preparação de certificações?', [
      'Sim, disponibilidade integral',
      'Sim, em horário diurno',
      'Disponibilidade parcial'
    ])
  ],

  prof_frances: [
    qTechOpen('fr_1', 'Como estrutura uma aula inicial de Francês (FLE) para alunos sem qualquer contacto prévio com o idioma?'),
    qTechChoice('fr_2', 'Na abordagem comunicativa do ensino de Francês, como devem ser corrigidos os erros de pronúncia?', [
      'Com modelagem natural, incentivo e exercícios fonéticos breves em contexto',
      'Com ridicularização ou interrupção punitiva',
      'Nunca trabalhando expressão oral em sala'
    ]),
    qTechPrac('fr_3', 'Apresente brevemente um diálogo situacional ou jogo pedagógico para ensinar saudações, números e apresentação pessoal em Francês.'),
    qTechOpen('fr_4', 'Que semelhanças e falsos cognatos entre Português e Francês costuma destacar aos estudantes?'),
    qTechOpen('fr_5', 'Como organiza avaliações escritas e orais para medir compreensão real e não apenas memorização?'),
    qTechChoice('fr_6', 'Quando um estudante demonstra desmotivação por achar o Francês difícil, qual estratégia adopta?', [
      'Actividades lúdicas, músicas/diálogos curtos e objectivos alcançáveis por aula',
      'Aumentar a quantidade de testes punitivos',
      'Ignorar a participação do aluno'
    ]),
    qTechOpen('fr_7', 'Como prepara materiais didácticos acessíveis quando há escassez de manuais impressos de Francês?'),
    qTechPrac('fr_8', 'Um aluno confunde sistematicamente conjugações no présent e passé composé. Que exercício prático propõe?'),
    qTechOpen('fr_9', 'De que forma integraria cultura francófona em eventos culturais do Colégio Céu Azul?'),
    qTechChoice('fr_10', 'Está disponível para ministrar aulas nos horários definidos pela direcção pedagógica em Nacala?', [
      'Sim, total disponibilidade',
      'Sim, turno manhã/tarde',
      'Sujeito a compatibilidade horária'
    ])
  ],

  prof_informatica: [
    qTechOpen('inf_1', 'Como planifica aulas práticas de Informática quando o número de alunos excede o número de computadores do laboratório?'),
    qTechChoice('inf_2', 'Qual é a regra essencial de segurança e gestão num laboratório escolar de informática?', [
      'Contas com privilégios limitados, inventário activo, regras claras de uso e cópias de segurança regulares',
      'Partilhar a senha de administrador com todos os alunos',
      'Permitir instalação livre de ficheiros executáveis externos'
    ]),
    qTechPrac('inf_3', 'Um professor de outra disciplina pede ajuda porque perdeu um ficheiro importante ou o projector não liga antes da aula. Como actua?'),
    qTechOpen('inf_4', 'Que competências digitais fundamentais (Word, Excel, navegação segura, lógica) prioriza por classe?'),
    qTechOpen('inf_5', 'Como ensina segurança digital, privacidade e combate a fraudes/phishing aos adolescentes?'),
    qTechChoice('inf_6', 'Que procedimento recomenda antes de actualizar sistemas ou formatar uma máquina administrativa do colégio?', [
      'Backup verificado dos dados em unidade segura e autorização prévia da direcção',
      'Apagar o disco imediatamente sem confirmação',
      'Armazenar dados institucionais em computador pessoal não autorizado'
    ]),
    qTechOpen('inf_7', 'Como estruturaria um projecto prático trimestral de folhas de cálculo ou programação básica para alunos?'),
    qTechPrac('inf_8', 'Descreva o passo-a-passo de diagnóstico quando uma sala perde conectividade à rede local.'),
    qTechOpen('inf_9', 'Como avalia competências práticas de Informática garantindo que cada aluno executa a tarefa autonomamente?'),
    qTechChoice('inf_10', 'Tem disponibilidade para apoiar manutenção preventiva dos equipamentos do colégio além da docência?', [
      'Sim, total disponibilidade',
      'Sim, dentro do horário contratual',
      'Apenas docência sem suporte técnico'
    ])
  ],

  prof_educacao_fisica: [
    qTechOpen('ef_1', 'Que passos obrigatórios realiza antes e durante o aquecimento para prevenir lesões em aula prática de Educação Física?'),
    qTechChoice('ef_2', 'Um aluno refere tontura ou desconforto físico durante uma corrida escolar. Qual a conduta imediata?', [
      'Parar imediatamente a actividade do aluno, hidratar/acolher em local sombreado, prestar primeiros cuidados e avisar enfermaria/direcção/encarregado',
      'Exigir que termine a corrida para não perder nota',
      'Deixar o aluno sozinho no campo sem supervisão'
    ]),
    qTechPrac('ef_3', 'Como adapta uma aula de voleibol ou ginástica para incluir activamente um aluno com limitação motora temporária sem o expor?'),
    qTechOpen('ef_4', 'Como avalia Educação Física equilibrando assiduidade, cooperação, fair-play e evolução motora individual?'),
    qTechOpen('ef_5', 'Que cuidados adopta em dias de calor intenso em Nacala durante aulas ao ar livre?'),
    qTechChoice('ef_6', 'Como procede com a guarda e controlo de bolas, redes e equipamentos desportivos da escola?', [
      'Inventário de saída e retorno após cada aula com responsabilização organizada',
      'Deixar material solto no pátio após o toque',
      'Uso sem registo ou inspecção'
    ]),
    qTechOpen('ef_7', 'Como trabalha resolução de conflitos e espírito desportivo quando há disputas competitivas entre turmas?'),
    qTechPrac('ef_8', 'Descreva um plano sucinto para organizar um torneio inter-turmas seguro e inclusivo.'),
    qTechOpen('ef_9', 'Qual a importância da Educação Física no desenvolvimento cognitivo e disciplina dos estudantes?'),
    qTechChoice('ef_10', 'Possui formação ou prática actualizada em primeiros socorros básicos em contexto desportivo?', [
      'Sim, possuo formação/prática actualizada',
      'Conhecimentos básicos e disponibilidade para reciclagem imediata',
      'Sem prática prévia, mas disponível para formação'
    ])
  ],

  prof_educacao_visual: [
    qTechOpen('ev_1', 'Como ensina noções de projecção ortogonal, escala e perspectiva geométrica a estudantes do Ensino Secundário?'),
    qTechChoice('ev_2', 'Qual é a forma mais justa de avaliar trabalhos de expressão plástica e desenho técnico?', [
      'Critérios claros comunicados antes: rigor geométrico/técnico, limpeza, criatividade e cumprimento do prazo',
      'Avaliar exclusivamente por gosto pessoal subjectivo',
      'Avaliar sem mostrar critérios aos alunos'
    ]),
    qTechPrac('ev_3', 'Proponha um projecto artístico utilizando materiais reciclados ou locais de baixo custo em Nacala.'),
    qTechOpen('ev_4', 'Que cuidados de segurança aplica ao usar tesouras, réguas metálicas, tintas ou x-actos em sala?'),
    qTechOpen('ev_5', 'Como apoia um aluno que afirma "não ter jeito para desenhar" a ganhar confiança técnica?'),
    qTechChoice('ev_6', 'Qual elemento deve constar obrigatoriamente na legenda técnica de uma folha de desenho escolar?', [
      'Nome do aluno, turma, data, título, escala e número da prancha',
      'Apenas uma assinatura no verso sem identificação',
      'Nenhuma identificação normalizada'
    ]),
    qTechOpen('ev_7', 'Como organiza e conserva trabalhos seleccionados para exposições escolares de fim de trimestre?'),
    qTechPrac('ev_8', 'Faltam jogos geométricos individuais a metade da turma no dia da aula prática. Como resolve sem perder a aula?'),
    qTechOpen('ev_9', 'Como relaciona Educação Visual com Matemática, Informática e História da Arte Moçambicana?'),
    qTechChoice('ev_10', 'Está disponível para colaborar na sinalética educativa e eventos culturais do colégio?', [
      'Sim, com entusiasmo e disponibilidade',
      'Sim, dentro do horário escolar',
      'Apenas docência curricular'
    ])
  ],

  tecnico_educacao_infancia: [
    qTechOpen('tei_1', 'Descreva uma rotina matinal ideal para crianças de 3 a 4 anos equilibrando acolhimento, actividade lúdica, higiene e repouso.'),
    qTechChoice('tei_2', 'Um adulto desconhecido aparece no portão afirmando ser familiar de uma criança para levá-la mais cedo. Como actua?', [
      'Nunca entrega a criança; confirma estritamente a lista de autorizados e contacta direcção/encarregado oficial',
      'Entrega a criança se disser o nome dela',
      'Deixa a criança ir sem verificação documental'
    ]),
    qTechPrac('tei_3', 'Duas crianças disputam o mesmo brinquedo e uma começa a chorar intensamente. Como intervém de forma educativa e calma?'),
    qTechOpen('tei_4', 'Como identifica sinais de febre, apatia ou desconforto físico numa criança e qual protocolo segue?'),
    qTechOpen('tei_5', 'Que actividades concretas desenvolve para estimular motricidade fina e linguagem oral na pré-escola?'),
    qTechChoice('tei_6', 'Sobre higiene das mãos, brinquedos e espaços de refeição na educação infantil, qual rotina adopta?', [
      'Lavagem supervisionada antes/após refeições e casa de banho, mais higienização diária dos brinquedos',
      'Limpeza apenas semanal quando sujo visivelmente',
      'Sem supervisão directa nas casas de banho'
    ]),
    qTechOpen('tei_7', 'Como comunica aos pais pequenos incidentes (ex. queda leve no recreio) de forma transparente e tranquilizadora?'),
    qTechPrac('tei_8', 'Uma criança em período de adaptação chora toda a manhã ao separar-se da mãe. Que estratégias usa nos primeiros 5 dias?'),
    qTechOpen('tei_9', 'Qual a importância do registo diário (alimentação, sesta, participação) na caderneta de educação infantil?'),
    qTechChoice('tei_10', 'Tem disponibilidade para turnos integrais de acolhimento infantil e formação contínua em protecção infantil?', [
      'Sim, disponibilidade total',
      'Sim, turno manhã ou tarde',
      'Disponibilidade sujeita a escala'
    ])
  ],

  director_adjunto_pedagogico: [
    qTechOpen('dap_1', 'Como estrutura o acompanhamento semanal das planificações docentes e assistência às aulas sem gerar clima punitivo?'),
    qTechChoice('dap_2', 'Ao analisar pautas trimestrais, detecta reprovação acima de 45% numa disciplina específica. Qual é a primeira acção?', [
      'Auditar avaliações, observar aulas, dialogar com o docente e instituir plano de recuperação pedagógica acompanhado',
      'Alterar manualmente as notas sem consentimento técnico',
      'Aguardar pelo fim do ano lectivo sem intervir'
    ]),
    qTechPrac('dap_3', 'Dois professores do mesmo grupo disciplinar aplicam critérios de avaliação totalmente incompatíveis. Como harmoniza o processo?'),
    qTechOpen('dap_4', 'Que indicadores pedagógicos chave monitorizaria mensalmente para apresentar à Direcção Geral e Administração?'),
    qTechOpen('dap_5', 'Como organiza horários escolares evitando lacunas, sobrecarga docente e conflitos de salas?'),
    qTechChoice('dap_6', 'Na homologação oficial de pautas e emissão de certificados SIVEC, qual princípio rege a sua actuação?', [
      'Rigor documental, conferência cruzada com livro de ponto/diários e zero tolerância a fraudes de notas',
      'Aprovação automática sem verificação dos lançamentos',
      'Delegar assinatura oficial sem revisão'
    ]),
    qTechOpen('dap_7', 'Como concebe um plano anual de capacitação pedagógica interna para os professores do Colégio Céu Azul?'),
    qTechPrac('dap_8', 'Um encarregado contesta formalmente uma decisão disciplinar ou nota final de exame. Como conduz o recurso?'),
    qTechOpen('dap_9', 'De que maneira articula o sector pedagógico com a Secretaria Académica e a Área Financeira?'),
    qTechChoice('dap_10', 'Tem experiência comprovada em liderança pedagógica, conselhos de notas e inspecção escolar?', [
      'Sim, experiência comprovada superior a 3 anos',
      'Experiência de 1 a 3 anos em coordenação pedagógica',
      'Formação superior sólida com experiência docente alargada'
    ])
  ],

  tecnico_admin_contabilista: [
    qTechOpen('cont_1', 'Descreva a sua rotina ideal de fecho diário e reconciliação entre caixa físico, M-Pesa/e-Mola e extractos bancários.'),
    qTechChoice('cont_2', 'Se detectar uma diferença de 2.500 MT entre o valor registado no sistema de propinas e o saldo físico/bancário, como procede?', [
      'Congela o fecho sem maquiar números, audita recibos/comprovativos e reporta formalmente à Administração com evidências',
      'Ajusta manualmente o saldo para fechar a zero sem explicação',
      'Ignora o desvio até ao mês seguinte'
    ]),
    qTechPrac('cont_3', 'Como organizaria o mapa de controlo de propinas em atraso mantendo cortesia com as famílias e rigor financeiro para a direcção?'),
    qTechOpen('cont_4', 'Que obrigações fiscais e parafiscais mensais em Moçambique (IRPS, INSS, IVA/isenções) um colégio deve cumprir atempadamente?'),
    qTechOpen('cont_5', 'Como estrutura um plano de contas ou centros de custo simples para distinguir receitas e despesas por sector escolar?'),
    qTechChoice('cont_6', 'Qual documento é indispensável antes de autorizar qualquer pagamento a fornecedores?', [
      'Requisição aprovada, factura válida com NUIT, guia de entrega/recepção conferida e aprovação da Administração',
      'Apenas pedido verbal sem comprovativo',
      'Pagamento adiantado sem factura nem autorização'
    ]),
    qTechOpen('cont_7', 'Como garante organização e sigilo das folhas salariais e contratos dos colaboradores?'),
    qTechPrac('cont_8', 'A Administração solicita em 24h um relatório de fluxo de caixa previsto para o próximo trimestre. Que dados inclui?'),
    qTechOpen('cont_9', 'Qual o seu nível de domínio em Excel (PROCV/XLOOKUP, tabelas dinâmicas, fórmulas financeiras) e software de gestão?'),
    qTechChoice('cont_10', 'Está disponível para trabalhar presencialmente em Nacala com responsabilidade sobre fechos mensais?', [
      'Sim, total disponibilidade',
      'Disponível com início imediato após notificação',
      'Disponível após aviso prévio'
    ])
  ],

  chefe_secretaria: [
    qTechOpen('sec_1', 'Como organiza os processos físicos e digitais dos alunos para que qualquer declaração ou histórico seja localizado em menos de 3 minutos?'),
    qTechChoice('sec_2', 'Em período de pico de matrículas, formam-se filas extensas na recepção e secretaria. Qual medida adopta?', [
      'Triagem prévia de documentos, distribuição clara de guichés/tarefas e agendamento organizado de atendimento',
      'Atender sem critério nem conferência de documentos',
      'Fechar o atendimento antes da hora sem aviso'
    ]),
    qTechPrac('sec_3', 'Um aluno necessita com urgência de certificado de habilitações, mas faltam notas de um trimestre no arquivo físico. Como resolve?'),
    qTechOpen('sec_4', 'Que procedimentos de segurança e controlo aplica antes de emitir declarações, guias de transferência ou certificados oficiais?'),
    qTechOpen('sec_5', 'Como acompanha e avalia o desempenho diário dos assistentes ou recepcionistas sob a sua coordenação?'),
    qTechChoice('sec_6', 'Qual postura é obrigatória quanto ao acesso a fichas pessoais, BIs e dados médicos ou financeiros de alunos?', [
      'Sigilo absoluto e acesso restrito exclusivamente a pessoal autorizado',
      'Partilha aberta no balcão à vista de terceiros',
      'Envio de documentos sem confirmar identidade do requerente'
    ]),
    qTechOpen('sec_7', 'Como redige um ofício ou comunicado oficial dirigido a entidades distritais de Educação em Nacala?'),
    qTechPrac('sec_8', 'Identifica divergência entre a lista de alunos matriculados na Secretaria e a lista activa na área Financeira. Como concilia?'),
    qTechOpen('sec_9', 'Que ferramentas de gestão escolar, planilhas e arquivo digital domina no dia-a-dia?'),
    qTechChoice('sec_10', 'Possui experiência prévia em coordenação de secretaria escolar ou atendimento documental regulado?', [
      'Sim, experiência comprovada em secretaria',
      'Experiência administrativa geral sólida',
      'Formação em administração com elevada capacidade organizativa'
    ])
  ],

  nutricionista: [
    qTechOpen('nut_1', 'Que princípios nutricionais segue ao elaborar uma ementa semanal equilibrada para crianças de 1 a 12 anos em Nacala?'),
    qTechChoice('nut_2', 'Ao inspeccionar a cozinha antes do almoço, detecta produtos secos armazenados directamente no chão junto a detergentes. O que faz?', [
      'Interdita o contacto imediatamente, exige separação física em prateleiras/armário próprio e regista correcção obrigatória',
      'Permite continuar se a embalagem estiver fechada',
      'Adia a correcção para o trimestre seguinte'
    ]),
    qTechPrac('nut_3', 'Um encarregado comunica formalmente que uma criança possui alergia alimentar grave (ex. amendoim ou marisco). Que protocolo implanta?'),
    qTechOpen('nut_4', 'Como calcula capitações/porções por faixa etária para garantir nutrição adequada sem desperdício financeiro?'),
    qTechOpen('nut_5', 'Que critérios verifica na recepção de géneros frescos (peixe, carne, hortícolas, leite) entregues por fornecedores?'),
    qTechChoice('nut_6', 'Qual é a norma básica sobre manipulação de alimentos pela equipa de cozinha?', [
      'Higienização frequente das mãos, touca, avental limpo, unhas curtas sem adornos e separação entre alimentos crus e cozinhados',
      'Uso facultativo de touca e mesmas tábuas de corte sem lavagem entre carne crua e saladas',
      'Provar comida directamente com a colher de servir'
    ]),
    qTechOpen('nut_7', 'Como promove educação alimentar saudável junto das crianças, professores e pais do colégio?'),
    qTechPrac('nut_8', 'Faltou um ingrediente essencial da ementa do dia por falha de entrega do fornecedor. Como substitui mantendo valor nutricional?'),
    qTechOpen('nut_9', 'Que registos de temperatura, validade (PEPS/FIFO) e higiene mantém auditáveis na cozinha escolar?'),
    qTechChoice('nut_10', 'Tem disponibilidade para acompanhar periodicamente os horários das refeições no colégio em Nacala?', [
      'Sim, disponibilidade integral',
      'Sim, em regime definido com a Administração',
      'Disponibilidade parcial para consultoria/inspecção'
    ])
  ],

  recepcionista: [
    qTechOpen('rec_1', 'Como acolhe um encarregado de educação que chega pela primeira vez ao Colégio Céu Azul procurando informações sobre vagas?'),
    qTechChoice('rec_2', 'Se o telefone toca enquanto atende um visitante presencial e chega outro encarregado, como gere a situação com elegância?', [
      'Cumprimenta visualmente quem chegou, conclui rapidamente ou encaminha com cortesia, e atende a chamada sem grosseria',
      'Ignora quem está à frente durante vários minutos sem pedir licença',
      'Deixa o telefone tocar indefinidamente ou desliga sem responder'
    ]),
    qTechPrac('rec_3', 'Um visitante insiste em entrar directamente nas salas de aula sem identificação nem autorização da direcção. Como age?'),
    qTechOpen('rec_4', 'Que dados essenciais regista no livro ou sistema de controlo de visitantes e chamadas?'),
    qTechOpen('rec_5', 'Como redigiria uma resposta breve e profissional por WhatsApp para um candidato ou encarregado a pedir localização e horário de atendimento?'),
    qTechChoice('rec_6', 'Se um pai perguntar na recepção pela nota ou dívida financeira de outro aluno vizinho, o que responde?', [
      'Explica educadamente que informações académicas e financeiras são estritamente confidenciais ao próprio encarregado',
      'Consulta o sistema e informa para ser simpático',
      'Imprime a ficha sem confirmar parentesco'
    ]),
    qTechOpen('rec_7', 'Como mantém a área da recepção organizada, silenciosa e visualmente acolhedora durante todo o dia?'),
    qTechPrac('rec_8', 'Um encarregado chega exaltado porque perdeu o comprovativo de pagamento da mensalidade. Como o orienta?'),
    qTechOpen('rec_9', 'Que conhecimentos práticos possui em Word, Excel, correio electrónico e atendimento telefónico?'),
    qTechChoice('rec_10', 'Tem disponibilidade para trabalhar nos turnos de abertura e fecho da recepção escolar?', [
      'Sim, total disponibilidade horária',
      'Disponível em horário comercial completo',
      'Sujeito a confirmação de turno'
    ])
  ],

  cozinheiro: [
    qTechOpen('coz_1', 'Descreva os passos higiénicos obrigatórios desde a sua chegada à cozinha até iniciar a preparação dos alimentos.'),
    qTechChoice('coz_2', 'Como deve ser feita a descongelação segura de carne ou frango para a refeição escolar?', [
      'Transferir com antecedência para a parte inferior do frigorífico (cadeia de frio controlada)',
      'Deixar ao sol ou em água parada à temperatura ambiente durante horas',
      'Cozinhar parcialmente e congelar novamente'
    ]),
    qTechPrac('coz_3', 'Nota que um pacote de arroz ou farinha tem vestígios de humidade ou prazo expirado no armazém. O que faz de imediato?'),
    qTechOpen('coz_4', 'Que cuidados especiais adopta ao preparar comida para crianças pequenas (temperos, sal, consistência, temperatura)?'),
    qTechOpen('coz_5', 'Como evita contaminação cruzada entre alimentos crus (carnes/peixe) e alimentos prontos ou frutas?'),
    qTechChoice('coz_6', 'Quando termina o serviço do almoço, qual é a prioridade antes de deixar a cozinha?', [
      'Limpeza e desinfecção completa das bancadas, fogões, utensílios, recolha de lixo e armazenamento correcto das sobras limpas conforme norma',
      'Deixar panelas usadas para lavar no dia seguinte',
      'Guardar comida quente directamente em recipientes fechados sem arrefecimento adequado'
    ]),
    qTechOpen('coz_7', 'Como organiza o trabalho para que 100+ refeições fiquem prontas exactamente à hora do intervalo escolar sem atrasos?'),
    qTechPrac('coz_8', 'Um equipamento (fogão a gás ou frigorífico) apresenta cheiro estranho ou falha eléctrica de manhã. Qual medida toma?'),
    qTechOpen('coz_9', 'Que experiência tem em confecção de pratos nutritivos tradicionais e infantis em escala colectiva?'),
    qTechChoice('coz_10', 'Tem disponibilidade para iniciar cedo (ex. 06h30/07h00) garantindo o lanche da manhã das crianças?', [
      'Sim, total disponibilidade para horário matinal',
      'Sim, conforme escala da instituição',
      'Disponibilidade a combinar'
    ])
  ],

  agente_servico: [
    qTechOpen('as_1', 'Em que ordem diária organiza a limpeza de salas de aula, casas de banho, corredores e refeitório?'),
    qTechChoice('as_2', 'Onde e como devem ser guardados os produtos químicos de limpeza (lixívia, detergentes, desinfectantes) num colégio?', [
      'Em armário ou despensa própria, fechada à chave, rotulados e estritamente fora do alcance das crianças',
      'Debaixo das carteiras das salas de aula para facilitar acesso',
      'Em garrafas de sumo ou água sem rótulo'
    ]),
    qTechPrac('as_3', 'Durante o recreio, uma criança derrama água ou sumo no corredor principal tornando o piso escorregadio. Como age?'),
    qTechOpen('as_4', 'Que cuidados adopta para não usar o mesmo pano/esfregona das casas de banho nas mesas ou salas de aula?'),
    qTechOpen('as_5', 'Como realiza a recolha e separação higiénica de resíduos das salas ao longo do dia?'),
    qTechChoice('as_6', 'Se encontrar uma carteira, telemóvel ou material escolar esquecido numa sala após as aulas, o que faz?', [
      'Entrega imediatamente na Secretaria / Recepção registando o local onde foi encontrado',
      'Guarda consigo sem avisar ninguém',
      'Deixa abandonado no corredor'
    ]),
    qTechOpen('as_7', 'Que pequenos problemas de manutenção (torneiras a pingar, lâmpadas fundidas, fechaduras soltas) costuma observar e reportar?'),
    qTechPrac('as_8', 'Antes de uma reunião geral de pais no auditório/pátio, tem 30 minutos para preparar 80 cadeiras e higienizar o espaço. Como executa?'),
    qTechOpen('as_9', 'Como mantém postura educada, calma e discreta ao circular perto das salas durante as aulas?'),
    qTechChoice('as_10', 'Tem disponibilidade para turnos alternados (abertura antecipada ou fecho após limpeza final) em Nacala?', [
      'Sim, total disponibilidade para ambos os turnos',
      'Preferência turno da manhã com flexibilidade',
      'Preferência turno da tarde'
    ])
  ],

  promotor_vendas: [
    qTechOpen('pv_1', 'Como apresentaria em 60 segundos os diferenciais do Colégio Céu Azul a um encarregado de educação interessado em Nacala?'),
    qTechChoice('pv_2', 'Um potencial encarregado pergunta sobre uma funcionalidade ou transporte escolar que o colégio ainda não oferece. O que faz?', [
      'Informa com total honestidade o que existe actualmente e regista a necessidade para reportar à direcção, sem nunca prometer o que não existe',
      'Promete qualquer condição para fechar a venda na hora',
      'Critica outras escolas concorrentes de forma agressiva'
    ]),
    qTechPrac('pv_3', 'Um pai diz: "A propina parece cara comparada com a escola do bairro." Como responde com empatia mostrando valor educativo?'),
    qTechOpen('pv_4', 'Como planeia o seu roteiro diário de prospecção em bairros, mercados ou empresas de Nacala para alcançar metas semanais?'),
    qTechOpen('pv_5', 'Que informações mínimas recolhe de um interessado para que a Secretaria consiga contactá-lo e concluir a inscrição?'),
    qTechChoice('pv_6', 'Quando recebe taxas ou documentos de inscrição durante uma acção externa, qual é o procedimento correcto?', [
      'Encaminhar o candidato aos canais oficiais de pagamento/secretaria com recibo oficial; nunca reter valores sem autorização nem recibo',
      'Receber dinheiro em espécie sem emitir qualquer comprovativo',
      'Guardar contactos apenas de memória sem registo'
    ]),
    qTechOpen('pv_7', 'Como faz acompanhamento (follow-up) educado e persistente a famílias que demonstraram interesse mas ainda não matricularam?'),
    qTechPrac('pv_8', 'Organize um pequeno plano de acção para 5 dias de campanha de matrículas na cidade de Nacala.'),
    qTechOpen('pv_9', 'Como lida com rejeições frequentes no trabalho de campo mantendo motivação e boa imagem institucional?'),
    qTechChoice('pv_10', 'Está disponível para trabalho de campo em Nacala e reporte diário de resultados à Administração?', [
      'Sim, total disponibilidade de campo e reporte diário',
      'Sim, em horário laboral completo',
      'Disponibilidade parcial'
    ])
  ]
};

export function resolveRoleKeyForVacancy(vacancyOrKey?: Partial<JobVacancy> | string | null): string {
  if (!vacancyOrKey) return 'prof_regime_geral_10_1';
  if (typeof vacancyOrKey === 'string') {
    if (ROLE_TECHNICAL_BANKS[vacancyOrKey]) return vacancyOrKey;
  } else {
    if (vacancyOrKey.roleKey && ROLE_TECHNICAL_BANKS[vacancyOrKey.roleKey]) {
      return vacancyOrKey.roleKey;
    }
    const foundById = COLEGIO_CEU_AZUL_VACANCY_DEFINITIONS.find((d) => d.id === vacancyOrKey.id);
    if (foundById) return foundById.roleKey;
  }

  const rawTitle = (typeof vacancyOrKey === 'string' ? vacancyOrKey : vacancyOrKey.title || '').toLowerCase();
  if (rawTitle.includes('10ª classe')) return 'prof_regime_geral_10_1';
  if (rawTitle.includes('12ª classe')) return 'prof_regime_geral_12_3';
  if (rawTitle.includes('português') || rawTitle.includes('portugues')) return 'prof_portugues';
  if (rawTitle.includes('matemática') || rawTitle.includes('matematica')) return 'prof_matematica';
  if (rawTitle.includes('biologia')) return 'prof_biologia';
  if (rawTitle.includes('história') || rawTitle.includes('historia') || rawTitle.includes('geografia')) return 'prof_historia_geografia';
  if (rawTitle.includes('inglês') || rawTitle.includes('ingles')) return 'prof_ingles';
  if (rawTitle.includes('francês') || rawTitle.includes('frances')) return 'prof_frances';
  if (rawTitle.includes('informática') || rawTitle.includes('informatica')) return 'prof_informatica';
  if (rawTitle.includes('educação física') || rawTitle.includes('desporto')) return 'prof_educacao_fisica';
  if (rawTitle.includes('educação visual')) return 'prof_educacao_visual';
  if (rawTitle.includes('infância') || rawTitle.includes('infancia')) return 'tecnico_educacao_infancia';
  if (rawTitle.includes('director-adjunto') || rawTitle.includes('pedagógico')) return 'director_adjunto_pedagogico';
  if (rawTitle.includes('contabilista') || rawTitle.includes('técnico administrativo')) return 'tecnico_admin_contabilista';
  if (rawTitle.includes('chefe da secretaria')) return 'chefe_secretaria';
  if (rawTitle.includes('nutricionista')) return 'nutricionista';
  if (rawTitle.includes('recepcionista')) return 'recepcionista';
  if (rawTitle.includes('cozinheiro')) return 'cozinheiro';
  if (rawTitle.includes('agentes de serviço') || rawTitle.includes('serviço')) return 'agente_servico';
  if (rawTitle.includes('promotor') || rawTitle.includes('vendas')) return 'promotor_vendas';
  return 'prof_regime_geral_10_1';
}

/**
 * Retorna sempre >= 18 perguntas específicas da função (10 técnicas da função + 10 situacionais/éticas = 20 perguntas).
 */
export function getRoleSpecificQuestionnaire(vacancyOrKey?: Partial<JobVacancy> | string | null): JobRoleQuestion[] {
  if (
    vacancyOrKey &&
    typeof vacancyOrKey === 'object' &&
    Array.isArray(vacancyOrKey.specificQuestions) &&
    vacancyOrKey.specificQuestions.length >= 18
  ) {
    return vacancyOrKey.specificQuestions;
  }
  const key = resolveRoleKeyForVacancy(vacancyOrKey);
  const tech = ROLE_TECHNICAL_BANKS[key] || ROLE_TECHNICAL_BANKS.prof_regime_geral_10_1;
  return [...tech, ...COMMON_SITUATIONAL_QUESTIONS];
}

export function createDefaultEvaluationRubric(institutionId = COLEGIO_CEU_AZUL_INSTITUTION_ID): EvaluationRubric {
  return {
    id: `rubric-${institutionId}-default`,
    institutionId,
    concursoId: COLEGIO_CEU_AZUL_CONCURSO_ID,
    name: 'Grelha Oficial de Selecção — Concurso de Ingresso (Administração e Finanças)',
    criteria: [
      {
        id: 'crit_habilitacoes',
        name: 'Habilitações Académicas & Documentação',
        description: 'Conformidade do nível académico exigido, certificado e documentação reconhecida.',
        weightPercent: 25,
        maxScore: 20
      },
      {
        id: 'crit_experiencia',
        name: 'Experiência Profissional & Currículo',
        description: 'Avaliação curricular e vivência prática relevante para a função em concurso.',
        weightPercent: 20,
        maxScore: 20
      },
      {
        id: 'crit_tecnica',
        name: 'Avaliação Técnica & Situacional',
        description: 'Qualidade técnica, ética e clareza das respostas ao questionário específico.',
        weightPercent: 25,
        maxScore: 20
      },
      {
        id: 'crit_entrevista',
        name: 'Entrevista Profissional Presencial',
        description: 'Postura, comunicação, domínio prático e alinhamento institucional perante a banca.',
        weightPercent: 30,
        maxScore: 20
      }
    ],
    updatedAt: new Date().toISOString()
  };
}

export function generateRequerimentoTemplateText(params: {
  candidateName?: string;
  biNumber?: string;
  nuitNumber?: string;
  residence?: string;
  phone?: string;
  vacancyTitle: string;
  academicLevel?: string;
  dateLabel?: string;
}): string {
  const nome = params.candidateName?.trim() || '[NOME COMPLETO DO CANDIDATO]';
  const bi = params.biNumber?.trim() || '[NÚMERO DO BILHETE DE IDENTIDADE]';
  const nuit = params.nuitNumber?.trim() || '[NÚMERO DE NUIT]';
  const morada = params.residence?.trim() || '[BAIRRO / CIDADE DE RESIDÊNCIA EM NACALA]';
  const tel = params.phone?.trim() || '[TELEFONE / WHATSAPP]';
  const vaga = params.vacancyTitle?.trim() || '[FUNÇÃO A QUE SE CANDIDATA]';
  const hab = params.academicLevel?.trim() || '[HABILITAÇÕES LITERÁRIAS]';
  const hoje = params.dateLabel || new Date().toLocaleDateString('pt-MZ', { day: '2-digit', month: 'long', year: 'numeric' });

  return [
    'EXMO. SENHOR DIRECTOR DO COLÉGIO CÉU AZUL S.U. LDA',
    'DEPARTAMENTO DE ADMINISTRAÇÃO E FINANÇAS',
    'NACALA — NAMPULA',
    '',
    'ASSUNTO: CANDIDATURA AO CONCURSO PÚBLICO DE INGRESSO — ' + vaga.toUpperCase(),
    '',
    `${nome}, portador(a) do Bilhete de Identidade n.º ${bi}, NUIT n.º ${nuit}, residente em ${morada}, contacto telefónico ${tel}, com o grau académico / habilitações de ${hab}, vem muito respeitosamente requerer a V. Excia. se digne admitir a sua candidatura à vaga de "${vaga}", no âmbito do Concurso de Ingresso – Colégio Céu Azul (Nacala).`,
    '',
    'Para os devidos efeitos legais e regulamentares, junta ao presente requerimento os seguintes documentos exigidos no aviso de abertura:',
    '1. Curriculum Vitae (CV) actualizado;',
    '2. Fotocópia do Bilhete de Identidade (BI);',
    '3. Certificado de Habilitações Literárias;',
    '4. Comprovativo de NUIT.',
    '',
    'Declara sob compromisso de honra que todas as informações prestadas e documentos apresentados são verdadeiros, comprometendo-se a observar integralmente as normas e regulamentos do Colégio Céu Azul S.U. LDA.',
    '',
    'Pede Deferimento.',
    '',
    `Nacala, ${hoje}`,
    '',
    '___________________________________________________',
    '(Assinatura do Candidato conforme o Bilhete de Identidade)',
    '',
    'NOTA OBRIGATÓRIA: Imprimir este requerimento, assinar e proceder ao reconhecimento da assinatura no Notário antes de digitalizar/anexar no portal.'
  ].join('\n');
}
