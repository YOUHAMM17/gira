<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { rendreTexte } from '../../../moteur/texte.ts';
import { E } from '../magasin.ts';
const p = defineProps<{ source: string }>(), r = useRouter();
// rendreTexte échappe tout le texte avant de le mettre en forme : v-html ne reçoit que nos balises.
const h = computed(() => rendreTexte(p.source, { ticket: (k) => E.ticket.has(k), membre: (id) => E.membre.get(id)?.nom }));
function clic(e: MouseEvent) { const a = (e.target as HTMLElement).closest('a'); if (!a) return; e.stopPropagation(); if (a.dataset.ticket && !e.ctrlKey && !e.metaKey) { e.preventDefault(); void r.push(`/ticket/${a.dataset.ticket}`); } }
</script>
<template><div class="texte" @click="clic" v-html="h" /></template>
