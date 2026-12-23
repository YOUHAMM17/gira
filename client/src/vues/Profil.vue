<script setup lang="ts">
import { reactive } from 'vue';
import Avatar from '../composants/Avatar.vue';
import Couleurs from '../composants/Couleurs.vue';
import { S, agir, api, dire, moi } from '../magasin.ts';
const f = reactive({ nom: moi.value!.nom, couleur: moi.value!.couleur }), m = reactive({ actuel: '', neuf: '' });
async function profil() { if (await agir('profil.modifier', { ...f })) dire('Profil enregistré.'); }
async function mdp() { try { await api('motdepasse', m); Object.assign(m, { actuel: '', neuf: '' }); dire('Mot de passe changé. Tes autres appareils sont déconnectés.'); } catch (e) { dire((e as Error).message, true); } }
</script>
<template>
  <div class="tete"><h1>Profil</h1></div>
  <form class="p" @submit.prevent="profil"><Avatar :id="S.moi" :t="64" /><label class="l" style="margin-top:14px"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="60"></label><Couleurs v-model="f.couleur" /><button class="b p">Enregistrer</button></form>
  <form v-if="!S.demo" class="p" @submit.prevent="mdp"><h2>Changer le mot de passe</h2><label class="l"><span>Mot de passe actuel</span><input v-model="m.actuel" class="c" type="password" required autocomplete="current-password"></label><label class="l"><span>Nouveau, au moins 10 caractères</span><input v-model="m.neuf" class="c" type="password" required minlength="10" autocomplete="new-password"></label><button class="b">Changer</button></form>
</template>
<style scoped>.p{max-width:420px;margin-bottom:34px}.p h2{margin-bottom:12px}</style>
