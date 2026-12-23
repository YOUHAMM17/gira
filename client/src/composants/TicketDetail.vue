<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { Changements, Commentaire, GenreLien, Ticket, Trace } from '../../../moteur/types.ts';
import { E, S, admin, agir, api, colonne, dire, ecouteurs, fini, joindre, lecteur, liensDe, nomDe, parRang, pl, quand, recents } from '../magasin.ts';
import Avatar from './Avatar.vue';
import Choix from './Choix.vue';
import Confirmer from './Confirmer.vue';
import Editeur from './Editeur.vue';
import Etiquettes from './Etiquettes.vue';
import Icone from './Icone.vue';
import Menu from './Menu.vue';
import PrioIcone from './PrioIcone.vue';
import Statut from './Statut.vue';
import StatutChoix from './StatutChoix.vue';
import Texte from './Texte.vue';
import TypeIcone from './TypeIcone.vue';
import { optGens, optParents, optPrio, optSprints, optStatuts, optTypes, optVersions } from './choix.ts';

const p = defineProps<{ id: string; fenetre?: boolean }>(), emit = defineEmits<{ fermer: []; aller: [id: string] }>(), r = useRouter();
const t = computed(() => E.ticket.get(p.id)), projet = computed(() => E.projet.get(t.value?.projet ?? ''));
const comms = ref<Commentaire[]>([]), traces = ref<Trace[]>([]), onglet = ref<'comm' | 'hist'>('comm'), charge = ref(false);
async function lire() {
  const { id } = p;
  try { const o = await api<{ commentaires: Commentaire[]; traces: Trace[] }>(`ticket/${id}`); if (id === p.id) { comms.value = o.commentaires; traces.value = o.traces; charge.value = true; } } catch { /* supprimé entre-temps */ }
}
const suivre = (c: Changements) => { if (c.maj.ticket?.some((x) => x.id === p.id) || c.maj.commentaire?.some((x) => x.ticket === p.id) || c.sup.commentaire) void lire(); };
onMounted(() => ecouteurs.add(suivre)); onBeforeUnmount(() => ecouteurs.delete(suivre));

/* Titre et description : on clique pour modifier */
const titre = ref(''), enTitre = ref(false), desc = ref<string | null>(null), zone = ref<HTMLTextAreaElement>();
const sauver = (champs: Partial<Ticket>) => agir('ticket.modifier', { id: p.id, champs });
async function editerTitre() { if (lecteur.value) return; titre.value = t.value!.titre; enTitre.value = true; await nextTick(); zone.value?.focus(); zone.value?.select(); }
function finirTitre(garder: boolean) { if (!enTitre.value) return; enTitre.value = false; const v = titre.value.trim(); if (garder && v && v !== t.value?.titre) void sauver({ titre: v }); }
async function finirDesc() { if (desc.value !== null && await sauver({ desc: desc.value })) desc.value = null; }
const brouillon = ref(''), ouvertComm = ref(false), modif = ref<{ id: string; texte: string } | null>(null), aRetirer = ref('');
async function commenter() { const texte = brouillon.value.trim(); if (texte && await agir('commentaire.creer', { ticket: p.id, texte })) { brouillon.value = ''; ouvertComm.value = false; } }
async function modifierComm() { if (modif.value && await agir('commentaire.modifier', modif.value)) modif.value = null; }

