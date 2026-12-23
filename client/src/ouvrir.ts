import { routeur } from './routes.ts';
/** Un ticket s'ouvre par-dessus la vue en cours ; l'adresse reste partageable. */
export const ouvrirTicket = (id: string) => routeur.push({ query: { ...routeur.currentRoute.value.query, ticket: id } });
export const fermerTicket = () => { const { ticket: _, ...query } = routeur.currentRoute.value.query; void routeur.push({ query }); };
