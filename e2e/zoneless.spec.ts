import { expect, test } from './fixtures';

test('a rejected Promise without a catch reaches the global error handler', async ({ page }) => {
  const errorMessage = 'Unhandled Promise rejection reaches AppErrorHandler';

  await page.goto('/recipes');
  await expect(page.getByTestId('toolbar-login')).toBeVisible();

  const analyticsWarning = page.waitForEvent('console', {
    predicate: (message) =>
      message.type() === 'warning' &&
      message.text().includes(`client_error: ${errorMessage}`),
  });

  await page.evaluate((message) => {
    void Promise.reject(new Error(message));
  }, errorMessage);

  await analyticsWarning;
  await expect(page.getByText(errorMessage, {exact: true})).toBeVisible();
});
