import { DurableObject } from 'cloudflare:workers';
import { exemple } from '../moteur/exemple.ts';
import { executer, type Depot } from '../moteur/operations.ts';
import { COULEURS, Refus, jourDe, type Changements, type Entites, type Fichier, type Genre, type Membre, type Role, type Trace } from '../moteur/types.ts';
import { empreinte, hacher, jeton, pareils } from './acces.ts';
import type { Env } from './index.ts';
import { TEMOIN, json, temoinDe } from './reponses.ts';

const JOUR = 864e5, DUREE = 30 * JOUR, DEMO = 7 * JOUR, IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], TAILLE = 1_500_000;
const GENRES = ['projet', 'ticket', 'sprint', 'version', 'filtre', 'regle'] as const;

/** Un espace = une base SQLite et ses connexions temps réel. « principal » pour l'équipe, un espace jetable par démo. */
export class Espace extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  private pret = false;
  private dernier = 0;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Répond au signal de vie sans réveiller l'espace.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  /** Numéro croissant : une page ignore une réponse plus vieille que ce qu'elle affiche. */
  private numero() { return (this.dernier = Math.max(this.dernier + 1, Date.now())); }

  /** Les tables ne sont créées qu'à la première vraie écriture : une adresse au hasard n'occupe rien. */
  private installee(): boolean {
    if (this.pret) return true;
    return (this.pret = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'membres'").toArray().length > 0);
  }
  private installer() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS entites (genre TEXT NOT NULL, id TEXT NOT NULL, projet TEXT NOT NULL DEFAULT '', donnees TEXT NOT NULL, PRIMARY KEY (genre, id)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS par_projet ON entites (genre, projet);
      CREATE TABLE IF NOT EXISTS traces (n INTEGER PRIMARY KEY AUTOINCREMENT, ticket TEXT NOT NULL, projet TEXT NOT NULL, par TEXT NOT NULL, t INTEGER NOT NULL, champ TEXT NOT NULL, de TEXT NOT NULL, a TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS traces_ticket ON traces (ticket); CREATE INDEX IF NOT EXISTS traces_projet ON traces (projet, t);
      CREATE TABLE IF NOT EXISTS membres (id TEXT PRIMARY KEY, nom TEXT NOT NULL, courriel TEXT NOT NULL UNIQUE, sel TEXT NOT NULL, hache TEXT NOT NULL, role TEXT NOT NULL, couleur TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS sessions (hache TEXT PRIMARY KEY, membre TEXT NOT NULL, expire INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS invitations (hache TEXT PRIMARY KEY, role TEXT NOT NULL, expire INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS essais (cle TEXT NOT NULL, t INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS fichiers (id TEXT PRIMARY KEY, ticket TEXT NOT NULL, type TEXT NOT NULL, donnees BLOB NOT NULL);`);
    this.pret = true;
  }
  private rang<T>(q: string, ...v: SqlStorageValue[]): T[] { return this.sql.exec(q, ...v).toArray() as T[]; }
  private membre = (l: Record<string, unknown>): Membre => ({ id: String(l.id), nom: String(l.nom), courriel: String(l.courriel), role: l.role as Role, couleur: String(l.couleur), actif: l.actif === 1 });

  private depot(ch: Changements): Depot {
    const noter = (g: Genre, e: { id: string }) => { const l = ((ch.maj as Record<string, { id: string }[]>)[g] ??= []), i = l.findIndex((x) => x.id === e.id); if (i < 0) l.push(e); else l[i] = e; };
    return {
      lire: <G extends Genre>(g: G, id: string) => {
        if (g === 'membre') { const [l] = this.rang<Record<string, unknown>>('SELECT * FROM membres WHERE id = ?', id); return l && (this.membre(l) as Entites[G]); }
        const [l] = this.rang<{ donnees: string }>('SELECT donnees FROM entites WHERE genre = ? AND id = ?', g, id); return l && (JSON.parse(l.donnees) as Entites[G]);
      },
      liste: <G extends Genre>(g: G, projet?: string) => (g === 'membre' ? this.rang<Record<string, unknown>>('SELECT * FROM membres').map(this.membre) as Entites[G][]
        : (projet === undefined ? this.rang<{ donnees: string }>('SELECT donnees FROM entites WHERE genre = ?', g) : this.rang<{ donnees: string }>('SELECT donnees FROM entites WHERE genre = ? AND projet = ?', g, projet)).map((l) => JSON.parse(l.donnees) as Entites[G])),
      poser: (g, e) => {
        if (g === 'membre') {
          const m = e as Membre; this.sql.exec('UPDATE membres SET nom = ?, role = ?, couleur = ?, actif = ? WHERE id = ?', m.nom, m.role, m.couleur, m.actif ? 1 : 0, m.id);
          if (!m.actif) { this.sql.exec('DELETE FROM sessions WHERE membre = ?', m.id); this.ctx.getWebSockets(m.id).forEach((w) => w.close(4001, 'Accès retiré')); }
        } else {
          if (g === 'ticket') this.nettoyer(e as Entites['ticket']);
          this.sql.exec('INSERT INTO entites (genre, id, projet, donnees) VALUES (?, ?, ?, ?) ON CONFLICT (genre, id) DO UPDATE SET projet = excluded.projet, donnees = excluded.donnees', g, e.id, 'projet' in e ? e.projet : '', JSON.stringify(e));
        }
        noter(g, e);
      },
      oter: (g, id) => {
        this.sql.exec('DELETE FROM entites WHERE genre = ? AND id = ?', g, id);
        if (g === 'ticket') { this.sql.exec('DELETE FROM traces WHERE ticket = ?', id); this.sql.exec('DELETE FROM fichiers WHERE ticket = ?', id); }
        const l = ch.maj[g] as { id: string }[] | undefined; if (l) (ch.maj as Record<string, unknown>)[g] = l.filter((x) => x.id !== id);
        (ch.sup[g] ??= []).push(id);
      },
      tracer: (t) => { this.sql.exec('INSERT INTO traces (ticket, projet, par, t, champ, de, a) VALUES (?, ?, ?, ?, ?, ?, ?)', t.ticket, t.projet, t.par, t.t, t.champ, t.de, t.a); },
    };
  }

  /** Efface les images retirées du ticket. */
  private nettoyer(t: Entites['ticket']) {
    const garde = new Set(t.fichiers.map((f) => f.id));
    for (const f of this.rang<{ id: string }>('SELECT id FROM fichiers WHERE ticket = ?', t.id)) if (!garde.has(f.id)) this.sql.exec('DELETE FROM fichiers WHERE id = ?', f.id);
  }

  /* ---- Diffusion : chacun ne reçoit que ce qu'il peut voir ---- */
  private pour(m: string, c: Changements): Changements {
    const maj = { ...c.maj };
    if (maj.notif) maj.notif = maj.notif.filter((n) => n.pour === m);
    const sup = { ...c.sup };
    if (maj.filtre) { sup.filtre = [...(sup.filtre ?? []), ...maj.filtre.filter((f) => !f.partage && f.par !== m).map((f) => f.id)]; maj.filtre = maj.filtre.filter((f) => f.partage || f.par === m); }
    return { maj, sup };
  }
  private envoyer(w: WebSocket, m: unknown) { try { w.send(JSON.stringify(m)); } catch { /* page déjà fermée */ } }
  private diffuser(c: Changements): number { const n = this.numero(); for (const w of this.ctx.getWebSockets()) this.envoyer(w, { genre: 'changements', n, ...this.pour(this.ctx.getTags(w)[0]!, c) }); return n; }
  private presence(sauf?: WebSocket) {
    const l = this.ctx.getWebSockets().filter((w) => w !== sauf && w.readyState === WebSocket.OPEN), ids = [...new Set(l.map((w) => this.ctx.getTags(w)[0]!))];
    for (const w of l) this.envoyer(w, { genre: 'presence', ids });
  }
  override webSocketMessage() { /* les écritures passent par l'API */ }
  override webSocketClose(w: WebSocket) { this.presence(w); }
  override webSocketError(w: WebSocket) { this.presence(w); }
  /** Une démo s'efface d'elle-même après sept jours. */
  override async alarm() { this.ctx.getWebSockets().forEach((w) => w.close(4002, 'Démo terminée')); await this.ctx.storage.deleteAll(); this.pret = false; }

  /* ---- Accès ---- */
  private async session(r: Request): Promise<Membre> {
    const t = temoinDe(r).split('.')[1];
    if (!t || !this.installee()) throw new Refus(401, 'Connecte-toi pour continuer.');
    const [l] = this.rang<Record<string, unknown>>('SELECT m.* FROM sessions s JOIN membres m ON m.id = s.membre WHERE s.hache = ? AND s.expire > ? AND m.actif = 1', await empreinte(t), Date.now());
    if (!l) throw new Refus(401, 'Ta session est terminée. Reconnecte-toi.');
    return this.membre(l);
  }
  private async ouvrir(r: Request, espace: string, membre: string): Promise<Response> {
    const t = jeton(), duree = espace === 'principal' ? DUREE : DEMO;
    this.sql.exec('DELETE FROM sessions WHERE expire < ?', Date.now());
    this.sql.exec('INSERT INTO sessions (hache, membre, expire) VALUES (?, ?, ?)', await empreinte(t), membre, Date.now() + duree);
    return json(200, { ok: true }, { 'set-cookie': `${TEMOIN}=${espace}.${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${duree / 1000}${new URL(r.url).protocol === 'https:' ? '; Secure' : ''}` });
  }
  private freiner(cle: string, max: number) {
    const t = Date.now(); this.sql.exec('DELETE FROM essais WHERE t < ?', t - 15 * 6e4);
    if (this.rang<{ n: number }>('SELECT COUNT(*) AS n FROM essais WHERE cle = ?', cle)[0]!.n >= max) throw new Refus(429, 'Trop d’essais. Réessaie dans 15 minutes.');
    this.sql.exec('INSERT INTO essais (cle, t) VALUES (?, ?)', cle, t);
  }
  private async compte(a: Record<string, unknown>, role: Role): Promise<string> {
    const nom = String(a.nom ?? '').replace(/[[\]()]/g, '').trim(), courriel = String(a.courriel ?? '').trim().toLowerCase(), mdp = String(a.motdepasse ?? '');
    if (!nom || nom.length > 60) throw new Refus(400, 'Écris ton nom, en 60 caractères au plus.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(courriel) || courriel.length > 200) throw new Refus(400, 'L’adresse courriel n’est pas valide.');
    if (mdp.length < 10 || mdp.length > 200) throw new Refus(400, 'Le mot de passe compte au moins 10 caractères.');
    const { sel, hache } = await hacher(mdp), id = jeton(8);
    const n = this.rang<{ n: number }>('SELECT COUNT(*) AS n FROM membres')[0]!.n;
    if (role === 'admin' && a.premier && n) throw new Refus(409, 'Gira est déjà installé. Demande une invitation.');
    if (this.rang('SELECT 1 FROM membres WHERE courriel = ?', courriel).length) throw new Refus(409, 'Un compte existe déjà avec ce courriel.');
    this.sql.exec('INSERT INTO membres (id, nom, courriel, sel, hache, role, couleur, actif) VALUES (?, ?, ?, ?, ?, ?, ?, 1)', id, nom, courriel, sel, hache, role, COULEURS[n % COULEURS.length]!);
    this.diffuser({ maj: { membre: [this.depot({ maj: {}, sup: {} }).lire('membre', id)!] }, sup: {} });
    return id;
  }

  /* ---- Requêtes ---- */
  override async fetch(r: Request): Promise<Response> {
    try { return await this.traiter(r); } catch (e) {
      if (e instanceof Refus) return json(e.code, { erreur: e.message });
      console.error(e); return json(500, { erreur: 'Le serveur a rencontré une erreur.' });
    }
  }
  private async traiter(r: Request): Promise<Response> {
    const url = new URL(r.url), chemin = url.pathname.slice(5), espace = r.headers.get('x-espace') ?? 'principal', ip = r.headers.get('cf-connecting-ip') ?? 'local', ecrit = r.method === 'POST';
    const corps = async (max = 400_000): Promise<Record<string, unknown>> => { const t = await r.text(); if (t.length > max) throw new Refus(413, 'La demande est trop longue.'); try { const o = JSON.parse(t || '{}') as unknown; if (o && typeof o === 'object' && !Array.isArray(o)) return o as Record<string, unknown>; } catch { /* refus commun */ } throw new Refus(400, 'La demande est illisible.'); };

    if (chemin === 'accueil') return json(200, { installe: this.installee() && this.rang('SELECT 1 FROM membres LIMIT 1').length > 0 });
    if (chemin === 'demo' && ecrit) {
      this.installer();
      const { entites, traces } = exemple(Date.now(), 'moi'), d = this.depot({ maj: {}, sup: {} });
      this.ctx.storage.transactionSync(() => {
        for (const m of [{ id: 'moi', nom: 'Moi', courriel: 'moi@exemple.test', role: 'admin', couleur: COULEURS[0]! }, ...entites.membre!]) this.sql.exec('INSERT INTO membres (id, nom, courriel, sel, hache, role, couleur) VALUES (?, ?, ?, \'\', \'\', ?, ?)', m.id, m.nom, m.courriel, m.role, m.couleur);
        for (const [g, l] of Object.entries(entites)) if (g !== 'membre') for (const e of l!) d.poser(g as Genre, e as never);
        traces.forEach((t) => d.tracer({ ...t, t: Math.round(t.t) }));
      });
      await this.ctx.storage.setAlarm(Date.now() + DEMO);
      return this.ouvrir(r, espace, 'moi');
    }
    if (chemin === 'installer' && ecrit) { if (this.installee() && this.rang('SELECT 1 FROM membres LIMIT 1').length) throw new Refus(409, 'Gira est déjà installé. Demande une invitation.'); const a = await corps(); this.installer(); return this.ouvrir(r, espace, await this.compte({ ...a, premier: true }, 'admin')); }
    if (chemin === 'connexion' && ecrit) {
      if (!this.installee()) throw new Refus(401, 'Courriel ou mot de passe incorrect.');
      const a = await corps(), courriel = String(a.courriel ?? '').trim().toLowerCase();
      this.freiner(`c:${courriel.slice(0, 200)}`, 10); this.freiner(`i:${ip}`, 200);
      const [l] = this.rang<{ id: string; sel: string; hache: string; actif: number }>('SELECT id, sel, hache, actif FROM membres WHERE courriel = ?', courriel);
      // Même travail pour un compte inconnu : la durée ne révèle rien.
      const { hache } = await hacher(String(a.motdepasse ?? '').slice(0, 200), l?.sel || '00'.repeat(16));
      if (!l?.hache || !l.actif || !pareils(hache, l.hache)) throw new Refus(401, 'Courriel ou mot de passe incorrect.');
      this.sql.exec('DELETE FROM essais WHERE cle = ?', `c:${courriel}`);
      return this.ouvrir(r, espace, l.id);
    }
    if (chemin === 'invitation' && ecrit) {
      if (!this.installee()) throw new Refus(404, 'Cette invitation n’existe pas.');
      this.freiner(`v:${ip}`, 200);
      const a = await corps(), h = await empreinte(String(a.code ?? '')), lire = () => this.rang<{ role: Role }>('SELECT role FROM invitations WHERE hache = ? AND expire > ?', h, Date.now())[0];
      const i = lire(); if (!i) throw new Refus(404, 'Cette invitation a expiré ou a déjà servi. Demandes-en une autre.');
      if (a.verifier) return json(200, { role: i.role });
      const id = await this.compte(a, i.role);
      this.sql.exec('DELETE FROM invitations WHERE hache = ?', h);
      return this.ouvrir(r, espace, id);
    }

    const moi = await this.session(r);
    const contexte = () => ({ moi, maintenant: Date.now(), jour: /^\d{4}-\d{2}-\d{2}$/.test(r.headers.get('x-jour') ?? '') ? r.headers.get('x-jour')! : jourDe(Date.now()), id: () => jeton(8) });
    const agir = (f: (d: Depot) => unknown) => {
      const ch: Changements = { maj: {}, sup: {} }, resultat = this.ctx.storage.transactionSync(() => f(this.depot(ch)));
      return json(200, { n: this.diffuser(ch), resultat: resultat ?? null, ...this.pour(moi.id, ch) });
    };

    if (chemin === 'moi') return json(200, moi);
    if (chemin === 'temps-reel') {
      if (r.headers.get('upgrade')?.toLowerCase() !== 'websocket') throw new Refus(426, 'Connexion temps réel attendue.');
      const [client, serveur] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(serveur, [moi.id]); this.presence();
      return new Response(null, { status: 101, webSocket: client });
    }
    if (chemin === 'etat') {
      const d = this.depot({ maj: {}, sup: {} }), maj: Record<string, unknown> = { membre: d.liste('membre'), notif: d.liste('notif').filter((n) => n.pour === moi.id).sort((a, b) => b.t - a.t).slice(0, 60) };
      for (const g of GENRES) maj[g] = d.liste(g);
      return json(200, { n: this.numero(), moi: moi.id, demo: espace !== 'principal', ...this.pour(moi.id, { maj, sup: {} } as Changements) });
    }
    if (chemin.startsWith('ticket/')) { const id = decodeURIComponent(chemin.slice(7)), t = this.depot({ maj: {}, sup: {} }).lire('ticket', id); if (!t) throw new Refus(404, 'Ce ticket n’existe pas.'); return json(200, { commentaires: this.depot({ maj: {}, sup: {} }).liste('commentaire', t.projet).filter((c) => c.ticket === id).sort((a, b) => a.t - b.t), traces: this.rang<Trace>('SELECT ticket, projet, par, t, champ, de, a FROM traces WHERE ticket = ? ORDER BY t DESC, n DESC LIMIT 300', id) }); }
    if (chemin === 'traces') return json(200, { traces: this.rang<Trace>('SELECT ticket, projet, par, t, champ, de, a FROM traces WHERE projet = ? ORDER BY t DESC, n DESC LIMIT ?', url.searchParams.get('projet') ?? '', url.searchParams.has('tout') ? 20000 : 40) });
    if (chemin.startsWith('fichier/') && r.method === 'GET') {
      const [f] = this.rang<{ type: string; donnees: ArrayBuffer }>('SELECT type, donnees FROM fichiers WHERE id = ?', chemin.slice(8)); if (!f) throw new Refus(404, 'Ce fichier n’existe plus.');
      return new Response(f.donnees, { headers: { 'content-type': f.type, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
    }
    if (chemin === 'fichier' && ecrit) {
      if (moi.role === 'lecteur') throw new Refus(403, 'Ton accès est en lecture seule.');
      const type = (r.headers.get('content-type') ?? '').split(';')[0]!; if (!IMAGES.includes(type)) throw new Refus(415, 'Seules les images PNG, JPEG, WebP et GIF sont acceptées.');
      const b = await r.arrayBuffer(); if (!b.byteLength || b.byteLength > TAILLE) throw new Refus(413, 'L’image dépasse 1,5 Mo.');
      const f: Fichier = { id: jeton(12), nom: (url.searchParams.get('nom') ?? 'image').slice(0, 120), type, taille: b.byteLength, par: moi.id, t: Date.now() };
      return agir((d) => { const t = d.lire('ticket', url.searchParams.get('ticket') ?? ''); if (!t) throw new Refus(404, 'Ce ticket n’existe pas.'); if (t.fichiers.length >= 20) throw new Refus(400, 'Un ticket garde 20 images au plus.'); this.sql.exec('INSERT INTO fichiers (id, ticket, type, donnees) VALUES (?, ?, ?, ?)', f.id, t.id, type, b); d.poser('ticket', { ...t, fichiers: [...t.fichiers, f], maj: f.t }); return f; });
    }
    if (chemin === 'op' && ecrit) { const a = await corps(1_500_000), c = contexte(); return agir((d) => executer(d, c, String(a.op ?? ''), (a.args ?? {}) as Record<string, unknown>)); }
    if (chemin === 'inviter' && ecrit) {
      if (moi.role !== 'admin') throw new Refus(403, 'Seul un administrateur peut inviter.');
      if (espace !== 'principal') throw new Refus(400, 'Les invitations sont coupées dans la démo.');
      const a = await corps(), role = String(a.role); if (!['admin', 'membre', 'lecteur'].includes(role)) throw new Refus(400, 'Rôle inconnu.');
      const code = jeton(16); this.sql.exec('DELETE FROM invitations WHERE expire < ?', Date.now()); this.sql.exec('INSERT INTO invitations (hache, role, expire) VALUES (?, ?, ?)', await empreinte(code), role, Date.now() + 7 * JOUR);
      return json(200, { chemin: `/invitation/${code}` });
    }
    if (chemin === 'motdepasse' && ecrit) {
      if (espace !== 'principal') throw new Refus(400, 'La démo n’a pas de mot de passe.');
      const a = await corps(), [l] = this.rang<{ sel: string; hache: string }>('SELECT sel, hache FROM membres WHERE id = ?', moi.id), neuf = String(a.neuf ?? '');
      this.freiner(`m:${moi.id}`, 10);
      if (!pareils((await hacher(String(a.actuel ?? '').slice(0, 200), l!.sel)).hache, l!.hache)) throw new Refus(400, 'Le mot de passe actuel est incorrect.');
      if (neuf.length < 10 || neuf.length > 200) throw new Refus(400, 'Le mot de passe compte au moins 10 caractères.');
      const h = await hacher(neuf); this.sql.exec('UPDATE membres SET sel = ?, hache = ? WHERE id = ?', h.sel, h.hache, moi.id); this.sql.exec('DELETE FROM sessions WHERE membre = ?', moi.id);
      return this.ouvrir(r, espace, moi.id);
    }
    if (chemin === 'deconnexion' && ecrit) { this.sql.exec('DELETE FROM sessions WHERE hache = ?', await empreinte(temoinDe(r).split('.')[1]!)); return json(200, { ok: true }, { 'set-cookie': `${TEMOIN}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }); }
    throw new Refus(404, 'Adresse inconnue.');
  }
}
