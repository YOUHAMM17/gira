<script setup lang="ts">
import { ref } from 'vue';
import Flottant from './Flottant.vue';
import Icone from './Icone.vue';
defineProps<{ nom: string; actions: { nom: string; fn: () => void; danger?: boolean; icone?: string; inactif?: boolean }[] }>();
const o = ref(false), b = ref<HTMLElement>();
</script>
<template>
  <button ref="b" type="button" class="b n i" :aria-label="nom" :title="nom" aria-haspopup="menu" :aria-expanded="o" @click.stop="o = !o"><slot><Icone n="points" /></slot></button>
  <Flottant v-if="o && b" :ancre="b" :large="230" droite @fermer="o = false"><div role="menu"><button v-for="a in actions" :key="a.nom" type="button" role="menuitem" class="act" :class="{ danger: a.danger }" :disabled="a.inactif" @click.stop="o = false; a.fn()"><Icone v-if="a.icone" :n="a.icone" :t="16" />{{ a.nom }}</button></div></Flottant>
</template>
<style scoped>.act{display:flex;gap:9px;align-items:center;width:100%;text-align:left;padding:8px 10px;border-radius:5px}.act:hover:not(:disabled),.act:focus-visible{background:var(--creux2)}.danger{color:var(--rouge)}</style>
