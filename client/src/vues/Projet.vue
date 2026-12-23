<script setup lang="ts">
import { computed, defineAsyncComponent, watch } from 'vue';
import { useRoute } from 'vue-router';
import { E, admin, memo } from '../magasin.ts';
import { ONGLETS } from '../routes.ts';
const V = {
  resume: defineAsyncComponent(() => import('./Resume.vue')), chronologie: defineAsyncComponent(() => import('./Chronologie.vue')), backlog: defineAsyncComponent(() => import('./Backlog.vue')), tableau: defineAsyncComponent(() => import('./Tableau.vue')), calendrier: defineAsyncComponent(() => import('./Calendrier.vue')),
  liste: defineAsyncComponent(() => import('./Liste.vue')), rapports: defineAsyncComponent(() => import('./Rapports.vue')), versions: defineAsyncComponent(() => import('./Versions.vue')), parametres: defineAsyncComponent(() => import('./Parametres.vue')),
};
const route = useRoute(), p = computed(() => E.projet.get(String(route.params.projet))), on = computed(() => (Object.hasOwn(V, String(route.params.onglet)) ? (String(route.params.onglet) as keyof typeof V) : 'tableau')), onglets = computed(() => ONGLETS.filter(([k]) => k !== 'parametres' || admin.value));
watch(() => p.value?.id, (x) => x && memo.ecrire('projet', x), { immediate: true });
</script>
<template>
  <template v-if="p"><div class="ent"><span class="car" :style="{ background: p.couleur }">{{ p.nom[0] }}</span><b>{{ p.nom }}</b></div>
    <nav class="ong" aria-label="Vues du projet"><RouterLink v-for="[k, n] in onglets" :key="k" :to="`/projet/${p.id}/${k}`" :class="{ ici: on === k }" :aria-current="on === k ? 'page' : undefined">{{ n }}</RouterLink></nav>
    <component :is="V[on]" :key="p.id + on" :projet="p" /></template>
  <div v-else class="vide"><h2>Ce projet n’existe pas</h2><RouterLink to="/projets">Voir les projets</RouterLink></div>
</template>
<style scoped>.ent{display:flex;align-items:center;gap:11px;margin-bottom:8px}.ent b{font-size:20px;font-weight:650}.car{width:28px;height:28px;border-radius:6px;color:#fff;font-weight:700;display:grid;place-items:center}.ong{display:flex;gap:20px;border-bottom:1px solid var(--trait);margin-bottom:18px;overflow-x:auto}.ong a{flex:none;padding:8px 0 9px;color:var(--doux);font-weight:550;border-bottom:2px solid transparent;white-space:nowrap}.ong a:hover{color:var(--encre);text-decoration:none}.ong .ici{color:var(--bleu);border-color:var(--bleu)}</style>
