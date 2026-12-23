<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { GABARIT_BOGUE } from '../../../moteur/texte.ts';
import { normer, type Priorite, type Ticket, type TypeTicket } from '../../../moteur/types.ts';
import { E, agir, api, dire, memo, projets, ticketsDe } from '../magasin.ts';
import { ouvrirTicket } from '../ouvrir.ts';
import Avatar from './Avatar.vue';
import Choix from './Choix.vue';
import Editeur from './Editeur.vue';
import Etiquettes from './Etiquettes.vue';
import Fenetre from './Fenetre.vue';
import Icone from './Icone.vue';
import PrioIcone from './PrioIcone.vue';
import TypeIcone from './TypeIcone.vue';
import { optGens, optParents, optPrio, optSprints, optStatuts, optTypes, optVersions } from './choix.ts';

const p = defineProps<{ base: Partial<Ticket> }>(), emit = defineEmits<{ fermer: [] }>();
const courant = projets.value.find((x) => x.id === p.base.projet) ?? projets.value.find((x) => x.id === memo.lire('projet', '')) ?? projets.value[0]!, type0 = p.base.type ?? memo.lire<TypeTicket>('type', 'task');
const f = reactive({ projet: courant.id, type: type0, statut: courant.colonnes[0]!.id, titre: '', desc: type0 === 'bug' ? GABARIT_BOGUE : '', prio: 3 as Priorite, assigne: null as string | null, etiquettes: [] as string[], parent: null as string | null, sprint: p.base.sprint ?? null, points: '' as number | '', echeance: p.base.echeance ?? '', version: null as string | null, env: '' });
const encore = ref(false), attend = ref(false), erreur = ref(''), notes = ref(''), ia = ref(false), iaAttend = ref(false), titre = ref<HTMLInputElement>();
watch(() => f.projet, (x) => { f.statut = E.projet.get(x)!.colonnes[0]!.id; f.sprint = f.parent = f.version = null; });
watch(() => f.type, (x, y) => { if (x === 'bug' && !f.desc.trim()) f.desc = GABARIT_BOGUE; else if (y === 'bug' && f.desc === GABARIT_BOGUE) f.desc = ''; if (x === 'epic') f.parent = f.sprint = null; });
/* Doublons probables : au moins deux mots importants en commun */
const mots = (s: string) => new Set(normer(s).split(/[^a-z0-9]+/).filter((m) => m.length > 3));
const semblables = computed(() => {
  const a = mots(f.titre); if (a.size < 2) return [];
  return ticketsDe(f.projet).map((t) => { const b = mots(t.titre), n = [...a].filter((m) => b.has(m)).length; return { t, n, s: n / Math.min(a.size, b.size || 1) }; }).filter((x) => x.n > 1 && x.s >= .5).sort((x, y) => y.s - x.s).slice(0, 3).map((x) => x.t);
});
async function creer() {
  if (attend.value) return; attend.value = true; erreur.value = '';
  const t = await agir<Ticket>('ticket.creer', { ticket: { ...f, points: f.points === '' ? null : f.points, echeance: f.echeance || null } }); attend.value = false;
  if (!t) { erreur.value = 'Le ticket n’a pas été créé. Ton texte est conservé : corrige le point signalé, puis réessaie.'; return; }
  memo.ecrire('projet', f.projet); memo.ecrire('type', f.type); dire(`${t.id} est créé.`, false, t.id);
  if (!encore.value) { emit('fermer'); return; }
  f.titre = ''; f.desc = f.type === 'bug' ? GABARIT_BOGUE : ''; await nextTick(); titre.value?.focus();
}
async function remplir() {
  iaAttend.value = true;
  try { const o = await api<Partial<Ticket>>('ia/ticket', { texte: notes.value }); f.type = o.type!; await nextTick(); Object.assign(f, { titre: o.titre, desc: o.desc, env: o.env, prio: o.prio, etiquettes: (o.etiquettes ?? []).map((x) => x.replace(/\s+/g, '-')) }); ia.value = false; dire('Relis le ticket avant de le créer.'); } catch (e) { dire((e as Error).message, true); }
  iaAttend.value = false;
}
</script>
<template>
  <Fenetre titre="Créer un ticket" :large="720" @fermer="emit('fermer')"><form @submit.prevent="creer">
    <div class="ia"><button type="button" class="b n" :aria-expanded="ia" @click="ia = !ia"><Icone n="etoile" :t="16" />Remplir à partir de notes, avec l’IA</button><div v-if="ia"><textarea v-model="notes" class="c" rows="3" maxlength="10000" aria-label="Notes" placeholder="Ex. : sur Safari le bouton Payer fait rien si on met un code promo, hier ça marchait" /><button type="button" class="b p" style="margin-top:8px" :disabled="iaAttend || !notes.trim()" @click="remplir">{{ iaAttend ? 'Lecture des notes…' : 'Remplir' }}</button></div></div>
    <div class="duo"><div class="l"><span>Projet</span><Choix v-model="f.projet" :options="projets.map((x) => ({ v: x.id, nom: x.nom, aide: x.id }))" nom="Projet" /></div><div class="l"><span>Type</span><Choix v-model="f.type" :options="optTypes()" nom="Type"><template #option="{ o }"><TypeIcone :type="o.v" />{{ o.nom }}</template></Choix></div></div>
    <label class="l"><span>Titre</span><input ref="titre" v-model="f.titre" class="c" required maxlength="255" autocomplete="off" autofocus></label>
    <div v-if="semblables.length" class="sem"><p>Peut-être déjà signalé</p><button v-for="t in semblables" :key="t.id" type="button" @click="emit('fermer'); ouvrirTicket(t.id)"><TypeIcone :type="t.type" /><span class="cle">{{ t.id }}</span>{{ t.titre }}</button></div>
    <div class="l"><span>Description</span><Editeur v-model="f.desc" nom="Description" :lignes="7" @envoyer="creer" /></div>
    <label v-if="f.type === 'bug'" class="l"><span>Environnement</span><input v-model="f.env" class="c" maxlength="500" placeholder="Navigateur, version, serveur"></label>
    <div class="duo">
      <div class="l"><span>Assigné</span><Choix v-model="f.assigne" :options="optGens()" nom="Assigné"><template #option="{ o }"><Avatar :id="o.v" />{{ o.nom }}</template></Choix></div>
      <div class="l"><span>Priorité</span><Choix v-model="f.prio" :options="optPrio" nom="Priorité"><template #option="{ o }"><PrioIcone :p="o.v" />{{ o.nom }}</template></Choix></div>
      <div v-if="f.type !== 'epic'" class="l"><span>Épopée</span><Choix v-model="f.parent" :options="optParents({ projet: f.projet, type: f.type, id: '' })" nom="Épopée" /></div>
      <div v-if="f.type !== 'epic'" class="l"><span>Sprint</span><Choix v-model="f.sprint" :options="optSprints(f.projet)" nom="Sprint" /></div>
      <div class="l"><span>Statut</span><Choix v-model="f.statut" :options="optStatuts(f.projet)" nom="Statut" /></div>
      <label class="l"><span>Points</span><input v-model.number="f.points" type="number" min="0" max="999" step="0.5" class="c"></label>
      <label class="l"><span>Échéance</span><input v-model="f.echeance" type="date" class="c"></label>
      <div class="l"><span>Version</span><Choix v-model="f.version" :options="optVersions(f.projet)" nom="Version" /></div>
    </div>
    <div class="l"><span>Étiquettes</span><Etiquettes v-model="f.etiquettes" /></div>
    <p v-if="erreur" class="err" role="alert">{{ erreur }}</p>
    <div class="fin pied"><label><input v-model="encore" type="checkbox"> En créer un autre</label><button type="button" class="b n" @click="emit('fermer')">Annuler</button><button class="b p" :disabled="attend">Créer</button></div>
  </form></Fenetre>
</template>
<style scoped>.ia{background:var(--creux);border-radius:7px;padding:5px;margin-bottom:14px}.ia>div{padding:6px 8px 8px}.sem{margin:-4px 0 14px;background:var(--ambre-p);border-radius:6px;padding:8px 10px}.sem p{font-weight:600;color:var(--ambre);margin-bottom:2px}.sem button{display:flex;gap:7px;align-items:center;padding:4px 0;text-align:left}.sem button:hover{text-decoration:underline}.pied label{display:flex;gap:8px;align-items:center;margin-right:auto}</style>
