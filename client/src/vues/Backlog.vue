<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { Categorie, Projet, Sprint, Ticket } from '../../../moteur/types.ts';
import Avatar from '../composants/Avatar.vue';
import BarreFiltres from '../composants/BarreFiltres.vue';
import Confirmer from '../composants/Confirmer.vue';
import FinSprint from '../composants/FinSprint.vue';
import FormSprint from '../composants/FormSprint.vue';
import Icone from '../composants/Icone.vue';
import Menu from '../composants/Menu.vue';
import PrioIcone from '../composants/PrioIcone.vue';
import StatutChoix from '../composants/StatutChoix.vue';
import TypeIcone from '../composants/TypeIcone.vue';
import { filtrage } from '../filtrage.ts';
import { E, agir, bloques, colonne, court, fini, lecteur, pl, sprintsDe, ticketsDe } from '../magasin.ts';
import { ouvrirTicket } from '../ouvrir.ts';
import { vTrier, type Depose } from '../trier.ts';
const p = defineProps<{ projet: Projet }>(), r = useRouter(), f = filtrage(), replies = reactive(new Set<string>()), forme = ref<{ s: Sprint; demarrer: boolean } | null>(null), fin = ref<Sprint | null>(null), oter = ref<Sprint | null>(null), textes = reactive<Record<string, string>>({});
const tous = computed(() => ticketsDe(p.projet.id).filter((t) => t.type !== 'epic' && t.type !== 'sub')), ouverts = computed(() => sprintsDe(p.projet.id).filter((s) => s.etat !== 'clos').sort((a, b) => +(b.etat === 'actif') - +(a.etat === 'actif') || a.cree - b.cree)), actif = computed(() => ouverts.value.some((s) => s.etat === 'actif'));
const blocs = computed(() => { const ids = new Set(ouverts.value.map((s) => s.id)), l: { id: string; s: Sprint | null; l: Ticket[] }[] = [...ouverts.value.map((s) => ({ id: s.id, s, l: tous.value.filter((t) => t.sprint === s.id) })), { id: '', s: null, l: tous.value.filter((t) => !ids.has(t.sprint ?? '') && !fini(t)) }]; return l.map((b) => ({ ...b, v: b.l.filter((t) => f.garde(t)) })); });
const pts = (l: Ticket[], c: Categorie) => l.filter((t) => colonne(t).cat === c).reduce((a, t) => a + (t.points ?? 0), 0), basculer = (id: string) => { if (!replies.delete(id)) replies.add(id); };
const depose = (d: Depose) => void agir('ticket.deplacer', { id: d.id, apres: d.apres, avant: d.avant, champs: d.de === d.vers ? {} : { sprint: d.vers.dataset.sprint || null } });
async function creer(s: string) { const v = (textes[s] ?? '').trim(); if (!v) return; textes[s] = ''; if (!await agir('ticket.creer', { ticket: { projet: p.projet.id, titre: v, sprint: s || null } })) textes[s] = v; }
const menu = (s: Sprint) => [{ nom: 'Modifier', icone: 'crayon', fn: () => { forme.value = { s, demarrer: false }; } }, ...(s.etat === 'futur' ? [{ nom: 'Supprimer', icone: 'poubelle', danger: true, fn: () => { oter.value = s; } }] : [])];
</script>
<template>
  <h1 class="vh">Backlog</h1>
  <BarreFiltres :projet="projet.id" :f="f"><button v-if="!lecteur" type="button" class="b" @click="agir('sprint.creer', { projet: projet.id })">Créer un sprint</button></BarreFiltres>
  <section v-for="b in blocs" :key="b.id" class="sp" :aria-label="b.s?.nom ?? 'Backlog'">
    <header><button type="button" class="pl" :aria-expanded="!replies.has(b.id)" @click="basculer(b.id)"><Icone :n="replies.has(b.id) ? 'droite' : 'bas'" :t="16" /><h2>{{ b.s?.nom ?? 'Backlog' }}</h2></button><span class="aide">{{ b.s?.debut ? `${court(b.s.debut)} au ${court(b.s.fin)}, ` : '' }}{{ pl(b.l.length, 'ticket') }}</span><span class="e" />
      <span class="tot" title="Points à faire, en cours, terminés"><i class="los todo">{{ pts(b.l, 'todo') }}</i><i class="los doing">{{ pts(b.l, 'doing') }}</i><i class="los done">{{ pts(b.l, 'done') }}</i></span>
      <template v-if="b.s && !lecteur"><button v-if="b.s.etat === 'actif'" type="button" class="b" @click="fin = b.s">Terminer le sprint</button><button v-else type="button" class="b" :class="{ p: !actif && b.l.length }" :disabled="actif || !b.l.length" :title="actif ? 'Un sprint est déjà actif' : b.l.length ? undefined : 'Ajoute d’abord des tickets'" @click="forme = { s: b.s, demarrer: true }">Démarrer</button><Menu :nom="`Actions de ${b.s.nom}`" :actions="menu(b.s)" /></template></header>
    <p v-if="b.s?.but" class="aide but">{{ b.s.but }}</p>
    <template v-if="!replies.has(b.id)">
      <div v-trier="{ groupe: 'backlog', actif: !lecteur, fin: depose }" class="li" :data-sprint="b.id" :data-vide="b.l.length ? 'Aucun ticket ne correspond aux filtres.' : b.s ? 'Glisse des tickets ici pour planifier le sprint.' : 'Le backlog est vide.'">
        <div v-for="t in b.v" :key="t.id" class="li1" :data-id="t.id" tabindex="0" role="group" :aria-label="`${t.id}, ${t.titre}`" @click="ouvrirTicket(t.id)" @keydown.enter.self="ouvrirTicket(t.id)"><TypeIcone :type="t.type" /><span class="cle" :class="{ fini: fini(t) }">{{ t.id }}</span><span class="nom">{{ t.titre }}</span><span v-if="bloques.has(t.id) && !fini(t)" class="puce alerte">Bloqué</span><span v-if="E.ticket.get(t.parent ?? '')" class="puce epi">{{ E.ticket.get(t.parent!)!.titre }}</span><StatutChoix :t="t" /><span class="pts">{{ t.points ?? '–' }}</span><PrioIcone :p="t.prio" /><Avatar :id="t.assigne" /></div>
      </div>
      <form v-if="!lecteur" @submit.prevent="creer(b.id)"><Icone n="plus" :t="16" /><input v-model="textes[b.id]" maxlength="255" :aria-label="`Ajouter un ticket : ${b.s?.nom ?? 'Backlog'}`" placeholder="Créer un ticket, puis Entrée"></form>
    </template>
  </section>
  <FormSprint v-if="forme" :sprint="forme.s" :demarrer="forme.demarrer" @fermer="forme = null" @demarre="r.push(`/projet/${projet.id}/tableau`)" /><FinSprint v-if="fin" :sprint="fin" @fermer="fin = null" /><Confirmer v-if="oter" :titre="`Supprimer ${oter.nom} ?`" bouton="Supprimer" danger @oui="agir('sprint.supprimer', { id: oter.id }); oter = null" @fermer="oter = null">Ses tickets retournent dans le backlog.</Confirmer>
