export type TypeTicket = 'epic' | 'story' | 'task' | 'bug' | 'sub';
export type Categorie = 'todo' | 'doing' | 'done';
export type Role = 'admin' | 'membre' | 'lecteur';
export type Priorite = 1 | 2 | 3 | 4 | 5;
export type GenreLien = 'bloque' | 'lie' | 'doublon';

export interface Colonne { id: string; nom: string; cat: Categorie; max: number | null }
export interface Projet { id: string; nom: string; desc: string; couleur: string; colonnes: Colonne[]; responsable: string | null; compteur: number; cree: number }
export interface Fichier { id: string; nom: string; type: string; taille: number; par: string; t: number }
export interface Ticket {
  id: string; projet: string; num: number; type: TypeTicket; titre: string; desc: string; statut: string; prio: Priorite;
  assigne: string | null; rapporteur: string; etiquettes: string[]; parent: string | null; sprint: string | null; points: number | null;
  debut: string | null; echeance: string | null; version: string | null; env: string;
  liens: { genre: GenreLien; id: string }[]; suiveurs: string[]; fichiers: Fichier[];
  rang: number; cree: number; maj: number; resolu: number | null;
}
export type Unite = 'points' | 'tickets';
export interface RapportSprint { unite: Unite; total: number; fait: number; duree: number; jours: number[] }
export interface Sprint { id: string; projet: string; nom: string; but: string; debut: string | null; fin: string | null; etat: 'futur' | 'actif' | 'clos'; cree: number; clos: number | null; rapport: RapportSprint | null }
export interface Version { id: string; projet: string; nom: string; desc: string; date: string | null; publiee: boolean; cree: number }
export interface Filtre { id: string; nom: string; jql: string; par: string; partage: boolean; cree: number }
export type Declencheur = 'creation' | 'statut' | 'assigne';
export type Action = 'assigner' | 'prio' | 'etiquette' | 'statut' | 'commenter';
export interface Regle { id: string; projet: string; nom: string; actif: boolean; quand: Declencheur; statut: string | null; type: TypeTicket | null; action: Action; valeur: string; executions: number; cree: number }
export interface Notif { id: string; pour: string; ticket: string; par: string; quoi: 'assigne' | 'statut' | 'commentaire' | 'mention'; detail: string; t: number; lu: boolean }
export interface Commentaire { id: string; ticket: string; projet: string; par: string; texte: string; t: number; modifie: number | null }
export interface Trace { ticket: string; projet: string; par: string; t: number; champ: string; de: string; a: string }
export interface Membre { id: string; nom: string; courriel: string; role: Role; couleur: string; actif: boolean }

export interface Entites { projet: Projet; ticket: Ticket; sprint: Sprint; version: Version; filtre: Filtre; regle: Regle; notif: Notif; commentaire: Commentaire; membre: Membre }
export type Genre = keyof Entites;
/** Changements envoyés à toutes les pages ouvertes. */
export interface Changements { maj: { [G in Genre]?: Entites[G][] }; sup: { [G in Genre]?: string[] } }

export const TYPES: Record<TypeTicket, string> = { epic: 'Épopée', story: 'Récit', task: 'Tâche', bug: 'Bogue', sub: 'Sous-tâche' };
export const PRIORITES: Record<Priorite, string> = { 5: 'Très haute', 4: 'Haute', 3: 'Moyenne', 2: 'Basse', 1: 'Très basse' };
export const CATEGORIES: Record<Categorie, string> = { todo: 'À faire', doing: 'En cours', done: 'Terminé' };
export const ROLES: Record<Role, string> = { admin: 'Administrateur', membre: 'Membre', lecteur: 'Lecteur' };
export const LIENS: Record<GenreLien, [string, string]> = { bloque: ['bloque', 'est bloqué par'], lie: ['est lié à', 'est lié à'], doublon: ['est un doublon de', 'a pour doublon'] };
export const COULEURS = ['#1d5fd1', '#8a3ffc', '#c2257a', '#b8470b', '#177245', '#0e7490', '#5b6472', '#a3271f'];

export class Refus extends Error {
  constructor(public code: number, message: string) { super(message); }
}
export const normer = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'");
/** Dates sans heure, toujours locales : « 2026-12-23 ». */
export const jourDe = (t: number | Date) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dateDe = (j: string) => { const [a, m, d] = j.split('-').map(Number); return new Date(a!, m! - 1, d!); };
export const decaler = (j: string, n: number) => { const d = dateDe(j); d.setDate(d.getDate() + n); return jourDe(d); };
export const ecart = (a: string, b: string) => Math.round((dateDe(b).getTime() - dateDe(a).getTime()) / 864e5);
export const colonneDe = (p: Projet, t: Pick<Ticket, 'statut'>) => p.colonnes.find((c) => c.id === t.statut) ?? p.colonnes[0]!;
export const estFini = (p: Projet, t: Pick<Ticket, 'statut'>) => colonneDe(p, t).cat === 'done';
