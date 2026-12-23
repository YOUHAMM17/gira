import { avancement } from './rapports.ts';
import { decaler, jourDe, type Colonne, type Commentaire, type Entites, type Genre, type Membre, type Projet, type Sprint, type Ticket, type Trace } from './types.ts';

/** Données de démonstration, entièrement fictives. Les dates se calent sur le jour de la visite. */
export function exemple(maintenant: number, moi: string): { entites: { [G in Genre]?: Entites[G][] }; traces: Trace[] } {
  const JOUR = 864e5, il = (n: number, h = 0) => maintenant - n * JOUR + h * 36e5, j = (n: number) => decaler(jourDe(maintenant), n);
  const col = (p: string, noms: [string, Colonne['cat'], number?][]): Colonne[] => noms.map(([nom, cat, max], i) => ({ id: `${p}${i}`, nom, cat, max: max ?? null }));
  const m = (id: string, nom: string, couleur: string): Membre => ({ id, nom, courriel: `${id}@exemple.test`, role: 'membre', couleur, actif: true });
  const membres = [m('amelie', 'Amélie Roy', '#c2257a'), m('karim', 'Karim Benali', '#177245'), m('sofia', 'Sofia Nguyen', '#8a3ffc'), m('marc', 'Marc-André Côté', '#b8470b')];
  const B: Projet = { id: 'BOUT', nom: 'Boutique en ligne', desc: 'Site d’achat, panier et paiement.', couleur: '#1d5fd1', colonnes: col('b', [['À faire', 'todo'], ['En cours', 'doing', 4], ['En revue', 'doing'], ['En test', 'doing', 3], ['Terminé', 'done']]), responsable: 'amelie', compteur: 0, cree: il(60) };
  const M: Projet = { id: 'MOB', nom: 'Application mobile', desc: 'iOS et Android.', couleur: '#8a3ffc', colonnes: col('m', [['À faire', 'todo'], ['En cours', 'doing'], ['Terminé', 'done']]), responsable: 'karim', compteur: 0, cree: il(40) };
  const s = (id: string, nom: string, but: string, d: number, f: number, etat: Sprint['etat']): Sprint => ({ id, projet: 'BOUT', nom, but, debut: etat === 'futur' ? null : j(d), fin: etat === 'futur' ? null : j(f), etat, cree: il(-d + 60), clos: etat === 'clos' ? il(-f) : null, rapport: null });
  const sprints = [s('s1', 'Sprint 1', 'Poser les bases du panier', -36, -23, 'clos'), s('s2', 'Sprint 2', 'Accélérer la recherche', -22, -9, 'clos'), s('s3', 'Sprint 3', 'Un paiement fiable sur tous les navigateurs', -8, 5, 'actif'), s('s4', 'Sprint 4', 'Livraison et retours', 0, 0, 'futur')];
  const versions = [{ id: 'v1', projet: 'BOUT', nom: '2.4', desc: 'Panier et recherche', date: j(-9), publiee: true, cree: il(50) }, { id: 'v2', projet: 'BOUT', nom: '2.5', desc: 'Nouveau paiement', date: j(12), publiee: false, cree: il(30) }];
  const tickets: Ticket[] = [], traces: Trace[] = [], commentaires: Commentaire[] = [];
  /** etapes : jours écoulés depuis chaque passage de colonne, dans l'ordre du tableau. */
  const T = (p: Projet, type: Ticket['type'], titre: string, cree: number, etapes: number[], o: Partial<Ticket> = {}) => {
    const num = ++p.compteur, id = `${p.id}-${num}`, c = p.colonnes, der = etapes.length ? etapes.at(-1)! : cree, i = etapes.length, rapporteur = o.rapporteur ?? 'amelie';
    const t: Ticket = { id, projet: p.id, num, type, titre, desc: '', statut: c[i]!.id, prio: 3, assigne: null, rapporteur, etiquettes: [], parent: null, sprint: null, points: null, debut: null, echeance: null, version: null, env: '', liens: [], suiveurs: [rapporteur], fichiers: [], rang: num * 1000, cree: il(cree), maj: il(der, 2), resolu: c[i]!.cat === 'done' ? il(der, 2) : null, ...o };
    traces.push({ ticket: id, projet: p.id, par: t.rapporteur, t: t.cree, champ: 'creation', de: '', a: titre });
    etapes.forEach((e, k) => traces.push({ ticket: id, projet: p.id, par: t.assigne ?? t.rapporteur, t: il(e, 2), champ: 'statut', de: c[k]!.nom, a: c[k + 1]!.nom }));
    tickets.push(t); return t;
  };
  const E1 = T(B, 'epic', 'Refonte du paiement', 34, [20], { debut: j(-20), echeance: j(12), assigne: 'amelie', prio: 5 }).id;
  const E2 = T(B, 'epic', 'Recherche plus rapide', 38, [36, 20, 15, 10], { debut: j(-36), echeance: j(-9), assigne: 'karim' }).id;
  const E3 = T(B, 'epic', 'Livraison et retours', 15, [], { debut: j(6), echeance: j(30) }).id;
  const vieux = (titre: string, sp: string, parent: string | null, points: number, fini: number, qui: string, type: Ticket['type'] = 'story') => T(B, type, titre, fini + 14, [fini + 7, fini + 3, fini + 1.5, fini], { sprint: sp, parent, points, assigne: qui, version: 'v1' });
  vieux('Garder le panier entre deux visites', 's1', null, 8, 32, 'karim'); vieux('Modifier la quantité depuis le panier', 's1', null, 3, 30, 'sofia'); vieux('Le panier perd un article au changement de langue', 's1', null, 5, 27, 'marc', 'bug'); vieux('Afficher les articles récents', 's1', null, 5, 25, 'karim');
  vieux('Indexer le catalogue chaque nuit', 's2', E2, 8, 18, 'karim', 'task'); vieux('Proposer des résultats pendant la frappe', 's2', E2, 8, 15, 'sofia'); vieux('La recherche ignore les accents', 's2', E2, 3, 13, 'marc', 'bug'); vieux('Filtrer par prix et par marque', 's2', E2, 5, 10, 'sofia');
  const st = (o: Partial<Ticket>): Partial<Ticket> => ({ sprint: 's3', parent: E1, version: 'v2', ...o });
  const carte = T(B, 'story', 'Payer avec une carte enregistrée', 16, [7, 4, 1], st({ prio: 4, points: 8, assigne: 'karim', desc: 'En tant que client, je veux choisir une carte déjà enregistrée pour payer plus vite.\n\n### Critères d’acceptation\n- [x] La liste montre les quatre derniers chiffres\n- [x] Une carte expirée ne peut pas être choisie\n- [ ] Un refus de la banque affiche un message clair' }));
  const safari = T(B, 'bug', 'Le bouton Payer ne réagit pas après un code promo sur Safari', 5, [3], st({ prio: 5, points: 5, assigne: moi, rapporteur: 'sofia', etiquettes: ['paiement', 'safari'], env: 'Safari 26, macOS, préproduction', echeance: j(1), suiveurs: [moi, 'sofia', 'amelie'], desc: '### Étapes pour reproduire\n1. Ajouter un article au panier\n2. Appliquer le code `PROMO10`\n3. Cliquer sur **Payer**\n\n### Résultat attendu\nLa page de paiement s’ouvre.\n\n### Résultat obtenu\nRien ne se passe. La console affiche :\n```\nTypeError: undefined is not an object (evaluating \'total.remise.id\')\n```' }));
  const e2e = T(B, 'task', 'Automatiser le parcours d’achat complet', 9, [], st({ prio: 4, points: 5, assigne: moi, etiquettes: ['playwright', 'non-régression'], desc: 'Couvrir le parcours de l’accueil à la confirmation, sur trois navigateurs.' }));
  safari.liens = [{ genre: 'bloque', id: e2e.id }];
  T(B, 'bug', 'Les taxes comptent deux fois pour une adresse au Québec', 6, [4, 1], st({ prio: 4, points: 3, assigne: 'marc', rapporteur: moi, etiquettes: ['paiement', 'taxes'], suiveurs: [moi, 'marc'] }));
  T(B, 'story', 'Afficher les frais de livraison avant le paiement', 14, [7, 5, 4, 3], st({ points: 5, assigne: 'sofia' })); T(B, 'task', 'Mettre à jour les données de test', 9, [8, 7, 6.5, 6], st({ points: 2, assigne: moi, parent: null, etiquettes: ['playwright'] }));
  T(B, 'bug', 'L’image du produit dépasse le cadre sur petit écran', 8, [6, 5, 4.5, 4], st({ prio: 2, points: 1, assigne: 'marc', parent: null })); T(B, 'story', 'Payer en deux versements', 12, [2], st({ points: 8, assigne: 'karim' })); T(B, 'task', 'Relire les courriels de confirmation', 7, [], st({ prio: 2, points: 2, assigne: 'amelie', echeance: j(4) }));
  T(B, 'story', 'Suivre un colis depuis le compte client', 13, [], { sprint: 's4', parent: E3, points: 8 }); T(B, 'story', 'Demander un retour en ligne', 12, [], { sprint: 's4', parent: E3, points: 5 });
  T(B, 'bug', 'Le courriel de reçu part en double', 4, [], { prio: 4, etiquettes: ['courriel'] }); T(B, 'story', 'Choisir un point de cueillette', 11, [], { parent: E3 }); T(B, 'task', 'Mesurer la vitesse de la page d’accueil', 10, [], { prio: 2, etiquettes: ['performance'] }); T(B, 'bug', 'Le menu reste ouvert après un clic à l’extérieur', 3, [], { prio: 1 }); T(B, 'story', 'Comparer deux produits', 20, [], { prio: 1 });
  for (const [titre, n] of [['Refus de la banque', 1], ['Carte expirée', 4]] as [string, number][]) T(B, 'sub', `Tester : ${titre.toLowerCase()}`, 8, titre.startsWith('Refus') ? [n] : [6, 5, 4.5, n], { parent: carte.id, assigne: moi });
  const E4 = T(M, 'epic', 'Connexion simplifiée', 30, [22], { debut: j(-22), echeance: j(20), assigne: 'karim' }).id;
  T(M, 'story', 'Se connecter avec l’empreinte digitale', 22, [6], { parent: E4, assigne: 'sofia', prio: 4 }); T(M, 'bug', 'L’application se ferme au retour de l’arrière-plan', 5, [2], { prio: 5, assigne: moi, rapporteur: 'karim', env: 'Android 16, Pixel 10', suiveurs: [moi, 'karim'] }); T(M, 'task', 'Préparer les captures pour les boutiques', 9, [], { echeance: j(8), assigne: 'amelie' }); T(M, 'story', 'Recevoir une notification d’expédition', 18, [12, 7], { assigne: 'karim' }); T(M, 'story', 'Mode sombre', 16, [], { prio: 2 });
  const com = (id: string, ticket: string, par: string, texte: string, h: number) => commentaires.push({ id, ticket, projet: ticket.split('-')[0]!, par, texte, t: maintenant - h * 36e5, modifie: null });
  com('c1', safari.id, 'sofia', 'Reproduit trois fois sur la préproduction. Sans code promo, tout va bien.', 60);
  com('c2', safari.id, 'karim', 'La remise arrive après le premier calcul du total. Je propose un correctif dans la journée.', 26);
  com('c3', safari.id, 'amelie', `@[Moi](${moi}) peux-tu confirmer le correctif sur Safari dès qu’il est en test ? Il bloque ${e2e.id}.`, 3);
  com('c4', carte.id, 'karim', 'Prêt pour les essais. Les cartes de test sont dans la documentation de l’équipe.', 20);
  for (const x of sprints) if (x.etat === 'clos') x.rapport = avancement({ ...x }, B, tickets, x.fin!);
  // Un sprint réel prévoit souvent plus qu'il ne livre.
  sprints[0]!.rapport!.total += 5; sprints[0]!.rapport!.jours = sprints[0]!.rapport!.jours.map((n) => n + 5);
  const n = (id: string, ticket: string, par: string, quoi: Entites['notif']['quoi'], detail: string, h: number): Entites['notif'] => ({ id, pour: moi, ticket, par, quoi, detail, t: maintenant - h * 36e5, lu: false });
  return {
    traces: traces.sort((a, b) => a.t - b.t),
    entites: {
      membre: membres, projet: [B, M], ticket: tickets, sprint: sprints, version: versions, commentaire: commentaires,
      notif: [n('n1', safari.id, 'amelie', 'mention', 'Peux-tu confirmer le correctif sur Safari dès qu’il est en test ?', 3), n('n2', 'MOB-3', 'karim', 'assigne', 'L’application se ferme au retour de l’arrière-plan', 48)],
      filtre: [{ id: 'f1', nom: 'Bogues ouverts', jql: 'type = Bogue AND statusCategory != Terminé ORDER BY priority DESC', par: 'amelie', partage: true, cree: il(20) }, { id: 'f2', nom: 'À livrer cette semaine', jql: 'due >= startOfDay() AND due <= 7d ORDER BY due ASC', par: 'amelie', partage: true, cree: il(19) }],
      regle: [{ id: 'r1', projet: 'BOUT', nom: 'Rendre un bogue en test à son rapporteur', actif: true, quand: 'statut', statut: 'b3', type: 'bug', action: 'assigner', valeur: 'rapporteur', executions: 6, cree: il(25) }],
    },
  };
}
