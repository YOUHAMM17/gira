import { reactive } from 'vue';
import { normer, type Ticket } from '../../moteur/types.ts';

export interface Filtrage { q: string; qui: string[]; epic: string; type: string; etiquette: string; readonly actif: boolean; vider(): void; garde(t: Ticket): boolean }
export const filtrage = (): Filtrage => reactive({
  q: '', qui: [] as string[], epic: '', type: '', etiquette: '',
  get actif() { return !!(this.q || this.qui.length || this.epic || this.type || this.etiquette); },
  vider() { this.q = this.epic = this.type = this.etiquette = ''; this.qui = []; },
  garde(t: Ticket) {
    return (!this.qui.length || this.qui.includes(t.assigne ?? '')) && (!this.epic || (this.epic === '-' ? !t.parent : t.parent === this.epic)) && (!this.type || t.type === this.type) && (!this.etiquette || t.etiquettes.includes(this.etiquette))
      && (!this.q || normer(this.q).split(/\s+/).every((m) => normer(`${t.id} ${t.titre} ${t.etiquettes.join(' ')}`).includes(m)));
  },
});
