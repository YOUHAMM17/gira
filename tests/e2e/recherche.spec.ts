import { readFile } from 'node:fs/promises';
import { choisir, expect, test } from './aide.ts';

test('composer une requête JQL avec les suggestions, puis l’enregistrer', async ({ demo }) => {
  await demo.goto('/recherche'); const q = demo.getByRole('textbox', { name: 'Requête JQL' }); await q.pressSequentially('assi'); await demo.keyboard.press('Tab'); await q.pressSequentially('= curr'); await demo.keyboard.press('Tab'); await expect(q).toHaveValue('assignee = currentUser() '); await q.pressSequentially('and type = Bogue'); await demo.keyboard.press('Enter');
  await expect(demo.getByRole('status').filter({ hasText: 'ticket' })).toHaveText('2 tickets'); await demo.getByRole('button', { name: 'Enregistrer comme filtre' }).click(); await demo.getByRole('textbox', { name: 'Nom' }).fill('Mes bogues'); await demo.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await demo.goto('/'); await demo.getByRole('link', { name: 'Mes bogues' }).click(); await expect(demo.getByRole('heading', { name: 'Mes bogues' })).toBeVisible(); await expect(demo.locator('tbody tr')).toHaveCount(2);
});
test('une erreur de requête est expliquée', async ({ demo }) => { await demo.goto('/recherche'); await demo.getByRole('textbox', { name: 'Requête JQL' }).fill('statut = Perdu'); await demo.getByRole('button', { name: 'Chercher', exact: true }).click(); await expect(demo.getByRole('alert')).toHaveText('Le statut « Perdu » n’existe pas.'); });
test('modifier par lot et exporter en CSV', async ({ demo }) => {
  await demo.goto('/recherche?jql=type = Bogue AND project = BOUT ORDER BY key'); await expect(demo.locator('tbody tr').first()).toBeVisible(); const n = await demo.locator('tbody tr').count(); expect(n).toBeGreaterThan(5); await demo.getByRole('checkbox', { name: 'Tout choisir' }).check(); await choisir(demo, demo.getByRole('button', { name: /^Changer la priorité/ }), 'Basse'); await expect(demo.getByText(`${n} tickets modifiés.`)).toBeVisible(); await expect(demo.locator('tbody').getByRole('button', { name: 'Priorité : Basse' })).toHaveCount(n);
  const [f] = await Promise.all([demo.waitForEvent('download'), demo.getByRole('button', { name: 'CSV' }).click()]); const t = await readFile(await f.path(), 'utf8'); expect(t).toContain('"Issue key","Summary"'); expect(t).toContain('"BOUT-13"');
});
test('la barre du haut trouve sans accents et ouvre au clavier', async ({ demo }) => { await demo.keyboard.press('/'); await demo.keyboard.type('ecran'); await expect(demo.getByRole('button', { name: /BOUT-18/ }).first()).toBeVisible(); await demo.keyboard.press('Enter'); await expect(demo).toHaveURL(/ticket=BOUT-18/); });
