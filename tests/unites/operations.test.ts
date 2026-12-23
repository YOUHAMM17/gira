import { describe, expect, it } from 'vitest';
import type { Regle, Sprint } from '../../moteur/types.ts';
import { monde } from './aide.ts';

describe('tickets', () => {
  it('numérote sans jamais réutiliser une clé', () => {
    const w = monde();
    expect([w.ticket({}).id, w.ticket({}).id]).toEqual(['GI-1', 'GI-2']);
    w.faire('ticket.supprimer', { id: 'GI-2' });
    expect(w.ticket({}).id).toBe('GI-3');
  });
  it('date la fin en entrant dans une colonne terminée, et l’efface en sortant', () => {
    const w = monde(); w.ticket({});
    w.faire('ticket.modifier', { id: 'GI-1', champs: { statut: w.statut('Terminé') } }); expect(w.lire('GI-1').resolu).toBe(w.maintenant);
    w.faire('ticket.modifier', { id: 'GI-1', champs: { statut: w.statut('En test') } }); expect(w.lire('GI-1').resolu).toBeNull();
    expect(w.traces.filter((t) => t.champ === 'statut').map((t) => [t.de, t.a])).toEqual([['À faire', 'Terminé'], ['Terminé', 'En test']]);
  });
  it.each([
    [{ titre: '  ' }, /titre/], [{ prio: 9 }, /Priorité/], [{ points: -1 }, /points/], [{ statut: 'zz' }, /statut/], [{ assigne: 'fantome' }, /active/], [{ sprint: 'zz' }, /sprint/],
    [{ debut: '2026-12-10', echeance: '2026-12-01' }, /échéance/], [{ echeance: 'demain' }, /date/], [{ type: 'sub' }, /parent/], [{ pirate: 1 }, /inconnu/],
  ])('refuse %j', (o, m) => { expect(() => monde().ticket(o)).toThrow(m); });
  it('respecte la hiérarchie épopée, ticket, sous-tâche', () => {
    const w = monde(), e = w.ticket({ type: 'epic' }).id, t = w.ticket({ type: 'story', parent: e }).id, s = w.ticket({ type: 'sub', parent: t }).id;
    expect(() => w.ticket({ type: 'sub', parent: e })).toThrow(/sous-tâche/); expect(() => w.ticket({ parent: t })).toThrow(/épopée/);
    expect(() => w.faire('ticket.modifier', { id: e, champs: { type: 'task' } })).toThrow(/enfants/);
    w.faire('ticket.supprimer', { id: e }); expect(w.lire(t).parent).toBeNull();
    w.faire('ticket.supprimer', { id: t }); expect(w.lire(s)).toBeUndefined();
  });
  it('range entre deux voisins, même sans place', () => {
    const w = monde(); for (let i = 0; i < 3; i++) w.ticket({});
    for (let i = 0; i < 80; i++) { const [a, b, c] = w.depot.liste('ticket').sort((x, y) => x.rang - y.rang); w.faire('ticket.deplacer', { id: c!.id, apres: a!.id, avant: b!.id }); const l = w.depot.liste('ticket').sort((x, y) => x.rang - y.rang); expect(l.map((t) => t.id)).toEqual([a!.id, c!.id, b!.id]); expect(new Set(l.map((t) => t.rang)).size).toBe(3); }
  });
  it('retire les liens vers un ticket supprimé et refuse les doublons', () => {
    const w = monde(); w.ticket({}); w.ticket({});
    w.faire('lien.ajouter', { id: 'GI-1', vers: 'gi-2', genre: 'bloque', inverse: true }); expect(w.lire('GI-2').liens).toEqual([{ genre: 'bloque', id: 'GI-1' }]);
    expect(() => w.faire('lien.ajouter', { id: 'GI-2', vers: 'GI-1', genre: 'bloque' })).toThrow(/existe déjà/); expect(() => w.faire('lien.ajouter', { id: 'GI-1', vers: 'GI-1', genre: 'lie' })).toThrow(/lui-même/);
    w.faire('ticket.supprimer', { id: 'GI-1' }); expect(w.lire('GI-2').liens).toEqual([]);
  });
});
describe('droits', () => {
  it('bloque les lecteurs et réserve l’administration', () => {
    const w = monde(); w.ticket({}, 'max');
    expect(() => w.ticket({}, 'lea')).toThrow(/lecture seule/); expect(() => w.faire('projet.creer', { cle: 'AB', nom: 'x' }, 'max')).toThrow(/administrateur/);
    expect(() => w.faire('constructor', {})).toThrow(/inconnue/); expect(() => w.faire('membre.modifier', { id: 'ada', role: 'membre' })).toThrow(/au moins un administrateur/);
    const c = w.faire<{ id: string }>('commentaire.creer', { ticket: 'GI-1', texte: 'Bonjour' }, 'max'); expect(() => w.faire('commentaire.modifier', { id: c.id, texte: 'x' })).toThrow(/Seule la personne/);
  });
});
describe('notifications', () => {
  it('prévient l’assigné et la personne mentionnée, jamais l’auteur', () => {
    const w = monde(); w.ticket({ assigne: 'max' }); w.faire('commentaire.creer', { ticket: 'GI-1', texte: 'Vois @[Léa](lea) et @[Ada](ada)' });
    expect(w.depot.liste('notif').map((n) => [n.pour, n.quoi])).toEqual([['max', 'assigne'], ['lea', 'mention'], ['max', 'commentaire']]);
  });
});
describe('règles automatiques', () => {
  const regle = (w: ReturnType<typeof monde>, o: Record<string, unknown>) => w.faire('regle.enregistrer', { projet: 'GI', nom: 'R', quand: 'statut', action: 'assigner', valeur: 'rapporteur', ...o });
  it('rend un bogue en test à son rapporteur', () => {
    const w = monde(); regle(w, { statut: w.statut('En test'), type: 'bug' }); w.ticket({ type: 'bug', assigne: 'max' }); w.ticket({ type: 'task', assigne: 'max' });
    for (const id of ['GI-1', 'GI-2']) w.faire('ticket.modifier', { id, champs: { statut: w.statut('En test') } });
    expect([w.lire('GI-1').assigne, w.lire('GI-2').assigne]).toEqual(['ada', 'max']); expect(w.depot.liste('regle')[0]!.executions).toBe(1);
  });
  it('ne boucle pas quand deux règles se répondent', () => {
    const w = monde(); regle(w, { statut: w.statut('En test'), action: 'statut', valeur: w.statut('En cours') }); regle(w, { statut: w.statut('En cours'), action: 'statut', valeur: w.statut('En test') });
    w.ticket({}); w.faire('ticket.modifier', { id: 'GI-1', champs: { statut: w.statut('En test') } }); expect(w.depot.liste('regle').map((r: Regle) => r.executions)).toEqual([1, 1]);
  });
});
describe('sprints', () => {
  it('termine un sprint, fige son rapport et reporte le reste', () => {
    const w = monde(), s = w.faire<Sprint>('sprint.creer', { projet: 'GI' }).id, s2 = w.faire<Sprint>('sprint.creer', { projet: 'GI' }).id;
    w.ticket({ sprint: s, points: 5 }); w.ticket({ sprint: s, points: 3 });
    w.faire('sprint.demarrer', { id: s, nom: 'S1', debut: '2026-12-08', fin: '2026-12-14' }); expect(() => w.faire('sprint.demarrer', { id: s2, nom: 'S2', debut: '2026-12-08', fin: '2026-12-14' })).toThrow(/sprint actif/);
    w.faire('ticket.modifier', { id: 'GI-1', champs: { statut: w.statut('Terminé') } }); w.faire('sprint.terminer', { id: s, vers: s2 });
    expect(w.depot.lire('sprint', s)).toMatchObject({ etat: 'clos', rapport: { unite: 'points', total: 8, fait: 5, duree: 7, jours: [8, 8, 8, 3] } }); expect([w.lire('GI-1').sprint, w.lire('GI-2').sprint]).toEqual([s, s2]);
    expect(() => w.faire('ticket.modifier', { id: 'GI-2', champs: { sprint: s } })).toThrow(/ouvert/);
  });
});
describe('projet', () => {
  it('déplace les tickets d’une colonne retirée et suit les catégories', () => {
    const w = monde(); w.ticket({ statut: w.statut('En revue') }); w.ticket({ statut: w.statut('En test') });
    const c = w.projet().colonnes.filter((x) => x.nom !== 'En revue').map((x) => (x.nom === 'En test' ? { ...x, cat: 'done' } : x)); w.faire('projet.modifier', { id: 'GI', colonnes: c });
    expect(w.lire('GI-1').statut).toBe(w.statut('En cours')); expect(w.lire('GI-2').resolu).not.toBeNull();
    expect(() => w.faire('projet.modifier', { id: 'GI', colonnes: c.filter((x) => x.cat !== 'done') })).toThrow(/Terminé/);
  });
  it('efface tout, seulement avec la clé écrite', () => {
    const w = monde(); w.ticket({ assigne: 'max' }); expect(() => w.faire('projet.supprimer', { id: 'GI' })).toThrow(/GI/); w.faire('projet.supprimer', { id: 'GI', confirmation: 'GI' });
    for (const g of ['ticket', 'projet', 'notif'] as const) expect(w.depot.liste(g)).toEqual([]);
  });
  it('importe des tickets et reconnaît statuts et personnes', () => {
    const w = monde(); w.faire('ticket.importer', { projet: 'GI', lignes: [{ titre: 'A', type: 'bug', desc: '', prio: 5, statut: 'en test', cat: 'doing', etiquettes: ['x'], points: 2, assigne: 'MAX', ancien: 'OLD-9' }, { titre: 'B', type: 'task', desc: '', prio: 3, statut: 'Released', cat: 'done', etiquettes: [], points: null, assigne: 'Inconnue', ancien: '' }] });
    expect(w.lire('GI-1')).toMatchObject({ statut: w.statut('En test'), assigne: 'max', prio: 5 }); expect(w.lire('GI-1').desc).toContain('OLD-9'); expect(w.lire('GI-2')).toMatchObject({ statut: w.statut('Terminé'), assigne: null });
  });
});
