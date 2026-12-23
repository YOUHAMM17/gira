<script lang="ts">const pile: symbol[] = [];</script>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Icone from './Icone.vue';
const p = defineProps<{ titre: string; large?: number; nue?: boolean }>(), emit = defineEmits<{ fermer: [] }>();
const el = ref<HTMLElement>(), moi = Symbol(), avant = document.activeElement as HTMLElement | null;
const FOC = 'a[href],button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select,[tabindex="0"]';
function touche(e: KeyboardEvent) {
  if (pile.at(-1) !== moi) return;
  if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); emit('fermer'); }
  if (e.key === 'Tab') { const l = [...el.value!.querySelectorAll<HTMLElement>(FOC)].filter((x) => x.offsetParent); const a = document.activeElement; if (!el.value!.contains(a)) return; if (e.shiftKey ? a === l[0] || a === el.value : a === l.at(-1)) { e.preventDefault(); (e.shiftKey ? l.at(-1) : l[0])?.focus(); } }
}
onMounted(() => { if (!pile.length) document.body.style.paddingRight = `${innerWidth - document.documentElement.clientWidth}px`; pile.push(moi); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', touche); (el.value!.querySelector<HTMLElement>('[autofocus]') ?? el.value!).focus(); });
onBeforeUnmount(() => { pile.splice(pile.indexOf(moi), 1); if (!pile.length) document.body.style.overflow = document.body.style.paddingRight = ''; document.removeEventListener('keydown', touche); avant?.focus?.({ preventScroll: true }); });
let bas = false as boolean;
</script>
<template><Teleport to="body"><div class="voile" @pointerdown.self="bas = true" @click.self="bas && emit('fermer'); bas = false">
  <section ref="el" role="dialog" aria-modal="true" :aria-label="p.titre" tabindex="-1" :style="{ width: `${large ?? 560}px` }"><header v-if="!nue"><h2>{{ titre }}</h2><button type="button" class="b n i" aria-label="Fermer" @click="emit('fermer')"><Icone n="x" /></button></header><div :class="{ corps: !nue }"><slot /></div></section>
</div></Teleport></template>
<style scoped>.voile{position:fixed;inset:0;z-index:60;background:#0c1424a6;overflow:auto;padding:5vh 14px;display:grid;justify-items:center;align-items:start}section{max-width:100%;background:var(--carte);border-radius:10px;box-shadow:var(--ombre);outline:0}header{display:flex;align-items:center;justify-content:space-between;padding:16px 16px 10px 22px}header h2{font-size:19px}.corps{padding:4px 22px 20px}@media(max-width:760px){.voile{padding:0}section{min-height:100vh;border-radius:0}.corps{padding:4px 16px 20px}}</style>