</template>
<style scoped>.sp{background:var(--creux);border-radius:8px;padding:6px 8px 8px;margin-bottom:14px}header{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:5px 2px;min-height:46px}.pl{display:flex;align-items:center;gap:6px}h2{font-size:14.5px}.e{flex:1}.tot{display:flex;gap:4px}.tot i{font-style:normal}.but{padding:0 4px 8px 26px}.li{background:var(--carte);border:1px solid var(--trait);border-radius:6px;min-height:42px}.li:not(:has([data-id]))::before{content:attr(data-vide);display:block;padding:11px 14px;color:var(--doux)}.li1{display:flex;align-items:center;gap:10px;padding:3px 12px;min-height:40px;cursor:pointer;background:var(--carte);user-select:none;-webkit-user-select:none}.li1+.li1{border-top:1px solid var(--trait)}.li1:hover{background:var(--creux)}.nom{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.puce{flex:0 1 auto;max-width:180px}form{display:flex;align-items:center;gap:8px;padding:2px 12px;color:var(--doux)}form input{flex:1;border:0;background:none;outline:0;min-height:36px;color:var(--encre)}form:focus-within{outline:2px solid var(--bleu);border-radius:6px;background:var(--carte)}@media(max-width:760px){.li1{flex-wrap:wrap;padding:8px 10px;gap:6px 8px}.nom{flex:1 1 100%;order:-1;white-space:normal}.puce{max-width:130px}form input{font-size:16px}}</style>
