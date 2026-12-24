import { ContractTemplate, GeneratedContract } from '../../types';
import { CONTRACT_TEMPLATES } from '../../data/mockData';

const CONTRACT_TEMPLATES_STORAGE_PREFIX = 'sigar_contract_templates_';
const GENERATED_CONTRACTS_STORAGE_PREFIX = 'sigar_generated_contracts_';

/**
 * Loads contract templates strictly scoped to a single institution.
 * Built-in base templates are surfaced with institutionId = null so editing
 * always forks an isolated copy instead of mutating shared defaults.
 */
export function loadContractTemplatesForInstitution(institutionId: string | null | undefined): ContractTemplate[] {
  const systemDefaults: ContractTemplate[] = CONTRACT_TEMPLATES.map(t => ({
    ...t,
    institutionId: '',
    isDefault: true
  }));

  if (!institutionId) return [];

  try {
    const raw = localStorage.getItem(`${CONTRACT_TEMPLATES_STORAGE_PREFIX}${institutionId}`);
    if (!raw) return systemDefaults;
    const saved = JSON.parse(raw) as ContractTemplate[];
    const scoped = Array.isArray(saved)
      ? saved.filter(t => t.institutionId === institutionId)
      : [];
    const customIds = new Set(scoped.map(s => s.id));
    return [...scoped, ...systemDefaults.filter(d => !customIds.has(d.id))];
  } catch {
    return systemDefaults;
  }
}

export function saveContractTemplatesForInstitution(
  institutionId: string,
  templates: ContractTemplate[]
): void {
  if (!institutionId) return;
  const scopedOnly = templates.filter(t => t.institutionId === institutionId);
  try {
    localStorage.setItem(
      `${CONTRACT_TEMPLATES_STORAGE_PREFIX}${institutionId}`,
      JSON.stringify(scopedOnly)
    );
  } catch (err) {
    console.warn('Não foi possível persistir modelos de contrato localmente:', err);
  }
}

/**
 * Loads generated contracts strictly scoped to the given institutionId.
 * Zero demo/mock records are seeded automatically.
 */
export function loadGeneratedContractsForInstitution(institutionId: string | null | undefined): GeneratedContract[] {
  if (!institutionId) return [];
  try {
    const raw = localStorage.getItem(`${GENERATED_CONTRACTS_STORAGE_PREFIX}${institutionId}`);
    if (!raw) return [];
    const saved = JSON.parse(raw) as GeneratedContract[];
    return Array.isArray(saved) ? saved.filter(c => c.institutionId === institutionId) : [];
  } catch {
    return [];
  }
}

export function saveGeneratedContractsForInstitution(
  institutionId: string,
  contracts: GeneratedContract[]
): void {
  if (!institutionId) return;
  const scopedOnly = contracts.filter(c => c.institutionId === institutionId);
  try {
    localStorage.setItem(
      `${GENERATED_CONTRACTS_STORAGE_PREFIX}${institutionId}`,
      JSON.stringify(scopedOnly)
    );
  } catch (err) {
    console.warn('Não foi possível persistir contratos localmente:', err);
  }
}

export const REQUIRED_CONTRACT_VARIABLES = [
  '{{nome_aluno}}',
  '{{curso}}',
  '{{turma}}',
  '{{valor}}',
  '{{data}}',
  '{{duracao}}',
  '{{instituicao}}',
  '{{diretor}}'
] as const;

export function findMissingContractVariables(values: Record<string, string | number | undefined>): string[] {
  const keys = ['nome_aluno', 'curso', 'turma', 'valor', 'data', 'duracao', 'instituicao', 'diretor'];
  return keys.filter(k => {
    const v = values[k];
    return v === undefined || v === null || String(v).trim() === '';
  });
}
