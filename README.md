# Gira

Suivi de tickets, de sprints et de bogues, en temps réel. Projet personnel, sans lien avec Atlassian : le code, le nom et l'habillage sont propres à Gira. Les données de démonstration sont fictives.

## Ce que ça fait

- **Tableau** kanban et scrum : glisser-déposer, couloirs, limites par colonne, sprints
- **Backlog, chronologie, calendrier, liste, rapports** (travail restant, vélocité, flux cumulatif), **versions**
- **Recherche en JQL**, avec suggestions, filtres enregistrés, modification par lot et export CSV
- **Tickets** : épopées, sous-tâches, liens, mentions, images collées, historique
- **Règles automatiques**, par exemple rendre un bogue en test à son rapporteur
- **Comptes** par invitation, avec trois rôles, et une **démo sans compte** : un espace jetable par visiteur
- **Import CSV** depuis Jira
- **IA** : des notes deviennent un ticket, un ticket devient un test Playwright (modèle ouvert, quota gratuit)

## Mettre en ligne, gratuitement

1. Sur [dash.cloudflare.com](https://dash.cloudflare.com) : **Workers & Pages**, **Create application**, **GitHub**, puis ce dépôt.
2. Garder le nom `gira`, vider **Build command**, garder `npx wrangler deploy`, puis **Save and Deploy**.
3. Ouvrir l'adresse en `workers.dev` et **créer tout de suite le compte administrateur** : le premier arrivé le devient.

Ensuite, chaque envoi sur `main` met Gira à jour. La base vit dans Cloudflare et ne dépend pas du dépôt.

## Développer

```bash
npm install
```

```bash
npm run dev
```

L'IA est coupée en local, car elle exige un compte Cloudflare. `npm run verifier` lance les types, les tests du moteur et les tests Playwright.

## Limites connues

- Pas de courriel : ni notification, ni mot de passe oublié. Un administrateur peut désactiver un compte et inviter de nouveau, avec une autre adresse.
- Images seulement en pièce jointe, 1,5 Mo au plus.
- Toute l'équipe voit tous les projets.
- Le navigateur charge tous les tickets : prévu pour quelques milliers, pas pour des centaines de milliers.