/* Sous-tâches, liens, images */
const sous = computed(() => [...E.ticket.values()].filter((x) => x.parent === p.id).sort(parRang)), faits = computed(() => sous.value.filter(fini).length);
const ajout = ref<'' | 'sous' | 'lien'>(''), nSous = ref(''), lien = ref({ genre: 'bloque', vers: '' }), champAjout = ref<HTMLInputElement>();
const OPT_LIENS = [{ v: 'bloque', nom: 'bloque' }, { v: '-bloque', nom: 'est bloqué par' }, { v: 'lie', nom: 'est lié à' }, { v: 'doublon', nom: 'est un doublon de' }, { v: '-doublon', nom: 'a pour doublon' }];
async function montrer(q: 'sous' | 'lien') { ajout.value = q; await nextTick(); champAjout.value?.focus(); }
async function creerSous() { const v = nSous.value.trim(); if (v && await agir('ticket.creer', { ticket: { projet: t.value!.projet, titre: v, type: t.value!.type === 'epic' ? 'story' : 'sub', parent: p.id } })) nSous.value = ''; }
async function lier() { const g = lien.value.genre, vers = lien.value.vers.trim().split(' ')[0]; if (vers && await agir('lien.ajouter', { id: p.id, vers, genre: g.replace('-', '') as GenreLien, inverse: g.startsWith('-') })) { lien.value.vers = ''; ajout.value = ''; } }
const liens = computed(() => (t.value ? liensDe(t.value) : [])), fichier = ref<HTMLInputElement>(), depot = ref(false);
async function images(l?: FileList | null) { for (const f of [...(l ?? [])]) await joindre(p.id, f); if (fichier.value) fichier.value.value = ''; }
const colle = (e: ClipboardEvent) => { const l = e.clipboardData?.files; if (l?.length && !lecteur.value && !e.defaultPrevented) { e.preventDefault(); void images(l); } };

/* Test Playwright proposé par l'IA */
const test = ref(''), attend = ref(false);
async function genererTest() {
  const x = t.value!; attend.value = true; test.value = '';
  try { test.value = (await api<{ code: string }>('ia/test', { texte: JSON.stringify({ cle: x.id, type: x.type, titre: x.titre, description: x.desc.slice(0, 9000), environnement: x.env }) })).code; } catch (e) { dire((e as Error).message, true); }
  attend.value = false;
}
async function testEnCommentaire() { if (await agir('commentaire.creer', { ticket: p.id, texte: `Test proposé par l’IA, à relire :\n\`\`\`\n${test.value.slice(0, 9800)}\n\`\`\`` })) test.value = ''; }
const copier = async (s: string, m: string) => { try { await navigator.clipboard.writeText(s); dire(m); } catch { dire('Le navigateur a refusé la copie.', true); } };

const aSupprimer = ref(false), suivi = computed(() => t.value?.suiveurs.includes(S.moi));
async function supprimer() { const { id } = p; aSupprimer.value = false; emit('fermer'); if (await agir('ticket.supprimer', { id })) dire(`${id} est supprimé.`); }
const actions = computed(() => [
  { nom: 'Copier le lien', icone: 'lien', fn: () => void copier(`${location.origin}/ticket/${p.id}`, 'Lien copié.') }, { nom: 'Copier la clé', icone: 'copier', fn: () => void copier(p.id, 'Clé copiée.') },
  ...(p.fenetre ? [{ nom: 'Ouvrir en pleine page', icone: 'ouvrir', fn: () => void r.push(`/ticket/${p.id}`) }] : []),
  ...(lecteur.value ? [] : [{ nom: 'Générer un test Playwright', icone: 'etoile', fn: () => void genererTest() }, { nom: 'Supprimer', icone: 'poubelle', danger: true, fn: () => { aSupprimer.value = true; } }]),
]);
const val = (e: Event) => (e.target as HTMLInputElement).value, quitter = (e: Event) => (e.target as HTMLElement).blur();
const points = (v: string) => sauver({ points: v === '' ? null : Math.max(0, Math.min(999, +v)) });
const MOTS: Record<string, string> = { titre: 'le titre', description: 'la description', type: 'le type', statut: 'le statut', priorite: 'la priorité', assigne: 'la personne assignée', etiquettes: 'les étiquettes', parent: 'le parent', sprint: 'le sprint', points: 'les points', debut: 'le début', echeance: 'l’échéance', version: 'la version', environnement: 'l’environnement', rapporteur: 'le rapporteur', lien: 'les liens' };
watch(() => p.id, (id) => { charge.value = false; comms.value = []; traces.value = []; desc.value = null; enTitre.value = false; ajout.value = ''; test.value = ''; brouillon.value = ''; ouvertComm.value = false; modif.value = null; recents.noter(id); void lire(); }, { immediate: true });
</script>

