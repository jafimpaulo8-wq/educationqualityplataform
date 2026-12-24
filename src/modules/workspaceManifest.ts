import { AppRoute, Institution, InstitutionFeatureModules } from '../types';
import { CanonicalRole, Permission, ROLE_DEFINITIONS } from '../types/rbac';

export interface WorkspaceRouteRule {
  route: AppRoute;
  /** Optional feature flag in institution.enabledModules. If omitted, considered core/always eligible. */
  moduleFlag?: keyof InstitutionFeatureModules;
  /** If provided, the user's canonical role must hold at least one of these permissions. */
  anyPermission?: Permission[];
  /** Explicit roles allowed (overrides permission check only for SUPER_ADMIN when bypassSuperAdmin is true). */
  allowedRoles?: CanonicalRole[];
  workspaceGroup:
    | 'core'
    | 'secretaria'
    | 'academico'
    | 'documentos'
    | 'financeiro'
    | 'portaria'
    | 'relatorios'
    | 'administracao'
    | 'portal';
}

export const WORKSPACE_MANIFEST: WorkspaceRouteRule[] = [
  // Document Studio & Certificados
  {
    route: 'studio',
    moduleFlag: 'certificados',
    anyPermission: ['certificados.view', 'studio.view'],
    workspaceGroup: 'documentos'
  },
  {
    route: 'studio_editor',
    moduleFlag: 'certificados',
    anyPermission: ['studio.view', 'studio.template_create', 'studio.template_edit'],
    workspaceGroup: 'documentos'
  },
  {
    route: 'sivec_studio',
    moduleFlag: 'certificados',
    anyPermission: ['certificados.view', 'studio.view'],
    workspaceGroup: 'documentos'
  },
  // Contratos
  {
    route: 'contratos',
    anyPermission: ['contratos.view', 'contratos.create', 'contratos.template_manage'],
    workspaceGroup: 'documentos'
  },
  {
    route: 'contratos_editor',
    anyPermission: ['contratos.template_manage', 'contratos.edit'],
    workspaceGroup: 'documentos'
  },
  // Financeiro
  {
    route: 'pagamentos',
    moduleFlag: 'financeiro',
    anyPermission: ['pagamentos.view'],
    workspaceGroup: 'financeiro'
  },
  {
    route: 'caixa_escolar',
    moduleFlag: 'financeiro',
    anyPermission: ['caixa.view'],
    workspaceGroup: 'financeiro'
  },
  {
    route: 'financial_manager',
    moduleFlag: 'financeiro',
    anyPermission: ['pagamentos.view'],
    workspaceGroup: 'financeiro'
  },
  {
    route: 'financeiro_modulo29',
    moduleFlag: 'financeiro',
    anyPermission: ['pagamentos.view'],
    workspaceGroup: 'financeiro'
  },
  {
    route: 'relatorios_financeiros',
    moduleFlag: 'financeiro',
    anyPermission: ['relatorios_administrativos.view', 'pagamentos.view'],
    workspaceGroup: 'relatorios'
  },
  // Pedagógico & Académico
  {
    route: 'avaliacoes',
    moduleFlag: 'pedagogico',
    anyPermission: ['notas.view', 'notas.create'],
    workspaceGroup: 'academico'
  },
  {
    route: 'pautas',
    moduleFlag: 'pedagogico',
    anyPermission: ['pautas.view'],
    workspaceGroup: 'academico'
  },
  // Portaria
  {
    route: 'portaria_acesso',
    moduleFlag: 'portaria',
    anyPermission: ['portaria.view'],
    workspaceGroup: 'portaria'
  },
  {
    route: 'controlo_entrada',
    moduleFlag: 'portaria',
    anyPermission: ['portaria.view', 'portaria.log_entry'],
    workspaceGroup: 'portaria'
  },
  // Comunicados
  {
    route: 'comunicados',
    moduleFlag: 'comunicados',
    anyPermission: ['comunicados.view'],
    workspaceGroup: 'core'
  },
  // Relatórios
  {
    route: 'relatorios_academicos',
    moduleFlag: 'relatorios_academicos',
    anyPermission: ['relatorios_academicos.view'],
    workspaceGroup: 'relatorios'
  },
  {
    route: 'relatorios_administrativos',
    moduleFlag: 'relatorios_administrativos',
    anyPermission: ['relatorios_administrativos.view'],
    workspaceGroup: 'relatorios'
  },
  // Portais
  {
    route: 'portal_aluno',
    moduleFlag: 'portal_aluno',
    workspaceGroup: 'portal'
  },
  {
    route: 'portal_professor',
    moduleFlag: 'portal_professor',
    workspaceGroup: 'portal'
  },
  // Auditoria
  {
    route: 'rbac_matrix',
    moduleFlag: 'auditoria',
    anyPermission: ['auditoria.view'],
    workspaceGroup: 'administracao'
  }
];

const RULE_BY_ROUTE = new Map<AppRoute, WorkspaceRouteRule>(
  WORKSPACE_MANIFEST.map(rule => [rule.route, rule])
);

/**
 * Pure dynamic workspace resolver used by Sidebar (and reusable by route guards).
 * Respects institution.enabledModules (compatibility-safe when flag is undefined)
 * and canonical RBAC permissions.
 */
export function canAccessWorkspaceRoute(
  route: AppRoute,
  institution: Institution | null | undefined,
  role: CanonicalRole
): boolean {
  if (role === 'SUPER_ADMIN') return true;

  const rule = RULE_BY_ROUTE.get(route);
  if (!rule) return true;

  // Check institution module flag ONLY when explicitly set to false (safe backward compatibility)
  if (rule.moduleFlag && institution?.enabledModules) {
    const flagValue = institution.enabledModules[rule.moduleFlag];
    if (flagValue === false) {
      return false;
    }
  }

  // Check granular role permissions
  if (rule.anyPermission && rule.anyPermission.length > 0) {
    const roleDef = ROLE_DEFINITIONS[role];
    const rolePerms = new Set(roleDef?.permissions || []);
    if (!rule.anyPermission.some(p => rolePerms.has(p))) {
      return false;
    }
  }

  if (rule.allowedRoles && !rule.allowedRoles.includes(role)) {
    return false;
  }

  return true;
}

export function resolveAvailableWorkspaces<T extends { route: AppRoute }>(
  items: T[],
  institution: Institution | null | undefined,
  role: CanonicalRole
): T[] {
  return items.filter(item => canAccessWorkspaceRoute(item.route, institution, role));
}
