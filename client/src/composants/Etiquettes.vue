<script setup lang="ts">
import { computed, ref } from 'vue';
import { E } from '../magasin.ts';
import Icone from './Icone.vue';
const p = defineProps<{ modelValue: string[]; desactive?: boolean }>(), emit = defineEmits<{ 'update:modelValue': [v: string[]] }>(), q = ref('');
const connues = computed(() => [...new Set([...E.ticket.values()].flatMap((t) => t.etiquettes))].filter((e) => !p.modelValue.includes(e)).sort());
function ajouter() { const v = q.value.trim().replace(/,$/, '').replace(/\s+/g, '-'); q.value = ''; if (v && !p.modelValue.includes(v)) emit('update:modelValue', [...p.modelValue, v]); }
</script>
<template><div class="et"><span v-for="e in modelValue" :key="e" class="puce">{{ e }}<button v-if="!desactive" type="button" :aria-label="`Retirer ${e}`" @click="emit('update:modelValue', modelValue.filter((x) => x !== e))"><Icone n="x" :t="11" /></button></span><input v-if="!desactive" v-model="q" list="etiquettes-connues" aria-label="Ajouter une étiquette" :placeholder="modelValue.length ? '' : 'Ajouter'" @keydown.enter.prevent.stop="ajouter" @change="ajouter" @keydown="$event.key === ',' && ($event.preventDefault(), ajouter())"><datalist id="etiquettes-connues"><option v-for="e in connues" :key="e" :value="e" /></datalist></div></template>
<style scoped>.et{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:32px}.puce{display:inline-flex;align-items:center;gap:3px}.puce button{display:grid;place-items:center;padding:3px;margin-right:-4px}input{border:0;background:none;outline-offset:0;min-height:28px;width:84px;flex:1;border-radius:4px;padding:2px 5px}input:hover{background:var(--creux2)}</style>
