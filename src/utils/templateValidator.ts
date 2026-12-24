import { StudioTemplate } from '../types/studio';
import {
  DocumentVariableContext,
  buildVariableMap,
  extractTemplateVariables
} from './documentVariables';

export interface TemplateValidationResult {
  canIssueOfficially: boolean;
  usedVariables: string[];
  missingVariables: string[];
  warnings: string[];
}

const VARIABLE_LABELS: Record<string, string> = {
  '{{nome_aluno}}': 'Nome completo do formando',
  '{{numero_aluno}}': 'Número / código do aluno',
  '{{bi}}': 'Bilhete de identidade / documento',
  '{{curso}}': 'Nome do curso',
  '{{turma}}': 'Turma',
  '{{carga_horaria}}': 'Carga horária',
  '{{duracao}}': 'Duração',
  '{{data_inicio}}': 'Data de início',
  '{{data_fim}}': 'Data de conclusão',
  '{{nota_final}}': 'Nota / média final homologada',
  '{{instituicao}}': 'Nome oficial da instituição',
  '{{nuit}}': 'NUIT institucional',
  '{{diretor}}': 'Nome do diretor geral',
  '{{nome_diretor}}': 'Nome do diretor geral',
  '{{valor}}': 'Valor financeiro / propina',
  '{{data}}': 'Data de emissão',
  '{{numero_certificado}}': 'Número oficial do certificado',
  '{{codigo_sivec}}': 'Código de validação SIVEC'
};

/**
 * Validates that every dynamic variable referenced inside a Studio template
 * resolves to a real, non-empty value before official issuance.
 */
export function validateStudioTemplateForIssuance(
  template: StudioTemplate,
  context: DocumentVariableContext
): TemplateValidationResult {
  const warnings: string[] = [];

  if (!context.institution || !context.institution.id) {
    warnings.push('Nenhuma instituição activa validada para emissão.');
  }
  if (!context.student || !context.student.id) {
    warnings.push('Nenhum formando selecionado.');
  } else if (
    context.institution?.id &&
    context.student.institutionId &&
    context.student.institutionId !== context.institution.id
  ) {
    warnings.push('Isolamento violado: o formando pertence a outra instituição.');
  }

  const allElements = [
    ...(template.frenteElements || []),
    ...(template.hasBackSide ? template.versoElements || [] : [])
  ].filter(el => !el.hidden);

  const collectedVars = new Set<string>();
  allElements.forEach(el => {
    if (el.variableKey) {
      extractTemplateVariables(el.variableKey).forEach(v => collectedVars.add(v));
    }
    if (el.content) {
      extractTemplateVariables(el.content).forEach(v => collectedVars.add(v));
    }
  });

  const usedVariables = Array.from(collectedVars);
  const valueMap = buildVariableMap(context);

  const missingVariables = usedVariables.filter(key => {
    const val = valueMap[key];
    return val === undefined || String(val).trim() === '';
  });

  // Academic integrity rule: certificates and diplomas require verified final grade when referencing grade fields
  if (
    template.category === 'certificado' &&
    usedVariables.some(v => v === '{{nota_final}}' || v === '{{media_final}}') &&
    !context.verifiedFinalGrade
  ) {
    warnings.push('Nota final não homologada em pauta oficial. Emissão oficial bloqueada.');
  }

  missingVariables.forEach(key => {
    warnings.push(`Campo em falta: ${VARIABLE_LABELS[key] || key} (${key})`);
  });

  return {
    canIssueOfficially:
      Boolean(context.institution?.id) &&
      Boolean(context.student?.id) &&
      (!context.student?.institutionId || context.student.institutionId === context.institution?.id) &&
      missingVariables.length === 0 &&
      !(
        template.category === 'certificado' &&
        usedVariables.some(v => v === '{{nota_final}}' || v === '{{media_final}}') &&
        !context.verifiedFinalGrade
      ),
    usedVariables,
    missingVariables,
    warnings
  };
}
