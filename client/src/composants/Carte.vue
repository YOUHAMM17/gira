<script setup lang="ts">
import { computed } from 'vue';
import type { Ticket } from '../../../moteur/types.ts';
import { E, S, bloques, court, fini } from '../magasin.ts';
import Avatar from './Avatar.vue';
import PrioIcone from './PrioIcone.vue';
import TypeIcone from './TypeIcone.vue';
const p = defineProps<{ t: Ticket; sous?: { fait: number; total: number } }>(), f = computed(() => fini(p.t)), retard = computed(() => !!p.t.echeance && !f.value && p.t.echeance < S.jour);
</script>
<template>
  <article class="carte" :class="{ fini: f }" :data-id="t.id" tabindex="0" role="button" :aria-label="`${t.id}, ${t.titre}`">
    <p>{{ t.titre }}</p>
    <div v-if="t.parent || t.etiquettes.length || sous?.total || bloques.has(t.id) || t.echeance" class="pu"><span v-if="E.ticket.get(t.parent ?? '')" class="puce epi">{{ E.ticket.get(t.parent!)!.titre }}</span><span v-if="bloques.has(t.id) && !f" class="puce alerte">Bloqué</span><span v-if="t.echeance && !f" class="puce" :class="{ alerte: retard }">{{ retard ? 'En retard, ' : '' }}{{ court(t.echeance) }}</span><span v-if="sous?.total" class="puce" title="Sous-tâches terminées">{{ sous.fait }} sur {{ sous.total }}</span><span v-for="e in t.etiquettes" :key="e" class="puce">{{ e }}</span></div>
    <footer><TypeIcone :type="t.type" /><span class="cle">{{ t.id }}</span><span style="flex:1" /><span v-if="t.points !== null" class="pts" title="Points">{{ t.points }}</span><PrioIcone :p="t.prio" /><Avatar :id="t.assigne" /></footer>
  </article>
</template>
<style scoped>.carte{background:var(--carte);border-radius:6px;box-shadow:var(--ombre-c);padding:11px 12px 9px;cursor:pointer;user-select:none;-webkit-user-select:none}.carte:hover{background:var(--creux)}p{overflow-wrap:anywhere}.pu{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}footer{display:flex;align-items:center;gap:7px;margin-top:9px}</style>
