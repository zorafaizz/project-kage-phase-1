export type KageRole = 'owner' | 'operator' | 'admin' | 'user';

const ROLE_WEIGHT: Record<KageRole, number> = {
  user: 1,
  admin: 2,
  operator: 3,
  owner: 4
};

export interface AccessDecision {
  allowed: boolean;
  resolvedRole?: KageRole;
  reason?: string;
}

/**
 * Explicit fail-closed RBAC resolver mapping exact allowlisted JIDs to roles.
 */
export class RolePermissionService {
  private readonly roleMap = new Map<string, KageRole>();

  constructor(initialAssignments: Record<string, KageRole> = {}) {
    for (const [jid, role] of Object.entries(initialAssignments)) {
      this.roleMap.set(jid, role);
    }
  }

  public assignRole(jid: string, role: KageRole): void {
    this.roleMap.set(jid, role);
  }

  public getRole(jid: string | undefined): KageRole | undefined {
    if (!jid) return undefined;
    return this.roleMap.get(jid);
  }

  public authorize(senderJid: string | undefined, requiredRole: KageRole): AccessDecision {
    if (!senderJid) {
      return { allowed: false, reason: 'missing-sender-identity' };
    }
    const assigned = this.roleMap.get(senderJid);
    if (!assigned) {
      return { allowed: false, reason: 'unrecognized-sender-fail-closed' };
    }
    if (ROLE_WEIGHT[assigned] < ROLE_WEIGHT[requiredRole]) {
      return { allowed: false, resolvedRole: assigned, reason: `insufficient-role:${assigned}<${requiredRole}` };
    }
    return { allowed: true, resolvedRole: assigned };
  }
}
