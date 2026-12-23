import { expect, fiche, test } from './aide.ts';

test('terminer un sprint puis démarrer le suivant', async ({ demo }) => {
  await demo.getByRole('link', { name: 'Backlog', exact: true }).click(); const s4 = demo.getByRole('region', { name: 'Sprint 4' }), bl = demo.getByRole('region', { name: 'Backlog' });
  await bl.getByRole('group', { name: /^BOUT-23,/ }).dragTo(s4.getByRole('group', { name: /^BOUT-21,/ })); await expect(s4.getByRole('group', { name: /^BOUT-23,/ })).toBeVisible();
  await bl.getByRole('textbox', { name: 'Ajouter un ticket : Backlog' }).fill('Ajout rapide'); await demo.keyboard.press('Enter'); await expect(bl.getByText('Ajout rapide')).toBeVisible();
  await demo.getByRole('button', { name: 'Terminer le sprint' }).click(); const d = demo.getByRole('dialog'); await expect(d).toContainText('3 tickets terminés, 6 à reporter'); await d.getByRole('button', { name: /^Destination/ }).click(); await demo.getByRole('option', { name: 'Sprint 4' }).click(); await d.getByRole('button', { name: 'Terminer le sprint' }).click();
  await expect(s4.getByRole('group')).toHaveCount(9); await s4.getByRole('button', { name: 'Démarrer' }).click(); await demo.getByRole('dialog').getByRole('button', { name: 'Démarrer' }).click(); await expect(demo.getByRole('heading', { name: 'Sprint 4', level: 1 })).toBeVisible(); await expect(demo.locator('.carte')).toHaveCount(9);
  await demo.getByRole('link', { name: 'Rapports' }).click(); await expect(demo.getByText('8 sur 39')).toBeVisible();
});
test('déplacer une épopée sur la chronologie', async ({ demo }) => {
  await demo.getByRole('link', { name: 'Chronologie' }).click(); const b = demo.getByRole('button', { name: /^Livraison et retours, du/ }), avant = await b.getAttribute('aria-label'), r = (await b.boundingBox())!;
  await demo.mouse.move(r.x + 60, r.y + 12); await demo.mouse.down(); await demo.mouse.move(r.x + 60 + 14 * 7, r.y + 12, { steps: 5 }); await demo.mouse.up(); await expect(b).not.toHaveAttribute('aria-label', avant!); await expect(demo.getByRole('dialog')).toBeHidden();
  const x = (await b.boundingBox())!; expect(Math.round(x.x - r.x)).toBe(98); expect(Math.round(x.width)).toBe(Math.round(r.width)); await b.click({ position: { x: 60, y: 12 } }); await expect(fiche(demo, 'BOUT-3')).toBeVisible();
});
test('changer une échéance dans le calendrier', async ({ demo }) => {
  await demo.getByRole('link', { name: 'Calendrier' }).click(); const t = demo.getByRole('button', { name: /Le bouton Payer/ }); await expect(demo.locator('[data-jour]').first()).toBeVisible(); if (!await t.isVisible()) await demo.getByRole('button', { name: 'Mois suivant' }).click();
  const jours = demo.locator('[data-jour]'), cible = jours.nth(9), j = await cible.getAttribute('data-jour'); await t.dragTo(cible); await expect(demo.locator(`[data-jour="${j}"]`).getByRole('button', { name: /Le bouton Payer/ })).toBeVisible();
});
test('le résumé et les rapports s’affichent et se lisent au survol', async ({ demo }) => {
  await demo.getByRole('link', { name: 'Résumé' }).click(); await expect(demo.getByRole('heading', { name: 'Activité récente' })).toBeVisible(); await expect(demo.getByRole('img', { name: /À faire : \d+, En cours : \d+, Terminé : \d+/ })).toBeVisible();
  await demo.getByRole('link', { name: 'Rapports' }).click(); await demo.getByRole('img', { name: 'Travail restant pendant Sprint 3' }).hover({ position: { x: 400, y: 100 } }); await expect(demo.getByText(/Travail restant : \d+/)).toBeVisible(); await expect(demo.getByRole('img', { name: /Nombre de tickets par colonne/ })).toBeVisible();
});
