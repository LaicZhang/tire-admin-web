import { test, expect, type Page } from "@playwright/test";

/**
 * Passkey UI flow with a CDP virtual authenticator.
 *
 * The mock server does not verify WebAuthn signatures (covered by be-core
 * unit tests), but it returns structurally valid ceremony options so the real
 * browser WebAuthn API and the post-login bootstrap are exercised end to end.
 */
test.describe("指纹登录（mock + CDP 虚拟认证器）", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  async function addVirtualAuthenticator(page: Page): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true
      }
    });
  }

  async function confirmCompanyIfNeeded(page: Page): Promise<void> {
    const dialog = page.getByRole("dialog", { name: "请选择公司" });
    try {
      await dialog.waitFor({ state: "visible", timeout: 3000 });
      await dialog.getByRole("button", { name: "确定" }).click();
      await expect(dialog).toBeHidden();
    } catch {
      // No company dialog (single membership): nothing to confirm.
    }
  }

  async function passwordLogin(page: Page): Promise<void> {
    await page.goto("/#/login");
    await page.getByPlaceholder("用户名/手机号/账号").fill("admin");
    await page.getByPlaceholder("密码").fill("admin123");
    await page.getByPlaceholder("验证码").fill("1111");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await confirmCompanyIfNeeded(page);
    await expect(page.locator(".app-wrapper")).toBeVisible({
      timeout: 30_000
    });
  }

  test("注册安全密钥后可用指纹登录进入系统", async ({ page }) => {
    test.setTimeout(90_000);
    await addVirtualAuthenticator(page);
    await passwordLogin(page);

    // 个人信息页：注册一个平台认证器凭据。
    await page.goto("/#/auth/profile");
    await expect(page.getByText("安全密钥 / 指纹")).toBeVisible();
    await page.getByRole("button", { name: "添加指纹" }).click();

    const prompt = page.getByRole("dialog");
    await prompt.locator("input").first().fill("E2E 设备");
    // Element Plus MessageBox uses the default English locale in mock mode.
    await prompt.getByRole("button", { name: /OK|确定/ }).click();
    await expect(page.getByText("E2E 设备")).toBeVisible({ timeout: 15_000 });

    // 模拟登出：清掉本地登录态后返回登录页。
    await page.evaluate(() => localStorage.clear());
    await page.goto("/#/login");

    const passkeyButton = page.getByRole("button", { name: "指纹登录" });
    await expect(passkeyButton).toBeVisible({ timeout: 15_000 });
    await passkeyButton.click();
    await confirmCompanyIfNeeded(page);
    await expect(page.locator(".app-wrapper")).toBeVisible({
      timeout: 30_000
    });
  });
});
