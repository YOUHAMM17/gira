import { mentionsDe } from './texte.ts';
import type { LigneImport } from './csv.ts';
import { avancement, contenuSprint } from './rapports.ts';
import { CATEGORIES, COULEURS, LIENS, PRIORITES, Refus, TYPES, colonneDe, ecart, estFini, normer, type Action, type Categorie, type Colonne, type Commentaire, type Declencheur, type Entites, type Genre, type GenreLien, type Membre, type Notif, type Projet, type Regle, type Role, type Sprint, type Ticket, type Trace, type Version } from './types.ts';

/** Le moteur ne connaît ni la base ni le réseau : il lit et écrit par ce dépôt. */
export interface Depot {
  lire<G extends Genre>(g: G, id: string): Entites[G] | undefined;
  liste<G extends Genre>(g: G, projet?: string): Entites[G][];
  poser<G extends Genre>(g: G, e: Entites[G]): void;
  oter(g: Genre, id: string): void;
  tracer(t: Trace): void;
}
export interface Contexte { moi: Membre; maintenant: number; jour: string; id: () => string }
type Args = Record<string, unknown>;

/* ---- Lecture sûre de ce qu'envoie le navigateur ---- */
const chaine = (v: unknown, max: number, nom: string, requis = false): string => {
  if (typeof v !== 'string') throw new Refus(400, `${nom} : un texte est attendu.`);
  const s = v.trim();
  if (requis && !s) throw new Refus(400, `${nom} ne peut pas être vide.`);
  if (s.length > max) throw new Refus(400, `${nom} dépasse ${max} caractères.`);
  return s;
};
const parmi = <T extends string | number>(v: unknown, l: readonly T[], nom: string): T => { if (!l.includes(v as T)) throw new Refus(400, `${nom} : valeur inconnue.`); return v as T; };
const jourOuRien = (v: unknown, nom: string): string | null => {
  if (v === null || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Refus(400, `${nom} : date invalide.`);
  return v;
};
const exiger = <T>(e: T | undefined, quoi: string): T => { if (!e) throw new Refus(404, `${quoi} n’existe plus.`); return e; };
const cles = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];

const projetDe = (d: Depot, id: unknown) => exiger(d.lire('projet', String(id)), 'Ce projet');
const ticketDe = (d: Depot, id: unknown) => exiger(d.lire('ticket', String(id)), 'Ce ticket');
const nomMembre = (d: Depot, id: string | null) => (id ? d.lire('membre', id)?.nom ?? 'Ancien membre' : 'Non assigné');

/* ---- Tickets ---- */
const ETIQUETTES: Record<string, string> = { titre: 'titre', desc: 'description', type: 'type', statut: 'statut', prio: 'priorite', assigne: 'assigne', etiquettes: 'etiquettes', parent: 'parent', sprint: 'sprint', points: 'points', debut: 'debut', echeance: 'echeance', version: 'version', env: 'environnement', rapporteur: 'rapporteur' };

