import { CATEGORIES, PRIORITES, TYPES, type Priorite, type Ticket, type TypeTicket } from '../../../moteur/types.ts';
import { E, S, actifs, sprintsDe, ticketsDe, versionsDe } from '../magasin.ts';

export const optPrio = ([5, 4, 3, 2, 1] as Priorite[]).map((v) => ({ v, nom: PRIORITES[v] }));
export const optTypes = (sous = false) => (Object.keys(TYPES) as TypeTicket[]).filter((v) => sous || v !== 'sub').map((v) => ({ v, nom: TYPES[v] }));
export const optGens = (vide = true) => [...(vide ? [{ v: null as string | null, nom: 'Non assigné' }] : []), ...actifs.value.map((m) => ({ v: m.id as string | null, nom: m.nom + (m.id === S.moi && m.nom !== 'Moi' ? ' (moi)' : '') }))];
export const optStatuts = (p: string) => (E.projet.get(p)?.colonnes ?? []).map((c) => ({ v: c.id, nom: c.nom, cat: c.cat, aide: c.nom === CATEGORIES[c.cat] ? undefined : CATEGORIES[c.cat] }));
export const optSprints = (p: string, actuel?: string | null) => [{ v: null as string | null, nom: 'Backlog' }, ...sprintsDe(p).filter((s) => s.etat !== 'clos' || s.id === actuel).map((s) => ({ v: s.id as string | null, nom: s.nom, aide: s.etat === 'actif' ? 'Actif' : s.etat === 'clos' ? 'Clos' : undefined }))];
export const optVersions = (p: string) => [{ v: null as string | null, nom: 'Aucune' }, ...versionsDe(p).map((s) => ({ v: s.id as string | null, nom: s.nom, aide: s.publiee ? 'Publiée' : undefined }))];
export const optParents = (t: Pick<Ticket, 'projet' | 'type' | 'id'>) => [...(t.type === 'sub' ? [] : [{ v: null as string | null, nom: 'Aucun' }]), ...ticketsDe(t.projet).filter((x) => x.id !== t.id && (t.type === 'sub' ? x.type !== 'epic' && x.type !== 'sub' : x.type === 'epic')).map((x) => ({ v: x.id as string | null, nom: x.titre, aide: x.id }))];
