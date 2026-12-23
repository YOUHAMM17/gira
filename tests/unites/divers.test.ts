import { describe, expect, it } from 'vitest';
import { ecrireCsv, lireCsv, preparerImport } from '../../moteur/csv.ts';
import { exemple } from '../../moteur/exemple.ts';
import { flux } from '../../moteur/rapports.ts';
import { rendreTexte } from '../../moteur/texte.ts';
import { estFini } from '../../moteur/types.ts';

describe('texte', () => {
  it.each(['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[x](javascript:alert(1))', '`<b>`', '```\n<i>\n```', '![x](https://mal.test/a.png)', '[a](https://b.test/"onmouseover="x)', '@[<b>](id)', '# <u>t</u>', 'https://a.test/"><svg onload=x>', '\u00000\u0000'])('neutralise %j', (s) => {
    const h = rendreTexte(s); expect(h).not.toMatch(/<(?!\/?(?:p|br|h\d|a|code|pre|span|em|strong|s|li|ul|ol|blockquote)\b)/); for (const b of h.match(/<[^>]*>/g) ?? []) expect(b).not.toMatch(/\son\w+=|javascript:/i);
  });
  it('met en forme titres, listes, liens et clés', () => {
    expect(rendreTexte('## Titre\n- [x] fait\n- [ ] reste\n\nVoir GI-1, GI-9 et https://a.test/x?y=1&z=2.', { ticket: (k) => k === 'GI-1' })).toBe('<h4>Titre</h4><ul><li class="coche"><input type="checkbox" disabled checked> fait</li><li class="coche"><input type="checkbox" disabled> reste</li></ul><p>Voir <a href="/ticket/GI-1" data-ticket="GI-1">GI-1</a>, GI-9 et <a href="https://a.test/x?y=1&amp;z=2" target="_blank" rel="noopener noreferrer">https://a.test/x?y=1&amp;z=2</a>.</p>');
    expect(rendreTexte('**gras** et *penché*')).toBe('<p><strong>gras</strong> et <em>penché</em></p>');
  });
});
describe('CSV', () => {
  it('relit ce qu’il écrit et neutralise les formules', () => { const l = [['a"b', 'c,d', 'e\nf'], ['=1+1', '', 'é']]; expect(lireCsv(ecrireCsv(l))).toEqual([l[0], ["'=1+1", '', 'é']]); });
  it('comprend un export Jira en anglais et en français', () => {
    expect(preparerImport('Issue key,Summary,Issue Type,Status,Status Category,Priority,Labels,Labels,Custom field (Story Points),Assignee\nAB-1,"Bouton, cassé",Bug,QA,In Progress,Highest,web,ios,3.0,Max').lignes).toEqual([{ titre: 'Bouton, cassé', type: 'bug', desc: '', prio: 5, statut: 'QA', cat: 'doing', etiquettes: ['web', 'ios'], points: 3, assigne: 'Max', ancien: 'AB-1' }]);
    expect(preparerImport('Clé;Résumé;Type de ticket;Priorité\nAB-2;Écran;Récit;Basse').lignes[0]).toMatchObject({ titre: 'Écran', type: 'story', prio: 2 }); expect(preparerImport('a,b\n1,2').lignes).toEqual([]);
  });
});
describe('données de démonstration', () => {
  const { entites: e, traces } = exemple(new Date(2026, 11, 10, 12).getTime(), 'moi');
  it('sont cohérentes', () => {
    const ids = new Set(e.ticket!.map((t) => t.id)), gens = new Set(['moi', ...e.membre!.map((m) => m.id)]);
    for (const t of e.ticket!) { const p = e.projet!.find((x) => x.id === t.projet)!; expect(!!t.resolu, t.id).toBe(estFini(p, t)); if (t.parent) expect(ids.has(t.parent)).toBe(true); if (t.assigne) expect(gens.has(t.assigne)).toBe(true); for (const l of t.liens) expect(ids.has(l.id)).toBe(true); if (t.sprint) expect(e.sprint!.some((s) => s.id === t.sprint)).toBe(true); }
    for (const n of e.notif!) expect(ids.has(n.ticket)).toBe(true); for (const s of e.sprint!) if (s.etat === 'clos') { expect(s.rapport!.fait).toBeGreaterThan(5); expect(s.rapport!.jours).toHaveLength(15); }
  });
  it('le flux cumulatif finit sur l’état réel et ne perd aucun ticket', () => {
    const p = e.projet![0]!, l = e.ticket!.filter((t) => t.projet === p.id && !['epic', 'sub'].includes(t.type)), f = flux(p, e.ticket!, traces, '2026-12-10', 30);
    for (const c of p.colonnes) expect(f.at(-1)!.parColonne[c.id]).toBe(l.filter((t) => t.statut === c.id).length); const t = f.map((x) => Object.values(x.parColonne).reduce((a, b) => a + b)); expect(t).toEqual([...t].sort((a, b) => a - b)); expect(t.at(-1)).toBe(l.length);
  });
});
