<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { normer } from '../../moteur/types.ts';
import Avatar from './composants/Avatar.vue';
import CreerTicket from './composants/CreerTicket.vue';
import Fenetre from './composants/Fenetre.vue';
import Flottant from './composants/Flottant.vue';
import Icone from './composants/Icone.vue';
import Statut from './composants/Statut.vue';
import TicketDetail from './composants/TicketDetail.vue';
import TypeIcone from './composants/TypeIcone.vue';
import { E, S, agir, api, lecteur, memo, moi, nomDe, projets, quand, recents } from './magasin.ts';
import { fermerTicket, ouvrirTicket } from './ouvrir.ts';

const route = useRoute(), r = useRouter(), cote = ref(memo.lire('cote', true) && innerWidth > 1000), theme = ref(document.documentElement.dataset.theme ?? 'clair');
const libre = computed(() => !!route.meta.libre || !S.pret), ticket = computed(() => (typeof route.query.ticket === 'string' ? route.query.ticket : '')), projet = computed(() => String(route.params.projet ?? E.ticket.get(String(route.params.id ?? ''))?.projet ?? ''));
const basculerCote = () => { cote.value = !cote.value; if (innerWidth > 1000) memo.ecrire('cote', cote.value); };
const changerTheme = () => { theme.value = theme.value === 'sombre' ? 'clair' : 'sombre'; document.documentElement.dataset.theme = theme.value; try { localStorage.setItem('gira.theme', theme.value); } catch { /* stockage refusé */ } };
watch(() => route.fullPath, () => { if (innerWidth <= 1000) cote.value = false; });

