<script setup lang="ts">
import { computed } from 'vue';
import { E, S, nomDe } from '../magasin.ts';
const p = defineProps<{ id: string | null | undefined; t?: number; presence?: boolean }>();
const m = computed(() => E.membre.get(p.id ?? '')), ini = computed(() => (p.id?.startsWith('regle:') ? 'R' : m.value ? m.value.nom.split(/[\s-]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase() : '?'));
</script>
<template>
  <span class="av" role="img" :aria-label="nomDe(id)" :title="nomDe(id)" :style="{ width: `${t ?? 24}px`, height: `${t ?? 24}px`, fontSize: `${(t ?? 24) * 0.4}px`, background: id ? m?.couleur ?? '#5b6472' : 'var(--creux2)', color: id ? '#fff' : 'var(--doux)' }">{{ ini }}<i v-if="presence && S.presence.includes(id ?? '')" /></span>
</template>
<style scoped>.av{display:inline-grid;place-items:center;border-radius:50%;font-weight:650;flex:none;line-height:1;position:relative;box-shadow:0 0 0 2px var(--carte);user-select:none}i{position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border-radius:50%;background:#1f9d63;box-shadow:0 0 0 2px var(--carte)}</style>
