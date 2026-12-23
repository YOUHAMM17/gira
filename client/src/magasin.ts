import { computed, reactive, shallowReactive } from 'vue';
import type { ContexteJql } from '../../moteur/jql.ts';
import { LIENS, colonneDe, estFini, jourDe, type Changements, type Entites, type Genre, type Ticket } from '../../moteur/types.ts';

/** Copie locale de l'espace, tenue à jour par le serveur en temps réel. */
type Tables = { [G in Genre]: Map<string, Entites[G]> };
export const E: Tables = { projet: shallowReactive(new Map()), ticket: shallowReactive(new Map()), sprint: shallowReactive(new Map()), version: shallowReactive(new Map()), filtre: shallowReactive(new Map()), regle: shallowReactive(new Map()), notif: shallowReactive(new Map()), commentaire: shallowReactive(new Map()), membre: shallowReactive(new Map()) };
export const S = reactive({ pret: false, moi: '', demo: false, presence: [] as string[], coupe: false, messages: [] as { id: number; texte: string; erreur: boolean; vers?: string }[], creer: null as null | Partial<Ticket>, jour: jourDe(Date.now()), version: 0 });
setInterval(() => { S.jour = jourDe(Date.now()); }, 60_000);

let nMsg = 0;
export function dire(texte: string, erreur = false, vers?: string) {
  const id = ++nMsg; S.messages.push({ id, texte, erreur, vers });
  setTimeout(() => { S.messages = S.messages.filter((m) => m.id !== id); }, erreur ? 7000 : 5000);
}
export class ErreurApi extends Error { constructor(public code: number, m: string) { super(m); } }
export async function api<T = unknown>(chemin: string, corps?: unknown, type?: string): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${chemin}`, corps === undefined ? { headers: { 'x-jour': jourDe(Date.now()) } } : { method: 'POST', headers: { 'content-type': type ?? 'application/json', 'x-jour': jourDe(Date.now()) }, body: type ? (corps as Blob) : JSON.stringify(corps) }); } catch { throw new ErreurApi(0, 'Pas de connexion. Rien n’a été enregistré.'); }
  const o = await r.json().catch(() => ({ erreur: 'Réponse illisible du serveur.' })) as { erreur?: string };
  if (!r.ok) { if (r.status === 401 && S.pret) location.assign('/connexion'); throw new ErreurApi(r.status, o.erreur ?? 'Erreur du serveur.'); }
  return o as T;
}

const vus = new Map<string, number>();
export const ecouteurs = new Set<(c: Changements) => void>();
function appliquer(c: Changements & { n: number }) {
  for (const g of Object.keys(c.maj) as Genre[]) for (const e of c.maj[g]!) { const k = `${g}/${e.id}`; if ((vus.get(k) ?? 0) > c.n) continue; vus.set(k, c.n); (E[g] as Map<string, unknown>).set(e.id, e); }
  for (const g of Object.keys(c.sup) as Genre[]) for (const id of c.sup[g]!) { vus.set(`${g}/${id}`, c.n); E[g].delete(id); }
  S.version++; ecouteurs.forEach((f) => f(c));
}
export async function charger(): Promise<boolean> {
  try {
    const o = await api<Changements & { n: number; moi: string; demo: boolean }>('etat');
    for (const g of Object.keys(o.maj) as Genre[]) { const garde = new Set(o.maj[g]!.map((e) => e.id)); for (const id of [...E[g].keys()]) if (!garde.has(id)) E[g].delete(id); }
    S.moi = o.moi; S.demo = o.demo; appliquer(o);
    if (!S.pret) { S.pret = true; brancher(); }
    return true;
  } catch (e) { if (e instanceof ErreurApi && e.code === 401) return false; dire((e as Error).message, true); return S.pret; }
}
let essais = 0;
function brancher() {
  const w = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/temps-reel`);
  let vie = 0;
  w.onopen = () => { if (essais) void charger(); essais = 0; S.coupe = false; vie = window.setInterval(() => w.send('ping'), 45_000); };
  w.onmessage = (m) => { if (m.data === 'pong') return; const o = JSON.parse(String(m.data)) as { genre: string; ids: string[] } & Changements & { n: number }; if (o.genre === 'presence') S.presence = o.ids; else appliquer(o); };
  w.onclose = (e) => { clearInterval(vie); if (e.code === 4001 || e.code === 4002) { location.assign('/connexion'); return; } essais++; if (essais > 1) S.coupe = true; setTimeout(brancher, Math.min(30_000, 800 * 2 ** essais)); };
}
export async function agir<T = unknown>(op: string, args: Record<string, unknown> = {}): Promise<T | undefined> {
  // L'écran suit tout de suite ; si le serveur refuse, l'ancienne valeur revient.
  const id = String(args.id ?? ''), avant = ['ticket.modifier', 'ticket.deplacer'].includes(op) ? E.ticket.get(id) : undefined;
  let provisoire: Ticket | undefined;
  if (avant) {
    const a = E.ticket.get(String(args.apres ?? '')), b = E.ticket.get(String(args.avant ?? ''));
    provisoire = { ...avant, ...(args.champs as Partial<Ticket>), ...(op === 'ticket.deplacer' && { rang: a && b ? (a.rang + b.rang) / 2 : a ? a.rang + 1 : b ? b.rang - 1 : avant.rang }) };
    E.ticket.set(id, provisoire);
  }
  try { const r = await api<Changements & { n: number; resultat: T }>('op', { op, args }); appliquer(r); return r.resultat ?? (true as T); }
  catch (e) { if (avant && E.ticket.get(id) === provisoire) E.ticket.set(id, avant); dire((e as Error).message, true); return undefined; }
}
export async function joindre(ticket: string, f: File): Promise<string | undefined> {
  try { const b = await reduire(f), r = await api<Changements & { n: number; resultat: { id: string } }>(`fichier?ticket=${ticket}&nom=${encodeURIComponent(f.name || 'capture.png')}`, b, b.type); appliquer(r); return r.resultat.id; }
  catch (e) { dire((e as Error).message, true); return undefined; }
}
/** Une grande capture est redessinée à 2000 px au plus, ce qui efface aussi ses métadonnées. */
async function reduire(f: File): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) throw new Error('Seules les images PNG, JPEG, WebP et GIF sont acceptées.');
  if (f.type === 'image/gif') return f;
  const i = await createImageBitmap(f).catch(() => { throw new Error('Cette image est illisible.'); });
  for (const [max, q] of [[2000, .9], [1600, .8], [1200, .7]] as const) {
    const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q)); if (b && b.size < 1_500_000) return b;
  }
  throw new Error('L’image reste trop lourde.');
}

