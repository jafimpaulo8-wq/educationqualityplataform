import { Student, Institution, Course, ClassGroup } from '../types';
import { resolveInstitutionIdentity } from './institutionIdentity';

export interface DynamicVariableDefinition {
  key: string;
  label: string;
  category: 'aluno' | 'academico' | 'instituicao' | 'documento' | 'sivec';
  sampleValue: string;
  description: string;
}

/**
 * Legacy English variable aliases normalized to canonical Portuguese keys on read.
 */
export const LEGACY_VARIABLE_ALIASES: Record<string, string> = {
  '{{student_name}}': '{{nome_aluno}}',
  '{{student_code}}': '{{numero_aluno}}',
  '{{course_name}}': '{{curso}}',
  '{{completion_date}}': '{{data_fim}}',
  '{{final_grade}}': '{{nota_final}}',
  '{{duration_hours}}': '{{carga_horaria}}',
  '{{institution_name}}': '{{instituicao}}',
  '{{institution_nuit}}': '{{nuit}}',
  '{{director_name}}': '{{diretor}}',
  '{{branch_name}}': '{{filial}}',
  '{{document_hash}}': '{{codigo_sivec}}'
};

export const DYNAMIC_VARIABLES_LIST: DynamicVariableDefinition[] = [
  // Aluno
  { key: '{{nome_aluno}}', label: 'Nome Completo do Aluno', category: 'aluno', sampleValue: '', description: 'Nome civil completo do estudante' },
  { key: '{{numero_aluno}}', label: 'Número / Código do Aluno', category: 'aluno', sampleValue: '', description: 'Número de matrícula ou processo escolar' },
  { key: '{{bi}}', label: 'Número de BI / Documento', category: 'aluno', sampleValue: '', description: 'Bilhete de Identidade ou Passaporte' },
  { key: '{{telefone}}', label: 'Telefone do Aluno', category: 'aluno', sampleValue: '', description: 'Contacto telefónico do estudante' },
  { key: '{{email}}', label: 'E-mail do Aluno', category: 'aluno', sampleValue: '', description: 'Endereço de correio eletrónico' },

  // Académico
  { key: '{{curso}}', label: 'Nome do Curso', category: 'academico', sampleValue: '', description: 'Designação oficial da formação ou nível' },
  { key: '{{turma}}', label: 'Turma', category: 'academico', sampleValue: '', description: 'Designação da turma' },
  { key: '{{carga_horaria}}', label: 'Carga Horária Total', category: 'academico', sampleValue: '', description: 'Carga horária letiva do curso' },
  { key: '{{duracao}}', label: 'Duração do Curso', category: 'academico', sampleValue: '', description: 'Período total de vigência ou duração' },
  { key: '{{data_inicio}}', label: 'Data de Início do Curso', category: 'academico', sampleValue: '', description: 'Data oficial de início das aulas' },
  { key: '{{data_fim}}', label: 'Data de Conclusão / Fim', category: 'academico', sampleValue: '', description: 'Data de encerramento do curso' },
  { key: '{{nota_final}}', label: 'Nota / Média Final Homologada', category: 'academico', sampleValue: '', description: 'Classificação final efectivamente registada e homologada' },
  { key: '{{nome_formador}}', label: 'Nome do Formador Titular', category: 'academico', sampleValue: '', description: 'Nome do docente ou formador responsável' },
  { key: '{{ano_letivo}}', label: 'Ano Letivo', category: 'academico', sampleValue: '', description: 'Ano de realização dos estudos' },

  // Instituição
  { key: '{{instituicao}}', label: 'Nome da Instituição', category: 'instituicao', sampleValue: '', description: 'Designação jurídica da escola ou centro' },
  { key: '{{nuit}}', label: 'NUIT Institucional', category: 'instituicao', sampleValue: '', description: 'Número Único de Identificação Tributária da instituição' },
  { key: '{{filial}}', label: 'Filial / Polo / Delegação', category: 'instituicao', sampleValue: '', description: 'Campus ou delegação provincial' },
  { key: '{{diretor}}', label: 'Nome do Diretor Geral', category: 'instituicao', sampleValue: '', description: 'Nome do dirigente máximo da instituição' },
  { key: '{{nome_diretor}}', label: 'Nome do Diretor Geral (alias)', category: 'instituicao', sampleValue: '', description: 'Alias de {{diretor}}' },
  { key: '{{alvara}}', label: 'Número de Alvará / Registo', category: 'instituicao', sampleValue: '', description: 'Autorização ministerial oficial' },
  { key: '{{provincia}}', label: 'Província / Cidade', category: 'instituicao', sampleValue: '', description: 'Localização geográfica da sede' },

  // SIVEC & Certificação Oficial
  { key: '{{numero_certificado}}', label: 'Número Oficial do Certificado', category: 'sivec', sampleValue: '', description: 'Código sequencial oficial atribuído na emissão' },
  { key: '{{codigo_sivec}}', label: 'Código de Validação SIVEC', category: 'sivec', sampleValue: '', description: 'Hash/código real de autenticação gerado na emissão' },
  { key: '{{qr_code}}', label: 'URL de Validação por QR Code', category: 'sivec', sampleValue: '', description: 'Link de verificação real do documento emitido' },

  // Documento & Financeiro
  { key: '{{data}}', label: 'Data Abreviada', category: 'documento', sampleValue: '', description: 'Data em formato DD/MM/AAAA' },
  { key: '{{data_extenso}}', label: 'Data por Extenso Localizada', category: 'documento', sampleValue: '', description: 'Data por extenso formal' },
  { key: '{{valor}}', label: 'Valor Financeiro / Propina', category: 'documento', sampleValue: '', description: 'Valor real em Meticais registado no contrato/plano' }
];