/* Recherche rapide */
const q = ref(''), champ = ref<HTMLInputElement>(), chOuvert = ref(false), k = ref(0);
const trouves = computed(() => {
  const m = normer(q.value).split(/\s+/).filter(Boolean);
  if (!m.length) return recents.l.flatMap((id) => E.ticket.get(id) ?? []).slice(0, 7);
  return [...E.ticket.values()].filter((t) => { const s = normer(`${t.id} ${t.titre}`); return m.every((x) => s.includes(x)); }).sort((a, b) => +(normer(b.id) === m[0]) - +(normer(a.id) === m[0]) || b.maj - a.maj).slice(0, 8);
});
const fermerCh = () => { chOuvert.value = false; q.value = ''; champ.value?.blur(); };
function chercher(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); k.value = Math.max(-1, Math.min(trouves.value.length - 1, k.value + (e.key === 'ArrowDown' ? 1 : -1))); }
  if (e.key === 'Enter') { const t = trouves.value[k.value], v = q.value.trim(); fermerCh(); if (t) void ouvrirTicket(t.id); else if (v) void r.push({ path: '/recherche', query: { jql: `text ~ "${v.replace(/["\\]/g, ' ')}"` } }); }
}
/* Notifications et compte */
const cloche = ref<HTMLElement>(), nOuvert = ref(false), compte = ref<HTMLElement>(), cOuvert = ref(false);
const notifs = computed(() => [...E.notif.values()].sort((a, b) => b.t - a.t).slice(0, 60)), nonLues = computed(() => notifs.value.filter((n) => !n.lu).length), QUOI = { assigne: 't’a assigné', statut: 'a changé le statut de', commentaire: 'a commenté', mention: 't’a mentionné dans' };
const ouvrirNotif = (id: string, t: string, lu: boolean) => { nOuvert.value = false; if (!lu) void agir('notif.lire', { id }); void ouvrirTicket(t); };
async function sortir() { await api('deconnexion', {}).catch(() => 0); location.assign('/connexion'); }
const creer = () => { if (!lecteur.value && E.projet.size) S.creer = { projet: projet.value || undefined }; };
function touche(e: KeyboardEvent) {
  if (libre.value || e.altKey) return;
  if (e.ctrlKey || e.metaKey) { if (e.key === 'k') { e.preventDefault(); champ.value?.focus(); } return; }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || document.querySelector('[role=dialog]')) return;
  if (e.key === 'c') { e.preventDefault(); creer(); } if (e.key === '/') { e.preventDefault(); champ.value?.focus(); }
}
onMounted(() => document.addEventListener('keydown', touche)); onBeforeUnmount(() => document.removeEventListener('keydown', touche));
</script>
<template>
  <RouterView v-if="libre" />
  <template v-else>
    <a href="#contenu" class="saut">Aller au contenu</a>
    <header class="barre">
      <button type="button" class="b n i" :aria-label="cote ? 'Replier le menu' : 'Ouvrir le menu'" :aria-expanded="cote" @click="basculerCote"><Icone n="menu" /></button>
      <RouterLink to="/" class="logo" aria-label="Gira, accueil"><img src="/gira.svg" alt="" width="28" height="28"><b>Gira</b></RouterLink>
      <div class="ch"><Icone n="loupe" :t="16" /><input ref="champ" v-model="q" class="c" type="search" placeholder="Chercher" aria-label="Chercher un ticket" autocomplete="off" @focus="chOuvert = true; k = -1" @input="chOuvert = true; k = q ? 0 : -1" @blur="chOuvert = false" @keydown="chercher" @keydown.esc="fermerCh">
        <div v-if="chOuvert" class="res" @pointerdown.prevent><p v-if="!q && trouves.length" class="aide">Vus récemment</p><button v-for="(t, i) in trouves" :key="t.id" type="button" :class="{ sur: i === k }" @click="fermerCh(); ouvrirTicket(t.id)"><TypeIcone :type="t.type" /><span class="cle">{{ t.id }}</span><span class="nom">{{ t.titre }}</span><Statut :t="t" /></button><p v-if="q && !trouves.length" class="aide">Aucun ticket trouvé.</p><button type="button" class="tout" @click="fermerCh(); r.push('/recherche')"><Icone n="filtre" :t="15" />Recherche avancée en JQL</button></div></div>
      <button v-if="!lecteur && projets.length" type="button" class="b p cr" title="Raccourci : c" aria-label="Créer" @click="creer"><Icone n="plus" :t="16" /><span>Créer</span></button><span class="e" />
      <button type="button" class="b n i th" :aria-label="theme === 'sombre' ? 'Passer au thème clair' : 'Passer au thème sombre'" @click="changerTheme"><Icone :n="theme === 'sombre' ? 'soleil' : 'lune'" /></button>
      <button ref="cloche" type="button" class="b n i cl" :aria-label="`Notifications, ${nonLues} non lues`" :aria-expanded="nOuvert" @click="nOuvert = !nOuvert"><Icone n="cloche" /><i v-if="nonLues">{{ nonLues }}</i></button>
      <button ref="compte" type="button" class="cpt" aria-label="Ton compte" :aria-expanded="cOuvert" @click="cOuvert = !cOuvert"><Avatar :id="S.moi" :t="32" /></button>
      <Flottant v-if="nOuvert && cloche" :ancre="cloche" :large="400" droite @fermer="nOuvert = false"><div class="nh"><h2>Notifications</h2><button v-if="nonLues" type="button" class="b n" @click="agir('notif.lire')">Tout marquer comme lu</button></div><button v-for="n in notifs" :key="n.id" type="button" class="nt" :class="{ neuf: !n.lu }" @click="ouvrirNotif(n.id, n.ticket, n.lu)"><Avatar :id="n.par" :t="32" /><span><b>{{ nomDe(n.par) }}</b> {{ QUOI[n.quoi] }} <b>{{ n.ticket }}</b><small>{{ n.detail }}</small><small>{{ quand(n.t) }}</small></span></button><p v-if="!notifs.length" class="aide" style="padding:20px;text-align:center">Rien de neuf.</p></Flottant>
      <Flottant v-if="cOuvert && compte" :ancre="compte" :large="230" droite @fermer="cOuvert = false"><div class="cm"><p><b>{{ moi?.nom }}</b><br><span class="aide">{{ moi?.courriel }}</span></p><RouterLink to="/profil" @click="cOuvert = false">Profil</RouterLink><button type="button" @click="changerTheme">{{ theme === 'sombre' ? 'Thème clair' : 'Thème sombre' }}</button><button type="button" @click="sortir">{{ S.demo ? 'Quitter la démo' : 'Se déconnecter' }}</button></div></Flottant>
    </header>
    <p v-if="S.demo" class="demo">Démo : données fictives, espace à toi seul, effacé après sept jours. <button type="button" @click="sortir">Quitter</button></p>
    <p v-if="S.coupe" class="coupe" role="status">Connexion perdue. Gira essaie de se reconnecter.</p>
    <div class="cadre">
      <aside v-if="cote" class="cote"><nav aria-label="Menu principal">
        <RouterLink to="/" exact-active-class="ici"><Icone n="toi" />Pour toi</RouterLink><RouterLink to="/recherche" :class="{ ici: route.path === '/recherche' && !route.query.filtre }"><Icone n="loupe" />Recherche</RouterLink>
        <h3><RouterLink to="/projets">Projets</RouterLink></h3><RouterLink v-for="p in projets" :key="p.id" :to="`/projet/${p.id}/tableau`" :class="{ ici: projet === p.id }"><span class="pj" :style="{ background: p.couleur }">{{ p.nom[0] }}</span><span class="nom">{{ p.nom }}</span></RouterLink>
        <template v-if="E.filtre.size"><h3>Filtres</h3><RouterLink v-for="f in E.filtre.values()" :key="f.id" :to="{ path: '/recherche', query: { jql: f.jql, filtre: f.id } }" :class="{ ici: route.query.filtre === f.id }"><Icone n="filtre" /><span class="nom">{{ f.nom }}</span></RouterLink></template>
        <h3>Espace</h3><RouterLink to="/equipe" active-class="ici"><Icone n="equipe" />Équipe</RouterLink></nav></aside>
      <main id="contenu" tabindex="-1"><RouterView /></main>
    </div>
    <Fenetre v-if="ticket" :titre="`Ticket ${ticket}`" :large="1140" nue @fermer="fermerTicket"><TicketDetail :id="ticket" fenetre @fermer="fermerTicket" @aller="ouvrirTicket" /></Fenetre>
    <CreerTicket v-if="S.creer" :base="S.creer" @fermer="S.creer = null" />
  </template>
  <div class="msgs" aria-live="polite"><div v-for="m in S.messages" :key="m.id" :class="{ er: m.erreur }" :role="m.erreur ? 'alert' : 'status'"><span>{{ m.texte }}</span><button v-if="m.vers" type="button" @click="ouvrirTicket(m.vers)">Ouvrir</button><button type="button" aria-label="Fermer le message" @click="S.messages = S.messages.filter((x) => x.id !== m.id)"><Icone n="x" :t="14" /></button></div></div>
