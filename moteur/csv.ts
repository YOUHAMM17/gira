import { normer, type Categorie, type Priorite, type TypeTicket } from './types.ts';

export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\ufeff/, ''), tete = t.slice(0, t.search(/[\r\n]|$/));
  const sep = [',', ';', '\t'].sort((a, b) => tete.split(b).length - tete.split(a).length)[0]!;
  const lignes: string[][] = [[]];
  let c = '', dans = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i]!;
    if (dans) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else dans = false; } else c += x; continue; }
    if (x === '"' && !c) dans = true;
    else if (x === sep) { lignes.at(-1)!.push(c); c = ''; }
    else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; lignes.at(-1)!.push(c); c = ''; lignes.push([]); }
    else c += x;
  }
  lignes.at(-1)!.push(c);
  return lignes.filter((l) => l.some((v) => v.trim()));
}

/** Une cellule qui commence par = + - @ serait exécutée par un tableur : on la neutralise. */
export const ecrireCsv = (l: unknown[][]) => '\ufeff' + l.map((r) => r.map((v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }).join(',')).join('\r\n');

export interface LigneImport { titre: string; type: TypeTicket; desc: string; prio: Priorite; statut: string; cat: Categorie | null; etiquettes: string[]; points: number | null; assigne: string; ancien: string }

const TETES: Record<string, string[]> = {
  ancien: ['issue key', 'key', 'cle', 'cle de ticket', 'cle du ticket'], titre: ['summary', 'resume', 'titre', 'title'], type: ['issue type', 'type de ticket', 'type', 'work type'], desc: ['description'],
  prio: ['priority', 'priorite'], statut: ['status', 'etat', 'statut'], cat: ['status category', "categorie d'etat", 'categorie de statut'], etiquettes: ['labels', 'etiquettes', 'label'],
  points: ['story points', 'custom field (story points)', 'story point estimate', 'custom field (story point estimate)', 'points'], assigne: ['assignee', 'personne assignee', 'assigne', 'responsable'],
};
export function typeDepuis(v: string): TypeTicket {
  const s = normer(v);
  return /epi/.test(s) ? 'epic' : /sub|sous/.test(s) ? 'task' : /bug|bogue|defaut|anomalie/.test(s) ? 'bug' : /story|recit/.test(s) ? 'story' : 'task';
}
export function prioDepuis(v: string): Priorite {
  const s = normer(v);
  return /highest|blocker|critical|tres haute|la plus haute|bloquant|critique/.test(s) ? 5 : /lowest|tres basse|la plus basse|trivial/.test(s) ? 1 : /high|haute|elevee|major|majeur/.test(s) ? 4 : /low|basse|faible|minor|mineur/.test(s) ? 2 : 3;
}
/** Export CSV de Jira vers des lignes prêtes à importer. Les colonnes répétées (étiquettes) sont réunies. */
export function preparerImport(texte: string): { lignes: LigneImport[]; colonnes: string[] } {
  const [tete, ...reste] = lireCsv(texte);
  if (!tete) return { lignes: [], colonnes: [] };
  const noms = tete.map((n) => normer(n.trim())), ou = (k: string) => { for (const n of TETES[k]!) { const l = noms.flatMap((x, i) => (x === n ? [i] : [])); if (l.length) return l; } return []; };
  const idx = Object.fromEntries(Object.keys(TETES).map((k) => [k, ou(k)])), val = (r: string[], k: string) => idx[k]!.map((i) => (r[i] ?? '').trim()).filter(Boolean);
  if (!idx.titre!.length) return { lignes: [], colonnes: tete };
  return {
    colonnes: tete,
    lignes: reste.flatMap((r) => {
      const titre = val(r, 'titre')[0];
      if (!titre) return [];
      const c = normer(val(r, 'cat')[0] ?? ''), pts = parseFloat((val(r, 'points')[0] ?? '').replace(',', '.'));
      return [{ titre: titre.slice(0, 255), type: typeDepuis(val(r, 'type')[0] ?? ''), desc: (val(r, 'desc')[0] ?? '').slice(0, 30000), prio: prioDepuis(val(r, 'prio')[0] ?? ''), statut: val(r, 'statut')[0] ?? '',
        cat: /done|termine/.test(c) ? 'done' as const : /progress|cours/.test(c) ? 'doing' as const : /to do|a faire/.test(c) ? 'todo' as const : null,
        etiquettes: val(r, 'etiquettes').flatMap((x) => x.split(/[\s,]+/)).filter(Boolean).slice(0, 20), points: Number.isFinite(pts) && pts >= 0 && pts <= 999 ? pts : null, assigne: val(r, 'assigne')[0] ?? '', ancien: val(r, 'ancien')[0] ?? '' }];
    }),
  };
}
