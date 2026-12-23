<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { ecart, type Projet, type Ticket } from '../../../moteur/types.ts';
import Avatar from '../composants/Avatar.vue';
import BarreFiltres from '../composants/BarreFiltres.vue';
import Carte from '../composants/Carte.vue';
import Choix from '../composants/Choix.vue';
import FinSprint from '../composants/FinSprint.vue';
import Icone from '../composants/Icone.vue';
import { filtrage } from '../filtrage.ts';
import { E, S, agir, colonne, court, fini, lecteur, memo, nomDe, sprintsDe, ticketsDe } from '../magasin.ts';
import { ouvrirTicket } from '../ouvrir.ts';
import { vTrier, type Depose } from '../trier.ts';
const p = defineProps<{ projet: Projet }>(), f = filtrage(), groupe = ref(memo.lire('groupe', '')), portee = ref<'sprint' | 'tous'>('sprint'), replies = reactive(new Set<string>()), fin = ref(false);
const actif = computed(() => sprintsDe(p.projet.id).find((s) => s.etat === 'actif')), parSprint = computed(() => !!actif.value && portee.value === 'sprint'), tous = computed(() => ticketsDe(p.projet.id));
// Hors sprint, une colonne terminée ne montre que les deux dernières semaines.
const base = computed(() => tous.value.filter((t) => t.type !== 'epic' && t.type !== 'sub' && (parSprint.value ? t.sprint === actif.value!.id : !t.resolu || t.resolu > Date.now() - 14 * 864e5))), vus = computed(() => base.value.filter((t) => f.garde(t)));
const compte = (l: Ticket[], c: string) => l.filter((t) => colonne(t).id === c).length;
const couloirs = computed(() => {
  if (!groupe.value) return [{ id: '*', nom: '', l: vus.value }];
  const cle = (t: Ticket) => (groupe.value === 'assigne' ? t.assigne : t.parent) ?? '', ids = [...new Set(vus.value.map(cle))].sort((a, b) => +(a === '') - +(b === ''));
  return ids.map((id) => ({ id, nom: groupe.value === 'assigne' ? nomDe(id) : id ? E.ticket.get(id)?.titre ?? id : 'Sans épopée', l: vus.value.filter((t) => cle(t) === id) }));
});
const sous = computed(() => { const m = new Map<string, { fait: number; total: number }>(); for (const t of tous.value) if (t.type === 'sub' && t.parent) { const x = m.get(t.parent) ?? { fait: 0, total: 0 }; x.total++; if (fini(t)) x.fait++; m.set(t.parent, x); } return m; });
function depose(d: Depose) {
  const champs: Partial<Ticket> = {}, c = d.vers.dataset.colonne!, g = d.vers.dataset.couloir!;
  if (c !== d.de.dataset.colonne) champs.statut = c;
  if (g !== d.de.dataset.couloir) { if (groupe.value === 'assigne') champs.assigne = g || null; else champs.parent = g || null; }
  void agir('ticket.deplacer', { id: d.id, apres: d.apres, avant: d.avant, champs });
}
const reste = computed(() => (actif.value?.fin ? ecart(S.jour, actif.value.fin) : 0)), saisie = ref(''), titre = ref(''), basculer = (id: string) => { if (!replies.delete(id)) replies.add(id); };
async function creer(statut: string) { const v = titre.value.trim(); if (!v) return; titre.value = ''; if (!await agir('ticket.creer', { ticket: { projet: p.projet.id, titre: v, statut, sprint: parSprint.value ? actif.value!.id : null } })) titre.value = v; }
const vFocus = { mounted: (el: HTMLElement) => el.focus() };
</script>
<template>
  <div class="tete"><h1>{{ parSprint ? actif!.nom : 'Tableau' }}</h1><template v-if="actif"><span v-if="parSprint" class="aide">{{ reste < 0 ? `Fini depuis ${-reste} j` : reste ? `Encore ${reste} j, jusqu’au ${court(actif.fin)}` : 'Dernier jour' }}</span><div class="bas"><button type="button" :aria-pressed="parSprint" @click="portee = 'sprint'">Sprint</button><button type="button" :aria-pressed="!parSprint" @click="portee = 'tous'">Tous</button></div><button v-if="parSprint && !lecteur" type="button" class="b" @click="fin = true">Terminer le sprint</button></template></div>
  <p v-if="parSprint && actif!.but" class="but">{{ actif!.but }}</p>
  <BarreFiltres :projet="projet.id" :f="f"><Choix v-model="groupe" :options="[{ v: '', nom: 'Grouper : aucun' }, { v: 'assigne', nom: 'Grouper : assigné' }, { v: 'epic', nom: 'Grouper : épopée' }]" nom="Grouper" style2="bouton" @update:model-value="memo.ecrire('groupe', $event)" /></BarreFiltres>
  <div class="defile"><div class="tab" :style="{ '--n': projet.colonnes.length }">
    <div class="cols tt"><div v-for="c in projet.colonnes" :key="c.id" class="th"><h2>{{ c.nom }}</h2><span :class="{ trop: c.max && compte(base, c.id) > c.max }" :title="c.max ? `Limite : ${c.max}` : undefined">{{ compte(vus, c.id) }}{{ c.max ? ` / ${c.max}` : '' }}</span><Icone v-if="c.cat === 'done'" n="coche" :t="16" /></div></div>
    <template v-for="g in couloirs" :key="g.id">
      <button v-if="groupe" type="button" class="cou" :aria-expanded="!replies.has(g.id)" @click="basculer(g.id)"><Icone :n="replies.has(g.id) ? 'droite' : 'bas'" :t="15" /><Avatar v-if="groupe === 'assigne'" :id="g.id || null" />{{ g.nom }} <small>{{ g.l.length }}</small></button>
      <div v-if="!replies.has(g.id)" class="cols"><section v-for="c in projet.colonnes" :key="c.id" class="col" :aria-label="`${c.nom}${g.nom ? `, ${g.nom}` : ''}`">
        <div v-trier="{ groupe: 'tableau', actif: !lecteur, fin: depose }" class="pi" :data-colonne="c.id" :data-couloir="g.id"><Carte v-for="t in g.l.filter((x) => colonne(x).id === c.id)" :key="t.id" :t="t" :sous="sous.get(t.id)" @click="ouvrirTicket(t.id)" @keydown.enter="ouvrirTicket(t.id)" /></div>
        <template v-if="!groupe && !lecteur"><form v-if="saisie === c.id" @submit.prevent="creer(c.id)"><input v-model="titre" v-focus class="c" maxlength="255" :aria-label="`Nouveau ticket dans ${c.nom}`" placeholder="Que faut-il faire ?" @keydown.esc="saisie = ''; titre = ''" @blur="titre || (saisie = '')"></form><button v-else type="button" class="aj" @click="saisie = c.id"><Icone n="plus" :t="16" />Créer</button></template>
      </section></div>
    </template>
  </div></div>
  <p v-if="!base.length" class="vide">{{ parSprint ? 'Ce sprint est vide.' : 'Aucun ticket en cours.' }} <RouterLink :to="`/projet/${projet.id}/backlog`">Ouvrir le backlog</RouterLink></p>
  <FinSprint v-if="fin && actif" :sprint="actif" @fermer="fin = false" />
