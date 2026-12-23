<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { normer, type Priorite, type Ticket } from '../../../moteur/types.ts';
import { E, S, agir, colonne, court, dire, fini, lecteur, nomDe, pl, quand } from '../magasin.ts';
import { ouvrirTicket } from '../ouvrir.ts';
import Avatar from './Avatar.vue';
import Choix from './Choix.vue';
import PrioIcone from './PrioIcone.vue';
import StatutChoix from './StatutChoix.vue';
import TypeIcone from './TypeIcone.vue';
import { optGens, optPrio, optSprints, optStatuts } from './choix.ts';
/** Tableau trié, modifiable cellule par cellule ou par lot. */
const p = defineProps<{ l: Ticket[]; ordonne?: boolean }>();
const tri = ref<[string, number] | null>(null), pris = ref(new Set<string>()), max = ref(100);
const C: [string, string, (t: Ticket) => string | number][] = [['cle', 'Clé', (t) => t.projet + String(t.num).padStart(7, '0')], ['titre', 'Titre', (t) => normer(t.titre)], ['statut', 'Statut', (t) => E.projet.get(t.projet)!.colonnes.indexOf(colonne(t))], ['prio', 'Priorité', (t) => t.prio], ['assigne', 'Assigné', (t) => (t.assigne ? normer(nomDe(t.assigne)) : '~')], ['sprint', 'Sprint', (t) => E.sprint.get(t.sprint ?? '')?.cree ?? 0], ['points', 'Points', (t) => t.points ?? -1], ['echeance', 'Échéance', (t) => t.echeance ?? '9999'], ['maj', 'Modifié', (t) => t.maj]];
const tries = computed(() => { const x = tri.value ?? (p.ordonne ? null : (['maj', -1] as const)); if (!x) return p.l; const v = C.find((c) => c[0] === x[0])![2]; return [...p.l].sort((a, b) => { const m = v(a), n = v(b); return (m < n ? -1 : m > n ? 1 : 0) * x[1]; }); });
const vues = computed(() => tries.value.slice(0, max.value)), sel = computed(() => p.l.filter((t) => pris.value.has(t.id))), unProjet = computed(() => (new Set(sel.value.map((t) => t.projet)).size === 1 ? sel.value[0]!.projet : ''));
const trier = (k: string) => { tri.value = [k, tri.value?.[0] === k ? -tri.value[1] : ['prio', 'points', 'maj'].includes(k) ? -1 : 1]; };
const cocher = (id: string) => { const s = new Set(pris.value); if (!s.delete(id)) s.add(id); pris.value = s; };
async function lot(champs: Partial<Ticket>) { const ids = sel.value.map((t) => t.id); for (let i = 0; i < ids.length; i += 200) if (!await agir('ticket.lot', { ids: ids.slice(i, i + 200), champs })) return; dire(`${pl(ids.length, 'ticket modifié')}.`); }
watch(() => p.l, () => { if (pris.value.size) { const ids = new Set(p.l.map((t) => t.id)); pris.value = new Set([...pris.value].filter((x) => ids.has(x))); } });
const RIEN = '' as string | null;
</script>
<template>
  <div v-if="sel.length && !lecteur" class="lot" role="toolbar" aria-label="Modifier la sélection"><b>{{ pl(sel.length, 'choisi') }}</b><Choix v-if="unProjet" model-value="" :options="optStatuts(unProjet)" nom="Changer le statut" vide="Statut" style2="bouton" @update:model-value="lot({ statut: $event })" /><Choix :model-value="RIEN" :options="optGens()" nom="Changer l’assigné" vide="Assigné" style2="bouton" :large="240" @update:model-value="lot({ assigne: $event })" /><Choix :model-value="(0 as Priorite)" :options="optPrio" nom="Changer la priorité" vide="Priorité" style2="bouton" @update:model-value="lot({ prio: $event })" /><Choix v-if="unProjet" :model-value="RIEN" :options="optSprints(unProjet)" nom="Changer le sprint" vide="Sprint" style2="bouton" @update:model-value="lot({ sprint: $event })" /><button type="button" class="b n" @click="pris = new Set()">Annuler</button></div>
  <div v-if="l.length" class="defile"><table>
    <thead><tr><th v-if="!lecteur" class="cx"><input type="checkbox" aria-label="Tout choisir" :checked="sel.length === l.length" :indeterminate="sel.length > 0 && sel.length < l.length" @change="pris = sel.length === l.length ? new Set() : new Set(l.map((t) => t.id))"></th><th v-for="[k, n] in C" :key="k" :aria-sort="tri?.[0] === k ? (tri[1] > 0 ? 'ascending' : 'descending') : 'none'"><button type="button" @click="trier(k)">{{ n }}{{ tri?.[0] === k ? (tri[1] > 0 ? ' ↑' : ' ↓') : '' }}</button></th></tr></thead>
    <tbody><tr v-for="t in vues" :key="t.id" :class="{ pris: pris.has(t.id) }">
      <td v-if="!lecteur" class="cx"><input type="checkbox" :aria-label="`Choisir ${t.id}`" :checked="pris.has(t.id)" @change="cocher(t.id)"></td>
      <td><a :href="`/ticket/${t.id}`" class="cle k" :class="{ fini: fini(t) }" @click.exact.prevent="ouvrirTicket(t.id)"><TypeIcone :type="t.type" />{{ t.id }}</a></td><td class="ti"><button type="button" @click="ouvrirTicket(t.id)">{{ t.titre }}</button></td><td><StatutChoix :t="t" /></td>
      <td><Choix :model-value="t.prio" :options="optPrio" nom="Priorité" style2="nu" :desactive="lecteur" @update:model-value="agir('ticket.modifier', { id: t.id, champs: { prio: $event } })"><template #option="{ o }"><PrioIcone :p="o.v" />{{ o.nom }}</template></Choix></td>
      <td><Choix :model-value="t.assigne" :options="optGens()" nom="Assigné" style2="nu" :large="240" :desactive="lecteur" @update:model-value="agir('ticket.modifier', { id: t.id, champs: { assigne: $event } })"><template #option="{ o }"><Avatar :id="o.v" />{{ o.nom }}</template></Choix></td>
      <td class="nw">{{ E.sprint.get(t.sprint ?? '')?.nom }}</td><td class="num">{{ t.points }}</td><td class="nw" :class="{ tard: t.echeance && t.echeance < S.jour && !fini(t) }">{{ court(t.echeance) }}</td><td class="nw aide">{{ quand(t.maj) }}</td>
    </tr></tbody></table></div>
  <div v-else class="vide"><h2>Aucun ticket</h2><p>Rien ne correspond à ces critères.</p></div>
  <p v-if="l.length > max" style="margin-top:12px"><button type="button" class="b" @click="max += 100">Afficher la suite, {{ l.length - max }} de plus</button></p>
</template>
<style scoped>th{padding:0 10px 0 0}th button{padding:8px 0;white-space:nowrap}.cx{width:28px;padding-left:4px}.k{display:inline-flex;gap:7px;align-items:center}.ti{min-width:240px}.ti button{text-align:left}.ti button:hover{text-decoration:underline}.nw{white-space:nowrap}.num{font-variant-numeric:tabular-nums}tbody tr:hover{background:var(--creux)}tbody tr.pris{background:var(--bleu-p)}.tard{color:var(--rouge);font-weight:600}td{padding:4px 12px 4px 0;height:42px}.lot{position:sticky;top:60px;z-index:4;display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--carte);box-shadow:var(--ombre);border-radius:8px;padding:8px 14px;margin-bottom:12px}</style>
