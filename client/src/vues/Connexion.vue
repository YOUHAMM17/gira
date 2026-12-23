<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ROLES, type Role } from '../../../moteur/types.ts';
import { api } from '../magasin.ts';
const route = useRoute(), code = computed(() => String(route.params.code ?? '')), mode = ref<'attente' | 'connexion' | 'installer' | 'invitation' | 'perime'>('attente'), role = ref<Role>('membre'), f = reactive({ nom: '', courriel: '', motdepasse: '' }), erreur = ref(''), occupe = ref(false);
onMounted(async () => {
  try { if (code.value) { role.value = (await api<{ role: Role }>('invitation', { code: code.value, verifier: true })).role; mode.value = 'invitation'; } else mode.value = (await api<{ installe: boolean }>('accueil')).installe ? 'connexion' : 'installer'; }
  catch (e) { erreur.value = (e as Error).message; mode.value = code.value ? 'perime' : 'connexion'; }
});
async function entrer(chemin: string, corps: unknown) {
  if (occupe.value) return; occupe.value = true; erreur.value = '';
  try { await api(chemin, corps); const s = String(route.query.suite ?? ''); location.assign(chemin === 'demo' ? '/projet/BOUT/tableau' : /^\/(?![/\\])/.test(s) ? s : '/'); } catch (e) { erreur.value = (e as Error).message; occupe.value = false; }
}
</script>
<template>
  <main class="cx"><section class="g"><img src="/gira.svg" alt="" width="52" height="52"><h1>Gira</h1><p>Les tickets, les sprints et les bogues de l’équipe, à jour en direct chez tout le monde.</p><button type="button" class="b demo" :disabled="occupe" @click="entrer('demo', {})">Essayer la démo, sans compte</button><p class="pt">Chaque visiteur reçoit son propre espace, avec des données fictives. Il s’efface après sept jours.</p></section>
    <section class="d"><form v-if="mode !== 'attente' && mode !== 'perime'" @submit.prevent="entrer(mode, { ...f, code })"><h2>{{ mode === 'connexion' ? 'Se connecter' : mode === 'installer' ? 'Créer le compte administrateur' : 'Rejoindre l’équipe' }}</h2><p v-if="mode === 'installer'" class="aide">Premier démarrage. Ce compte pourra inviter les autres.</p><p v-if="mode === 'invitation'" class="aide">Ton accès : {{ ROLES[role].toLowerCase() }}.</p>
      <div class="ch"><label v-if="mode !== 'connexion'" class="l"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="60" autocomplete="name"></label><label class="l"><span>Courriel</span><input v-model="f.courriel" class="c" type="email" required autocomplete="email"></label><label class="l"><span>Mot de passe</span><input v-model="f.motdepasse" class="c" type="password" required :minlength="mode === 'connexion' ? undefined : 10" :autocomplete="mode === 'connexion' ? 'current-password' : 'new-password'"></label></div><p v-if="mode !== 'connexion'" class="aide" style="margin:-8px 0 14px">Au moins 10 caractères.</p>
      <p v-if="erreur" class="err" role="alert">{{ erreur }}</p><button class="b p" :disabled="occupe">{{ mode === 'connexion' ? 'Se connecter' : 'Créer mon compte' }}</button><p v-if="mode === 'connexion'" class="aide" style="margin-top:14px">Pas de compte ? Demande une invitation à un administrateur.</p></form>
      <div v-else-if="mode === 'perime'"><h2>Invitation invalide</h2><p class="err" role="alert">{{ erreur }}</p><a href="/connexion">Aller à la connexion</a></div><p v-else class="aide" role="status">Chargement…</p></section></main>
</template>
<style scoped>.cx{min-height:100vh;display:grid;grid-template-columns:1.1fr 1fr}.g{background:#143f8f;color:#fff;padding:clamp(28px,7vw,96px);display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.g h1{font-size:clamp(40px,6vw,64px);margin:18px 0 10px}.g p{font-size:19px;max-width:24em;line-height:1.45}.g .demo{background:#fff;color:#143f8f;min-height:46px;padding:0 20px;font-size:16px;margin:28px 0 12px}.g .pt{font-size:14px}.d{display:grid;place-items:center;padding:28px}.d>*{width:min(370px,100%)}.d h2{font-size:24px;margin-bottom:8px}.ch{margin-top:18px}.d form .b{width:100%;min-height:42px}@media(max-width:800px){.cx{grid-template-columns:1fr}.g{padding:34px 24px}}</style>