</template>
<style scoped>.tete{margin-bottom:8px}.but{color:var(--doux);margin-bottom:14px}.bas{display:flex;border-radius:5px;background:var(--creux2);padding:2px}.bas button{padding:5px 11px;border-radius:4px;font-weight:550}.bas [aria-pressed=true]{background:var(--carte);box-shadow:var(--ombre-c)}
.tab{min-width:calc(var(--n)*200px)}.cols{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px}.th{background:var(--creux);border-radius:8px 8px 0 0;padding:11px 12px 5px;display:flex;align-items:center;gap:7px}.th h2{font-size:13px;color:var(--doux)}.th span{font-size:12.5px;background:var(--creux2);border-radius:9px;padding:0 7px}.th span.trop{background:var(--rouge-p);color:var(--rouge);font-weight:650}.th svg{color:var(--vert)}
.col{background:var(--creux);border-radius:0 0 8px 8px;padding:5px;display:flex;flex-direction:column;min-height:90px}.pi{flex:1;display:flex;flex-direction:column;gap:6px;min-height:60px}.tt+.cols .col{min-height:44vh}.cou{display:flex;align-items:center;gap:8px;padding:12px 4px 8px;font-weight:600}.cou small{color:var(--doux)}.cou+.cols .col{border-radius:8px}.aj{display:flex;gap:7px;align-items:center;padding:9px;border-radius:5px;color:var(--doux);font-weight:550;margin-top:4px;opacity:0}.col:hover .aj,.aj:focus-visible{opacity:1}.aj:hover{background:var(--creux2)}form{margin-top:6px}@media(hover:none){.aj{opacity:1}}</style>
