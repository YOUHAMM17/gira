<script setup lang="ts">
import { computed } from 'vue';
import type { Projet } from '../../../moteur/types.ts';
import BarreFiltres from '../composants/BarreFiltres.vue';
import TableTickets from '../composants/TableTickets.vue';
import { filtrage } from '../filtrage.ts';
import { ticketsDe } from '../magasin.ts';
const p = defineProps<{ projet: Projet }>(), f = filtrage(), l = computed(() => ticketsDe(p.projet.id).filter((t) => f.garde(t)));
</script>
<template><BarreFiltres :projet="projet.id" :f="f" /><TableTickets :l="l" /></template>
