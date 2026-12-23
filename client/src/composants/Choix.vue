<script setup lang="ts" generic="V extends string | number | null">
import { computed, nextTick, ref } from 'vue';
import { normer } from '../../../moteur/types.ts';
import Flottant from './Flottant.vue';
import Icone from './Icone.vue';
defineOptions({ inheritAttrs: false });
interface Option<T> { v: T; nom: string; aide?: string }
const p = defineProps<{ modelValue: V; options: Option<V>[]; nom: string; desactive?: boolean; style2?: 'champ' | 'nu' | 'bouton'; large?: number; vide?: string }>(), emit = defineEmits<{ 'update:modelValue': [v: V] }>();
const ouvert = ref(false), q = ref(''), i = ref(0), bouton = ref<HTMLElement>(), liste = ref<HTMLElement>(), champ = ref<HTMLInputElement>();
const courant = computed(() => p.options.find((o) => o.v === p.modelValue)), vues = computed(() => p.options.filter((o) => normer(`${o.nom} ${o.aide ?? ''}`).includes(normer(q.value))).slice(0, 80)), cherche = computed(() => p.options.length > 7);
async function ouvrir() { if (p.desactive) return; if (ouvert.value) { ouvert.value = false; return; } q.value = ''; i.value = Math.max(0, p.options.findIndex((o) => o.v === p.modelValue)); ouvert.value = true; await nextTick(); await nextTick(); (champ.value ?? liste.value)?.focus(); montrer(); }
const montrer = () => nextTick(() => liste.value?.children[i.value]?.scrollIntoView({ block: 'nearest' }));
function prendre(o?: Option<V>) { if (!o) return; ouvert.value = false; bouton.value?.focus(); if (o.v !== p.modelValue) emit('update:modelValue', o.v); }
function touche(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i.value = (i.value + (e.key === 'ArrowDown' ? 1 : -1) + vues.value.length) % Math.max(1, vues.value.length); void montrer(); }
  else if (e.key === 'Enter' || (e.key === ' ' && !cherche.value)) { e.preventDefault(); e.stopPropagation(); prendre(vues.value[i.value]); } else if (e.key === 'Tab') ouvert.value = false;
}
</script>
<template>
  <button v-bind="$attrs" ref="bouton" type="button" class="choix" :class="style2 ?? 'champ'" :disabled="desactive" aria-haspopup="listbox" :aria-expanded="ouvert" :aria-label="`${nom} : ${courant?.nom ?? vide ?? 'aucun'}`" @click.stop="ouvrir">
    <slot name="bouton" :o="courant"><span class="nom"><slot v-if="courant" name="option" :o="courant">{{ courant.nom }}</slot><template v-else>{{ vide ?? 'Choisir' }}</template></span></slot>
    <Icone v-if="style2 !== 'nu'" n="bas" :t="14" />
  </button>
  <Flottant v-if="ouvert && bouton" :ancre="bouton" :large="large" @fermer="ouvert = false">
    <input v-if="cherche" ref="champ" v-model="q" class="c" :aria-label="`Chercher : ${nom}`" placeholder="Chercher" style="margin-bottom:4px" @input="i = 0" @keydown="touche">
    <div ref="liste" role="listbox" :aria-label="nom" tabindex="-1" style="outline:0" @keydown="touche">
      <div v-for="(o, k) in vues" :key="String(o.v)" role="option" class="opt" :class="{ sur: k === i }" :aria-selected="o.v === modelValue" @pointermove="i = k" @click.stop="prendre(o)"><span class="nom"><slot name="option" :o="o">{{ o.nom }}</slot></span><small v-if="o.aide">{{ o.aide }}</small></div>
    </div>
    <p v-if="!vues.length" class="aide" style="padding:8px">Aucun résultat.</p>
  </Flottant>
</template>
<style scoped>
.choix{display:inline-flex;align-items:center;gap:6px;max-width:100%;text-align:left}.nom{display:flex;align-items:center;gap:7px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.champ{width:100%;min-height:36px;border:1px solid var(--trait);border-radius:5px;padding:0 9px;background:var(--carte)}.champ:hover{background:var(--creux)}.bouton{min-height:34px;border-radius:5px;padding:0 10px;background:var(--creux2);font-weight:550}.nu{border-radius:5px;padding:5px 7px;margin:0 -7px;min-height:32px}.nu:hover:not(:disabled){background:var(--creux2)}.nu:disabled{opacity:1;cursor:default}
.opt{display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:5px;cursor:pointer}.opt.sur{background:var(--creux2)}.opt[aria-selected=true]{color:var(--bleu-f);font-weight:600}.opt small{color:var(--doux);font-weight:400}
</style>