function controlerTicket(d: Depot, p: Projet, avant: Ticket, brut: Args): Partial<Ticket> {
  const r: Partial<Ticket> = {}, type = 'type' in brut ? parmi(brut.type, cles(TYPES), 'Type') : avant.type;
  const membre = (v: unknown, nom: string) => { const m = d.lire('membre', String(v)); if (!m?.actif) throw new Refus(400, `${nom} : cette personne n’est pas active.`); return m.id; };
  for (const k of Object.keys(brut)) {
    const v = brut[k];
    switch (k) {
      case 'titre': r.titre = chaine(v, 255, 'Le titre', true).replace(/\s+/g, ' '); break;
      case 'desc': r.desc = chaine(v, 30000, 'La description'); break;
      case 'env': r.env = chaine(v, 500, 'L’environnement'); break;
      case 'type': r.type = type; break;
      case 'prio': r.prio = parmi(v, [1, 2, 3, 4, 5] as const, 'Priorité'); break;
      case 'statut': if (!p.colonnes.some((c) => c.id === v)) throw new Refus(400, 'Ce statut n’existe pas dans le projet.'); r.statut = String(v); break;
      case 'assigne': r.assigne = v ? membre(v, 'Assigné') : null; break;
      case 'rapporteur': r.rapporteur = membre(v, 'Rapporteur'); break;
      case 'etiquettes': if (!Array.isArray(v)) throw new Refus(400, 'Étiquettes : une liste est attendue.'); r.etiquettes = [...new Set(v.map((x) => chaine(x, 60, 'Une étiquette').replace(/\s+/g, '-')).filter(Boolean))].slice(0, 20); break;
      case 'points': if (v !== null && v !== '' && !(typeof v === 'number' && v >= 0 && v <= 999)) throw new Refus(400, 'Les points vont de 0 à 999.'); r.points = typeof v === 'number' ? v : null; break;
      case 'debut': r.debut = jourOuRien(v, 'Début'); break;
      case 'echeance': r.echeance = jourOuRien(v, 'Échéance'); break;
      case 'version': if (v && d.lire('version', String(v))?.projet !== p.id) throw new Refus(400, 'Cette version n’existe pas dans le projet.'); r.version = v ? String(v) : null; break;
      case 'sprint': { const s = v ? d.lire('sprint', String(v)) : null; if (v && (s?.projet !== p.id || s.etat === 'clos')) throw new Refus(400, 'Ce sprint n’est pas ouvert dans le projet.'); r.sprint = s?.id ?? null; break; }
      case 'parent': {
        const x = v ? d.lire('ticket', String(v)) : null;
        if (v && (x?.projet !== p.id || x.id === avant.id)) throw new Refus(400, 'Ce parent n’existe pas dans le projet.');
        r.parent = x?.id ?? null; break;
      }
      case 'projet': break;
      default: throw new Refus(400, `Champ inconnu : ${k}.`);
    }
  }
  const f = { ...avant, ...r };
  if (r.type && avant.id && avant.type !== type && d.liste('ticket', p.id).some((t) => t.parent === avant.id)) throw new Refus(400, 'Détache d’abord les tickets enfants avant de changer le type.');
  if (type === 'epic') { if (f.parent) { if (r.parent) throw new Refus(400, 'Une épopée n’a pas de parent.'); r.parent = null; } if (f.sprint) r.sprint = null; }
  if (type === 'sub' && f.sprint) r.sprint = null;
  const par = f.parent && r.parent !== null ? d.lire('ticket', f.parent) : null;
  if (type === 'sub' && !par) throw new Refus(400, 'Une sous-tâche a toujours un ticket parent.');
  if (par && (type === 'sub' ? par.type === 'epic' || par.type === 'sub' : par.type !== 'epic')) { if (r.parent) throw new Refus(400, type === 'sub' ? 'Le parent d’une sous-tâche est un récit, une tâche ou un bogue.' : 'Le parent doit être une épopée.'); r.parent = null; }
  if (f.debut && f.echeance && f.debut > f.echeance) throw new Refus(400, 'L’échéance doit suivre la date de début.');
  return r;
}
function lisible(d: Depot, p: Projet, k: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return k === 'assigne' ? 'Non assigné' : k === 'sprint' ? 'Backlog' : 'Aucun';
  switch (k) {
    case 'statut': return p.colonnes.find((c) => c.id === v)?.nom ?? ''; case 'type': return TYPES[v as Ticket['type']]; case 'prio': return PRIORITES[v as Ticket['prio']];
    case 'assigne': case 'rapporteur': return nomMembre(d, String(v)); case 'sprint': return d.lire('sprint', String(v))?.nom ?? ''; case 'version': return d.lire('version', String(v))?.nom ?? '';
    case 'parent': return `${String(v)} ${d.lire('ticket', String(v))?.titre ?? ''}`; case 'etiquettes': return (v as string[]).join(', ') || 'Aucune'; case 'desc': case 'env': return ''; default: return String(v);
  }
}
function notifier(d: Depot, c: Contexte, t: Ticket, pour: Iterable<string | null>, quoi: Notif['quoi'], detail: string) {
  for (const m of new Set(pour)) {
    if (!m || m === c.moi.id || !d.lire('membre', m)?.actif) continue;
    d.poser('notif', { id: c.id(), pour: m, ticket: t.id, par: c.moi.id, quoi, detail: detail.slice(0, 200), t: c.maintenant, lu: false });
  }
}
function modifier(d: Depot, c: Contexte, t: Ticket, brut: Args, auto = ''): Ticket {
  const p = projetDe(d, t.projet), r = controlerTicket(d, p, t, brut) as Record<string, unknown>, a = t as unknown as Record<string, unknown>;
  for (const k of Object.keys(r)) if (JSON.stringify(r[k]) === JSON.stringify(a[k])) delete r[k];
  if (!Object.keys(r).length) return t;
  const n = { ...t, ...r, maj: c.maintenant } as Ticket;
  if ('statut' in r) n.resolu = estFini(p, n) ? t.resolu ?? c.maintenant : null;
  if (n.assigne && 'assigne' in r) n.suiveurs = [...new Set([...n.suiveurs, n.assigne])];
  d.poser('ticket', n);
  for (const k of Object.keys(r)) d.tracer({ ticket: t.id, projet: p.id, par: auto || c.moi.id, t: c.maintenant, champ: ETIQUETTES[k] ?? k, de: lisible(d, p, k, a[k]), a: lisible(d, p, k, r[k]) });
  if ('assigne' in r) notifier(d, c, n, [n.assigne], 'assigne', n.titre);
  if ('statut' in r) notifier(d, c, n, n.suiveurs, 'statut', colonneDe(p, n).nom);
  if ('desc' in r) { const deja = new Set(mentionsDe(t.desc)); notifier(d, c, n, mentionsDe(n.desc).filter((m) => !deja.has(m)), 'mention', n.titre); }
  // Une règle n'en déclenche jamais une autre : pas de boucle possible.
  if (auto) return n;
  let x = n;
  if ('statut' in r) x = automatiser(d, c, x, 'statut');
  if ('assigne' in r && n.assigne) x = automatiser(d, c, x, 'assigne');
  return x;
}
function automatiser(d: Depot, c: Contexte, t: Ticket, quand: Declencheur): Ticket {
  for (const r of d.liste('regle', t.projet)) {
    if (!r.actif || r.quand !== quand || (r.type && r.type !== t.type) || (quand === 'statut' && r.statut && r.statut !== t.statut)) continue;
    const par = `regle:${r.nom}`;
    try {
      if (r.action === 'commenter') d.poser('commentaire', { id: c.id(), ticket: t.id, projet: t.projet, par, texte: r.valeur, t: c.maintenant, modifie: null });
      else t = modifier(d, c, t, r.action === 'assigner' ? { assigne: r.valeur === 'rapporteur' ? t.rapporteur : r.valeur || null } : r.action === 'prio' ? { prio: +r.valeur } : r.action === 'statut' ? { statut: r.valeur } : { etiquettes: [...t.etiquettes, r.valeur] }, par);
      d.poser('regle', { ...r, executions: r.executions + 1 });
    } catch (e) { if (!(e instanceof Refus)) throw e; /* cible disparue : la règle est ignorée, l'action de la personne passe */ }
  }
  return t;
}
function creerTicket(d: Depot, c: Contexte, a: Args, rang?: number): Ticket {
  const p = projetDe(d, a.projet), num = p.compteur + 1;
  const base: Ticket = { id: '', projet: p.id, num, type: 'task', titre: '', desc: '', statut: p.colonnes[0]!.id, prio: 3, assigne: null, rapporteur: c.moi.id, etiquettes: [], parent: null, sprint: null, points: null, debut: null, echeance: null, version: null, env: '', liens: [], suiveurs: [c.moi.id], fichiers: [], rang: 0, cree: c.maintenant, maj: c.maintenant, resolu: null };
  const t: Ticket = { ...base, ...controlerTicket(d, p, base, { ...a, titre: a.titre ?? '' }), id: `${p.id}-${num}`, rang: rang ?? d.liste('ticket', p.id).reduce((m, x) => Math.max(m, x.rang), 0) + 1000 };
  if (estFini(p, t)) t.resolu = c.maintenant;
  if (t.assigne) t.suiveurs = [...new Set([...t.suiveurs, t.assigne])];
  d.poser('projet', { ...p, compteur: num }); d.poser('ticket', t);
  d.tracer({ ticket: t.id, projet: p.id, par: c.moi.id, t: c.maintenant, champ: 'creation', de: '', a: t.titre });
  return t;
}
function oterTicket(d: Depot, t: Ticket) {
  for (const x of d.liste('ticket', t.projet)) {
    if (x.parent === t.id) { if (x.type === 'sub') oterTicket(d, x); else d.poser('ticket', { ...x, parent: null }); }
    else if (x.liens.some((l) => l.id === t.id)) d.poser('ticket', { ...x, liens: x.liens.filter((l) => l.id !== t.id) });
  }
  for (const x of d.liste('commentaire', t.projet)) if (x.ticket === t.id) d.oter('commentaire', x.id);
  for (const x of d.liste('notif')) if (x.ticket === t.id) d.oter('notif', x.id);
  d.oter('ticket', t.id);
}

