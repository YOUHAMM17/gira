<script setup lang="ts">
import { reactive } from 'vue';
import { decaler, type Sprint } from '../../../moteur/types.ts';
import { S, agir } from '../magasin.ts';
import Fenetre from './Fenetre.vue';
const p = defineProps<{ sprint: Sprint; demarrer?: boolean }>(), emit = defineEmits<{ fermer: []; demarre: [] }>(), f = reactive({ nom: p.sprint.nom, but: p.sprint.but, debut: p.sprint.debut ?? (p.demarrer ? S.jour : ''), fin: p.sprint.fin ?? (p.demarrer ? decaler(S.jour, 13) : '') });
async function ok() { if (await agir(p.demarrer ? 'sprint.demarrer' : 'sprint.modifier', { id: p.sprint.id, ...f })) { emit('fermer'); if (p.demarrer) emit('demarre'); } }
</script>
<template><Fenetre :titre="`${demarrer ? 'Démarrer' : 'Modifier'} ${sprint.nom}`" @fermer="emit('fermer')"><form @submit.prevent="ok"><label class="l"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="60" autofocus></label><div class="duo"><label class="l"><span>Début</span><input v-model="f.debut" type="date" class="c" :required="demarrer"></label><label class="l"><span>Fin</span><input v-model="f.fin" type="date" class="c" :min="f.debut" :required="demarrer"></label></div><label class="l"><span>Objectif</span><textarea v-model="f.but" class="c" maxlength="300" rows="2" /></label><div class="fin"><button type="button" class="b n" @click="emit('fermer')">Annuler</button><button class="b p">{{ demarrer ? 'Démarrer' : 'Enregistrer' }}</button></div></form></Fenetre></template>
