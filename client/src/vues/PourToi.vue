<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Ticket } from '../../../moteur/types.ts';
import Avatar from '../composants/Avatar.vue';
import Icone from '../composants/Icone.vue';
import PrioIcone from '../composants/PrioIcone.vue';
import Statut from '../composants/Statut.vue';
import TypeIcone from '../composants/TypeIcone.vue';
import { E, S, admin, bloques, court, fini, moi, pl, projets, quand, recents, ticketsDe } from '../magasin.ts';
import { ouvrirTicket } from '../ouvrir.ts';
type Vue = 'assigne' | 'vu' | 'suivi' | 'cree';
const on = ref<Vue>('assigne'), tous = computed(() => [...E.ticket.values()]), miens = computed(() => tous.value.filter((t) => t.assigne === S.moi && !fini(t)).sort((a, b) => b.prio - a.prio || (a.echeance ?? '9').localeCompare(b.echeance ?? '9')));
const L = computed<Record<Vue, Ticket[]>>(() => ({ assigne: miens.value, vu: recents.l.flatMap((i) => E.ticket.get(i) ?? []), suivi: tous.value.filter((t) => t.suiveurs.includes(S.moi) && !fini(t)).sort((a, b) => b.maj - a.maj).slice(0, 50), cree: tous.value.filter((t) => t.rapporteur === S.moi).sort((a, b) => b.cree - a.cree).slice(0, 50) }));
const N: Record<Vue, string> = { assigne: 'Assignés à toi', vu: 'Vus récemment', suivi: 'Suivis', cree: 'Créés par toi' }, presses = computed(() => miens.value.filter((t) => t.echeance && t.echeance <= S.jour).length), prenom = computed(() => (S.demo ? '' : ` ${moi.value?.nom.split(' ')[0]}`));
const nb = (p: string) => ticketsDe(p).filter((t) => !fini(t) && t.type !== 'epic').length, aMoi = (p: string) => miens.value.filter((t) => t.projet === p).length;
</script>
<template>
  <h1>Bonjour{{ prenom }}</h1>
  <p class="aide" style="margin:6px 0 22px;font-size:15px">{{ miens.length ? `${pl(miens.length, 'ticket')} à faire${presses ? `, dont ${presses} à rendre aujourd’hui ou en retard` : ''}.` : 'Rien ne t’attend pour le moment.' }}</p>
  <section><h2>Projets</h2><div class="pj"><RouterLink v-for="p in projets" :key="p.id" :to="`/projet/${p.id}/tableau`" class="bloc"><span :style="{ background: p.couleur }">{{ p.nom[0] }}</span><div><b>{{ p.nom }}</b><small>{{ pl(nb(p.id), 'ticket ouvert') }}, {{ aMoi(p.id) }} à toi</small></div></RouterLink><RouterLink v-if="admin" to="/projets?nouveau=1" class="bloc neuf"><Icone n="plus" />Nouveau projet</RouterLink></div><p v-if="!projets.length && !admin" class="aide">Aucun projet pour l’instant.</p></section>
  <section v-if="projets.length"><div class="ong" role="tablist"><button v-for="(n, k) in N" :key="k" type="button" role="tab" :aria-selected="on === k" @click="on = k">{{ n }} <small>{{ L[k].length || '' }}</small></button></div>
    <ul><li v-for="t in L[on]" :key="t.id"><button type="button" @click="ouvrirTicket(t.id)"><TypeIcone :type="t.type" /><span class="nom"><b>{{ t.titre }}</b><small>{{ t.id }}, {{ E.projet.get(t.projet)?.nom }}, modifié {{ quand(t.maj) }}</small></span><span v-if="bloques.has(t.id) && !fini(t)" class="puce alerte">Bloqué</span><span v-if="t.echeance && !fini(t)" class="puce" :class="{ alerte: t.echeance <= S.jour }">{{ t.echeance === S.jour ? 'Aujourd’hui' : court(t.echeance) }}</span><PrioIcone :p="t.prio" /><Statut :t="t" /><Avatar :id="t.assigne" /></button></li></ul><p v-if="!L[on].length" class="vide">Rien ici pour le moment.</p></section>
</template>
<style scoped>section{margin-bottom:28px;max-width:1100px}.pj{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:10px}.pj a{display:flex;gap:12px;align-items:center;color:var(--encre);box-shadow:var(--ombre-c);border-color:transparent}.pj a:hover{background:var(--creux);text-decoration:none}.pj a>span{width:36px;height:36px;border-radius:8px;color:#fff;display:grid;place-items:center;font-weight:700;font-size:17px;flex:none}small{display:block;color:var(--doux);font-size:12.5px}.pj .neuf{color:var(--doux);box-shadow:none;border:1px dashed var(--trait)}.ong{display:flex;gap:18px;border-bottom:1px solid var(--trait);overflow-x:auto}.ong button{flex:none;padding:9px 0;font-weight:550;color:var(--doux);border-bottom:2px solid transparent;white-space:nowrap}.ong small{display:inline}.ong [aria-selected=true]{color:var(--bleu);border-color:var(--bleu)}ul{list-style:none;margin:6px 0 0;padding:0}li button{display:flex;gap:11px;align-items:center;width:100%;text-align:left;padding:8px 10px;border-radius:6px}li button:hover{background:var(--creux)}.nom{flex:1}.nom b{font-weight:500;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}@media(max-width:760px){li button{flex-wrap:wrap;gap:6px 9px}.nom{flex:1 1 80%}.nom b{white-space:normal}}</style>