/* ---- Contrôles des autres objets ---- */
function controlerColonnes(v: unknown, id: () => string): Colonne[] {
  if (!Array.isArray(v) || v.length < 2 || v.length > 12) throw new Refus(400, 'Un tableau compte de 2 à 12 colonnes.');
  const l = v.map((x: Args): Colonne => ({ id: typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) ? x.id : id(), nom: chaine(x.nom, 30, 'Le nom d’une colonne', true), cat: parmi(x.cat, cles(CATEGORIES), 'Catégorie'), max: typeof x.max === 'number' && x.max >= 1 && x.max <= 999 ? Math.floor(x.max) : null }));
  if (new Set(l.map((x) => normer(x.nom))).size < l.length) throw new Refus(400, 'Deux colonnes portent le même nom.');
  if (new Set(l.map((x) => x.id)).size < l.length) throw new Refus(400, 'Deux colonnes ont le même identifiant.');
  if (!l.some((x) => x.cat === 'done') || !l.some((x) => x.cat !== 'done')) throw new Refus(400, 'Il faut au moins une colonne « Terminé » et une autre qui ne l’est pas.');
  return l;
}
export const colonnesModele = (m: string, id: () => string): Colonne[] => (m === 'simple' ? [['À faire', 'todo'], ['En cours', 'doing'], ['Terminé', 'done']] : [['À faire', 'todo'], ['En cours', 'doing'], ['En revue', 'doing'], ['En test', 'doing'], ['Terminé', 'done']]).map(([nom, cat]) => ({ id: id(), nom: nom!, cat: cat as Categorie, max: null }));
function champsSprint(a: Args): Pick<Sprint, 'nom' | 'but' | 'debut' | 'fin'> {
  const r = { nom: chaine(a.nom, 60, 'Le nom du sprint', true), but: chaine(a.but ?? '', 300, 'L’objectif'), debut: jourOuRien(a.debut ?? null, 'Début'), fin: jourOuRien(a.fin ?? null, 'Fin') };
  if (r.debut && r.fin && (r.fin < r.debut || ecart(r.debut, r.fin) > 90)) throw new Refus(400, 'Un sprint finit après son début et dure au plus 90 jours.');
  return r;
}
function champsRegle(d: Depot, p: Projet, a: Args): Omit<Regle, 'id' | 'projet' | 'executions' | 'cree'> {
  const action = parmi(a.action, ['assigner', 'prio', 'etiquette', 'statut', 'commenter'] as const satisfies readonly Action[], 'Action'), valeur = chaine(a.valeur ?? '', 1000, 'La valeur');
  if (action === 'prio') parmi(+valeur, [1, 2, 3, 4, 5], 'Priorité');
  if (action === 'statut' && !p.colonnes.some((c) => c.id === valeur)) throw new Refus(400, 'Choisis le statut à appliquer.');
  if (action === 'assigner' && valeur && valeur !== 'rapporteur' && !d.lire('membre', valeur)?.actif) throw new Refus(400, 'Choisis une personne active.');
  if ((action === 'commenter' || action === 'etiquette') && !valeur) throw new Refus(400, 'Écris le texte à ajouter.');
  const statut = a.statut ? String(a.statut) : null;
  if (statut && !p.colonnes.some((c) => c.id === statut)) throw new Refus(400, 'Ce statut n’existe pas.');
  return { nom: chaine(a.nom, 80, 'Le nom de la règle', true), actif: a.actif !== false, quand: parmi(a.quand, ['creation', 'statut', 'assigne'] as const, 'Déclencheur'), statut, type: a.type ? parmi(a.type, cles(TYPES), 'Type') : null, action, valeur };
}

