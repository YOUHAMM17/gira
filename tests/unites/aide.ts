import { executer, type Depot } from '../../moteur/operations.ts';
import type { Entites, Genre, Membre, Projet, Role, Ticket, Trace } from '../../moteur/types.ts';

/** Dépôt en mémoire : le moteur s'essaie sans serveur ni base. */
export function monde() {
  const m = new Map<string, unknown>(), traces: Trace[] = [];
  let n = 0;
  const depot: Depot = {
    lire: <G extends Genre>(g: G, id: string) => m.get(`${g}/${id}`) as Entites[G] | undefined,
    liste: <G extends Genre>(g: G, projet?: string) => [...m].filter(([k, v]) => k.startsWith(`${g}/`) && (projet === undefined || (v as { projet?: string }).projet === projet)).map(([, v]) => v as Entites[G]),
    poser: (g, e) => { m.set(`${g}/${e.id}`, e); }, oter: (g, id) => { m.delete(`${g}/${id}`); }, tracer: (t) => { traces.push(t); },
  };
  const membre = (id: string, role: Role): Membre => { const x = { id, nom: id, courriel: `${id}@exemple.test`, role, couleur: '#1d5fd1', actif: true }; depot.poser('membre', x); return x; };
  const gens = { ada: membre('ada', 'admin'), max: membre('max', 'membre'), lea: membre('lea', 'lecteur') };
  const w = {
    depot, traces, maintenant: new Date(2026, 11, 10, 12).getTime(), jour: '2026-12-10',
    faire: <T = unknown>(op: string, args: Record<string, unknown> = {}, qui: keyof typeof gens = 'ada') => executer(depot, { moi: depot.lire('membre', gens[qui].id)!, maintenant: w.maintenant, jour: w.jour, id: () => `x${++n}` }, op, args) as T,
    ticket: (o: Record<string, unknown>, qui: keyof typeof gens = 'ada') => w.faire<Ticket>('ticket.creer', { ticket: { projet: 'GI', titre: 'Un ticket', ...o } }, qui),
    lire: (id: string) => depot.lire('ticket', id)!, projet: () => depot.lire('projet', 'GI')!, statut: (nom: string) => w.projet().colonnes.find((c) => c.nom === nom)!.id,
  };
  w.faire<Projet>('projet.creer', { cle: 'gi', nom: 'Gira', modele: 'qa' });
  return w;
}
