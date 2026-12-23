/** Mise en forme d'un sous-ensemble de Markdown. Tout le texte est échappé d'abord : aucune balise saisie ne passe. */
export const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface OptionsTexte { ticket?: (cle: string) => boolean; membre?: (id: string) => string | undefined }

function enLigne(s: string, o: OptionsTexte): string {
  const garde: string[] = [];
  const mettre = (h: string) => `\u0000${garde.push(h) - 1}\u0000`;
  let r = echapper(s.replace(/\u0000/g, ''));
  r = r.replace(/`([^`\n]+)`/g, (_, c: string) => mettre(`<code>${c}</code>`));
  r = r.replace(/@\[([^\]\n]{1,80})\]\(([\w-]{1,40})\)/g, (_, n: string, id: string) => mettre(`<span class="mention">@${o.membre?.(id) ? echapper(o.membre(id)!) : n}</span>`));
  r = r.replace(/!\[([^\]\n]*)\]\((\/api\/fichier\/[\w-]+)\)/g, (_, a: string, u: string) => mettre(`<img src="${u}" alt="${a}" loading="lazy">`));
  r = r.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, n: string, u: string) => mettre(`<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`));
  r = r.replace(/https?:\/\/(?:(?!&(?:lt|gt|quot|#39);)[^\s\u0000])+/g, (u) => { const f = u.match(/[.,;:!?)]+$/)?.[0] ?? '', v = u.slice(0, u.length - f.length); return mettre(`<a href="${v}" target="_blank" rel="noopener noreferrer">${v}</a>`) + f; });
  r = r.replace(/\b([A-Z][A-Z0-9]{1,9}-\d+)\b/g, (k) => (o.ticket?.(k) ? mettre(`<a href="/ticket/${k}" data-ticket="${k}">${k}</a>`) : k));
  r = r.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>').replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  // Un lien peut contenir du code gardé plus tôt : deux passes suffisent.
  for (let i = 0; i < 2; i++) r = r.replace(/\u0000(\d+)\u0000/g, (_, n: string) => garde[+n]!);
  return r;
}

export function rendreTexte(source: string, o: OptionsTexte = {}): string {
  const lignes = source.replace(/\r\n?/g, '\n').split('\n'), sortie: string[] = [];
  let i = 0, para: string[] = [];
  const clore = () => { if (para.length) sortie.push(`<p>${para.map((l) => enLigne(l, o)).join('<br>')}</p>`); para = []; };
  while (i < lignes.length) {
    const l = lignes[i]!;
    if (/^```/.test(l)) {
      clore(); const code: string[] = [];
      for (i++; i < lignes.length && !/^```/.test(lignes[i]!); i++) code.push(lignes[i]!);
      i++; sortie.push(`<pre><code>${echapper(code.join('\n'))}</code></pre>`); continue;
    }
    const titre = l.match(/^(#{1,3})\s+(.+)/);
    if (titre) { clore(); const n = titre[1]!.length + 2; sortie.push(`<h${n}>${enLigne(titre[2]!, o)}</h${n}>`); i++; continue; }
    const puce = /^\s*(?:[-*]|\d+[.)])\s+/;
    if (puce.test(l)) {
      clore(); const num = /^\s*\d/.test(l), items: string[] = [];
      for (; i < lignes.length && puce.test(lignes[i]!) && /^\s*\d/.test(lignes[i]!) === num; i++) {
        const c = lignes[i]!.replace(puce, ''), t = c.match(/^\[([ xX])\]\s+(.*)/);
        items.push(t ? `<li class="coche"><input type="checkbox" disabled${t[1] === ' ' ? '' : ' checked'}> ${enLigne(t[2]!, o)}</li>` : `<li>${enLigne(c, o)}</li>`);
      }
      sortie.push(num ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
    }
    if (/^>\s?/.test(l)) { clore(); const c: string[] = []; for (; i < lignes.length && /^>\s?/.test(lignes[i]!); i++) c.push(enLigne(lignes[i]!.replace(/^>\s?/, ''), o)); sortie.push(`<blockquote>${c.join('<br>')}</blockquote>`); continue; }
    if (!l.trim()) clore(); else para.push(l);
    i++;
  }
  clore();
  return sortie.join('');
}
export const mentionsDe = (s: string) => [...new Set([...s.matchAll(/@\[[^\]\n]{1,80}\]\(([\w-]{1,40})\)/g)].map((m) => m[1]!))];
export const GABARIT_BOGUE = '### Étapes pour reproduire\n1. \n\n### Résultat attendu\n\n\n### Résultat obtenu\n\n';
