import { CATEGORIES, PRIORITES, TYPES, colonneDe, dateDe, jourDe, normer, type Categorie, type Membre, type Priorite, type Projet, type Sprint, type Ticket, type TypeTicket, type Version } from './types.ts';

/** Recherche en JQL : les noms anglais de Jira et leurs équivalents français marchent tous les deux. */
export interface ContexteJql { moi: string; maintenant: number; projets: Map<string, Projet>; membres: Map<string, Membre>; sprints: Map<string, Sprint>; versions: Map<string, Version>; tickets: Map<string, Ticket> }
export class ErreurJql extends Error { constructor(message: string, public position: number) { super(message); } }

const CHAMPS: Record<string, string[]> = {
  project: ['projet'], type: ['issuetype'], status: ['statut', 'etat'], statusCategory: ['categorie'], assignee: ['assigne'], reporter: ['rapporteur'], priority: ['priorite'], sprint: [], labels: ['etiquettes', 'label'],
  parent: ['epopee', 'epic link', 'epic'], fixVersion: ['version'], created: ['cree', 'createddate'], updated: ['modifie', 'updateddate'], due: ['echeance', 'duedate'], resolved: ['resolu', 'resolutiondate'],
  summary: ['titre', 'resume'], description: [], text: ['texte'], key: ['cle', 'issue', 'id', 'issuekey'], points: ['story points'], environment: ['environnement'],
};
const ALIAS = new Map(Object.entries(CHAMPS).flatMap(([k, l]) => [k, ...l].map((n) => [normer(n), k] as const)));
const DATES = new Set(['created', 'updated', 'due', 'resolved']), TEXTES = new Set(['summary', 'description', 'text', 'environment']), ORDRE = new Set([...DATES, 'priority', 'points', 'key']);
const EN_TYPES: Record<TypeTicket, string[]> = { epic: ['epic'], story: ['story'], task: ['task'], bug: ['bug'], sub: ['subtask', 'sub-task'] };
const EN_PRIOS: Record<Priorite, string> = { 5: 'highest', 4: 'high', 3: 'medium', 2: 'low', 1: 'lowest' };
const EN_CATS: Record<Categorie, string> = { todo: 'to do', doing: 'in progress', done: 'done' };

