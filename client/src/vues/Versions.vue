<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import type { Projet, Version } from '../../../moteur/types.ts';
import Confirmer from '../composants/Confirmer.vue';
import Fenetre from '../composants/Fenetre.vue';
import Menu from '../composants/Menu.vue';
import { S, agir, court, fini, lecteur, pl, ticketsDe, versionsDe } from '../magasin.ts';
const p = defineProps<{ projet: Projet }>(), forme = ref<Version | 'neuve' | null>(null), oter = ref<Version | null>(null), f = reactive({ nom: '', desc: '', date: '' });
const l = computed(() => versionsDe(p.projet.id).reverse().map((v) => { const t = ticketsDe(p.projet.id).filter((x) => x.version === v.id && x.type !== 'epic'), n = t.filter(fini).length; return { v, n, total: t.length, part: t.length ? (100 * n) / t.length : 0, jql: `project = ${p.projet.id} AND fixVersion = "${v.nom.replace(/["\\]/g, '\\$&')}"` }; }));
const ouvrir = (v: Version | 'neuve') => { const x = v === 'neuve' ? null : v; Object.assign(f, { nom: x?.nom ?? '', desc: x?.desc ?? '', date: x?.date ?? '' }); forme.value = v; };
async function ok() { const v = forme.value; if (await agir('version.enregistrer', { ...f, projet: p.projet.id, ...(v && v !== 'neuve' && { id: v.id, publiee: v.publiee }) })) forme.value = null; }
const actions = (v: Version) => [{ nom: v.publiee ? 'Annuler la publication' : 'Publier', icone: 'drapeau', fn: () => void agir('version.enregistrer', { ...v, publiee: !v.publiee, date: v.publiee ? v.date : v.date ?? S.jour }) }, { nom: 'Modifier', icone: 'crayon', fn: () => ouvrir(v) }, { nom: 'Supprimer', icone: 'poubelle', danger: true, fn: () => { oter.value = v; } }];
</script>
<template>
  <div class="tete"><h1>Versions</h1><button v-if="!lecteur" type="button" class="b p" @click="ouvrir('neuve')">Créer une version</button></div>
  <div v-if="l.length" class="defile"><table><thead><tr><th>Version</th><th>État</th><th style="width:30%">Avancement</th><th>Date</th><th>Description</th><th><span class="vh">Actions</span></th></tr></thead><tbody><tr v-for="{ v, n, total, part, jql } in l" :key="v.id"><td><RouterLink :to="{ path: '/recherche', query: { jql } }"><b>{{ v.nom }}</b></RouterLink></td><td><span class="los" :class="v.publiee ? 'done' : 'todo'">{{ v.publiee ? 'Publiée' : 'À venir' }}</span></td><td><div class="jauge"><i :style="{ width: `${part}%` }" /></div><span class="aide">{{ n }} sur {{ pl(total, 'ticket') }}</span></td><td :class="{ tard: !v.publiee && v.date && v.date < S.jour }">{{ court(v.date) }}</td><td>{{ v.desc }}</td><td><Menu v-if="!lecteur" :nom="`Actions de ${v.nom}`" :actions="actions(v)" /></td></tr></tbody></table></div>
  <div v-else class="vide"><h2>Aucune version</h2><p>Une version regroupe ce qui sort ensemble.</p></div>
  <Fenetre v-if="forme" :titre="forme === 'neuve' ? 'Créer une version' : `Modifier ${forme.nom}`" @fermer="forme = null"><form @submit.prevent="ok"><label class="l"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="60" autofocus placeholder="2.6"></label><label class="l"><span>Date de sortie</span><input v-model="f.date" type="date" class="c"></label><label class="l"><span>Description</span><input v-model="f.desc" class="c" maxlength="500"></label><div class="fin"><button type="button" class="b n" @click="forme = null">Annuler</button><button class="b p">Enregistrer</button></div></form></Fenetre>
  <Confirmer v-if="oter" :titre="`Supprimer ${oter.nom} ?`" bouton="Supprimer" danger @oui="agir('version.supprimer', { id: oter.id }); oter = null" @fermer="oter = null">Ses tickets restent, sans version.</Confirmer>
</template>
<style scoped>td{height:50px;padding-right:18px}.tard{color:var(--rouge);font-weight:600}</style>
