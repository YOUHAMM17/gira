import Sortable from 'sortablejs';
import type { Directive } from 'vue';

export interface Depose { id: string; de: HTMLElement; vers: HTMLElement; apres?: string; avant?: string }
interface Reglage { groupe: string; actif: boolean; fin: (d: Depose) => void }
const instances = new WeakMap<HTMLElement, { s: Sortable; r: Reglage }>();
/** Glisser-déposer. L'élément est remis à sa place avant l'appel : c'est l'état qui le déplace, pas le navigateur. */
export const vTrier: Directive<HTMLElement, Reglage> = {
  mounted(el, { value }) {
    let suivant: Node | null = null;
    const x = { r: value, s: new Sortable(el, {
      group: value.groupe, disabled: !value.actif, draggable: '[data-id]', animation: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 140, ghostClass: 'fantome', delay: 180, delayOnTouchOnly: true, touchStartThreshold: 5,
      onStart: (e) => { suivant = e.item.nextSibling; document.body.classList.add('glisse'); },
      onEnd: (e) => {
        document.body.classList.remove('glisse');
        const l = [...e.to.querySelectorAll<HTMLElement>(':scope > [data-id]')], i = l.indexOf(e.item), d: Depose = { id: e.item.dataset.id!, de: e.from, vers: e.to, apres: l[i - 1]?.dataset.id, avant: l[i + 1]?.dataset.id }, bouge = e.from !== e.to || e.oldIndex !== e.newIndex;
        e.from.insertBefore(e.item, suivant);
        if (bouge) x.r.fin(d);
      },
    }) };
    instances.set(el, x);
  },
  updated(el, { value }) { const x = instances.get(el); if (x) { x.r = value; x.s.option('disabled', !value.actif); } },
  beforeUnmount(el) { instances.get(el)?.s.destroy(); instances.delete(el); },
};