interface Jeton { g: 'mot' | 'texte' | 'op' | 'par' | 'fin'; v: string; i: number }
function jetons(s: string): Jeton[] {
  const r: Jeton[] = [], re = /\s+|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(!=|!~|>=|<=|=|~|>|<)|([(),])|([^\s"'=!~<>(),]+)/gy;
  let i = 0;
  while (i < s.length) {
    re.lastIndex = i; const m = re.exec(s);
    if (!m) throw new ErreurJql(s[i] === '"' || s[i] === "'" ? 'Il manque un guillemet fermant.' : `Caractère inattendu : ${s[i]}`, i);
    if (m[1] !== undefined || m[2] !== undefined) r.push({ g: 'texte', v: (m[1] ?? m[2])!.replace(/\\(.)/g, '$1'), i });
    else if (m[3]) r.push({ g: 'op', v: m[3], i }); else if (m[4]) r.push({ g: 'par', v: m[4], i }); else if (m[5]) r.push({ g: 'mot', v: m[5], i });
    i = re.lastIndex;
  }
  return [...r, { g: 'fin', v: '', i: s.length }];
}

type Test = (t: Ticket) => boolean;
interface Valeur { v: string; fn: boolean; arg: string; i: number }
export interface Requete { test: Test; trier: (a: Ticket, b: Ticket) => number; trie: boolean }

export function compiler(source: string, c: ContexteJql): Requete {
  const l = jetons(source);
  let p = 0;
  const vu = () => l[p]!, mot = (...m: string[]) => vu().g === 'mot' && m.includes(vu().v.toUpperCase());
  const prendre = (...m: string[]) => (mot(...m) ? (p++, true) : false);
  const exiger = (v: string) => { if (vu().v !== v || vu().g !== 'par') throw new ErreurJql(`Il manque « ${v} ».`, vu().i); p++; };

  function ou(): Test { let a = et(); while (prendre('OR', 'OU')) { const x = a, y = et(); a = (t) => x(t) || y(t); } return a; }
  function et(): Test { let a = non(); while (prendre('AND', 'ET')) { const x = a, y = non(); a = (t) => x(t) && y(t); } return a; }
  function non(): Test {
    if (prendre('NOT', 'NON')) { const x = non(); return (t) => !x(t); }
    if (vu().g === 'par' && vu().v === '(') { p++; const x = ou(); exiger(')'); return x; }
    return clause();
  }
  function champ(): string {
    const j = vu();
    if (j.g !== 'mot' && j.g !== 'texte') throw new ErreurJql(j.g === 'fin' ? 'La requête est incomplète : il manque un champ.' : `Un champ est attendu avant « ${j.v} ».`, j.i);
    const k = ALIAS.get(normer(j.v));
    if (!k) throw new ErreurJql(`Le champ « ${j.v} » n’existe pas.`, j.i);
    p++; return k;
  }
  function valeur(): Valeur {
    const j = vu();
    if (j.g !== 'mot' && j.g !== 'texte') throw new ErreurJql('Il manque une valeur.', j.i);
    p++;
    if (j.g === 'mot' && vu().g === 'par' && vu().v === '(') { p++; let arg = ''; if (vu().g !== 'par') arg = l[p++]!.v; exiger(')'); return { v: j.v, fn: true, arg, i: j.i }; }
    return { v: j.v, fn: false, arg: '', i: j.i };
  }
  function clause(): Test {
    const k = champ(), o = vu();
    if (prendre('IS')) { const pas = prendre('NOT'); if (!prendre('EMPTY', 'NULL', 'VIDE')) throw new ErreurJql('Après IS, écris EMPTY ou NOT EMPTY.', vu().i); return (t) => (lire(k, t) === null) !== pas; }
    const nonDans = mot('NOT', 'NON') && ['IN', 'DANS'].includes(l[p + 1]!.v.toUpperCase());
    if (nonDans || mot('IN', 'DANS')) {
      p += nonDans ? 2 : 1;
      let vals: Valeur[];
      if (vu().v === '(' && vu().g === 'par') { p++; vals = [valeur()]; while (vu().v === ',' && vu().g === 'par') { p++; vals.push(valeur()); } exiger(')'); } else vals = [valeur()];
      const ts = vals.map((v) => egal(k, v));
      return nonDans ? (t) => lire(k, t) !== null && !ts.some((f) => f(t)) : (t) => ts.some((f) => f(t));
    }
    if (o.g !== 'op') throw new ErreurJql(`Après « ${l[p - 1]!.v} », il faut un opérateur : =, !=, ~, >, <, IN ou IS EMPTY.`, o.i);
    p++; const v = valeur();
    if (o.v === '~' || o.v === '!~') {
      if (!TEXTES.has(k)) throw new ErreurJql('L’opérateur ~ sert aux champs de texte : summary, description, text.', o.i);
      const m = normer(v.v).split(/\s+/).filter(Boolean), f: Test = (t) => { const s = normer(textes(k, t)); return m.every((x) => s.includes(x)); };
      return o.v === '~' ? f : (t) => !f(t);
    }
    if (o.v === '=' || o.v === '!=') {
      if (TEXTES.has(k)) throw new ErreurJql('Pour un texte, utilise ~ au lieu de =.', o.i);
      if (!v.fn && ['EMPTY', 'NULL', 'VIDE'].includes(v.v.toUpperCase())) return (t) => (lire(k, t) === null) === (o.v === '=');
      const f = egal(k, v); return o.v === '=' ? f : (t) => lire(k, t) !== null && !f(t);
    }
    if (!ORDRE.has(k)) throw new ErreurJql(`« ${o.v} » ne s’applique pas à ce champ.`, o.i);
    const n = DATES.has(k) ? instant(v) : k === 'priority' ? prio(v) : k === 'key' ? +(v.v.split('-')[1] ?? NaN) : +v.v;
    if (Number.isNaN(n)) throw new ErreurJql(`« ${v.v} » n’est pas un nombre.`, v.i);
    const pref = k === 'key' ? v.v.split('-')[0]!.toUpperCase() : '';
    return (t) => {
      if (pref && t.projet !== pref) return false;
      const x = k === 'key' ? t.num : lire(k, t) as number | null;
      return x !== null && (o.v === '>' ? x > n : o.v === '<' ? x < n : o.v === '>=' ? x >= n : x <= n);
    };
  }
  const prio = (v: Valeur): Priorite => { const n = normer(v.v), k = ([1, 2, 3, 4, 5] as Priorite[]).find((x) => normer(PRIORITES[x]) === n || EN_PRIOS[x] === n); if (!k) throw new ErreurJql(`La priorité « ${v.v} » n’existe pas.`, v.i); return k; };
  function instant(v: Valeur): number {
    const m = v.v.match(/^([+-]?\d+)([mhdwj])$/i);
    if (m && !v.fn) return c.maintenant + +m[1]! * { m: 6e4, h: 36e5, d: 864e5, j: 864e5, w: 6048e5 }[m[2]!.toLowerCase()]!;
    if (!v.fn) { if (!/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(v.v)) throw new ErreurJql(`« ${v.v} » n’est pas une date. Exemples : 2026-12-01, -7d, startOfWeek().`, v.i); return dateDe(v.v.replaceAll('/', '-')).getTime(); }
    const d = new Date(c.maintenant), n = v.v.toLowerCase(), dec = parseInt(v.arg || '0', 10) || 0;
    if (n === 'now') return c.maintenant;
    const f = n.match(/^(start|end)of(day|week|month|year)$/); if (!f) throw new ErreurJql(`La fonction ${v.v}() n’existe pas pour une date.`, v.i);
    const fin = f[1] === 'end' ? 1 : 0; let a = d.getFullYear(), mo = d.getMonth(), j = d.getDate();
    if (f[2] === 'day') j += dec + fin; else if (f[2] === 'week') j += -((d.getDay() + 6) % 7) + 7 * (dec + fin); else if (f[2] === 'month') { mo += dec + fin; j = 1; } else { a += dec + fin; mo = 0; j = 1; }
    return new Date(a, mo, j).getTime() - fin;
  }
  const proj = (t: Ticket) => c.projets.get(t.projet);
  const textes = (k: string, t: Ticket) => (k === 'summary' ? t.titre : k === 'description' ? t.desc : k === 'environment' ? t.env : [t.id, t.titre, t.desc, t.env, ...t.etiquettes].join(' '));
  /** Valeur comparable d'un champ ; null veut dire vide. */
  function lire(k: string, t: Ticket): string | number | null {
    switch (k) {
      case 'project': return t.projet; case 'type': return t.type; case 'status': case 'statusCategory': return t.statut; case 'assignee': return t.assigne; case 'reporter': return t.rapporteur || null; case 'priority': return t.prio;
      case 'sprint': return t.sprint; case 'labels': return t.etiquettes.length ? t.etiquettes.join(' ') : null; case 'parent': return t.parent; case 'fixVersion': return t.version; case 'created': return t.cree; case 'updated': return t.maj;
      case 'due': return t.echeance ? dateDe(t.echeance).getTime() : null; case 'resolved': return t.resolu; case 'points': return t.points; case 'key': return t.id;
      default: return textes(k, t) || null;
    }
  }
  function egal(k: string, v: Valeur): Test {
    const n = normer(v.v);
    const connu = <T>(liste: Iterable<T>, f: (x: T) => boolean, quoi: string) => { if (![...liste].some(f)) throw new ErreurJql(`${quoi} « ${v.v} » n’existe pas.`, v.i); };
    if (DATES.has(k)) { const j = jourDe(instant(v)); return (t) => { const x = lire(k, t) as number | null; return x !== null && jourDe(x) === j; }; }
    switch (k) {
      case 'project': { const f = (x: Projet) => normer(x.id) === n || normer(x.nom) === n; connu(c.projets.values(), f, 'Le projet'); return (t) => { const x = proj(t); return !!x && f(x); }; }
      case 'type': { const ty = (Object.keys(TYPES) as TypeTicket[]).find((x) => normer(TYPES[x]) === n || EN_TYPES[x].includes(n)); if (!ty) throw new ErreurJql(`Le type « ${v.v} » n’existe pas.`, v.i); return (t) => t.type === ty; }
      case 'status': connu([...c.projets.values()].flatMap((x) => x.colonnes), (x) => normer(x.nom) === n, 'Le statut'); return (t) => { const x = proj(t); return !!x && normer(colonneDe(x, t).nom) === n; };
      case 'statusCategory': { const ca = (Object.keys(CATEGORIES) as Categorie[]).find((x) => normer(CATEGORIES[x]) === n || EN_CATS[x] === n); if (!ca) throw new ErreurJql(`La catégorie « ${v.v} » n’existe pas. Choix : « À faire », « En cours », « Terminé ».`, v.i); return (t) => { const x = proj(t); return !!x && colonneDe(x, t).cat === ca; }; }
      case 'assignee': case 'reporter': {
        const lu = k === 'assignee' ? (t: Ticket) => t.assigne : (t: Ticket) => t.rapporteur;
        if (v.fn) { if (n !== 'currentuser' && n !== 'moi') throw new ErreurJql(`La fonction ${v.v}() n’existe pas pour une personne.`, v.i); return (t) => lu(t) === c.moi; }
        const f = (m: Membre) => m.id === v.v || normer(m.nom) === n || normer(m.courriel) === n; connu(c.membres.values(), f, 'La personne'); return (t) => { const m = c.membres.get(lu(t) ?? ''); return !!m && f(m); };
      }
      case 'priority': { const x = prio(v); return (t) => t.prio === x; }
      case 'sprint': {
        const etat = ({ opensprints: 'actif', futuresprints: 'futur', closedsprints: 'clos' } as Record<string, string>)[n];
        if (v.fn) { if (!etat) throw new ErreurJql(`La fonction ${v.v}() n’existe pas pour un sprint.`, v.i); return (t) => c.sprints.get(t.sprint ?? '')?.etat === etat; }
        const f = (s: Sprint) => s.id === v.v || normer(s.nom) === n; connu(c.sprints.values(), f, 'Le sprint'); return (t) => { const s = c.sprints.get(t.sprint ?? ''); return !!s && f(s); };
      }
      case 'fixVersion': { const f = (x: Version) => normer(x.nom) === n; connu(c.versions.values(), f, 'La version'); return (t) => { const x = c.versions.get(t.version ?? ''); return !!x && f(x); }; }
      case 'labels': return (t) => t.etiquettes.some((e) => normer(e) === n);
      case 'parent': return (t) => !!t.parent && (normer(t.parent) === n || normer(c.tickets.get(t.parent)?.titre ?? '') === n);
      case 'key': return (t) => normer(t.id) === n;
      case 'points': { const x = +v.v.replace(',', '.'); if (Number.isNaN(x)) throw new ErreurJql(`« ${v.v} » n’est pas un nombre.`, v.i); return (t) => t.points === x; }
    }
    throw new ErreurJql('Ce champ se cherche avec ~.', v.i);
  }

  let test: Test = () => true;
  if (vu().g !== 'fin' && !mot('ORDER')) test = ou();
  const cles: [string, number][] = [];
  if (prendre('ORDER')) {
    if (!prendre('BY')) throw new ErreurJql('Après ORDER, il faut BY.', vu().i);
    do { const k = champ(); cles.push([k, prendre('DESC') ? -1 : (prendre('ASC'), 1)]); } while (vu().v === ',' && vu().g === 'par' && ++p);
  }
  if (vu().g !== 'fin') throw new ErreurJql(`Je ne comprends pas « ${vu().v} » ici. Relie les conditions avec AND ou OR.`, vu().i);
  const rang = (k: string, t: Ticket): string | number | null => {
    if (k === 'key') return t.projet + String(t.num).padStart(9, '0');
    if (k === 'assignee' || k === 'reporter') return normer(c.membres.get((k === 'assignee' ? t.assigne : t.rapporteur) ?? '')?.nom ?? '') || null;
    if (k === 'status' || k === 'statusCategory') { const x = proj(t); return x ? x.colonnes.indexOf(colonneDe(x, t)) : 0; }
    if (k === 'sprint') return c.sprints.get(t.sprint ?? '')?.cree ?? null;
    const v = lire(k, t); return typeof v === 'string' ? normer(v) : v;
  };
  return {
    test, trie: cles.length > 0,
    trier(a, b) {
      for (const [k, s] of cles) { const x = rang(k, a), y = rang(k, b); if (x === y) continue; if (x === null) return 1; if (y === null) return -1; return (x < y ? -1 : 1) * s; }
      return b.maj - a.maj;
    },
  };
}

/** Propositions pour le mot en cours de frappe. */
export function suggerer(source: string, curseur: number, c: ContexteJql): { debut: number; choix: string[] } {
  const avant = source.slice(0, curseur), m = avant.match(/(?:"[^"]*|[^\s"'=!~<>(),]*)$/)![0], debut = curseur - m.length, partiel = normer(m.replace(/^"/, ''));
  let l: Jeton[];
  try { l = jetons(avant.slice(0, debut)).slice(0, -1); } catch { return { debut, choix: [] }; }
  const d = l.at(-1), haut = d?.v.toUpperCase() ?? '', g = (s: string) => (/^[\p{L}\d_-]+$/u.test(s) ? s : `"${s}"`);
  let liste: string[];
  const champVal = () => { for (let i = l.length - 1; i >= 0; i--) if (l[i]!.g === 'op' || ['IN', 'IS', 'DANS'].includes(l[i]!.v.toUpperCase())) { const x = l[i - 1]?.v.toUpperCase() === 'NOT' ? l[i - 2] : l[i - 1]; return ALIAS.get(normer(x?.v ?? '')); } return undefined; };
  const dansListe = d?.g === 'par' && d.v !== ')' && l.some((x, i) => x.v === '(' && ['IN', 'DANS'].includes(l[i - 1]?.v.toUpperCase() ?? '') && !l.slice(i).some((y) => y.v === ')'));
  if (!d || ['AND', 'ET', 'OR', 'OU', 'NOT', 'BY'].includes(haut) || (d.g === 'par' && d.v !== ')' && !dansListe)) liste = Object.keys(CHAMPS);
  else if (haut === 'ORDER') liste = ['BY'];
  else if (haut === 'IS') liste = ['EMPTY', 'NOT EMPTY'];
  else if (d.g === 'op' || dansListe) {
    const k = champVal(), pers = [...c.membres.values()].filter((x) => x.actif).map((x) => g(x.nom));
    liste = k === 'project' ? [...c.projets.keys()] : k === 'type' ? Object.values(TYPES).map(g) : k === 'status' ? [...new Set([...c.projets.values()].flatMap((x) => x.colonnes.map((y) => g(y.nom))))] : k === 'statusCategory' ? Object.values(CATEGORIES).map(g)
      : k === 'assignee' || k === 'reporter' ? ['currentUser()', ...pers] : k === 'priority' ? [5, 4, 3, 2, 1].map((x) => g(PRIORITES[x as Priorite])) : k === 'sprint' ? ['openSprints()', 'futureSprints()', 'closedSprints()', ...new Set([...c.sprints.values()].map((s) => g(s.nom)))]
      : k === 'fixVersion' ? [...c.versions.values()].map((x) => g(x.nom)) : k === 'labels' ? [...new Set([...c.tickets.values()].flatMap((t) => t.etiquettes))].map(g) : DATES.has(k ?? '') ? ['-7d', 'startOfDay()', 'startOfWeek()', 'startOfMonth()', 'now()'] : k === 'parent' ? [...c.tickets.values()].filter((t) => t.type === 'epic').map((t) => t.id) : [];
  } else if (ALIAS.has(normer(d.v)) && !(l.at(-2)?.g === 'op')) liste = l.some((x) => x.v.toUpperCase() === 'BY') ? ['ASC', 'DESC'] : TEXTES.has(ALIAS.get(normer(d.v))!) ? ['~', '!~', 'IS EMPTY'] : ['=', '!=', 'IN (', 'NOT IN (', 'IS EMPTY', 'IS NOT EMPTY', ...(ORDRE.has(ALIAS.get(normer(d.v))!) ? ['>=', '<='] : [])];
  else liste = ['AND', 'OR', 'ORDER BY'];
  return { debut, choix: liste.filter((x) => { const n = normer(x.replace(/^"/, '')); return n.startsWith(partiel) && n !== partiel; }).slice(0, 9) };
}
