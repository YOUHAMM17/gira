<script setup lang="ts">
import { PRIORITES, type Priorite } from '../../../moteur/types.ts';
defineProps<{ p: Priorite }>();
const D = { 5: 'M5 13l7-6 7 6M5 19l7-6 7 6', 4: 'M5 15l7-6 7 6', 3: 'M5 9.500h14M5 15h14', 2: 'M5 9l7 6 7-6', 1: 'M5 6l7 6 7-6M5 12l7 6 7-6' }, C = { 5: '#d02b20', 4: '#dc5b26', 3: '#d08700', 2: '#3b7fe0', 1: '#6b8fc4' };
</script>
<template><svg width="16" height="16" viewBox="0 0 24 24" fill="none" :stroke="C[p]" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" role="img" :aria-label="`Priorité ${PRIORITES[p].toLowerCase()}`" style="flex:none"><title>Priorité {{ PRIORITES[p].toLowerCase() }}</title><path :d="D[p]" /></svg></template>
