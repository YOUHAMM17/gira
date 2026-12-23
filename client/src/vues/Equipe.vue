<script setup lang="ts">
import { computed, ref } from 'vue';
import { ROLES, type Role } from '../../../moteur/types.ts';
import Avatar from '../composants/Avatar.vue';
import Choix from '../composants/Choix.vue';
import Fenetre from '../composants/Fenetre.vue';
import Menu from '../composants/Menu.vue';
import { E, S, admin, agir, api, dire, fini } from '../magasin.ts';
const AIDE: Record<Role, string> = { admin: 'gère les projets et l’équipe', membre: 'crée et modifie', lecteur: 'consulte' }, roles = (Object.keys(ROLES) as Role[]).map((v) => ({ v, nom: ROLES[v], aide: AIDE[v] }));
const l = computed(() => [...E.membre.values()].sort((a, b) => +b.actif - +a.actif || a.nom.localeCompare(b.nom, 'fr'))), inv = ref(false), role = ref<Role>('membre'), lien = ref(''), nb = (id: string) => [...E.ticket.values()].filter((t) => t.assigne === id && !fini(t)).length;
async function inviter() { try { lien.value = location.origin + (await api<{ chemin: string }>('inviter', { role: role.value })).chemin; } catch (e) { dire((e as Error).message, true); } }
const copier = async () => { try { await navigator.clipboard.writeText(lien.value); dire('Lien copié.'); } catch { dire('Copie refusée : sélectionne le lien à la main.', true); } };
</script>
<template>
  <div class="tete"><h1>Équipe</h1><button v-if="admin && !S.demo" type="button" class="b p" @click="lien = ''; inv = true">Inviter</button></div>
  <div class="defile"><table><thead><tr><th>Nom</th><th>Courriel</th><th>Rôle</th><th>Tickets ouverts</th><th><span class="vh">Actions</span></th></tr></thead><tbody><tr v-for="m in l" :key="m.id" :class="{ ina: !m.actif }"><td><span class="n"><Avatar :id="m.id" :t="30" presence /><b>{{ m.nom }}</b><span v-if="S.presence.includes(m.id)" class="aide">En ligne</span><span v-if="!m.actif" class="puce">Désactivé</span></span></td><td>{{ m.courriel }}</td><td><Choix :model-value="m.role" :options="roles" nom="Rôle" style2="nu" :large="330" :desactive="!admin" @update:model-value="agir('membre.modifier', { id: m.id, role: $event })" /></td><td><RouterLink :to="{ path: '/recherche', query: { jql: `assignee = &quot;${m.nom}&quot; AND statusCategory != Terminé` } }">{{ nb(m.id) }}</RouterLink></td><td><Menu v-if="admin && m.id !== S.moi" :nom="`Actions pour ${m.nom}`" :actions="[{ nom: m.actif ? 'Désactiver' : 'Réactiver', danger: m.actif, fn: () => void agir('membre.modifier', { id: m.id, actif: !m.actif }) }]" /></td></tr></tbody></table></div>
  <Fenetre v-if="inv" titre="Inviter quelqu’un" @fermer="inv = false"><form v-if="!lien" @submit.prevent="inviter"><div class="l"><span>Rôle</span><Choix v-model="role" :options="roles" nom="Rôle" /></div><p class="aide" style="margin-bottom:16px">Gira crée un lien à envoyer toi-même. Il sert une seule fois et expire après sept jours.</p><div class="fin"><button type="button" class="b n" @click="inv = false">Annuler</button><button class="b p">Créer le lien</button></div></form><div v-else><label class="l"><span>Lien d’invitation, montré une seule fois</span><input class="c" readonly :value="lien" @focus="($event.target as HTMLInputElement).select()"></label><div class="fin"><button type="button" class="b n" @click="inv = false">Fermer</button><button type="button" class="b p" @click="copier">Copier</button></div></div></Fenetre>
</template>
<style scoped>.n{display:inline-flex;gap:10px;align-items:center}td{height:50px;padding-right:20px}.ina{opacity:.65}</style>
