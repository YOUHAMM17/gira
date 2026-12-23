import { carte, choisir, expect, fiche, test } from './aide.ts';

test('modifier, commenter, découper et lier un ticket', async ({ demo }) => {
  await carte(demo, 'BOUT-12').click(); const d = fiche(demo, 'BOUT-12'); await expect(demo).toHaveURL(/ticket=BOUT-12/);
  await d.getByRole('heading', { level: 1 }).click(); await d.getByRole('textbox', { name: 'Titre' }).fill('Payer avec une carte connue'); await demo.keyboard.press('Enter'); await expect(d.getByRole('heading', { level: 1 })).toHaveText('Payer avec une carte connue');
  await d.getByRole('group', { name: 'Description' }).click(); await d.getByRole('textbox', { name: 'Description' }).fill('Voir BOUT-13 <img src=x onerror=alert(1)>\n- [x] fait'); await d.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(d.getByRole('group', { name: 'Description' }).getByRole('link', { name: 'BOUT-13' })).toBeVisible(); await expect(d.getByRole('group', { name: 'Description' }).locator('img')).toHaveCount(0); await expect(d.getByRole('checkbox')).toBeChecked();
  await d.getByRole('button', { name: 'Ajouter un commentaire' }).click(); await d.getByRole('textbox', { name: 'Commentaire' }).pressSequentially('Bravo @kar'); await d.getByRole('option', { name: 'Karim Benali' }).click(); await d.getByRole('button', { name: 'Commenter' }).click(); await expect(d.getByText('@Karim Benali')).toBeVisible();
  await d.getByRole('button', { name: 'Sous-tâche', exact: true }).click(); await d.getByRole('textbox', { name: 'Titre du nouveau ticket' }).fill('Tester : carte volée'); await demo.keyboard.press('Enter'); await expect(d.getByText('1 sur 3')).toBeVisible();
  await d.getByRole('button', { name: 'Lier', exact: true }).click(); await choisir(demo, d.getByRole('button', { name: /^Type de lien/ }), 'est bloqué par'); await d.getByRole('combobox', { name: 'Ticket à lier' }).fill('bout-15'); await demo.keyboard.press('Enter'); await expect(d.getByRole('listitem').filter({ hasText: 'est bloqué par' })).toContainText('BOUT-15');
  await d.getByRole('tab', { name: 'Historique' }).click(); await expect(d.getByText('a changé le titre')).toBeVisible();
  await demo.keyboard.press('Escape'); await expect(d).toBeHidden(); await expect(carte(demo, 'BOUT-12').getByText('Bloqué')).toBeVisible();
});
test('coller une capture, la voir, la retirer', async ({ demo, context }) => {
  await carte(demo, 'BOUT-13').click(); const d = fiche(demo, 'BOUT-13');
  await d.locator('article').evaluate(async (el) => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d')!.fillRect(0, 0, 90, 90); const b = await new Promise<Blob>((r) => c.toBlob((x) => r(x!), 'image/png')), t = new DataTransfer(); t.items.add(new File([b], 'capture.png', { type: 'image/png' })); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true })); });
  const img = d.getByRole('img', { name: 'capture.png' }); await expect(img).toBeVisible(); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(300);
  const u = (await img.getAttribute('src'))!; expect((await context.request.get(u)).headers()['content-security-policy']).toContain('sandbox'); await d.getByRole('button', { name: 'Supprimer capture.png' }).click(); await expect(img).toBeHidden(); expect((await context.request.get(u)).status()).toBe(404);
});
test('supprimer un ticket, adresse directe et pages introuvables', async ({ demo }) => {
  await demo.goto('/ticket/BOUT-20'); await expect(demo.getByRole('heading', { level: 1 })).toBeVisible(); await demo.getByRole('button', { name: 'Actions du ticket' }).click(); await demo.getByRole('menuitem', { name: 'Supprimer' }).click(); await demo.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(demo.getByText('BOUT-20 est supprimé.')).toBeVisible(); await demo.goto('/ticket/BOUT-20'); await expect(demo.getByText('BOUT-20 est introuvable')).toBeVisible(); await demo.goto('/projet/RIEN/tableau'); await expect(demo.getByText('Ce projet n’existe pas')).toBeVisible();
});
test('ouvrir une notification la marque comme lue', async ({ demo }) => {
  await demo.getByRole('button', { name: 'Notifications, 2 non lues' }).click(); await demo.getByRole('button', { name: /Amélie Roy t’a mentionné/ }).click(); await expect(fiche(demo, 'BOUT-13')).toBeVisible(); await demo.keyboard.press('Escape'); await expect(demo.getByRole('button', { name: 'Notifications, 1 non lues' })).toBeVisible();
});
