import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Chaque test reçoit sa propre démo : aucun ne dépend d'un autre. Une erreur du navigateur fait échouer le test. */
export const test = base.extend<{ demo: Page }>({
  page: async ({ page }, use) => { const l = surveiller(page); await use(page); expect(l, 'erreurs dans la page').toEqual([]); },
  demo: async ({ page }, use) => { await page.goto('/connexion'); await page.getByRole('button', { name: 'Essayer la démo' }).click(); await expect(page.getByRole('heading', { name: 'Sprint 3' })).toBeVisible(); await use(page); },
});
export function surveiller(p: Page): string[] {
  const l: string[] = []; p.on('pageerror', (e) => l.push(String(e.stack))); p.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) l.push(m.text()); }); return l;
}
export const colonne = (p: Page, nom: string) => p.getByRole('region', { name: nom, exact: true });
export const carte = (p: Page | Locator, id: string) => p.getByRole('button', { name: new RegExp(`^${id}, `) });
export const fiche = (p: Page, id: string) => p.getByRole('dialog', { name: `Ticket ${id}` });
export async function choisir(p: Page, bouton: Locator, option: string | RegExp) { await bouton.click(); await p.getByRole('option', { name: option }).first().click(); }
export { expect };
