# Gira : consignes pour Claude Code

Suivi de tickets. Vue 3 et TypeScript dans `client/`, Worker Cloudflare et Durable Object SQLite dans `serveur/`, règles métier dans `moteur/`.

## Vérifier son travail

- `npm run types && npm test` après chaque changement
- `npm run test:e2e` avant de publier. Chaque test ouvre sa propre démo ; un seul utilise l'espace « principal ».

## Règles

- Code, commentaires, messages et commits en français.
- `moteur/` reste pur : aucun import de Vue, du navigateur ou de Cloudflare. L'heure et les identifiants viennent du contexte.
- Toute écriture passe par une opération de `moteur/operations.ts`, avec son rôle minimal. Le navigateur n'est jamais cru.
- `serveur/index.ts` n'exporte que le Worker et la classe `Espace` : Cloudflare refuse tout autre export.
- Le texte saisi passe par `rendreTexte()`, seul endroit relié à `v-html`.
- Changer une table impose une migration qui garde les données. Ne jamais renommer la classe `Espace` ni l'étiquette `v1`.
- Un test s'appuie sur le rôle ou le libellé. Aucune pause fixe.

## À ne jamais faire

- Mettre une vraie donnée d'entreprise, un logo, un nom d'employeur ou un mot de passe dans le dépôt.
- Reprendre un logo, une icône ou un texte d'Atlassian.
