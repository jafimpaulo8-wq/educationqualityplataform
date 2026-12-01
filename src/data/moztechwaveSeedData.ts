import { Course, OnlineCourseConfig } from '../types';
import type { JobVacancyFormInput } from '../services/jobRecruitmentService';

export const MOZTECHWAVE_INSTITUTION_ID = 'inst-1';
export const MOZTECHWAVE_PORTAL_SLUG = 'moztechwave';

const GENERAL_REQUIREMENTS = [
  'Duas fotografias tipo passe',
  'Cópia do BI ou outro documento de identificação',
  'Valor de inscrição (500 MT) + 1ª mensalidade'
];

const HEAVY_MACHINERY_REQUIREMENTS = [
  'Duas fotos tipo passe',
  'Cópia de B.I. ou outro documento de identificação',
  'Valor de inscrição e da primeira mensalidade'
];

const DEFAULT_DOCS = ['Cópia do BI ou Documento de Identificação', 'Duas Fotografias Tipo Passe'];

export const MOZTECHWAVE_ONLINE_COURSES: OnlineCourseConfig[] = [
  // Panfleto 1 — Inscrições Abertas 2027 (8 Cursos Gerais)
  {
    courseId: 'eletricidade-industrial',
    courseName: 'Electricidade Instaladora',
    category: 'Eletricidade',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 35,
    filledVacancies: 6,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'educacao-infancia',
    courseName: 'Educação de Infância',
    category: 'Profissional',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '6 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 30,
    filledVacancies: 5,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'informatica-optica-utilizador',
    courseName: 'Informática',
    category: 'Informática',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 6 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 40,
    filledVacancies: 8,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'hsst-seguranca-trabalho',
    courseName: 'HSST (Higiene, Segurança e Saúde no Trabalho)',
    category: 'Técnico',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 9 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 35,
    filledVacancies: 7,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'serralharia-civil',
    courseName: 'Serralharia Civil',
    category: 'Profissional',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 30,
    filledVacancies: 6,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'contabilidade-geral',
    courseName: 'Contabilidade',
    category: 'Gestão',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '6 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 35,
    filledVacancies: 7,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'operacoes-portuarias-logistica',
    courseName: 'Operações Portuárias',
    category: 'Operações Portuárias',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '6 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 35,
    filledVacancies: 9,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'logistica-gestao-armazens',
    courseName: 'Logística',
    category: 'Logística',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 12 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 35,
    filledVacancies: 6,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },

  // Panfleto 2 — Curso de Inglês (Inscrições Abertas 2027)
  {
    courseId: 'ingles-tecnico-oil-gas',
    courseName: 'Curso de Inglês',
    category: 'Línguas / Inglês',
    active: true,
    price: 500,
    monthlyFee: 1500,
    duration: '4 a 9 meses',
    requirements: GENERAL_REQUIREMENTS,
    vacancies: 30,
    filledVacancies: 8,
    regimes: ['Laboral', 'Pós-Laboral', 'Híbrido'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: DEFAULT_DOCS
  },

  // Panfleto 3 — Cursos de Máquinas Pesadas (6 Cursos)
  {
    courseId: 'operador-maquinas-pesadas-multi',
    courseName: 'Operador de Máquinas Pesadas (pacote multi-máquinas)',
    category: 'Máquinas Pesadas',
    active: true,
    price: 500,
    monthlyFee: 10000,
    duration: '3–6 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 25,
    filledVacancies: 5,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'operador-empilhadeira',
    courseName: 'Operador de Empilhadeira',
    category: 'Máquinas Pesadas',
    active: true,
    price: 500,
    monthlyFee: 4500,
    duration: '3 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 25,
    filledVacancies: 6,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'maquinas-pesadas',
    courseName: 'Retroescavadeira',
    category: 'Máquinas Pesadas',
    active: true,
    price: 500,
    monthlyFee: 6000,
    duration: '3–6 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 25,
    filledVacancies: 7,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'reach-stacker',
    courseName: 'Reach Stacker',
    category: 'Máquinas Pesadas',
    active: true,
    price: 500,
    monthlyFee: 13000,
    duration: '3–6 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 20,
    filledVacancies: 4,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'motoniveladora',
    courseName: 'Motoniveladora',
    category: 'Máquinas Pesadas',
    active: true,
    price: 500,
    monthlyFee: 10000,
    duration: '3–6 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 20,
    filledVacancies: 4,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  },
  {
    courseId: 'mecanica-auto-diesel',
    courseName: 'Mecânica de Máquinas Pesadas / Diesel',
    category: 'Mecânica',
    active: true,
    price: 500,
    monthlyFee: 3500,
    duration: '6–9 meses',
    requirements: HEAVY_MACHINERY_REQUIREMENTS,
    vacancies: 25,
    filledVacancies: 6,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: DEFAULT_DOCS
  }
];

interface CourseBlueprint {
  code: string;
  workloadHours: number;
  modality: Course['modality'];
  periodType: Course['periodType'];
  description: string;
  certificate: string;
  level: string;
  modules: Array<{ name: string; code: string; workloadHours: number; period: string }>;
}

const COURSE_BLUEPRINTS: Record<string, CourseBlueprint> = {
  'eletricidade-industrial': {
    code: 'MTW-ELE-01',
    workloadHours: 480,
    modality: 'Presencial',
    periodType: 'semestral',
    description:
      'Instalações eléctricas residenciais e industriais, quadros de distribuição, comandos eléctricos, leitura de esquemas e normas de segurança.',
    certificate: 'Certificado Técnico Profissional em Electricidade Instaladora (CFTPM)',
    level: 'Técnico Profissional',
    modules: [
      { name: 'Electrotecnia & Segurança Eléctrica', code: 'ELE-101', workloadHours: 140, period: 'Módulo 1' },
      { name: 'Instalações Residenciais & Prediais', code: 'ELE-102', workloadHours: 170, period: 'Módulo 2' },
      { name: 'Quadros Eléctricos & Comandos Industriais', code: 'ELE-201', workloadHours: 170, period: 'Módulo 3' }
    ]
  },
  'educacao-infancia': {
    code: 'MTW-EDI-02',
    workloadHours: 420,
    modality: 'Presencial',
    periodType: 'semestral',
    description:
      'Formação pedagógica para acompanhamento infantil, desenvolvimento psicomotor, ludopedagogia, nutrição e gestão de salas de infância.',
    certificate: 'Certificado Técnico Profissional em Educação de Infância (CFTPM)',
    level: 'Técnico Profissional',
    modules: [
      { name: 'Psicologia & Desenvolvimento Infantil', code: 'EDI-101', workloadHours: 140, period: 'Módulo 1' },
      { name: 'Didáctica Lúdica & Expressão Criativa', code: 'EDI-102', workloadHours: 140, period: 'Módulo 2' },
      { name: 'Primeiros Socorros & Estágio em Creche', code: 'EDI-201', workloadHours: 140, period: 'Módulo 3' }
    ]
  },
  'informatica-optica-utilizador': {
    code: 'MTW-INF-03',
    workloadHours: 240,
    modality: 'Presencial',
    periodType: 'por_modulo',
    description:
      'Domínio prático de Windows, Microsoft Word, Excel avançado, PowerPoint, correio electrónico corporativo e ferramentas digitais de produtividade.',
    certificate: 'Certificado Profissional em Informática Aplicada (CFTPM)',
    level: 'Qualificação Profissional',
    modules: [
      { name: 'Sistemas Operativos & Digitação Profissional', code: 'INF-101', workloadHours: 60, period: 'Módulo 1' },
      { name: 'Microsoft Word, Excel & PowerPoint Prático', code: 'INF-102', workloadHours: 120, period: 'Módulo 2' },
      { name: 'Internet Corporativa & Cloud Office', code: 'INF-103', workloadHours: 60, period: 'Módulo 3' }
    ]
  },
  'hsst-seguranca-trabalho': {
    code: 'MTW-HSST-04',
    workloadHours: 360,
    modality: 'Presencial',
    periodType: 'por_modulo',
    description:
      'Prevenção de riscos ocupacionais, ergonomia, combate a incêndios, uso de EPI/EPC, análise de acidentes e auditoria de segurança em obras e portos.',
    certificate: 'Certificado Técnico em Higiene, Segurança e Saúde no Trabalho (HSST)',
    level: 'Técnico Especializado',
    modules: [
      { name: 'Legislação Laboral & Gestão de Riscos', code: 'HST-101', workloadHours: 120, period: 'Módulo 1' },
      { name: 'Higiene Ocupacional, EPI/EPC & Ergonomia', code: 'HST-102', workloadHours: 120, period: 'Módulo 2' },
      { name: 'Prevenção de Incêndios & Primeiros Socorros', code: 'HST-201', workloadHours: 120, period: 'Módulo 3' }
    ]
  },
  'serralharia-civil': {
    code: 'MTW-SER-05',
    workloadHours: 480,
    modality: 'Prático em Oficina/Campo',
    periodType: 'semestral',
    description:
      'Corte, soldadura eléctrica e oxiacetilénica, fabricação de estruturas metálicas, portões, grades e leitura de desenho técnico mecânico.',
    certificate: 'Certificado Técnico Profissional em Serralharia Civil (CFTPM)',
    level: 'Técnico Profissional',
    modules: [
      { name: 'Desenho Técnico & Metrologia Aplicada', code: 'SER-101', workloadHours: 120, period: 'Módulo 1' },
      { name: 'Soldadura Eléctrica (SMAW / MIG) & Corte', code: 'SER-102', workloadHours: 180, period: 'Módulo 2' },
      { name: 'Estruturas Metálicas & Oficina Prática', code: 'SER-201', workloadHours: 180, period: 'Módulo 3' }
    ]
  },
  'contabilidade-geral': {
    code: 'MTW-CON-06',
    workloadHours: 480,
    modality: 'Presencial',
    periodType: 'semestral',
    description:
      'Contabilidade geral e fiscal moçambicana (PGC-NIRF), apuramento de IVA e IRPS/IRPC, processamento salarial, tesouraria e software Primavera.',
    certificate: 'Certificado Técnico Profissional em Contabilidade (CFTPM)',
    level: 'Técnico Profissional',
    modules: [
      { name: 'Contabilidade Geral & Plano Geral de Contas', code: 'CON-101', workloadHours: 160, period: 'Módulo 1' },
      { name: 'Fiscalidade Moçambicana (IVA, IRPS, IRPC & INSS)', code: 'CON-102', workloadHours: 160, period: 'Módulo 2' },
      { name: 'Contabilidade Informatizada & Fecho de Contas', code: 'CON-201', workloadHours: 160, period: 'Módulo 3' }
    ]
  },
  'operacoes-portuarias-logistica': {
    code: 'MTW-POR-07',
    workloadHours: 400,
    modality: 'Presencial',
    periodType: 'por_modulo',
    description:
      'Gestão de terminais marítimos no Porto de Nacala, planos de estiva, movimentação de contentores TEU, documentação portuária e segurança marítima.',
    certificate: 'Certificado de Especialização em Operações Portuárias (CFTPM)',
    level: 'Técnico Portuário',
    modules: [
      { name: 'Estrutura Portuária & Tráfego Marítimo', code: 'POR-101', workloadHours: 130, period: 'Módulo 1' },
      { name: 'Operações de Estiva, Contentores & Cais', code: 'POR-102', workloadHours: 140, period: 'Módulo 2' },
      { name: 'Janela Única Portuária & Segurança ISPS', code: 'POR-201', workloadHours: 130, period: 'Módulo 3' }
    ]
  },
  'logistica-gestao-armazens': {
    code: 'MTW-LOG-08',
    workloadHours: 360,
    modality: 'Presencial',
    periodType: 'por_modulo',
    description:
      'Gestão da cadeia de suprimentos, controlo de stocks, armazenagem, aprovisionamento (procurement), transportes e distribuição regional.',
    certificate: 'Certificado Técnico Profissional em Logística (CFTPM)',
    level: 'Técnico Profissional',
    modules: [
      { name: 'Gestão de Armazéns, Inventário & Stocks', code: 'LOG-101', workloadHours: 120, period: 'Módulo 1' },
      { name: 'Aprovisionamento (Procurement) & Compras', code: 'LOG-102', workloadHours: 120, period: 'Módulo 2' },
      { name: 'Transporte Intermodal & Distribuição', code: 'LOG-201', workloadHours: 120, period: 'Módulo 3' }
    ]
  },
  'ingles-tecnico-oil-gas': {
    code: 'MTW-ING-09',
    workloadHours: 240,
    modality: 'Semi-presencial',
    periodType: 'trimestral',
    description:
      'Inglês comunicativo, corporativo e técnico orientado para empresas portuárias, logística, atendimento ao cliente e ambientes industriais.',
    certificate: 'Certificado de Proficiência em Língua Inglesa (CFTPM)',
    level: 'Línguas & Comunicação',
    modules: [
      { name: 'Gramática Essencial & Conversação Prática', code: 'ING-101', workloadHours: 80, period: 'Trimestre 1' },
      { name: 'Inglês Corporativo, Atendimento & Relatórios', code: 'ING-102', workloadHours: 80, period: 'Trimestre 2' },
      { name: 'Inglês Técnico Industrial & Apresentações', code: 'ING-201', workloadHours: 80, period: 'Trimestre 3' }
    ]
  },
  'operador-maquinas-pesadas-multi': {
    code: 'MTW-MAQ-10',
    workloadHours: 320,
    modality: 'Prático em Oficina/Campo',
    periodType: 'por_etapa',
    description:
      'Formação integrada multi-máquinas com aulas teóricas, normas de segurança e prática de operação em equipamentos de terraplanagem, movimentação e escavação.',
    certificate: 'Carteira Profissional de Operador Multi-Máquinas Pesadas (CFTPM)',
    level: 'Operador Certificado',
    modules: [
      { name: 'Segurança Operacional & Inspecção Diária', code: 'MPM-101', workloadHours: 80, period: 'Etapa 1' },
      { name: 'Técnicas de Operação Multi-Máquinas em Pista', code: 'MPM-102', workloadHours: 140, period: 'Etapa 2' },
      { name: 'Prática Intensiva de Escavação e Carregamento', code: 'MPM-201', workloadHours: 100, period: 'Etapa 3' }
    ]
  },
  'operador-empilhadeira': {
    code: 'MTW-EMP-11',
    workloadHours: 180,
    modality: 'Prático em Oficina/Campo',
    periodType: 'por_etapa',
    description:
      'Operação segura de empilhadeiras frontais em armazéns, terminais portuários e parques logísticos, incluindo empilhamento, centro de carga e manutenção preventiva.',
    certificate: 'Certificado de Operador de Empilhadeira (CFTPM)',
    level: 'Operador Certificado',
    modules: [
      { name: 'Estabilidade, Centro de Carga & Normas NR-11', code: 'EMP-101', workloadHours: 50, period: 'Etapa 1' },
      { name: 'Manobras, Estiva de Paletes & Prática em Pátio', code: 'EMP-102', workloadHours: 130, period: 'Etapa 2' }
    ]
  },
  'maquinas-pesadas': {
    code: 'MTW-RET-12',
    workloadHours: 260,
    modality: 'Prático em Oficina/Campo',
    periodType: 'por_etapa',
    description:
      'Operação prática de retroescavadeira em abertura de valas, nivelamento, carregamento de camiões basculantes, patolamento e segurança em obras.',
    certificate: 'Certificado de Operador de Retroescavadeira (CFTPM)',
    level: 'Operador Certificado',
    modules: [
      { name: 'Sistemas Hidráulicos, Joysticks & Segurança', code: 'RET-101', workloadHours: 70, period: 'Etapa 1' },
      { name: 'Escavação de Valas, Carregamento & Campo Real', code: 'RET-102', workloadHours: 190, period: 'Etapa 2' }
    ]
  },
  'reach-stacker': {
    code: 'MTW-RST-13',
    workloadHours: 300,
    modality: 'Prático em Oficina/Campo',
    periodType: 'por_etapa',
    description:
      'Formação especializada para operadores de Reach Stacker em terminais de contentores, abrangendo sistemas spreader, sensores de carga e manobras portuárias de precisão.',
    certificate: 'Certificado de Operador de Reach Stacker Portuário (CFTPM)',
    level: 'Especialista Portuário',
    modules: [
      { name: 'Tecnologia Spreader, Capacidade & Segurança Terminal', code: 'RST-101', workloadHours: 90, period: 'Etapa 1' },
      { name: 'Empilhamento de Contentores (20ft/40ft) & Prática', code: 'RST-102', workloadHours: 210, period: 'Etapa 2' }
    ]
  },
  motoniveladora: {
    code: 'MTW-MOT-14',
    workloadHours: 280,
    modality: 'Prático em Oficina/Campo',
    periodType: 'por_etapa',
    description:
      'Operação de motoniveladora (patrol) para terraplanagem, conformação de estradas, corte de taludes, nivelamento de plataformas e acabamento de sub-bases.',
    certificate: 'Certificado de Operador de Motoniveladora (CFTPM)',
    level: 'Operador Certificado',
    modules: [
      { name: 'Ângulos de Lâmina, Articulação & Terraplanagem', code: 'MOT-101', workloadHours: 80, period: 'Etapa 1' },
      { name: 'Prática de Nivelamento e Abertura de Vias', code: 'MOT-102', workloadHours: 200, period: 'Etapa 2' }
    ]
  },
  'mecanica-auto-diesel': {
    code: 'MTW-MEC-15',
    workloadHours: 480,
    modality: 'Prático em Oficina/Campo',
    periodType: 'semestral',
    description:
      'Manutenção preventiva e correctiva de motores Diesel pesados, sistemas hidráulicos, transmissão industrial, injecção electrónica e diagnóstico em equipamentos pesados.',
    certificate: 'Certificado Técnico em Mecânica de Máquinas Pesadas / Diesel (CFTPM)',
    level: 'Técnico Especialista',
    modules: [
      { name: 'Motores Diesel Pesados & Injecção Common Rail', code: 'MEC-101', workloadHours: 160, period: 'Módulo 1' },
      { name: 'Sistemas Hidráulicos, Bombas & Transmissões', code: 'MEC-102', workloadHours: 160, period: 'Módulo 2' },
      { name: 'Diagnóstico Electrónico & Oficina de Equipamentos', code: 'MEC-201', workloadHours: 160, period: 'Módulo 3' }
    ]
  }
};

export const MOZTECHWAVE_COURSES: Course[] = MOZTECHWAVE_ONLINE_COURSES.map((cfg) => {
  const bp = COURSE_BLUEPRINTS[cfg.courseId];
  const workloadHours = bp?.workloadHours || 300;
  const theoryHours = Math.round(workloadHours * 0.3);
  const practiceHours = workloadHours - theoryHours;

  return {
    id: cfg.courseId,
    institutionId: MOZTECHWAVE_INSTITUTION_ID,
    branchId: 'branch-1-nacala',
    name: cfg.courseName,
    code: bp?.code || `MTW-${cfg.courseId.slice(0, 4).toUpperCase()}`,
    category: cfg.category || 'Profissional',
    description: bp?.description || `Formação técnico-profissional em ${cfg.courseName}.`,
    duration: cfg.duration || '4 a 12 meses',
    workloadHours,
    theoryHours,
    practiceHours,
    modality: bp?.modality || 'Presencial',
    regime: cfg.regimes?.[0] || 'Laboral',
    requirements: cfg.requirements || GENERAL_REQUIREMENTS,
    price: cfg.monthlyFee || cfg.price,
    registrationFee: cfg.price,
    enrollmentFee: cfg.price,
    monthlyFee: cfg.monthlyFee || 0,
    feeMonthly: cfg.monthlyFee || 0,
    certificate: bp?.certificate || `Certificado Técnico Profissional em ${cfg.courseName}`,
    status: 'Inscrições Abertas',
    periodType: bp?.periodType || 'por_modulo',
    totalVacancies: cfg.vacancies,
    filledVacancies: cfg.filledVacancies ?? 0,
    level: bp?.level || 'Técnico Profissional',
    modules: (bp?.modules || []).map((m, idx) => ({
      id: `mod-${cfg.courseId}-${idx + 1}`,
      name: m.name,
      code: m.code,
      type: 'modulo',
      period: m.period,
      workloadHours: m.workloadHours,
      theoryHours: Math.round(m.workloadHours * 0.3),
      practiceHours: m.workloadHours - Math.round(m.workloadHours * 0.3),
      minGrade: 10,
      minAttendance: 75,
      evaluationType: idx === (bp?.modules.length || 1) - 1 ? 'projeto_pratico' : 'provas_e_exame',
      order: idx + 1
    }))
  };
});

export const MOZTECHWAVE_TEST_JOB_VACANCIES: Array<{ id: string; input: JobVacancyFormInput }> = [
  {
    id: 'vaga-mtw-dev-fullstack',
    input: {
      title: 'Formador(a) de Informática & Tecnologias Digitais',
      department: 'Direcção Pedagógica • Tecnologia',
      description:
        'Ministrar aulas práticas e teóricas de Informática Aplicada, pacote Office, produtividade digital e ferramentas corporativas aos formandos do CFTPM Moztechwave em Nacala-Porto.',
      requirements: [
        'Experiência mínima de 2 anos em formação ou suporte de TI',
        'Domínio completo de Windows, Word, Excel avançado e ferramentas Cloud',
        'Capacidade pedagógica e orientação de projectos práticos'
      ],
      qualifications: 'Licenciatura ou Técnico Médio em Informática / Engenharia Informática',
      experienceRequired: '2+ anos em docência técnica ou TI',
      location: 'Nacala-Porto (Bairro Mathapue)',
      contractType: 'Tempo Inteiro',
      salaryRange: '25.000 - 40.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-12-31',
      requiredAttachments: ['Currículo (CV)', 'Certificado de Habilitações'],
      status: 'publicada'
    }
  },
  {
    id: 'vaga-mtw-instrutor-maquinas',
    input: {
      title: 'Instrutor(a) Técnico de Máquinas Pesadas & Reach Stacker',
      department: 'Polo Industrial • Formação Operacional',
      description:
        'Conduzir treinamentos teóricos e práticos em pista real para operadores de Empilhadeira, Retroescavadeira, Motoniveladora e Reach Stacker, garantindo cumprimento rigoroso das normas de segurança.',
      requirements: [
        'Certificação oficial de Operador / Instrutor de Máquinas Pesadas',
        'Carta de Condução profissional válida (C / C1)',
        'Domínio de normas de segurança industrial e inspecção preventiva'
      ],
      qualifications: 'Formação Técnica em Operação Industrial / Mecânica + Certificado Pedagógico',
      experienceRequired: '3+ anos em operação ou instrução em campo',
      location: 'Nacala-Porto (Bairro Mathapue)',
      contractType: 'Tempo Inteiro',
      salaryRange: '30.000 - 48.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-12-31',
      requiredAttachments: ['Currículo (CV)', 'Carta de Condução & Certificados'],
      status: 'publicada'
    }
  },
  {
    id: 'vaga-mtw-secretaria-academica',
    input: {
      title: 'Técnico(a) de Secretaria Académica & Admissões Digitais',
      department: 'Secretaria Geral • Atendimento',
      description:
        'Gerir matrículas presenciais e candidaturas online recebidas via portal /i/moztechwave, validar documentação de candidatos, emitir declarações e prestar apoio contínuo aos formandos.',
      requirements: [
        'Domínio de informática na óptica do utilizador e sistemas académicos',
        'Boa comunicação oral e escrita em Português',
        'Organização documental e orientação para o atendimento ao público'
      ],
      qualifications: 'Técnico Médio em Administração, Secretariado ou Gestão',
      experienceRequired: '1+ ano em secretaria escolar ou atendimento administrativo',
      location: 'Nacala-Porto (Bairro Mathapue)',
      contractType: 'Tempo Inteiro',
      salaryRange: '18.000 - 26.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-12-31',
      requiredAttachments: ['Currículo (CV)', 'Certificado de Habilitações'],
      status: 'publicada'
    }
  },
  {
    id: 'vaga-mtw-formador-ingles-hsst',
    input: {
      title: 'Formador(a) de Língua Inglesa & HSST Portuário',
      department: 'Direcção Pedagógica • Línguas & Segurança',
      description:
        'Leccionar módulos de Inglês Técnico e Higiene, Segurança e Saúde no Trabalho alinhados ao sector portuário, logístico e industrial de Nacala-Porto.',
      requirements: [
        'Formação comprovada em Língua Inglesa ou HSST / Segurança do Trabalho',
        'Experiência em formação profissional de adultos',
        'Disponibilidade para turmas laborais e pós-laborais'
      ],
      qualifications: 'Licenciatura em Ensino de Inglês ou Engenharia / Técnico Superior HSST',
      experienceRequired: '2+ anos em formação profissional',
      location: 'Nacala-Porto (Bairro Mathapue)',
      contractType: 'Tempo Inteiro',
      salaryRange: '20.000 - 35.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-12-31',
      requiredAttachments: ['Currículo (CV)', 'Certificado de Habilitações'],
      status: 'publicada'
    }
  }
];
