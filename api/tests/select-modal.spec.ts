import { test, expect } from '@playwright/test';
for (const viewport of [{width:1280,height:800},{width:390,height:844}]) {
  test(`position dropdown is not clipped at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    const login = await page.request.post('/api/auth/login', {headers:{'X-VCS-Request':'1'}, data:{username:'hr',password:'Vcs@2026Demo!'}});
    expect(login.ok()).toBeTruthy();
    await page.goto('/positions');
    await page.getByRole('button', {name:/Thêm/}).first().click();
    const dialog = page.getByRole('dialog');
    const field = dialog.locator('.custom-select-wrap').filter({has:page.locator('select[name="level"]')});
    await field.getByRole('button').click();
    const menu = dialog.getByRole('listbox');
    await expect(menu).toBeVisible();
    expect(await menu.evaluate(el => el.parentElement?.classList.contains('modal'))).toBe(true);
    const option = menu.getByRole('option').last();
    await option.scrollIntoViewIfNeeded();
    expect(await option.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);
    const chosen = await option.innerText();
    await option.click();
    await expect(field.getByRole('button')).toContainText(chosen);
    await expect(menu).toHaveCount(0);
    await field.getByRole('button').click();
    await dialog.locator('.modal-body').evaluate(el => {el.scrollTop=el.scrollHeight});
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(dialog).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });
}
