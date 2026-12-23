<script setup lang="ts">
import { computed } from 'vue';
import type { Ticket } from '../../../moteur/types.ts';
import { E, S, ticketsDe } from '../magasin.ts';
import type { Filtrage } from '../filtrage.ts';
import Avatar from './Avatar.vue';
import Choix from './Choix.vue';
import Icone from './Icone.vue';
import { optTypes } from './choix.ts';
const p = defineProps<{ projet: string; f: Filtrage }>();
const l = computed<Ticket[]>(() => ticketsDe(p.projet)), gens = computed(() => [...new Set([S.moi, ...l.value.map((t) => t.assigne)])].filter((x): x is string => !!x && E.membre.has(x)).slice(0, 8));
const epics = computed(() => [{ v: '', nom: 'Toute épopée' }, { v: '-', nom: 'Sans épopée' }, ...l.value.filter((t) => t.type === 'epic').map((t) => ({ v: t.id, nom: t.titre }))]), labs = computed(() => [{ v: '', nom: 'Toute étiquette' }, ...[...new Set(l.value.flatMap((t) => t.etiquettes))].sort().map((v) => ({ v, nom: v }))]), types = [{ v: '', nom: 'Tout type' }, ...optTypes().filter((o) => o.v !== 'epic').map((o) => ({ v: o.v as string, nom: o.nom }))];
const basculer = (id: string) => { p.f.qui = p.f.qui.includes(id) ? p.f.qui.filter((x) => x !== id) : [...p.f.qui, id]; };
</script>
<template>
  <div class="bf" role="search">
    <label class="ch"><Icone n="loupe" :t="16" /><input v-model="f.q" class="c" type="search" aria-label="Chercher dans cette vue" placeholder="Chercher"></label>
    <div class="pile" role="group" aria-label="Filtrer par personne"><button v-for="g in gens" :key="g" type="button" :class="{ on: f.qui.includes(g) }" :aria-pressed="f.qui.includes(g)" @click="basculer(g)"><Avatar :id="g" :t="30" presence /></button><button type="button" :class="{ on: f.qui.includes('') }" :aria-pressed="f.qui.includes('')" aria-label="Non assignés" @click="basculer('')"><Avatar :id="null" :t="30" /></button></div>
    <Choix v-model="f.epic" :options="epics" nom="Épopée" style2="bouton" :large="260" /><Choix v-model="f.type" :options="types" nom="Type" style2="bouton" /><Choix v-if="labs.length > 1" v-model="f.etiquette" :options="labs" nom="Étiquette" style2="bouton" />
    <button v-if="f.actif" type="button" class="b n" @click="f.vider()">Effacer</button><span style="flex:1" /><slot />
  </div>
</template>
<style scoped>.bf{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin-bottom:14px}.ch{position:relative;flex:0 1 190px}.ch svg{position:absolute;left:9px;top:10px;color:var(--doux)}.ch input{padding-left:32px}.pile button{position:relative}.pile button:hover,.pile button.on{z-index:1}.pile button.on{box-shadow:0 0 0 4px var(--bleu)}</style>
