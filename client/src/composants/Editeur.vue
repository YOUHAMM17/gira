<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { normer } from '../../../moteur/types.ts';
import { actifs, joindre } from '../magasin.ts';
import Avatar from './Avatar.vue';
import Icone from './Icone.vue';
const p = defineProps<{ modelValue: string; nom: string; ticket?: string; lignes?: number; vide?: string }>(), emit = defineEmits<{ 'update:modelValue': [v: string]; envoyer: [] }>();
const z = ref<HTMLTextAreaElement>(), mention = ref<{ debut: number; q: string } | null>(), i = ref(0), envoi = ref(false);
const gens = computed(() => (mention.value ? actifs.value.filter((m) => normer(m.nom).includes(normer(mention.value!.q))).slice(0, 6) : []));
function poser(v: string, a: number, b = a) { emit('update:modelValue', v); void nextTick(() => { z.value?.focus(); z.value?.setSelectionRange(a, b); }); }
function entourer(g: string, d = g, defaut = 'texte') { const e = z.value!, a = e.selectionStart, b = e.selectionEnd, s = p.modelValue.slice(a, b) || defaut; poser(p.modelValue.slice(0, a) + g + s + d + p.modelValue.slice(b), a + g.length, a + g.length + s.length); }
function prefixer(x: string) { const e = z.value!, a = p.modelValue.lastIndexOf('\n', e.selectionStart - 1) + 1, b = e.selectionEnd, s = p.modelValue.slice(a, b).split('\n').map((l) => x + l).join('\n'); poser(p.modelValue.slice(0, a) + s + p.modelValue.slice(b), a + s.length); }
function saisie() { const e = z.value!; emit('update:modelValue', e.value); const m = e.value.slice(0, e.selectionStart).match(/(?:^|\s)@([\p{L}-]{0,20})$/u); mention.value = m ? { debut: e.selectionStart - m[1]!.length - 1, q: m[1]! } : null; i.value = 0; }
function citer(m?: { id: string; nom: string }) { if (!m || !mention.value) return; const t = `@[${m.nom}](${m.id}) `, d = mention.value.debut, f = d + 1 + mention.value.q.length; mention.value = null; poser(p.modelValue.slice(0, d) + t + p.modelValue.slice(f), d + t.length); }
function touche(e: KeyboardEvent) {
  if (mention.value && gens.value.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i.value = (i.value + (e.key === 'ArrowDown' ? 1 : -1) + gens.value.length) % gens.value.length; return; } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); citer(gens.value[i.value]); return; } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mention.value = null; return; } }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); emit('envoyer'); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); entourer(e.key === 'b' ? '**' : '*'); }
}
async function images(l: FileList | null | undefined, e?: Event) { const f = [...(l ?? [])].filter((x) => x.type.startsWith('image/')); if (!f.length || !p.ticket) return; e?.preventDefault(); e?.stopPropagation(); envoi.value = true; for (const x of f) { const id = await joindre(p.ticket, x), a = z.value!.selectionStart, t = `![${(x.name || 'capture').replace(/[[\]]/g, '')}](/api/fichier/${id})`; if (id) { poser(p.modelValue.slice(0, a) + t + p.modelValue.slice(a), a + t.length); await nextTick(); } } envoi.value = false; }
</script>
<template>
  <div class="ed">
    <div class="outils" role="toolbar" :aria-label="`Mise en forme : ${nom}`">
      <button type="button" title="Gras (Ctrl+B)" aria-label="Gras" @click="entourer('**')"><b>B</b></button><button type="button" title="Italique (Ctrl+I)" aria-label="Italique" @click="entourer('*')"><i>I</i></button><button type="button" aria-label="Titre" title="Titre" @click="prefixer('### ')">T</button><button type="button" aria-label="Liste à puces" title="Liste à puces" @click="prefixer('- ')">•</button><button type="button" aria-label="Liste numérotée" title="Liste numérotée" @click="prefixer('1. ')">1.</button><button type="button" aria-label="Case à cocher" title="Case à cocher" @click="prefixer('- [ ] ')"><Icone n="coche" :t="15" /></button><button type="button" aria-label="Code" title="Bloc de code" @click="entourer('```\n', '\n```', 'code')">&lt;/&gt;</button><button type="button" aria-label="Lien" title="Lien" @click="entourer('[', '](https://)', 'lien')"><Icone n="lien" :t="15" /></button><button type="button" aria-label="Mentionner" title="Mentionner" @click="entourer('@', '', ''); mention = { debut: z!.selectionStart, q: '' }">@</button>
      <label v-if="ticket" title="Image" class="img"><Icone n="trombone" :t="15" /><span class="vh">Ajouter une image</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="vh" @change="images(($event.target as HTMLInputElement).files)"></label><span v-if="envoi" class="aide">Envoi…</span>
    </div>
    <textarea ref="z" :value="modelValue" :aria-label="nom" :rows="lignes ?? 5" :placeholder="vide" autofocus @input="saisie" @keydown="touche" @blur="mention = null" @paste="images($event.clipboardData?.files, $event)" @drop="images($event.dataTransfer?.files, $event)" />
    <div v-if="gens.length" class="gens" role="listbox" aria-label="Personnes"><button v-for="(m, k) in gens" :key="m.id" type="button" role="option" :aria-selected="k === i" :class="{ sur: k === i }" @pointerdown.prevent="citer(m)"><Avatar :id="m.id" />{{ m.nom }}</button></div>
  </div>
</template>
<style scoped>.ed{border:1px solid var(--trait);border-radius:6px;background:var(--carte);position:relative}.ed:focus-within{outline:2px solid var(--bleu);outline-offset:-1px}.outils{display:flex;flex-wrap:wrap;gap:2px;padding:4px;border-bottom:1px solid var(--trait);align-items:center}.outils button,.img{min-width:30px;height:28px;border-radius:4px;display:grid;place-items:center;cursor:pointer;color:var(--doux);font-size:13px}.outils button:hover,.img:hover{background:var(--creux2)}textarea{display:block;width:100%;border:0;outline:0;background:none;padding:10px 12px;resize:vertical;line-height:1.5;min-height:64px}.gens{position:absolute;left:8px;top:100%;z-index:5;background:var(--carte);box-shadow:var(--ombre);border-radius:7px;padding:4px;width:250px}.gens button{display:flex;width:100%;gap:8px;align-items:center;padding:6px 8px;border-radius:5px}.gens .sur{background:var(--creux2)}@media(max-width:760px){textarea{font-size:16px}}</style>
