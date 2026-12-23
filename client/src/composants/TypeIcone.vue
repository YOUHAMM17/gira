<script setup lang="ts">
import { TYPES, type TypeTicket } from '../../../moteur/types.ts';
defineProps<{ type: TypeTicket }>();
const C = { epic: '#7134d1', story: '#17794f', task: '#1d5fd1', bug: '#c4320a', sub: '#0e7490' };
const D = { epic: 'M13 5l-6 8h4l-1 6 7-9h-4.500z', story: 'M8 6h8v12l-4-3-4 3z', task: 'M7 12.500l3.500 3.500L17 9', bug: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', sub: 'M7 7h6v6H7zM13 13h4v4h-4z' };
</script>
<template><svg width="16" height="16" viewBox="0 0 24 24" role="img" :aria-label="TYPES[type]" style="flex:none"><title>{{ TYPES[type] }}</title><rect width="24" height="24" rx="5" :fill="C[type]" /><path :d="D[type]" :fill="type === 'task' ? 'none' : '#fff'" stroke="#fff" :stroke-width="type === 'task' ? 3 : 1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></template>
