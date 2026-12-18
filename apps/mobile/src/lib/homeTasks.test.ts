import { describe, expect, it } from '@jest/globals';
import type { Milestone, Mission } from '@wasla/shared';
import { homeTasks, missionProgress } from './homeTasks';

const mission = (id: string, status: Mission['status'] = 'in_progress') => ({ id, status, title: id } as Mission);
const ms = (mission_id: string, position: number, status: Milestone['status']) =>
  ({ id: `${mission_id}-${position}`, mission_id, position, status, amount_cents: 1000, title: 'x' } as Milestone);

describe('homeTasks', () => {
  const missions = [mission('a'), mission('b')];
  const milestones = [ms('a', 1, 'released'), ms('a', 2, 'submitted'), ms('a', 3, 'pending'), ms('b', 1, 'funded'), ms('b', 2, 'pending')];

  it('client : rapport à valider avant étape à financer', () => {
    const kinds = homeTasks('client', missions, milestones).map((t) => `${t.kind}:${t.milestone.id}`);
    expect(kinds).toEqual(['validate:a-2', 'fund:a-3']);
  });
  it("client : pas de dépôt proposé tant qu'une étape financée attend son rapport", () => {
    expect(homeTasks('client', [mission('b')], milestones)).toEqual([]);
  });
  it('prestataire : rapports à envoyer sur les étapes financées', () => {
    expect(homeTasks('provider', missions, milestones).map((t) => t.milestone.id)).toEqual(['b-1']);
  });
  it('litige en premier, missions terminées ignorées', () => {
    const t = homeTasks('client', [mission('c', 'disputed'), mission('d', 'completed')],
      [ms('c', 1, 'disputed'), ms('d', 1, 'submitted')]);
    expect(t.map((x) => x.kind)).toEqual(['dispute']);
  });
  it('pas de dépôt proposé sur une mission en litige', () => {
    const t = homeTasks('client', [mission('e', 'disputed')], [ms('e', 1, 'disputed'), ms('e', 2, 'pending')]);
    expect(t.map((x) => x.kind)).toEqual(['dispute']);
  });
  it('progression', () => {
    expect(missionProgress('a', milestones)).toEqual({ done: 1, total: 3 });
  });
});
