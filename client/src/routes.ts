import { createRouter, createWebHistory } from 'vue-router';
import { S, charger } from './magasin.ts';

export const ONGLETS = [['resume', 'Résumé'], ['chronologie', 'Chronologie'], ['backlog', 'Backlog'], ['tableau', 'Tableau'], ['calendrier', 'Calendrier'], ['liste', 'Liste'], ['rapports', 'Rapports'], ['versions', 'Versions'], ['parametres', 'Paramètres']] as const;
export const routeur = createRouter({
  history: createWebHistory(),
  scrollBehavior: (vers, de, garde) => garde ?? (vers.path === de.path ? false : { top: 0 }),
  routes: [
    { path: '/connexion', component: () => import('./vues/Connexion.vue'), meta: { libre: true, titre: 'Connexion' } },
    { path: '/invitation/:code', component: () => import('./vues/Connexion.vue'), meta: { libre: true, titre: 'Invitation' } },
    { path: '/', component: () => import('./vues/PourToi.vue'), meta: { titre: 'Pour toi' } },
    { path: '/projets', component: () => import('./vues/Projets.vue'), meta: { titre: 'Projets' } },
    { path: '/projet/:projet/:onglet?', component: () => import('./vues/Projet.vue') },
    { path: '/ticket/:id', component: () => import('./vues/PageTicket.vue') },
    { path: '/recherche', component: () => import('./vues/Recherche.vue'), meta: { titre: 'Recherche' } },
    { path: '/equipe', component: () => import('./vues/Equipe.vue'), meta: { titre: 'Équipe' } },
    { path: '/profil', component: () => import('./vues/Profil.vue'), meta: { titre: 'Profil' } },
    { path: '/:reste(.*)*', redirect: '/' },
  ],
});
routeur.beforeEach(async (vers) => {
  if (!S.pret && !vers.meta.libre && !(await charger())) return { path: '/connexion', query: vers.fullPath === '/' ? {} : { suite: vers.fullPath } };
  return true;
});
routeur.afterEach((v) => { document.title = v.meta.titre ? `${String(v.meta.titre)} | Gira` : v.params.id ? `${String(v.params.id)} | Gira` : v.params.projet ? `${String(v.params.projet)} | Gira` : 'Gira'; });