<template>
  <article v-if="t && projet" class="fiche" @paste="colle" @dragover.prevent="depot = true" @drop.prevent="depot = false; lecteur || images($event.dataTransfer?.files)">
    <header class="haut">
      <nav aria-label="Emplacement"><RouterLink :to="`/projet/${projet.id}/tableau`">{{ projet.nom }}</RouterLink><template v-if="E.ticket.get(t.parent ?? '')"><span>/</span><a :href="`/ticket/${t.parent}`" @click.prevent="emit('aller', t.parent!)"><TypeIcone :type="E.ticket.get(t.parent!)!.type" /> {{ t.parent }}</a></template><span>/</span><b><TypeIcone :type="t.type" /> {{ t.id }}</b></nav>
      <button type="button" class="b n" :class="{ on: suivi }" :aria-pressed="suivi" :title="`Suivi par ${t.suiveurs.map(nomDe).join(', ') || 'personne'}`" @click="agir('ticket.suivre', { id: t.id, oui: !suivi })"><Icone n="oeil" />{{ t.suiveurs.length }}<span class="vh">Suivre ce ticket</span></button>
      <Menu nom="Actions du ticket" :actions="actions" /><button v-if="fenetre" type="button" class="b n i" aria-label="Fermer le ticket" @click="emit('fermer')"><Icone n="x" /></button>
    </header>
    <div class="grille">
      <div class="gauche">
        <textarea v-if="enTitre" ref="zone" v-model="titre" class="titre c" aria-label="Titre" rows="2" maxlength="255" @blur="finirTitre(true)" @keydown.enter.prevent="finirTitre(true)" @keydown.esc.stop.prevent="finirTitre(false)" />
        <h1 v-else class="titre" :class="{ ed: !lecteur }" :tabindex="lecteur ? -1 : 0" @click="editerTitre" @keydown.enter="editerTitre">{{ t.titre }}</h1>
        <div v-if="!lecteur" class="outils">
          <button type="button" class="b" @click="fichier?.click()"><Icone n="trombone" :t="16" />Joindre</button><button v-if="t.type !== 'sub'" type="button" class="b" @click="montrer('sous')"><Icone n="sous" :t="16" />{{ t.type === 'epic' ? 'Ajouter un ticket' : 'Sous-tâche' }}</button><button type="button" class="b" @click="montrer('lien')"><Icone n="lien" :t="16" />Lier</button>
          <input ref="fichier" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" class="vh" tabindex="-1" aria-label="Joindre des images" @change="images(($event.target as HTMLInputElement).files)">
        </div>
        <section><h2>Description</h2>
          <template v-if="desc !== null"><Editeur v-model="desc" nom="Description" :ticket="t.id" :lignes="10" @envoyer="finirDesc" /><div class="fin g"><button type="button" class="b p" @click="finirDesc">Enregistrer</button><button type="button" class="b n" @click="desc = null">Annuler</button></div></template>
          <div v-else class="desc" :class="{ ed: !lecteur }" :tabindex="lecteur ? -1 : 0" role="group" aria-label="Description" @click="lecteur || (desc = t.desc)" @keydown.enter.self="lecteur || (desc = t.desc)"><Texte v-if="t.desc" :source="t.desc" /><p v-else class="aide">{{ lecteur ? 'Aucune description.' : 'Ajouter une description…' }}</p></div>
        </section>
        <section v-if="t.fichiers.length"><h2>Pièces jointes <small>{{ t.fichiers.length }}</small></h2><div class="pj"><figure v-for="f in t.fichiers" :key="f.id"><a :href="`/api/fichier/${f.id}`" target="_blank" rel="noopener"><img :src="`/api/fichier/${f.id}`" :alt="f.nom" loading="lazy"><figcaption>{{ f.nom }}</figcaption></a><button v-if="!lecteur" type="button" class="b i" :aria-label="`Supprimer ${f.nom}`" @click="agir('fichier.retirer', { id: t.id, fichier: f.id })"><Icone n="poubelle" :t="15" /></button></figure></div></section>
        <section v-if="sous.length || ajout === 'sous'"><h2>{{ t.type === 'epic' ? 'Tickets de l’épopée' : 'Sous-tâches' }} <small v-if="sous.length">{{ faits }} sur {{ sous.length }}</small></h2>
          <div v-if="sous.length" class="jauge" style="margin:4px 0 8px"><i :style="{ width: `${(100 * faits) / sous.length}%` }" /></div>
          <ul v-if="sous.length" class="rangs"><li v-for="x in sous" :key="x.id"><TypeIcone :type="x.type" /><a :href="`/ticket/${x.id}`" class="cle" :class="{ fini: fini(x) }" @click.prevent="emit('aller', x.id)">{{ x.id }}</a><span class="nom">{{ x.titre }}</span><PrioIcone :p="x.prio" /><Avatar :id="x.assigne" /><StatutChoix :t="x" /></li></ul>
          <form v-if="ajout === 'sous'" class="ligne" @submit.prevent="creerSous"><input ref="champAjout" v-model="nSous" class="c" maxlength="255" aria-label="Titre du nouveau ticket" placeholder="Que faut-il faire ?" @keydown.esc.stop.prevent="ajout = ''"><button class="b p">Créer</button><button type="button" class="b n" @click="ajout = ''">Fermer</button></form>
        </section>
        <section v-if="liens.length || ajout === 'lien'"><h2>Tickets liés</h2>
          <ul v-if="liens.length" class="rangs"><li v-for="l in liens" :key="l.de + l.genre + l.vers"><small :class="{ stop: l.bloquant }">{{ l.mot }}</small><TypeIcone :type="E.ticket.get(l.autre)!.type" /><a :href="`/ticket/${l.autre}`" class="cle" :class="{ fini: fini(E.ticket.get(l.autre)!) }" @click.prevent="emit('aller', l.autre)">{{ l.autre }}</a><span class="nom">{{ E.ticket.get(l.autre)!.titre }}</span><Statut :t="E.ticket.get(l.autre)!" /><button v-if="!lecteur" type="button" class="b n i" :aria-label="`Retirer le lien vers ${l.autre}`" @click="agir('lien.retirer', { de: l.de, genre: l.genre, vers: l.vers })"><Icone n="x" :t="14" /></button></li></ul>
          <form v-if="ajout === 'lien'" class="ligne" @submit.prevent="lier"><Choix v-model="lien.genre" :options="OPT_LIENS" nom="Type de lien" style="flex:0 0 170px" /><input ref="champAjout" v-model="lien.vers" class="c" list="tickets" aria-label="Ticket à lier" placeholder="Clé ou titre" @keydown.esc.stop.prevent="ajout = ''"><datalist id="tickets"><option v-for="x in E.ticket.values()" :key="x.id" :value="x.id">{{ x.titre }}</option></datalist><button class="b p">Lier</button><button type="button" class="b n" @click="ajout = ''">Annuler</button></form>
        </section>
        <section v-if="attend || test"><h2>Test Playwright proposé</h2><p v-if="attend" class="aide" role="status">Le modèle rédige le test, quelques secondes…</p><template v-else><div class="texte"><pre><code>{{ test }}</code></pre></div><p class="aide" style="margin:6px 0">Relis les lignes « À VÉRIFIER » avant de l’exécuter.</p><div class="outils"><button type="button" class="b" @click="copier(test, 'Test copié.')">Copier</button><button type="button" class="b" @click="testEnCommentaire">Ajouter en commentaire</button><button type="button" class="b n" @click="test = ''">Fermer</button></div></template></section>

        <section><h2>Activité</h2>
          <div class="ong" role="tablist"><button type="button" role="tab" :aria-selected="onglet === 'comm'" @click="onglet = 'comm'">Commentaires <small>{{ comms.length || '' }}</small></button><button type="button" role="tab" :aria-selected="onglet === 'hist'" @click="onglet = 'hist'">Historique</button></div>
          <template v-if="onglet === 'comm'">
            <div v-if="!lecteur" class="com"><Avatar :id="S.moi" :t="32" /><div><template v-if="ouvertComm"><Editeur v-model="brouillon" nom="Commentaire" :ticket="t.id" vide="Tape @ pour mentionner quelqu’un" @envoyer="commenter" /><div class="fin g"><button type="button" class="b p" :disabled="!brouillon.trim()" @click="commenter">Commenter</button><button type="button" class="b n" @click="ouvertComm = false">Annuler</button></div></template><button v-else type="button" class="c faux" @click="ouvertComm = true">Ajouter un commentaire…</button></div></div>
            <div v-for="c in [...comms].reverse()" :key="c.id" class="com"><Avatar :id="c.par" :t="32" /><div><p><b>{{ nomDe(c.par) }}</b> <span class="aide" :title="new Date(c.t).toLocaleString('fr-CA')">{{ quand(c.t) }}{{ c.modifie ? ', modifié' : '' }}</span></p>
              <template v-if="modif?.id === c.id"><Editeur v-model="modif.texte" nom="Modifier le commentaire" :ticket="t.id" @envoyer="modifierComm" /><div class="fin g"><button type="button" class="b p" @click="modifierComm">Enregistrer</button><button type="button" class="b n" @click="modif = null">Annuler</button></div></template>
              <template v-else><Texte :source="c.texte" /><div class="act"><button v-if="c.par === S.moi && !lecteur" type="button" @click="modif = { id: c.id, texte: c.texte }">Modifier</button><button v-if="(c.par === S.moi && !lecteur) || admin" type="button" @click="aRetirer = c.id">Supprimer</button></div></template></div></div>
            <p v-if="charge && !comms.length" class="aide">Aucun commentaire.</p>
          </template>
          <ul v-else class="hist"><li v-for="(h, k) in traces" :key="k"><Avatar :id="h.par" /><p><b>{{ nomDe(h.par) }}</b> {{ h.champ === 'creation' ? 'a créé le ticket' : `a changé ${MOTS[h.champ] ?? h.champ}` }}<span v-if="h.champ !== 'creation' && (h.de || h.a)" class="chg"> {{ h.de }}<template v-if="h.de"> → </template>{{ h.a }}</span> <span class="aide">{{ quand(h.t) }}</span></p></li></ul>
        </section>
      </div>

      <aside>
        <Choix :model-value="colonne(t).id" :options="optStatuts(t.projet)" nom="Statut" :desactive="lecteur" class="stat" :class="colonne(t).cat" style2="bouton" :large="220" @update:model-value="sauver({ statut: $event })"><template #bouton><span>{{ colonne(t).nom }}</span></template></Choix>
        <dl class="bloc">
          <dt>Assigné</dt><dd><Choix :model-value="t.assigne" :options="optGens()" nom="Assigné" style2="nu" :large="250" :desactive="lecteur" @update:model-value="sauver({ assigne: $event })"><template #option="{ o }"><Avatar :id="o.v" />{{ o.nom }}</template></Choix><button v-if="!lecteur && t.assigne !== S.moi" type="button" class="moi" @click="sauver({ assigne: S.moi })">M’assigner</button></dd>
          <dt>Priorité</dt><dd><Choix :model-value="t.prio" :options="optPrio" nom="Priorité" style2="nu" :desactive="lecteur" @update:model-value="sauver({ prio: $event })"><template #option="{ o }"><PrioIcone :p="o.v" />{{ o.nom }}</template></Choix></dd>
          <dt>Type</dt><dd><Choix :model-value="t.type" :options="optTypes(t.type === 'sub')" nom="Type" style2="nu" :desactive="lecteur || t.type === 'sub'" @update:model-value="sauver({ type: $event })"><template #option="{ o }"><TypeIcone :type="o.v" />{{ o.nom }}</template></Choix></dd>
          <template v-if="t.type !== 'epic'"><dt>Parent</dt><dd><Choix :model-value="t.parent" :options="optParents(t)" nom="Parent" style2="nu" :large="300" :desactive="lecteur" @update:model-value="sauver({ parent: $event })"><template #option="{ o }"><span :class="{ 'puce epi': o.v && t.type !== 'sub' }">{{ o.nom }}</span></template></Choix></dd></template>
          <template v-if="t.type !== 'epic' && t.type !== 'sub'"><dt>Sprint</dt><dd><Choix :model-value="t.sprint" :options="optSprints(t.projet, t.sprint)" nom="Sprint" style2="nu" :desactive="lecteur" @update:model-value="sauver({ sprint: $event })" /></dd></template>
          <dt>Étiquettes</dt><dd><Etiquettes :model-value="t.etiquettes" :desactive="lecteur" @update:model-value="sauver({ etiquettes: $event })" /></dd>
          <dt><label for="d-pts">Points</label></dt><dd><input id="d-pts" type="number" min="0" max="999" step="0.5" class="disc" :value="t.points ?? ''" placeholder="Aucun" :disabled="lecteur" @change="points(val($event))" @keydown.enter="quitter"></dd>
          <dt><label for="d-deb">Début</label></dt><dd><input id="d-deb" type="date" class="disc" :value="t.debut ?? ''" :disabled="lecteur" @change="sauver({ debut: val($event) || null })"></dd>
          <dt><label for="d-ech">Échéance</label></dt><dd><input id="d-ech" type="date" class="disc" :class="{ tard: t.echeance && t.echeance < S.jour && !fini(t) }" :value="t.echeance ?? ''" :disabled="lecteur" @change="sauver({ echeance: val($event) || null })"></dd>
          <dt>Version</dt><dd><Choix :model-value="t.version" :options="optVersions(t.projet)" nom="Version" style2="nu" :desactive="lecteur" @update:model-value="sauver({ version: $event })" /></dd>
          <dt><label for="d-env">Environnement</label></dt><dd><input id="d-env" class="disc" maxlength="500" :value="t.env" placeholder="Aucun" :disabled="lecteur" @change="sauver({ env: val($event) })" @keydown.enter="quitter"></dd>
          <dt>Rapporteur</dt><dd><Choix :model-value="t.rapporteur as string | null" :options="optGens(false)" nom="Rapporteur" style2="nu" :large="250" :vide="nomDe(t.rapporteur)" :desactive="lecteur" @update:model-value="sauver({ rapporteur: $event! })"><template #option="{ o }"><Avatar :id="o.v" />{{ o.nom }}</template></Choix></dd>
        </dl>
        <p class="aide dates">Créé {{ quand(t.cree) }}<br>Modifié {{ quand(t.maj) }}<template v-if="t.resolu"><br>Terminé {{ quand(t.resolu) }}</template></p>
      </aside>
    </div>
    <div v-if="depot && !lecteur" class="cible" @dragleave="depot = false" @dragover.prevent>Dépose l’image ici</div>
    <Confirmer v-if="aSupprimer" :titre="`Supprimer ${t.id} ?`" bouton="Supprimer" danger @oui="supprimer" @fermer="aSupprimer = false">Le ticket, ses commentaires et ses images seront effacés pour de bon.<template v-if="sous.length && t.type !== 'epic'"> Cela efface aussi {{ pl(sous.length, 'sous-tâche') }}.</template></Confirmer>
    <Confirmer v-if="aRetirer" titre="Supprimer ce commentaire ?" bouton="Supprimer" danger @oui="agir('commentaire.supprimer', { id: aRetirer }); aRetirer = ''" @fermer="aRetirer = ''">Il sera effacé pour de bon.</Confirmer>
  </article>
  <div v-else class="vide"><h2>{{ id }} est introuvable</h2><p>Il a peut-être été supprimé.</p><button v-if="fenetre" type="button" class="b" @click="emit('fermer')">Fermer</button></div>
