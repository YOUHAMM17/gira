<script setup lang="ts">
import { colonne } from '../magasin.ts';
import type { Ticket } from '../../../moteur/types.ts';
defineProps<{ t: Ticket }>();
</script>
<template><span class="los" :class="colonne(t).cat">{{ colonne(t).nom }}</span></template>
