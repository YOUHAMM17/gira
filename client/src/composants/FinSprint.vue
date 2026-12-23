<script setup lang="ts">
import { computed, ref } from 'vue';
import { contenuSprint } from '../../../moteur/rapports.ts';
import type { Sprint } from '../../../moteur/types.ts';
import { agir, dire, fini, pl, sprintsDe, ticketsDe } from '../magasin.ts';
import Choix from './Choix.vue';
import Confirmer from './Confirmer.vue';
const p = defineProps<{ sprint: Sprint }>(), emit = defineEmits<{ fermer: [] }>(), vers = ref<string | null>(null);
const l = computed(() => contenuSprint(p.sprint, ticketsDe(p.sprint.projet))), ok = computed(() => l.value.filter(fini).length), choix = computed(() => [{ v: null as string | null, nom: 'Backlog' }, ...sprintsDe(p.sprint.projet).filter((s) => s.etat === 'futur').map((s) => ({ v: s.id as string | null, nom: s.nom }))]);
async function finir() { if (await agir('sprint.terminer', { id: p.sprint.id, vers: vers.value })) { dire(`${p.sprint.nom} est terminé.`); emit('fermer'); } }
</script>
<template><Confirmer :titre="`Terminer ${sprint.nom}`" bouton="Terminer le sprint" @oui="finir" @fermer="emit('fermer')"><p>{{ pl(ok, 'ticket terminé') }}, {{ l.length - ok }} à reporter.</p><div v-if="l.length > ok" class="l" style="margin-top:14px"><span>Reporter le reste vers</span><Choix v-model="vers" :options="choix" nom="Destination" /></div></Confirmer></template>
