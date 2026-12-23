<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
/** Panneau posé près d'un bouton. Il se ferme au clic extérieur, avec Échap ou au défilement de la page. */
const p = defineProps<{ ancre: HTMLElement; large?: number; droite?: boolean }>(), emit = defineEmits<{ fermer: [] }>();
const el = ref<HTMLElement>(), pos = ref({ left: '0px', top: '0px', maxHeight: '320px', width: '' });
function placer() {
  const r = p.ancre.getBoundingClientRect(), h = el.value?.offsetHeight ?? 0, w = p.large ?? Math.max(220, r.width), dessous = innerHeight - r.bottom - 12, haut = dessous < Math.min(h, 260) && r.top > dessous;
  pos.value = { width: `${Math.min(w, innerWidth - 16)}px`, left: `${Math.max(8, Math.min(p.droite ? r.right - w : r.left, innerWidth - w - 8))}px`, top: haut ? `${Math.max(8, r.top - Math.min(h, r.top - 12) - 4)}px` : `${r.bottom + 4}px`, maxHeight: `${Math.max(160, haut ? r.top - 16 : dessous)}px` };
}
const dehors = (e: Event) => { if (!el.value?.contains(e.target as Node) && !p.ancre.contains(e.target as Node)) emit('fermer'); };
const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); emit('fermer'); p.ancre.focus(); } };
onMounted(async () => { await nextTick(); placer(); document.addEventListener('pointerdown', dehors, true); document.addEventListener('keydown', touche, true); document.addEventListener('scroll', placer, true); addEventListener('resize', placer); });
onBeforeUnmount(() => { document.removeEventListener('pointerdown', dehors, true); document.removeEventListener('keydown', touche, true); document.removeEventListener('scroll', placer, true); removeEventListener('resize', placer); });
</script>
<template><Teleport to="body"><div ref="el" class="flot" :style="pos"><slot /></div></Teleport></template>
<style scoped>.flot{position:fixed;z-index:90;background:var(--carte);border-radius:7px;box-shadow:var(--ombre);overflow:auto;padding:5px}</style>
