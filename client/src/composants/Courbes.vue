<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
/** Courbes ou aires empilées, un seul axe, avec lecture au survol et au clavier. */
export interface Serie { nom: string; couleur: string; valeurs: number[]; tirets?: boolean }
const p = defineProps<{ series: Serie[]; axe: string[]; aires?: boolean; nom: string }>(), el = ref<HTMLElement>(), L = ref(600), i = ref<number | null>(null), H = 270, M = { g: 38, d: 14, h: 12, b: 28 };
const o = new ResizeObserver(() => { L.value = el.value?.clientWidth || 600; }); onMounted(() => o.observe(el.value!)); onBeforeUnmount(() => o.disconnect());
const n = computed(() => Math.max(1, p.axe.length - 1)), haut = computed(() => Math.max(1, ...(p.aires ? p.axe.map((_, k) => p.series.reduce((a, s) => a + (s.valeurs[k] ?? 0), 0)) : p.series.flatMap((s) => s.valeurs))));
const x = (k: number) => M.g + ((L.value - M.g - M.d) * k) / n.value, y = (v: number) => M.h + (H - M.h - M.b) * (1 - v / haut.value);
const pas = computed(() => [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((k) => haut.value / k <= 5) ?? Math.ceil(haut.value / 5)), grille = computed(() => Array.from({ length: Math.floor(haut.value / pas.value) + 1 }, (_, k) => k * pas.value)), saut = computed(() => Math.ceil(p.axe.length / Math.max(2, Math.floor((L.value - 60) / 70))));
const traces = computed(() => { const base = p.axe.map(() => 0); return p.series.map((s) => { if (!p.aires) return { s, d: s.valeurs.map((v, k) => `${k ? 'L' : 'M'}${x(k)} ${y(v)}`).join('') }; const b = [...base], h = s.valeurs.map((v, k) => (base[k]! += v)); return { s, d: `${h.map((v, k) => `${k ? 'L' : 'M'}${x(k)} ${y(v)}`).join('')}${b.map((v, k) => [k, v] as const).reverse().map(([k, v]) => `L${x(k)} ${y(v)}`).join('')}Z` }; }); });
const viser = (e: PointerEvent) => { i.value = Math.max(0, Math.min(p.axe.length - 1, Math.round(((e.offsetX - M.g) / (L.value - M.g - M.d)) * n.value))); };
const cle = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); i.value = Math.max(0, Math.min(p.axe.length - 1, (i.value ?? 0) + (e.key === 'ArrowRight' ? 1 : -1))); } };
</script>
<template>
  <div>
    <ul class="leg"><li v-for="s in series" :key="s.nom"><i :style="{ background: s.tirets ? `repeating-linear-gradient(90deg,${s.couleur} 0 4px,transparent 4px 7px)` : s.couleur, height: aires ? '11px' : '3px' }" />{{ s.nom }}</li></ul>
    <div ref="el" class="z"><svg :width="L" :height="H" tabindex="0" role="img" :aria-label="nom" @pointermove="viser" @pointerleave="i = null" @keydown="cle" @blur="i = null">
      <g v-for="v in grille" :key="v"><line :x1="M.g" :x2="L - M.d" :y1="y(v)" :y2="y(v)" stroke="var(--trait)" /><text :x="M.g - 8" :y="y(v) + 4" text-anchor="end">{{ v }}</text></g>
      <template v-for="(a, k) in axe" :key="k"><text v-if="k % saut === 0" :x="x(k)" :y="H - 7" :text-anchor="k === 0 ? 'start' : x(k) > L - 40 ? 'end' : 'middle'">{{ a }}</text></template>
      <path v-for="t in traces" :key="t.s.nom" :d="t.d" :fill="aires ? t.s.couleur : 'none'" :stroke="aires ? 'var(--carte)' : t.s.couleur" :stroke-width="aires ? 1.5 : 2.2" :stroke-dasharray="t.s.tirets ? '5 5' : undefined" stroke-linejoin="round" />
      <g v-if="i !== null"><line :x1="x(i)" :x2="x(i)" :y1="M.h" :y2="H - M.b" stroke="var(--doux)" /><template v-if="!aires"><circle v-for="s in series.filter((s) => s.valeurs[i!] !== undefined)" :key="s.nom" :cx="x(i)" :cy="y(s.valeurs[i]!)" r="4.5" :fill="s.couleur" stroke="var(--carte)" stroke-width="2" /></template></g>
    </svg><div v-if="i !== null" class="bulle" :style="x(i) > L / 2 ? { right: `${L - x(i) + 10}px` } : { left: `${x(i) + 10}px` }"><b>{{ axe[i] }}</b><span v-for="s in [...series].reverse().filter((s) => s.valeurs[i!] !== undefined)" :key="s.nom"><i :style="{ background: s.couleur }" />{{ s.nom }} : {{ Math.round(s.valeurs[i]! * 10) / 10 }}</span></div></div>
    <details class="aide"><summary>Voir les chiffres</summary><div class="defile"><table><thead><tr><th>Jour</th><th v-for="s in series" :key="s.nom">{{ s.nom }}</th></tr></thead><tbody><tr v-for="(a, k) in axe" :key="k"><td>{{ a }}</td><td v-for="s in series" :key="s.nom">{{ s.valeurs[k] === undefined ? '' : Math.round(s.valeurs[k]! * 10) / 10 }}</td></tr></tbody></table></div></details>
  </div>
</template>
<style scoped>.z{position:relative}svg{display:block;touch-action:pan-y}text{font-size:12px;fill:var(--doux)}.leg{list-style:none;display:flex;flex-wrap:wrap;gap:4px 16px;padding:0;margin:0 0 8px;font-size:13px;color:var(--doux)}.leg li{display:flex;align-items:center;gap:6px}.leg i{width:16px;border-radius:2px}.bulle{position:absolute;top:12px;background:var(--encre);color:var(--fond);border-radius:6px;padding:8px 11px;font-size:12.5px;display:grid;gap:3px;pointer-events:none;white-space:nowrap}.bulle span{display:flex;align-items:center;gap:6px}.bulle i{width:9px;height:9px;border-radius:2px}details{margin-top:6px}summary{cursor:pointer}td,th{font-variant-numeric:tabular-nums}</style>