</template>
<style scoped>
.saut{position:fixed;left:8px;top:-60px;z-index:99;background:var(--carte);padding:10px 14px;border-radius:6px;box-shadow:var(--ombre)}.saut:focus{top:8px}
.barre{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:6px;height:54px;padding:0 12px;background:var(--fond);border-bottom:1px solid var(--trait)}.logo{display:flex;align-items:center;gap:8px;color:var(--encre);font-size:17px;margin-right:12px;flex:none}.logo:hover{text-decoration:none}.e{flex:0 1 60px}
.ch{position:relative;flex:1 1 300px;max-width:720px;margin:0 auto}.ch>svg{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--doux)}.ch>input{padding-left:33px;min-height:34px}.res{position:absolute;left:0;right:0;top:calc(100% + 5px);background:var(--carte);box-shadow:var(--ombre);border-radius:8px;padding:6px}.res>p{padding:6px 9px}.res button{display:flex;align-items:center;gap:9px;width:100%;text-align:left;padding:8px 9px;border-radius:5px}.res button:hover,.res .sur{background:var(--creux2)}.nom{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.res .tout{color:var(--bleu);border-top:1px solid var(--trait);margin-top:4px}
.cl{position:relative}.cl i{position:absolute;top:1px;right:0;background:var(--rouge);color:var(--fond);font:650 10.5px/16px "Inter Variable",sans-serif;min-width:16px;border-radius:9px;padding:0 4px}.cpt{border-radius:50%;margin-left:6px;display:grid;flex:none}
.nh{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;min-height:46px}.nt{display:flex;gap:11px;width:100%;text-align:left;padding:10px;border-radius:6px;margin-bottom:2px}.nt:hover{background:var(--creux2)}.nt small{display:block;color:var(--doux);font-size:12.5px;margin-top:2px}.neuf{background:var(--bleu-p)}.cm p{padding:9px 10px;border-bottom:1px solid var(--trait);margin-bottom:4px;overflow-wrap:anywhere}.cm a,.cm button{display:block;width:100%;text-align:left;padding:8px 10px;border-radius:5px;color:var(--encre)}.cm a:hover,.cm button:hover{background:var(--creux2);text-decoration:none}
.demo,.coupe{padding:7px 16px;text-align:center;background:var(--bleu-p);color:var(--bleu-f);font-weight:550}.demo button{text-decoration:underline}.coupe{background:var(--ambre-p);color:var(--ambre)}
.cadre{display:flex;align-items:stretch;min-height:calc(100vh - 54px)}#contenu{flex:1;padding:22px 28px 48px;outline:0}.cote{flex:0 0 244px;border-right:1px solid var(--trait);background:var(--fond)}.cote nav{position:sticky;top:54px;max-height:calc(100vh - 54px);overflow:auto;padding:12px 10px;display:grid;gap:1px}.cote a{display:flex;align-items:center;gap:10px;padding:7px 9px;border-radius:5px;color:var(--encre);font-weight:500}.cote a:hover{background:var(--creux2);text-decoration:none}.cote a.ici{background:var(--bleu-p);color:var(--bleu-f);font-weight:600}.cote h3{margin-top:14px;font-size:12.5px;color:var(--doux);padding:4px 9px}.cote h3 a{display:inline;padding:0;color:inherit;font-weight:650}.cote h3 a:hover{background:none;text-decoration:underline}.pj{width:20px;height:20px;border-radius:5px;color:#fff;display:grid;place-items:center;font-size:11.5px;font-weight:700;flex:none}
.msgs{position:fixed;left:18px;bottom:18px;z-index:120;display:grid;gap:8px;max-width:min(430px,calc(100% - 36px))}.msgs>div{display:flex;gap:12px;align-items:center;background:var(--encre);color:var(--fond);border-radius:8px;padding:12px 14px;box-shadow:var(--ombre)}.msgs .er{background:var(--rouge)}.msgs span{flex:1}.msgs button{font-weight:650;text-decoration:underline;flex:none}
@media(max-width:1000px){.cote{position:fixed;top:54px;bottom:0;left:0;z-index:29;box-shadow:var(--ombre);width:264px}.cote nav{position:static;max-height:100%}}
@media(max-width:760px){.th{display:none}#contenu{padding:16px 14px 40px}.logo b,.cr span,.e{display:none}.logo{margin-right:2px}.cr{width:40px;padding:0;flex:none}.barre{padding:0 8px;gap:3px}.res{position:fixed;left:8px;right:8px;top:54px}}
</style>