</template>
<style scoped>
.fiche{position:relative}.haut{display:flex;align-items:center;gap:4px;padding:12px 14px 6px 24px}.haut nav{flex:1;display:flex;gap:7px;align-items:center;flex-wrap:wrap;color:var(--doux);font-size:13px}.haut nav a,.haut nav b{display:inline-flex;gap:5px;align-items:center;color:inherit;font-weight:500}.haut nav b{color:var(--encre)}
.grille{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:28px;padding:4px 24px 28px}.titre{font-size:23px;line-height:1.25;font-weight:650;padding:5px 7px;margin:0 -8px 8px;border-radius:5px;overflow-wrap:anywhere}textarea.titre{width:calc(100% + 16px)}.ed{cursor:text}.titre.ed:hover,.desc.ed:hover{background:var(--creux2)}
.outils{display:flex;flex-wrap:wrap;gap:8px}section{margin-top:22px}h2{margin-bottom:6px}h2 small,.ong small{color:var(--doux);font-weight:500;font-size:13px}.desc{padding:6px 8px;margin:0 -8px;border-radius:5px;min-height:38px}.g{justify-content:flex-start;margin-top:8px}
.rangs{list-style:none;margin:0;padding:0;border:1px solid var(--trait);border-radius:7px}.rangs li{display:flex;align-items:center;gap:9px;padding:5px 10px;min-height:42px}.rangs li+li{border-top:1px solid var(--trait)}.nom{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rangs small{color:var(--doux);flex:none}.rangs .stop{color:var(--rouge);font-weight:600}.ligne{display:flex;gap:8px;margin-top:8px}
.pj{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}figure{margin:0;position:relative;border:1px solid var(--trait);border-radius:7px;overflow:hidden}figure img{width:100%;height:96px;object-fit:cover;display:block}figcaption{font-size:12px;padding:5px 8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--encre)}figure .b{position:absolute;top:5px;right:5px;min-height:28px;width:28px;background:var(--carte)}
.ong{display:flex;gap:6px;margin-bottom:14px}.ong button{padding:5px 10px;border-radius:5px;background:var(--creux2);font-weight:550}.ong [aria-selected=true]{background:var(--bleu-p);color:var(--bleu-f)}
.com{display:flex;gap:12px;margin-bottom:18px}.com>div{flex:1}.com .texte{margin-top:3px}.faux{text-align:left;color:var(--doux);cursor:text}.act{display:flex;gap:12px;margin-top:4px}.act button{color:var(--doux);font-size:13px;font-weight:550}.act button:hover{text-decoration:underline}.hist{list-style:none;padding:0;margin:0}.hist li{display:flex;gap:10px;padding:7px 0}.chg{color:var(--doux)}
aside{align-self:start}aside :deep(.stat.stat){min-height:36px;display:flex;width:max-content;margin-bottom:12px;font-weight:650}aside :deep(.stat.stat.todo){background:var(--gris-p)}aside :deep(.stat.stat.doing){background:var(--bleu);color:var(--sur-bleu)}aside :deep(.stat.stat.done){background:var(--vert);color:var(--fond)}
dl{display:grid;grid-template-columns:112px minmax(0,1fr);gap:3px 8px;margin:0;align-items:center;padding:10px 14px}dt{color:var(--doux);font-weight:550;font-size:13px}dd{margin:0;min-height:36px;display:flex;flex-wrap:wrap;align-items:center}.moi{color:var(--bleu);font-size:13px;width:100%;text-align:left;margin-bottom:5px}.disc{border:1px solid transparent;background:none;border-radius:5px;min-height:32px;padding:4px 6px;margin-left:-7px;width:100%}.disc:hover:not(:disabled){background:var(--creux2)}.disc:disabled{opacity:1}.tard{color:var(--rouge);font-weight:600}.dates{padding:10px 14px}
.cible{position:absolute;inset:8px;border:2px dashed var(--bleu);border-radius:8px;background:color-mix(in srgb,var(--bleu-p) 88%,transparent);display:grid;place-items:center;font-size:18px;font-weight:650;color:var(--bleu-f)}
@media(max-width:900px){.grille{grid-template-columns:minmax(0,1fr);gap:16px;padding:4px 16px 24px}.haut{padding-left:16px}.disc{font-size:16px}.ligne{flex-wrap:wrap}}
</style>
