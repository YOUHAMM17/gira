import { carte, choisir, colonne, expect, fiche, surveiller, test } from './aide.ts';

test('déplacer une carte change son statut, partout et pour de bon', async ({ demo, context }) => {
  const autre = await context.newPage(), erreurs = surveiller(autre); await autre.goto('/projet/BOUT/tableau'); await expect(carte(colonne(autre, 'À faire'), 'BOUT-14')).toBeVisible();
  await carte(demo, 'BOUT-14').dragTo(colonne(demo, 'En cours'));
  await expect(carte(colonne(demo, 'En cours'), 'BOUT-14')).toBeVisible();
  await expect(carte(colonne(autre, 'En cours'), 'BOUT-14'), 'l’autre page suit sans être rechargée').toBeVisible();
  await demo.reload(); await expect(carte(colonne(demo, 'En cours'), 'BOUT-14')).toBeVisible(); await expect(carte(demo, 'BOUT-14')).toHaveCount(1); expect(erreurs).toEqual([]);
});
test('la règle rend un bogue en test à son rapporteur', async ({ demo }) => {
  await expect(carte(demo, 'BOUT-13').getByRole('img', { name: 'Moi' })).toBeVisible();
  await carte(demo, 'BOUT-13').dragTo(colonne(demo, 'En test')); await expect(carte(colonne(demo, 'En test'), 'BOUT-13').getByRole('img', { name: 'Sofia Nguyen' })).toBeVisible();
});
test('filtrer, grouper et créer depuis une colonne', async ({ demo }) => {
  await demo.getByRole('searchbox', { name: 'Chercher dans cette vue' }).fill('quebec'); await expect(demo.locator('.carte')).toHaveCount(1); await demo.getByRole('button', { name: 'Effacer' }).click();
  await choisir(demo, demo.getByRole('button', { name: /^Grouper/ }), 'Grouper : assigné'); await expect(demo.getByRole('button', { name: /Karim Benali \d/ })).toBeVisible();
  await choisir(demo, demo.getByRole('button', { name: /^Grouper/ }), 'Grouper : aucun'); await colonne(demo, 'En revue').hover(); await colonne(demo, 'En revue').getByRole('button', { name: 'Créer' }).click();
  await demo.getByRole('textbox', { name: 'Nouveau ticket dans En revue' }).fill('Vérifier le reçu'); await demo.keyboard.press('Enter'); await expect(colonne(demo, 'En revue').getByText('Vérifier le reçu')).toBeVisible();
});
test('créer un bogue avec l’IA, doublon signalé', async ({ demo }) => {
  await demo.route('**/api/ia/ticket', (r) => r.fulfill({ json: { type: 'bug', titre: 'Le bouton Payer reste inactif après un code promo', desc: '### Étapes pour reproduire\n1. Payer', env: 'Safari 26', prio: 5, etiquettes: ['paiement'] } }));
  await demo.keyboard.press('c'); const d = demo.getByRole('dialog', { name: 'Créer un ticket' }); await d.getByRole('button', { name: /avec l’IA/ }).click(); await d.getByRole('textbox', { name: 'Notes' }).fill('payer marche pas'); await d.getByRole('button', { name: 'Remplir', exact: true }).click();
  await expect(d.getByRole('textbox', { name: 'Titre' })).toHaveValue(/reste inactif/); await expect(d.getByText('Peut-être déjà signalé')).toBeVisible(); await expect(d.getByRole('button', { name: /BOUT-13/ })).toBeVisible();
  await d.getByRole('button', { name: 'Créer', exact: true }).click(); await demo.getByRole('button', { name: 'Ouvrir', exact: true }).click(); await expect(fiche(demo, 'BOUT-30').getByRole('button', { name: 'Priorité : Très haute' })).toBeVisible();
});
test('un refus du serveur remet l’ancienne valeur', async ({ demo }) => {
  await demo.route('**/api/op', (r) => r.fulfill({ status: 400, json: { erreur: 'Panne simulée.' } }));
  await carte(demo, 'BOUT-14').dragTo(colonne(demo, 'En cours')); await expect(demo.getByRole('alert')).toContainText('Panne simulée'); await expect(carte(colonne(demo, 'À faire'), 'BOUT-14')).toBeVisible();
});
