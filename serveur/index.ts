import { Espace } from './espace.ts';
import { repondreIa } from './ia.ts';
import { json, temoinDe } from './reponses.ts';
import { Refus } from '../moteur/types.ts';

export { Espace };
export interface Env { ESPACE: DurableObjectNamespace<Espace>; SITE: Fetcher; AI?: Ai; DEBIT_DEMO?: RateLimit; DEBIT_IA?: RateLimit }

const hasard = () => [...crypto.getRandomValues(new Uint8Array(15))].map((b) => b.toString(36).padStart(2, '0')).join('');

/** Le témoin de session a la forme « espace.jeton ». L'espace choisit la base ; le jeton y est vérifié. */
export default {
  async fetch(r: Request, env: Env): Promise<Response> {
    const url = new URL(r.url), ip = r.headers.get('cf-connecting-ip') ?? 'local';
    if (!url.pathname.startsWith('/api/')) return env.SITE.fetch(r);
    try {
      // Une écriture ou une connexion temps réel ne vient que de nos propres pages.
      const temps = r.headers.get('upgrade')?.toLowerCase() === 'websocket';
      if ((r.method !== 'GET' || temps) && r.headers.get('origin') !== url.origin) throw new Refus(403, 'Origine refusée.');
      const [nom] = temoinDe(r).split('.');
      let espace = nom && /^(principal|demo-[a-z0-9]{30})$/.test(nom) ? nom : 'principal';
      if (url.pathname === '/api/demo' && r.method === 'POST') {
        if (env.DEBIT_DEMO && !(await env.DEBIT_DEMO.limit({ key: ip })).success) throw new Refus(429, 'Trop de démos ouvertes. Attends une minute.');
        espace = `demo-${hasard()}`;
      } else if (/^\/api\/(connexion|installer|invitation)/.test(url.pathname)) espace = 'principal';
      const objet = env.ESPACE.get(env.ESPACE.idFromName(espace));
      if (url.pathname.startsWith('/api/ia/') && r.method === 'POST') {
        const ok = await objet.fetch(new Request(new URL('/api/moi', url), { headers: r.headers }));
        if (!ok.ok) return ok;
        if (env.DEBIT_IA && !(await env.DEBIT_IA.limit({ key: temoinDe(r) })).success) throw new Refus(429, 'Trop de demandes à l’IA. Attends une minute.');
        return json(200, await repondreIa(env, url.pathname.slice(8), await r.text()));
      }
      const entetes = new Headers(r.headers); entetes.set('x-espace', espace);
      return await objet.fetch(new Request(r, { headers: entetes }));
    } catch (e) {
      if (e instanceof Refus) return json(e.code, { erreur: e.message });
      console.error(e); return json(500, { erreur: 'Le serveur a rencontré une erreur.' });
    }
  },
} satisfies ExportedHandler<Env>;
