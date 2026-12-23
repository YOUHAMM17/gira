<script setup lang="ts">
import { COULEURS } from '../../../moteur/types.ts';
const m = defineModel<string>({ required: true }), N = ['Bleu', 'Violet', 'Rose', 'Orange', 'Vert', 'Turquoise', 'Gris', 'Rouge'];
</script>
<template><fieldset><legend class="lab">Couleur</legend><label v-for="(c, i) in COULEURS" :key="c" :style="{ background: c }" :title="N[i]"><input v-model="m" type="radio" name="couleur" :value="c" :aria-label="N[i]"></label></fieldset></template>
<style scoped>fieldset{border:0;padding:0;margin:0 0 18px;display:flex;flex-wrap:wrap;gap:9px}label{width:32px;height:32px;border-radius:50%;cursor:pointer}label:has(:checked){box-shadow:0 0 0 2px var(--carte),0 0 0 4px var(--encre)}label:has(:focus-visible){outline:2px solid var(--bleu);outline-offset:5px}input{opacity:0}</style>