export interface DocumentVariableContext {
  student?: Student | null;
  institution?: Institution | null;
  course?: Course | null;
  classGroup?: ClassGroup | null;
  docNumber?: string;
  customDate?: string;
  customValue?: string | number;
  customDuration?: string;
  branchName?: string;
  teacherName?: string;
  sivecCode?: string;
  qrUrl?: string;
  /** Verified final grade from a homologated pauta/evaluation only. */
  verifiedFinalGrade?: string | number | null;
  /** When true, missing required values are replaced with '' instead of keeping the token visible. */
  stripMissingTokens?: boolean;
}

export function normalizeLegacyVariables(text: string): string {
  if (!text) return '';
  let normalized = text;
  Object.entries(LEGACY_VARIABLE_ALIASES).forEach(([legacy, canonical]) => {
    const regex = new RegExp(legacy.replace(/[{}]/g, '\\$&').replace(/_/g, '\\s*_\\s*'), 'gi');
    normalized = normalized.replace(regex, canonical);
  });
  return normalized;
}

export function extractTemplateVariables(text: string): string[] {
  if (!text) return [];
  const normalized = normalizeLegacyVariables(text);
  const matches = normalized.match(/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/g) || [];
  return Array.from(new Set(matches.map(m => m.replace(/\s+/g, '').toLowerCase())));
}

export function buildVariableMap(context?: DocumentVariableContext): Record<string, string> {
  const student = context?.student;
  const institution = context?.institution;
  const course = context?.course;
  const classGroup = context?.classGroup;
  const instIdentity = resolveInstitutionIdentity(institution);

  const now = new Date();
  const monthsPt = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const city = instIdentity.city || '';
  const dataExtenso = city
    ? `${city}, ${now.getDate()} de ${monthsPt[now.getMonth()]} de ${now.getFullYear()}`
    : `${now.getDate()} de ${monthsPt[now.getMonth()]} de ${now.getFullYear()}`;
  const dataCurta = now.toLocaleDateString('pt-MZ');

  const studentNumber = student
    ? (student.code || (student as any).studentNumber || '')
    : '';
  const directorName = institution
    ? (instIdentity.representativeName || instIdentity.signatoryName || '')
    : '';
  const filialName = context?.branchName || institution?.branches?.[0]?.name || '';
  const docNum = context?.docNumber || '';
  const sivec = context?.sivecCode || '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const qrValidationUrl = context?.qrUrl || (docNum && origin ? `${origin}/verify/${docNum}` : '');
  const teacher = context?.teacherName || '';

  const finalGrade =
    context?.verifiedFinalGrade !== undefined && context?.verifiedFinalGrade !== null && String(context.verifiedFinalGrade).trim() !== ''
      ? String(context.verifiedFinalGrade)
      : '';

  const courseDuration =
    context?.customDuration ||
    course?.duration ||
    (course?.workloadHours ? `${course.workloadHours} Horas` : '');

  const formattedValue =
    context?.customValue !== undefined && context?.customValue !== null && String(context.customValue).trim() !== ''
      ? (String(context.customValue).includes('MT') ? String(context.customValue) : `${context.customValue} MT`)
      : '';

  return {
    '{{nome_aluno}}': student ? (student.fullName || '') : '',
    '{{numero_aluno}}': studentNumber,
    '{{codigo_aluno}}': studentNumber,
    '{{bi}}': student ? (student.documentNumber || '') : '',
    '{{curso}}': course?.name || student?.courseName || '',
    '{{turma}}': classGroup?.name || student?.classGroupName || '',
    '{{instituicao}}': institution ? (instIdentity.officialName || '') : '',
    '{{nuit}}': institution ? (instIdentity.nuit || '') : '',
    '{{filial}}': filialName,
    '{{data_inicio}}': (course as any)?.startDate || '',
    '{{data_fim}}': (course as any)?.endDate || '',
    '{{nota_final}}': finalGrade,
    '{{media_final}}': finalGrade,
    '{{carga_horaria}}': courseDuration,
    '{{duracao}}': courseDuration,
    '{{numero_certificado}}': docNum,
    '{{numero_documento}}': docNum,
    '{{codigo_sivec}}': sivec,
    '{{qr_code}}': qrValidationUrl,
    '{{nome_diretor}}': directorName,
    '{{diretor}}': directorName,
    '{{nome_formador}}': teacher,
    '{{telefone}}': student ? (student.phone || '') : (instIdentity.phone || ''),
    '{{email}}': student ? (student.email || '') : (instIdentity.email || ''),
    '{{ano_letivo}}': String(now.getFullYear()),
    '{{alvara}}': instIdentity.licenseNumber || '',
    '{{provincia}}': instIdentity.province || instIdentity.city || '',
    '{{data}}': context?.customDate || dataCurta,
    '{{data_extenso}}': dataExtenso,
    '{{valor}}': formattedValue
  };
}

export function replaceDynamicVariables(
  text: string,
  context?: DocumentVariableContext
): string {
  if (!text) return '';

  const normalized = normalizeLegacyVariables(text);
  const replacements = buildVariableMap(context);

  let result = normalized;
  Object.entries(replacements).forEach(([key, val]) => {
    if (val !== '') {
      result = result.split(key).join(val);
    } else if (context?.stripMissingTokens) {
      result = result.split(key).join('');
    }
  });

  return result;
}
