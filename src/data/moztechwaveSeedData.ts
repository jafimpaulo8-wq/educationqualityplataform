import { OnlineCourseConfig } from '../types';
import type { JobVacancyFormInput } from '../services/jobRecruitmentService';

export const MOZTECHWAVE_INSTITUTION_ID = 'inst-1';
export const MOZTECHWAVE_PORTAL_SLUG = 'moztechwave';

export const MOZTECHWAVE_ONLINE_COURSES: OnlineCourseConfig[] = [
  {
    courseId: 'prog-fullstack',
    courseName: 'Engenharia de Software & Web Full-Stack',
    category: 'Tecnologia',
    active: true,
    price: 1500,
    monthlyFee: 4500,
    duration: '12 Meses (1200h)',
    requirements: [
      '12ª Classe Concluída ou equivalente',
      'Conhecimentos básicos de lógica ou informática',
      'Idade mínima 16 anos'
    ],
    vacancies: 35,
    filledVacancies: 12,
    regimes: ['Pós-Laboral', 'Laboral', 'Online EAD'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: ['BI / Passaporte', 'Certificado 10ª ou 12ª', 'Foto Passe']
  },
  {
    courseId: 'maquinas-pesadas',
    courseName: 'Operador de Retroescavadeira, Pá Carregadora & Empilhadora',
    category: 'Máquinas Pesadas',
    active: true,
    price: 2000,
    monthlyFee: 0,
    duration: '3 Meses (240h)',
    requirements: [
      'Carta de Condução Categoria C, C1 ou B (2+ anos)',
      'Idade mínima 21 anos',
      'Atestado médico de aptidão física e visual'
    ],
    vacancies: 25,
    filledVacancies: 8,
    regimes: ['Laboral', 'Intensivo Fim-de-Semana'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: ['BI / Passaporte', 'Carta de Condução', 'Atestado Médico']
  },
  {
    courseId: 'ingles-tecnico-oil-gas',
    courseName: 'Inglês Técnico para Negócios, Petróleo & Gás',
    category: 'Línguas / Inglês',
    active: true,
    price: 1000,
    monthlyFee: 3000,
    duration: '6 Meses (180h)',
    requirements: [
      '10ª Classe Concluída',
      'Conhecimento básico de inglês (pré-intermediário A2)'
    ],
    vacancies: 25,
    filledVacancies: 9,
    regimes: ['Pós-Laboral', 'Semi-presencial'],
    shifts: ['Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: ['BI / Passaporte', 'Certificado de Habilitações']
  },
  {
    courseId: 'eletricidade-industrial',
    courseName: 'Eletricidade Industrial & Comandos Eletromecânicos',
    category: 'Eletricidade',
    active: true,
    price: 1500,
    monthlyFee: 4000,
    duration: '8 Meses (480h)',
    requirements: [
      '10ª Classe Concluída',
      'Aptidão para trabalhos com ferramentas técnicas',
      'Idade mínima 17 anos'
    ],
    vacancies: 30,
    filledVacancies: 11,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: ['BI / Passaporte', 'Certificado 10ª ou 12ª', 'NUIT']
  },
  {
    courseId: 'mecanica-auto-diesel',
    courseName: 'Mecânica Automóvel, Motores Diesel & Injeção Eletrônica',
    category: 'Mecânica',
    active: true,
    price: 1500,
    monthlyFee: 3600,
    duration: '10 Meses (600h)',
    requirements: [
      '10ª Classe Concluída',
      'Interesse na área de manutenção veicular'
    ],
    vacancies: 25,
    filledVacancies: 10,
    regimes: ['Laboral', 'Pós-Laboral'],
    shifts: ['Manhã (08:00 - 12:00)', 'Tarde (13:30 - 17:30)'],
    documents: ['BI / Passaporte', 'Certificado de Habilitações', 'Foto Passe']
  },
  {
    courseId: 'operacoes-portuarias-logistica',
    courseName: 'Operações Portuárias, Estiva & Logística de Contentores',
    category: 'Operações Portuárias',
    active: true,
    price: 1500,
    monthlyFee: 4500,
    duration: '6 Meses (320h)',
    requirements: [
      '12ª Classe Concluída',
      'Noções de comércio exterior e transporte'
    ],
    vacancies: 30,
    filledVacancies: 9,
    regimes: ['Pós-Laboral', 'Híbrido'],
    shifts: ['Tarde (13:30 - 17:30)', 'Noite (18:00 - 21:30)'],
    documents: ['BI / Passaporte', 'Certificado 12ª', 'NUIT']
  }
];

export const MOZTECHWAVE_TEST_JOB_VACANCIES: Array<{ id: string; input: JobVacancyFormInput }> = [
  {
    id: 'vaga-mtw-dev-fullstack',
    input: {
      title: 'Formador(a) de Engenharia de Software & Full-Stack',
      department: 'Direcção Pedagógica • Tecnologia',
      description:
        'Ministrar aulas práticas e teóricas de TypeScript, React, Node.js, bases de dados e arquitectura cloud aos formandos do CFTPM Moztechwave, acompanhando projectos reais e avaliações modulares.',
      requirements: [
        'Experiência mínima de 2 anos em desenvolvimento web Full-Stack',
        'Domínio de React, TypeScript, Node.js e APIs REST',
        'Capacidade pedagógica e orientação de projectos práticos'
      ],
      qualifications: 'Licenciatura em Engenharia Informática, Ciência da Computação ou equivalente',
      experienceRequired: '2+ anos em desenvolvimento e/ou docência técnica',
      location: 'Maputo Sede / Híbrido',
      contractType: 'Tempo Inteiro',
      salaryRange: '35.000 - 55.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-06-30',
      requiredAttachments: ['Currículo (CV)', 'Carta de Apresentação'],
      status: 'publicada'
    }
  },
  {
    id: 'vaga-mtw-instrutor-maquinas',
    input: {
      title: 'Instrutor(a) Técnico de Máquinas Pesadas & Segurança NR-11',
      department: 'Polo Industrial • Formação Operacional',
      description:
        'Conduzir treinamentos em simulador e campo real para operadores de retroescavadeira, pá carregadora e empilhadora, garantindo cumprimento rigoroso das normas de segurança operacional.',
      requirements: [
        'Certificação oficial de Operador / Instrutor de Máquinas Pesadas',
        'Carta de Condução profissional válida (C / C1)',
        'Domínio de normas de segurança industrial e inspecção preventiva'
      ],
      qualifications: 'Formação Técnica em Mecânica ou Operação Industrial + Certificado Pedagógico',
      experienceRequired: '3+ anos em operação ou instrução em campo',
      location: 'Matola & Campus Nacala-Porto',
      contractType: 'Tempo Inteiro',
      salaryRange: '28.000 - 42.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-06-30',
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
        'Gerir matrículas presenciais e candidaturas online recebidas via portal institucional, validar documentação de candidatos, emitir declarações e prestar apoio contínuo aos formandos.',
      requirements: [
        'Domínio de informática na óptica do utilizador e sistemas académicos',
        'Boa comunicação oral e escrita em Português',
        'Organização documental e orientação para o atendimento ao público'
      ],
      qualifications: 'Técnico Médio em Administração, Secretariado ou Gestão',
      experienceRequired: '1+ ano em secretaria escolar ou atendimento administrativo',
      location: 'Nacala-Porto & Maputo',
      contractType: 'Tempo Inteiro',
      salaryRange: '18.000 - 26.000 MZN',
      vacanciesCount: 2,
      deadline: '2027-06-30',
      requiredAttachments: ['Currículo (CV)', 'Certificado de Habilitações'],
      status: 'publicada'
    }
  },
  {
    id: 'vaga-mtw-estagio-ti-redes',
    input: {
      title: 'Estágio Profissional em Suporte de TI, Redes & SIVEC',
      department: 'Infraestrutura & Sistemas Digitais',
      description:
        'Apoiar a manutenção dos laboratórios informáticos, redes locais dos campi, suporte aos utilizadores dos portais SIGAR PRO e validação técnica de documentos digitais.',
      requirements: [
        'Finalista ou recém-graduado em Informática, Redes ou Sistemas',
        'Noções sólidas de redes TCP/IP, manutenção de computadores e suporte',
        'Disponibilidade imediata para aprendizagem supervisionada'
      ],
      qualifications: 'Técnico Médio ou Frequência Universitária em TI / Redes',
      experienceRequired: 'Sem experiência prévia obrigatória (Estágio)',
      location: 'Maputo / Nacala-Porto',
      contractType: 'Estágio Profissional',
      salaryRange: 'Subsídio 10.000 - 15.000 MZN',
      vacanciesCount: 3,
      deadline: '2027-06-30',
      requiredAttachments: ['Currículo (CV)', 'Declaração de Notas ou Certificado'],
      status: 'publicada'
    }
  }
];
