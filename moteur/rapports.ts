import { decaler, ecart, estFini, jourDe, type Projet, type RapportSprint, type Sprint, type Ticket, type Trace, type Unite } from './types.ts';

const poids = (u: Unite) => (t: Ticket) => (u === 'points' ? t.points ?? 0 : 1);
const somme = (l: Ticket[], f: (t: Ticket) => number) => l.reduce((a, t) => a + f(t), 0);
export const uniteDe = (l: Ticket[]): Unite => (l.some((t) => (t.points ?? 0) > 0) ? 'points' : 'tickets');
export const contenuSprint = (s: Sprint, tickets: Ticket[]) => tickets.filter((t) => t.sprint === s.id && t.type !== 'epic' && t.type !== 'sub');

/** Travail restant à la fin de chaque jour. jours[0] est la valeur de départ. */
export function avancement(s: Sprint, p: Projet, tickets: Ticket[], aujourdhui: string): RapportSprint {
  if (s.rapport) return s.rapport;
  const l = contenuSprint(s, tickets), unite = uniteDe(l), w = poids(unite), total = somme(l, w);
  const debut = s.debut ?? aujourdhui, duree = Math.max(1, ecart(debut, s.fin ?? debut) + 1), jours = [total];
  for (let i = 0; i < duree; i++) {
    const j = decaler(debut, i);
    if (j > aujourdhui) break;
    jours.push(total - somme(l.filter((t) => t.resolu && jourDe(t.resolu) <= j), w));
  }
  return { unite, total, fait: somme(l.filter((t) => estFini(p, t)), w), duree, jours };
}

export interface PointFlux { jour: string; parColonne: Record<string, number> }
/** Flux cumulatif : combien de tickets dans chaque colonne, à la fin de chaque jour. */
export function flux(p: Projet, tickets: Ticket[], traces: Trace[], aujourdhui: string, nbJours: number): PointFlux[] {
  const parNom = new Map(p.colonnes.map((c) => [c.nom, c.id]));
  const suivi = tickets.filter((t) => t.projet === p.id && t.type !== 'epic' && t.type !== 'sub').map((t) => ({
    t, hist: traces.filter((h) => h.ticket === t.id && h.champ === 'statut').sort((a, b) => a.t - b.t),
  }));
  return Array.from({ length: nbJours }, (_, i) => {
    const jour = decaler(aujourdhui, i - nbJours + 1), parColonne: Record<string, number> = Object.fromEntries(p.colonnes.map((c) => [c.id, 0]));
    for (const { t, hist } of suivi) {
      if (jourDe(t.cree) > jour) continue;
      // L'état du jour est l'arrivée du dernier changement passé, sinon le départ du premier à venir.
      const passe = hist.filter((h) => jourDe(h.t) <= jour).at(-1), venir = hist.find((h) => jourDe(h.t) > jour);
      const id = passe ? parNom.get(passe.a) : venir ? parNom.get(venir.de) : t.statut;
      const c = p.colonnes.find((x) => x.id === id) ?? p.colonnes.find((x) => x.id === t.statut) ?? p.colonnes[0]!;
      parColonne[c.id]!++;
    }
    return { jour, parColonne };
  });
}

/** Médiane, en jours, entre la création et la fin des tickets terminés. */
export function delaiMedian(tickets: Ticket[]): number | null {
  const l = tickets.filter((t) => t.resolu).map((t) => (t.resolu! - t.cree) / 864e5).sort((a, b) => a - b);
  if (!l.length) return null;
  const m = l.length >> 1;
  return l.length % 2 ? l[m]! : (l[m - 1]! + l[m]!) / 2;
}
