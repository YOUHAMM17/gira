import { describe, expect, it } from 'vitest';
import { exemple } from '../../moteur/exemple.ts';
import { ErreurJql, compiler, suggerer, type ContexteJql } from '../../moteur/jql.ts';
import { estFini, jourDe, type Membre } from '../../moteur/types.ts';

const maintenant = new Date(2026, 11, 10, 12).getTime(), { entites: e } = exemple(maintenant, 'moi'), carte = <T extends { id: string }>(l: T[]) => new Map(l.map((x) => [x.id, x]));
const moi: Membre = { id: 'moi', nom: 'Moi', courriel: 'moi@exemple.test', role: 'admin', couleur: '', actif: true };
const c: ContexteJql = { moi: 'moi', maintenant, projets: carte(e.projet!), membres: carte([moi, ...e.membre!]), sprints: carte(e.sprint!), versions: carte(e.version!), tickets: carte(e.ticket!) };
const tous = e.ticket!, q = (s: string) => { const r = compiler(s, c); return tous.filter(r.test).sort(r.trier); };
const memes = (s: string, f: (t: (typeof tous)[number]) => boolean) => { const l = q(s).map((t) => t.id).sort(); expect(l).toEqual(tous.filter(f).map((t) => t.id).sort()); expect(l.length, s).toBeGreaterThan(0); };

describe('JQL', () => {
  it('donne les mêmes résultats qu’un filtre écrit à la main', () => {
    const p = (t: (typeof tous)[number]) => c.projets.get(t.projet)!;
    memes('', () => true); memes('project = BOUT', (t) => t.projet === 'BOUT'); memes('type = Bug', (t) => t.type === 'bug'); memes('type in (Bogue, Épopée)', (t) => ['bug', 'epic'].includes(t.type));
    memes('assignee = currentUser() AND statusCategory != Done', (t) => t.assigne === 'moi' && !estFini(p(t), t)); memes('assignee is EMPTY', (t) => !t.assigne); memes('assignee != "Karim Benali"', (t) => !!t.assigne && t.assigne !== 'karim');
    memes('priority >= High', (t) => t.prio >= 4); memes('priorité < moyenne', (t) => t.prio < 3); memes('sprint in openSprints()', (t) => t.sprint === 's3'); memes('labels = playwright', (t) => t.etiquettes.includes('playwright'));
    memes('created >= -7d', (t) => t.cree >= maintenant - 7 * 864e5); memes('due <= 7d and due >= startOfDay()', (t) => !!t.echeance && t.echeance >= '2026-12-10' && t.echeance <= '2026-12-17'); memes('text ~ "code promo"', (t) => /code promo/i.test(t.titre + t.desc));
    memes('summary ~ epargne or summary ~ ecran', (t) => /écran/.test(t.titre)); memes('NOT (type = Bug OR type = Epic) AND project = MOB', (t) => t.projet === 'MOB' && !['bug', 'epic'].includes(t.type)); memes('parent = BOUT-1', (t) => t.parent === 'BOUT-1'); memes(`resolved >= ${jourDe(maintenant - 9 * 864e5)}`, (t) => !!t.resolu && jourDe(t.resolu) >= jourDe(maintenant - 9 * 864e5));
  });
  it('donne la priorité à AND sur OR', () => { memes('type = Epic OR type = Bug AND project = MOB', (t) => t.type === 'epic' || (t.type === 'bug' && t.projet === 'MOB')); });
  it('trie, valeurs vides à la fin', () => { const l = q('ORDER BY points DESC, key ASC').map((t) => t.points), v = l.indexOf(null); expect(l.slice(0, v)).toEqual([...l.slice(0, v)].sort((a, b) => b! - a!)); expect(l.slice(v).every((x) => x === null)).toBe(true); });
  it.each([['statut =', /valeur/], ['couleur = bleu', /couleur/], ['type = Licorne', /Licorne/], ['type = Bug priority = High', /AND ou OR/], ['(type = Bug', /\)/], ['summary = x', /~/], ['due > demain', /date/], ['text ~ "abc', /guillemet/], ['assignee = Zoé', /Zoé/], ['type > Bug', /ne s’applique pas/], ['type Bug', /opérateur/]])('explique l’erreur de « %s »', (s, m) => { expect(() => compiler(s, c)).toThrow(ErreurJql); expect(() => compiler(s, c)).toThrow(m); });
  it('propose un champ, un opérateur, puis une valeur', () => {
    const s = (t: string) => suggerer(t, t.length, c).choix;
    expect(s('assi')).toEqual(['assignee']); expect(s('assignee ')).toContain('='); expect(s('assignee = ')).toContain('"Amélie Roy"'); expect(s('status = "en t')).toEqual(['"En test"']); expect(s('type = Bogue ')).toContain('AND'); expect(s('type IN (Bogue, ')).toContain('Tâche'); expect(s('type = Bug ORDER BY prio')).toEqual(['priority']);
  });
});
