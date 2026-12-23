<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { normer, type Projet } from '../../../moteur/types.ts';
import Avatar from '../composants/Avatar.vue';
import Fenetre from '../composants/Fenetre.vue';
import { admin, agir, fini, nomDe, projets, ticketsDe } from '../magasin.ts';
const route = useRoute(), r = useRouter(), neuf = ref(false), f = reactive({ nom: '', cle: '', modele: 'qa' }), libre = ref(true);
onMounted(() => { if (route.query.nouveau && admin.value) neuf.value = true; });
const nommer = () => { if (!libre.value) return; const m = normer(f.nom).replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/); f.cle = (m.length > 1 ? m.map((x) => x[0]).join('') : m[0]!).replace(/^\d+/, '').slice(0, 5).toUpperCase(); };
async function creer() { const p = await agir<Projet>('projet.creer', { ...f }); if (p) { neuf.value = false; void r.push(`/projet/${p.id}/tableau`); } }
</script>
<template>
  <div class="tete"><h1>Projets</h1><button v-if="admin" type="button" class="b p" @click="neuf = true">Créer un projet</button></div>
  <div v-if="projets.length" class="defile"><table><thead><tr><th>Nom</th><th>Clé</th><th>Responsable</th><th>Ouverts</th><th>Terminés</th></tr></thead><tbody><tr v-for="p in projets" :key="p.id"><td><RouterLink :to="`/projet/${p.id}/tableau`" class="n"><i :style="{ background: p.couleur }">{{ p.nom[0] }}</i>{{ p.nom }}</RouterLink></td><td>{{ p.id }}</td><td><span class="n"><Avatar :id="p.responsable" />{{ p.responsable ? nomDe(p.responsable) : 'Aucun' }}</span></td><td>{{ ticketsDe(p.id).filter((t) => !fini(t)).length }}</td><td>{{ ticketsDe(p.id).filter(fini).length }}</td></tr></tbody></table></div>
  <div v-else class="vide"><h2>Aucun projet</h2><p>{{ admin ? 'Un projet regroupe les tickets, le tableau et les sprints d’une équipe.' : 'Un administrateur doit en créer un.' }}</p></div>
  <Fenetre v-if="neuf" titre="Créer un projet" @fermer="neuf = false"><form @submit.prevent="creer"><label class="l"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="80" autofocus autocomplete="off" @input="nommer"></label><label class="l"><span>Clé, au début de chaque ticket</span><input v-model="f.cle" class="c" required maxlength="10" pattern="[A-Za-z][A-Za-z0-9]{1,9}" title="2 à 10 lettres ou chiffres, en commençant par une lettre" autocomplete="off" style="text-transform:uppercase" @input="libre = false"></label>
    <fieldset><legend class="lab">Colonnes du tableau</legend><label><input v-model="f.modele" type="radio" value="qa"><span><b>Équipe avec QA</b><small>À faire, En cours, En revue, En test, Terminé</small></span></label><label><input v-model="f.modele" type="radio" value="simple"><span><b>Simple</b><small>À faire, En cours, Terminé</small></span></label></fieldset><div class="fin"><button type="button" class="b n" @click="neuf = false">Annuler</button><button class="b p">Créer</button></div></form></Fenetre>
</template>
<style scoped>.n{display:inline-flex;align-items:center;gap:9px}.n i{width:24px;height:24px;border-radius:6px;color:#fff;display:grid;place-items:center;font-style:normal;font-weight:700}fieldset{border:0;padding:0;margin:0 0 18px;display:grid;gap:8px}fieldset label{display:flex;gap:10px;align-items:center;border:1px solid var(--trait);border-radius:7px;padding:10px 12px;cursor:pointer}fieldset label:has(:checked){border-color:var(--bleu);background:var(--bleu-p)}small{display:block;color:var(--doux)}td{height:46px}</style>
