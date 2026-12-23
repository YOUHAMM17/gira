<script setup lang="ts">
import type { Ticket } from '../../../moteur/types.ts';
import { agir, colonne, lecteur } from '../magasin.ts';
import Choix from './Choix.vue';
import Statut from './Statut.vue';
import { optStatuts } from './choix.ts';
defineProps<{ t: Ticket }>();
const cat = (o: unknown) => (o as { cat: string }).cat;
</script>
<template><Choix :model-value="colonne(t).id" :options="optStatuts(t.projet)" nom="Statut" style2="nu" :large="220" :desactive="lecteur" style="margin:0" @update:model-value="agir('ticket.modifier', { id: t.id, champs: { statut: $event } })"><template #bouton><Statut :t="t" /></template><template #option="{ o }"><span class="los" :class="cat(o)">{{ o.nom }}</span></template></Choix></template>
