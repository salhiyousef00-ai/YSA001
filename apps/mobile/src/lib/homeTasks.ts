import type { Milestone, Mission, UserRole } from '@wasla/shared';

export type HomeTaskKind = 'validate' | 'fund' | 'report' | 'dispute';
export interface HomeTask { kind: HomeTaskKind; mission: Mission; milestone: Milestone }

/**
 * Actions qui attendent l'utilisateur sur ses missions actives, par ordre d'urgence :
 * client → rapports à valider, puis prochaine étape à financer ; prestataire → rapports à envoyer.
 * Les litiges ouverts sont signalés aux deux parties.
 */
export function homeTasks(role: UserRole, missions: Mission[], milestones: Milestone[]): HomeTask[] {
  const out: HomeTask[] = [];
  for (const mission of missions) {
    if (mission.status !== 'in_progress' && mission.status !== 'disputed') continue;
    const ms = milestones.filter((m) => m.mission_id === mission.id).sort((a, b) => a.position - b.position);
    for (const m of ms) {
      if (m.status === 'disputed') out.push({ kind: 'dispute', mission, milestone: m });
      else if (role === 'client' && m.status === 'submitted') out.push({ kind: 'validate', mission, milestone: m });
      else if (role === 'provider' && m.status === 'funded') out.push({ kind: 'report', mission, milestone: m });
    }
    if (role === 'client' && mission.status === 'in_progress') {
      const next = ms.find((m) => m.status === 'pending');
      // on propose de financer l'étape suivante seulement s'il n'y a plus rien en séquestre non soumis
      if (next && !ms.some((m) => m.status === 'funded')) out.push({ kind: 'fund', mission, milestone: next });
    }
  }
  const rank: Record<HomeTaskKind, number> = { dispute: 0, validate: 1, report: 1, fund: 2 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

/** Progression d'une mission : étapes soldées (payées ou remboursées) sur le total. */
export function missionProgress(missionId: string, milestones: Milestone[]): { done: number; total: number } {
  const ms = milestones.filter((m) => m.mission_id === missionId);
  return { done: ms.filter((m) => m.status === 'released' || m.status === 'refunded').length, total: ms.length };
}
