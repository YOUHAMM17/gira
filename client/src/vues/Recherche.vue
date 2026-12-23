<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ecrireCsv } from '../../../moteur/csv.ts';
import { ErreurJql, compiler, suggerer } from '../../../moteur/jql.ts';
import { PRIORITES, TYPES, jourDe, type Filtre } from '../../../moteur/types.ts';
import Confirmer from '../composants/Confirmer.vue';
import Fenetre from '../composants/Fenetre.vue';
import Icone from '../composants/Icone.vue';
import Menu from '../composants/Menu.vue';
import TableTickets from '../composants/TableTickets.vue';
import { E, S, agir, colonne, contexteJql, dire, nomDe, pl } from '../magasin.ts';
const route = useRoute(), r = useRouter(), q = ref(String(route.query.jql ?? '')), champ = ref<HTMLTextAreaElement>(), foc = ref(false), k = ref(-1), curseur = ref(0), forme = ref(false), oter = ref(false), f = reactive({ nom: '', partage: false });
watch(() => route.query.jql, (v) => { if (route.path === '/recherche') q.value = String(v ?? ''); });
const res = computed(() => { try { const c = compiler(q.value, contexteJql()); return { l: [...E.ticket.values()].filter(c.test).sort(c.trier), trie: c.trie, e: '' }; } catch (e) { if (e instanceof ErreurJql) return { l: [], trie: false, e: e.message }; throw e; } });
const sug = computed(() => (foc.value ? suggerer(q.value, curseur.value, contexteJql()) : { debut: 0, choix: [] })), filtre = computed(() => E.filtre.get(String(route.query.filtre ?? '')));
const lancer = () => { foc.value = false; void r.replace({ query: { jql: q.value || undefined, filtre: filtre.value?.id } }); }, suivre = () => { curseur.value = champ.value?.selectionStart ?? 0; };
function prendre(v: string) {
  const { debut } = sug.value, t = v.endsWith('(') ? v : `${v} `, a = debut + t.length;
  q.value = q.value.slice(0, debut) + t + q.value.slice(curseur.value).replace(/^"?\s*/, ''); k.value = -1;
  void nextTick(() => { champ.value?.focus(); champ.value?.setSelectionRange(a, a); curseur.value = a; foc.value = true; });
}
function touche(e: KeyboardEvent) {
  const n = foc.value ? sug.value.choix.length : 0;
  if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); k.value = (k.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; }
  else if (e.key === 'Tab' && n && !e.shiftKey && (k.value >= 0 || curseur.value > sug.value.debut)) { e.preventDefault(); prendre(sug.value.choix[Math.max(0, k.value)]!); }
  else if (e.key === 'Enter') { e.preventDefault(); if (n && k.value >= 0) prendre(sug.value.choix[k.value]!); else lancer(); } else if (e.key === 'Escape') foc.value = false;
}
async function garder(id?: string) { const x = await agir<Filtre>('filtre.enregistrer', id ? { id, nom: filtre.value!.nom, partage: filtre.value!.partage, jql: q.value } : { ...f, jql: q.value }); if (x) { forme.value = false; dire(`Filtre « ${x.nom} » enregistré.`); void r.replace({ query: { jql: q.value, filtre: x.id } }); } }
function exporter() {
  const L = [['Issue key', 'Summary', 'Issue Type', 'Status', 'Priority', 'Assignee', 'Reporter', 'Labels', 'Sprint', 'Story Points', 'Due date', 'Created', 'Description'], ...res.value.l.map((t) => [t.id, t.titre, TYPES[t.type], colonne(t).nom, PRIORITES[t.prio], t.assigne ? nomDe(t.assigne) : '', nomDe(t.rapporteur), t.etiquettes.join(' '), E.sprint.get(t.sprint ?? '')?.nom, t.points, t.echeance, jourDe(t.cree), t.desc])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ecrireCsv(L)], { type: 'text/csv' })); a.download = `gira-${S.jour}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const EX = ['assignee = currentUser() AND statusCategory != Terminé', 'type = Bogue AND priority >= Haute ORDER BY created DESC', 'sprint IN openSprints() AND assignee IS EMPTY', 'updated >= -2d ORDER BY updated DESC'];
</script>
<template>
  <div class="tete"><h1>{{ filtre?.nom ?? 'Recherche' }}</h1><button v-if="filtre && filtre.par === S.moi && filtre.jql !== q" type="button" class="b" :disabled="!!res.e" @click="garder(filtre.id)">Mettre à jour le filtre</button><button type="button" class="b" :disabled="!!res.e || !q.trim()" @click="f.nom = ''; forme = true">Enregistrer comme filtre</button><button type="button" class="b" :disabled="!res.l.length" @click="exporter"><Icone n="telecharger" :t="16" />CSV</button><Menu v-if="filtre?.par === S.moi" nom="Actions du filtre" :actions="[{ nom: 'Supprimer le filtre', icone: 'poubelle', danger: true, fn: () => { oter = true; } }]" /></div>
  <form class="jql" @submit.prevent="lancer"><div :class="{ faux: res.e && !foc }"><textarea ref="champ" v-model="q" rows="1" spellcheck="false" autocapitalize="off" aria-label="Requête JQL" placeholder="JQL, par exemple : project = BOUT AND status = &quot;En test&quot;" @focus="foc = true; suivre()" @blur="foc = false" @input="suivre(); k = -1; foc = true" @click="suivre" @keyup="suivre" @keydown="touche" /><ul v-if="foc && sug.choix.length" role="listbox" aria-label="Suggestions"><li v-for="(c, i) in sug.choix" :key="c" role="option" :aria-selected="i === k" :class="{ sur: i === k }" @pointerdown.prevent="prendre(c)">{{ c }}</li></ul></div><button class="b p">Chercher</button></form>
  <p v-if="res.e && !foc" class="err" role="alert">{{ res.e }}</p><p v-else-if="!res.e" class="aide nb" role="status">{{ pl(res.l.length, 'ticket') }}</p>
  <div v-if="!q" class="ex"><button v-for="x in EX" :key="x" type="button" @click="q = x; lancer()"><code>{{ x }}</code></button></div>
  <TableTickets v-if="!res.e" :l="res.l" :ordonne="res.trie" />
  <Fenetre v-if="forme" titre="Enregistrer le filtre" :large="460" @fermer="forme = false"><form @submit.prevent="garder()"><label class="l"><span>Nom</span><input v-model="f.nom" class="c" required maxlength="80" autofocus></label><label class="co"><input v-model="f.partage" type="checkbox"> Partager avec l’équipe</label><div class="fin"><button type="button" class="b n" @click="forme = false">Annuler</button><button class="b p">Enregistrer</button></div></form></Fenetre>
  <Confirmer v-if="oter && filtre" :titre="`Supprimer « ${filtre.nom} » ?`" bouton="Supprimer" danger @oui="agir('filtre.supprimer', { id: filtre.id }); oter = false; r.replace('/recherche')" @fermer="oter = false">Les tickets ne changent pas.</Confirmer>
</template>
<style scoped>.jql{display:flex;gap:8px;margin-bottom:10px;align-items:start}.jql>div{flex:1;position:relative;border:1px solid var(--trait);border-radius:6px;background:var(--carte)}.jql>div:focus-within{outline:2px solid var(--bleu);outline-offset:-1px}.jql .faux{border-color:var(--rouge)}textarea{display:block;width:100%;border:0;outline:0;background:none;resize:none;padding:8px 11px;font:13.5px/1.45 ui-monospace,Consolas,monospace;field-sizing:content;min-height:36px}.jql ul{position:absolute;z-index:10;left:0;top:calc(100% + 4px);min-width:240px;background:var(--carte);box-shadow:var(--ombre);border-radius:7px;list-style:none;margin:0;padding:5px}.jql li{padding:6px 10px;border-radius:4px;cursor:pointer;font:13px/1.5 ui-monospace,Consolas,monospace}.jql li:hover,.jql .sur{background:var(--creux2)}.nb{margin-bottom:8px}.ex{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.ex button{background:var(--creux2);border-radius:5px;padding:6px 10px;text-align:left}.ex code{font-size:12.5px}.co{display:flex;gap:8px;align-items:center;margin-bottom:18px}@media(max-width:760px){textarea{font-size:16px}}</style>