/* ---- Table des opérations : rôle minimal, puis traitement ---- */
type Op = [role: Role, fn: (d: Depot, c: Contexte, a: Args) => unknown];
export const OPERATIONS: Record<string, Op> = {
  'ticket.creer': ['membre', (d, c, a) => {
    let t = creerTicket(d, c, (a.ticket ?? {}) as Args);
    notifier(d, c, t, [t.assigne], 'assigne', t.titre); notifier(d, c, t, mentionsDe(t.desc), 'mention', t.titre);
    t = automatiser(d, c, t, 'creation');
    return t;
  }],
  'ticket.modifier': ['membre', (d, c, a) => modifier(d, c, ticketDe(d, a.id), (a.champs ?? {}) as Args)],
  'ticket.lot': ['membre', (d, c, a) => { if (!Array.isArray(a.ids) || a.ids.length > 200) throw new Refus(400, 'Au plus 200 tickets à la fois.'); for (const id of a.ids) modifier(d, c, ticketDe(d, id), (a.champs ?? {}) as Args); }],
  'ticket.deplacer': ['membre', (d, c, a) => {
    const t = ticketDe(d, a.id), av = a.apres ? d.lire('ticket', String(a.apres)) : undefined, ap = a.avant ? d.lire('ticket', String(a.avant)) : undefined;
    let rang = av && ap ? (av.rang + ap.rang) / 2 : av ? av.rang + 1000 : ap ? ap.rang - 1000 : t.rang;
    if (av && ap && (rang === av.rang || rang === ap.rang)) { // plus de place entre les deux : on renumérote
      const l = d.liste('ticket', t.projet).filter((x) => x.id !== t.id).sort((x, y) => x.rang - y.rang || x.num - y.num);
      l.forEach((x, i) => d.poser('ticket', { ...x, rang: (i + 1) * 1000 })); rang = (l.findIndex((x) => x.id === av.id) + 1) * 1000 + 500;
    }
    d.poser('ticket', { ...t, rang });
    return modifier(d, c, { ...t, rang }, (a.champs ?? {}) as Args);
  }],
  'ticket.supprimer': ['membre', (d, _c, a) => oterTicket(d, ticketDe(d, a.id))],
  'ticket.importer': ['admin', (d, c, a) => {
    const p = projetDe(d, a.projet), l = a.lignes as LigneImport[];
    if (!Array.isArray(l) || !l.length || l.length > 200) throw new Refus(400, 'De 1 à 200 lignes par envoi.');
    let rang = d.liste('ticket', p.id).reduce((m, x) => Math.max(m, x.rang), 0);
    const gens = d.liste('membre').filter((m) => m.actif);
    for (const x of l) {
      const col = p.colonnes.find((k) => normer(k.nom) === normer(String(x.statut ?? ''))) ?? p.colonnes.find((k) => k.cat === x.cat) ?? p.colonnes[0]!, q = normer(String(x.assigne ?? ''));
      creerTicket(d, c, { projet: p.id, titre: x.titre, type: x.type === 'sub' ? 'task' : x.type, desc: `${x.desc ?? ''}${x.ancien ? `\n\n> Importé, ancienne clé : ${x.ancien}` : ''}`.slice(0, 30000), prio: x.prio, statut: col.id, etiquettes: x.etiquettes, points: x.points, assigne: (q && gens.find((m) => normer(m.nom) === q || normer(m.courriel) === q)?.id) || null }, rang += 1000);
    }
    return { nombre: l.length };
  }],
  'ticket.suivre': ['lecteur', (d, c, a) => { const t = ticketDe(d, a.id); d.poser('ticket', { ...t, suiveurs: a.oui ? [...new Set([...t.suiveurs, c.moi.id])] : t.suiveurs.filter((m) => m !== c.moi.id) }); }],
  'lien.ajouter': ['membre', (d, c, a) => {
    const inverse = a.inverse === true, x = ticketDe(d, a.id), y = ticketDe(d, String(a.vers).trim().toUpperCase()), genre = parmi(a.genre, cles(LIENS), 'Lien') as GenreLien, [de, a2] = inverse ? [y, x] : [x, y];
    if (de.id === a2.id) throw new Refus(400, 'Un ticket ne peut pas être lié à lui-même.');
    if (de.liens.some((l) => l.genre === genre && l.id === a2.id) || (genre === 'lie' && a2.liens.some((l) => l.genre === 'lie' && l.id === de.id))) throw new Refus(400, 'Ce lien existe déjà.');
    d.poser('ticket', { ...de, liens: [...de.liens, { genre, id: a2.id }], maj: c.maintenant });
    d.tracer({ ticket: x.id, projet: x.projet, par: c.moi.id, t: c.maintenant, champ: 'lien', de: '', a: `${LIENS[genre][inverse ? 1 : 0]} ${y.id}` });
  }],
  'lien.retirer': ['membre', (d, c, a) => { const t = ticketDe(d, a.de); d.poser('ticket', { ...t, liens: t.liens.filter((l) => !(l.genre === a.genre && l.id === a.vers)), maj: c.maintenant }); }],
  'fichier.retirer': ['membre', (d, c, a) => { const t = ticketDe(d, a.id); d.poser('ticket', { ...t, fichiers: t.fichiers.filter((f) => f.id !== a.fichier), maj: c.maintenant }); }],

  'commentaire.creer': ['membre', (d, c, a) => {
    const t = ticketDe(d, a.ticket), texte = chaine(a.texte, 10000, 'Le commentaire', true), m = mentionsDe(texte);
    const x: Commentaire = { id: c.id(), ticket: t.id, projet: t.projet, par: c.moi.id, texte, t: c.maintenant, modifie: null };
    d.poser('commentaire', x);
    d.poser('ticket', { ...t, maj: c.maintenant, suiveurs: [...new Set([...t.suiveurs, c.moi.id])] });
    const apercu = texte.replace(/@\[([^\]]+)\]\([^)]+\)/g, '@$1');
    notifier(d, c, t, m, 'mention', apercu); notifier(d, c, t, t.suiveurs.filter((s) => !m.includes(s)), 'commentaire', apercu);
    return x;
  }],
  'commentaire.modifier': ['membre', (d, c, a) => { const x = exiger(d.lire('commentaire', String(a.id)), 'Ce commentaire'); if (x.par !== c.moi.id) throw new Refus(403, 'Seule la personne qui l’a écrit peut le modifier.'); d.poser('commentaire', { ...x, texte: chaine(a.texte, 10000, 'Le commentaire', true), modifie: c.maintenant }); }],
  'commentaire.supprimer': ['membre', (d, c, a) => { const x = exiger(d.lire('commentaire', String(a.id)), 'Ce commentaire'); if (x.par !== c.moi.id && c.moi.role !== 'admin') throw new Refus(403, 'Ce commentaire n’est pas le tien.'); d.oter('commentaire', x.id); }],

  'sprint.creer': ['membre', (d, c, a) => { const p = projetDe(d, a.projet), n = d.liste('sprint', p.id).length + 1, s: Sprint = { id: c.id(), projet: p.id, nom: `Sprint ${n}`, but: '', debut: null, fin: null, etat: 'futur', cree: c.maintenant, clos: null, rapport: null }; d.poser('sprint', s); return s; }],
  'sprint.modifier': ['membre', (d, _c, a) => { const s = exiger(d.lire('sprint', String(a.id)), 'Ce sprint'); if (s.etat === 'clos') throw new Refus(400, 'Ce sprint est clos.'); const r = champsSprint(a); if (s.etat === 'actif' && (!r.debut || !r.fin)) throw new Refus(400, 'Un sprint actif garde ses deux dates.'); d.poser('sprint', { ...s, ...r }); }],
  'sprint.demarrer': ['membre', (d, _c, a) => {
    const s = exiger(d.lire('sprint', String(a.id)), 'Ce sprint'), r = champsSprint(a);
    if (s.etat !== 'futur') throw new Refus(400, 'Ce sprint a déjà démarré.');
    if (!r.debut || !r.fin) throw new Refus(400, 'Choisis une date de début et une date de fin.');
    if (d.liste('sprint', s.projet).some((x) => x.etat === 'actif')) throw new Refus(400, 'Termine d’abord le sprint actif.');
    d.poser('sprint', { ...s, ...r, etat: 'actif' });
  }],
  'sprint.terminer': ['membre', (d, c, a) => {
    const s = exiger(d.lire('sprint', String(a.id)), 'Ce sprint'), p = projetDe(d, s.projet), vers = a.vers ? d.lire('sprint', String(a.vers)) : null;
    if (s.etat !== 'actif') throw new Refus(400, 'Seul un sprint actif peut être terminé.');
    if (a.vers && (vers?.etat !== 'futur' || vers.projet !== p.id)) throw new Refus(400, 'Choisis un sprint à venir du même projet.');
    const tous = d.liste('ticket', p.id), rapport = avancement(s, p, tous, c.jour);
    for (const t of contenuSprint(s, tous)) if (!estFini(p, t)) modifier(d, c, t, { sprint: vers?.id ?? null });
    d.poser('sprint', { ...s, etat: 'clos', clos: c.maintenant, rapport });
  }],
  'sprint.supprimer': ['membre', (d, c, a) => { const s = exiger(d.lire('sprint', String(a.id)), 'Ce sprint'); if (s.etat !== 'futur') throw new Refus(400, 'Seul un sprint à venir peut être supprimé.'); for (const t of d.liste('ticket', s.projet)) if (t.sprint === s.id) modifier(d, c, t, { sprint: null }); d.oter('sprint', s.id); }],

  'version.enregistrer': ['membre', (d, c, a) => {
    const v = a.id ? exiger(d.lire('version', String(a.id)), 'Cette version') : null, p = projetDe(d, v?.projet ?? a.projet), nom = chaine(a.nom, 60, 'Le nom', true);
    if (d.liste('version', p.id).some((x) => x.id !== v?.id && normer(x.nom) === normer(nom))) throw new Refus(400, 'Une version porte déjà ce nom.');
    const x: Version = { id: v?.id ?? c.id(), projet: p.id, nom, desc: chaine(a.desc ?? '', 500, 'La description'), date: jourOuRien(a.date ?? null, 'Date'), publiee: a.publiee === true, cree: v?.cree ?? c.maintenant };
    d.poser('version', x); return x;
  }],
  'version.supprimer': ['membre', (d, _c, a) => { const v = exiger(d.lire('version', String(a.id)), 'Cette version'); for (const t of d.liste('ticket', v.projet)) if (t.version === v.id) d.poser('ticket', { ...t, version: null }); d.oter('version', v.id); }],

  'filtre.enregistrer': ['lecteur', (d, c, a) => { const f = a.id ? exiger(d.lire('filtre', String(a.id)), 'Ce filtre') : null; if (f && f.par !== c.moi.id) throw new Refus(403, 'Ce filtre n’est pas le tien.'); const x = { id: f?.id ?? c.id(), nom: chaine(a.nom, 80, 'Le nom', true), jql: chaine(a.jql, 2000, 'La requête'), par: c.moi.id, partage: a.partage === true, cree: f?.cree ?? c.maintenant }; d.poser('filtre', x); return x; }],
  'filtre.supprimer': ['lecteur', (d, c, a) => { const f = exiger(d.lire('filtre', String(a.id)), 'Ce filtre'); if (f.par !== c.moi.id && c.moi.role !== 'admin') throw new Refus(403, 'Ce filtre n’est pas le tien.'); d.oter('filtre', f.id); }],
  'notif.lire': ['lecteur', (d, c, a) => { for (const n of d.liste('notif')) { if (n.pour !== c.moi.id) continue; if (n.lu && n.t < c.maintenant - 30 * 864e5) d.oter('notif', n.id); else if (!n.lu && (!a.id || n.id === a.id)) d.poser('notif', { ...n, lu: true }); } }],

  'projet.creer': ['admin', (d, c, a) => {
    const id = chaine(a.cle, 10, 'La clé', true).toUpperCase();
    if (!/^[A-Z][A-Z0-9]{1,9}$/.test(id)) throw new Refus(400, 'La clé prend 2 à 10 lettres ou chiffres et commence par une lettre.');
    if (d.lire('projet', id)) throw new Refus(400, `La clé ${id} est déjà prise.`);
    const p: Projet = { id, nom: chaine(a.nom, 80, 'Le nom du projet', true), desc: '', couleur: COULEURS[d.liste('projet').length % COULEURS.length]!, colonnes: colonnesModele(String(a.modele), c.id), responsable: c.moi.id, compteur: 0, cree: c.maintenant };
    d.poser('projet', p); return p;
  }],
  'projet.modifier': ['admin', (d, c, a) => {
    const p = projetDe(d, a.id), n: Projet = { ...p };
    if ('nom' in a) n.nom = chaine(a.nom, 80, 'Le nom du projet', true);
    if ('desc' in a) n.desc = chaine(a.desc, 1000, 'La description');
    if ('couleur' in a) n.couleur = parmi(a.couleur, COULEURS, 'Couleur');
    if ('responsable' in a) n.responsable = a.responsable && d.lire('membre', String(a.responsable)) ? String(a.responsable) : null;
    if ('colonnes' in a) {
      n.colonnes = controlerColonnes(a.colonnes, c.id);
      d.poser('projet', n);
      for (const t of d.liste('ticket', p.id)) {
        const reste = n.colonnes.some((x) => x.id === t.statut), cat = colonneDe(p, t).cat, statut = reste ? t.statut : (n.colonnes.find((x) => x.cat === cat) ?? n.colonnes[0]!).id;
        const x: Ticket = { ...t, statut }, fini = estFini(n, x);
        if (!reste) d.tracer({ ticket: t.id, projet: p.id, par: c.moi.id, t: c.maintenant, champ: 'statut', de: colonneDe(p, t).nom, a: colonneDe(n, x).nom });
        if (!reste || fini !== !!t.resolu) d.poser('ticket', { ...x, resolu: fini ? t.resolu ?? c.maintenant : null });
      }
      for (const r of d.liste('regle', p.id)) if ((r.statut && !n.colonnes.some((x) => x.id === r.statut)) || (r.action === 'statut' && !n.colonnes.some((x) => x.id === r.valeur))) d.poser('regle', { ...r, actif: false });
    } else d.poser('projet', n);
  }],
  'projet.supprimer': ['admin', (d, _c, a) => {
    const p = projetDe(d, a.id); if (a.confirmation !== p.id) throw new Refus(400, `Écris ${p.id} pour confirmer.`);
    const cles2 = new Set(d.liste('ticket', p.id).map((t) => t.id));
    for (const n of d.liste('notif')) if (cles2.has(n.ticket)) d.oter('notif', n.id);
    for (const g of ['commentaire', 'ticket', 'sprint', 'version', 'regle'] as const) for (const x of d.liste(g, p.id)) d.oter(g, x.id);
    d.oter('projet', p.id);
  }],
  'regle.enregistrer': ['admin', (d, c, a) => { const r = a.id ? exiger(d.lire('regle', String(a.id)), 'Cette règle') : null, p = projetDe(d, r?.projet ?? a.projet); d.poser('regle', { id: r?.id ?? c.id(), projet: p.id, executions: r?.executions ?? 0, cree: r?.cree ?? c.maintenant, ...champsRegle(d, p, a) }); }],
  'regle.supprimer': ['admin', (d, _c, a) => d.oter('regle', exiger(d.lire('regle', String(a.id)), 'Cette règle').id)],

  'membre.modifier': ['admin', (d, _c, a) => {
    const m = exiger(d.lire('membre', String(a.id)), 'Ce membre'), n: Membre = { ...m, role: 'role' in a ? parmi(a.role, ['admin', 'membre', 'lecteur'] as const, 'Rôle') : m.role, actif: 'actif' in a ? a.actif === true : m.actif };
    if (m.role === 'admin' && m.actif && (n.role !== 'admin' || !n.actif) && d.liste('membre').filter((x) => x.role === 'admin' && x.actif).length < 2) throw new Refus(400, 'Il faut garder au moins un administrateur actif.');
    d.poser('membre', n);
  }],
  'profil.modifier': ['lecteur', (d, c, a) => d.poser('membre', { ...c.moi, nom: chaine(a.nom, 60, 'Ton nom', true).replace(/[[\]()]/g, ''), couleur: parmi(a.couleur, COULEURS, 'Couleur') })],
};
const NIVEAU: Record<Role, number> = { lecteur: 0, membre: 1, admin: 2 };
export function executer(d: Depot, c: Contexte, op: string, a: Args): unknown {
  const o = Object.hasOwn(OPERATIONS, op) ? OPERATIONS[op] : undefined;
  if (!o) throw new Refus(400, 'Opération inconnue.');
  if (NIVEAU[c.moi.role] < NIVEAU[o[0]]) throw new Refus(403, c.moi.role === 'lecteur' ? 'Ton accès est en lecture seule.' : 'Seul un administrateur peut faire ça.');
  return o[1](d, c, a);
}