/* ---- Lectures partagées ---- */
export const moi = computed(() => E.membre.get(S.moi));
export const admin = computed(() => moi.value?.role === 'admin');
export const lecteur = computed(() => moi.value?.role === 'lecteur');
export const actifs = computed(() => [...E.membre.values()].filter((m) => m.actif).sort((a, b) => (a.id === S.moi ? -1 : b.id === S.moi ? 1 : a.nom.localeCompare(b.nom, 'fr'))));
export const projets = computed(() => [...E.projet.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
export const parRang = (a: Ticket, b: Ticket) => a.rang - b.rang || a.num - b.num;
export const ticketsDe = (p: string) => [...E.ticket.values()].filter((t) => t.projet === p).sort(parRang);
export const sprintsDe = (p: string) => [...E.sprint.values()].filter((s) => s.projet === p).sort((a, b) => a.cree - b.cree);
export const versionsDe = (p: string) => [...E.version.values()].filter((s) => s.projet === p).sort((a, b) => a.cree - b.cree);
export const colonne = (t: Ticket) => colonneDe(E.projet.get(t.projet)!, t);
export const fini = (t: Ticket) => { const p = E.projet.get(t.projet); return !!p && estFini(p, t); };
export const nomDe = (id: string | null | undefined) => (!id ? 'Non assigné' : id.startsWith('regle:') ? `Règle « ${id.slice(6)} »` : E.membre.get(id)?.nom ?? 'Ancien membre');
export const liensDe = (t: Ticket) => [
  ...t.liens.map((l) => ({ genre: l.genre, mot: LIENS[l.genre][0], autre: l.id, de: t.id, vers: l.id, bloquant: false })),
  ...[...E.ticket.values()].flatMap((o) => o.liens.filter((l) => l.id === t.id).map((l) => ({ genre: l.genre, mot: LIENS[l.genre][1], autre: o.id, de: o.id, vers: t.id, bloquant: l.genre === 'bloque' && !fini(o) }))),
].filter((l) => E.ticket.has(l.autre));
/** Tickets arrêtés par un autre, calculés une seule fois pour tout l'écran. */
export const bloques = computed(() => new Set([...E.ticket.values()].filter((t) => !fini(t)).flatMap((t) => t.liens.filter((l) => l.genre === 'bloque').map((l) => l.id))));
export const contexteJql = (): ContexteJql => ({ moi: S.moi, maintenant: Date.now(), projets: E.projet, membres: E.membre, sprints: E.sprint, versions: E.version, tickets: E.ticket });

export const memo = { lire<T>(k: string, d: T): T { try { const v = localStorage.getItem(`gira.${k}`); return v === null ? d : (JSON.parse(v) as T); } catch { return d; } }, ecrire(k: string, v: unknown) { try { localStorage.setItem(`gira.${k}`, JSON.stringify(v)); } catch { /* stockage refusé */ } } };
export const recents = reactive({ l: memo.lire<string[]>('recents', []), noter(id: string) { this.l = [id, ...this.l.filter((x) => x !== id)].slice(0, 12); memo.ecrire('recents', this.l); } });
export const quand = (t: number) => { const s = (Date.now() - t) / 1000; if (s < 60) return 'à l’instant'; if (s < 3600) return `il y a ${Math.floor(s / 60)} min`; if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`; const j = Math.floor(s / 86400); return j < 8 ? `il y a ${j} j` : new Date(t).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' }); };
export const court = (j: string | null) => (j ? new Date(`${j}T12:00`).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }).replace('.', '') : '');
export const pl = (n: number, mot: string) => `${n} ${n > 1 ? mot.split(' ').map((m) => `${m}s`).join(' ') : mot}`;
