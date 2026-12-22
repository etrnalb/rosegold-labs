import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import type { Page } from "playwright-core";
import { password, startStore, url, type Store } from "../helpers/store";

let store: Store;
before(async () => void (store = await startStore()));
after(() => store.stop());
afterEach(() => store.answers({}));

async function logIn(page: Page, email: string, pass = password, next = "") {
  await page.goto(`${url}/login${next && `?next=${encodeURIComponent(next)}`}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(pass);
  await page.getByRole("button", { name: "Log in" }).click();
}
const resetLink = () => /http\S+reset-password\?token=\w+/.exec(store.calls("email").at(-1)!.body.text)![0];
async function askForLink(page: Page, email: string) {
  await page.goto(`${url}/forgot-password`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
}

test("logging in only ever leads to a page on this site", async () => {
  const { email } = await store.user();
  for (const [next, ends] of [["/shop", "/shop"], ["/\\evil.test/x", "/account"], ["/\t/evil.test/x", "/account"], ["//evil.test", "/account"], ["https://evil.test", "/account"]]) {
    const page = await store.visitor();
    const elsewhere: string[] = [];
    page.on("request", (r) => r.isNavigationRequest() && !r.url().startsWith(url) && elsewhere.push(r.url()));
    await logIn(page, email, password, next);
    await page.waitForURL(url + ends);
    assert.deepEqual(elsewhere, [], next);
    await page.goto(`${url}/login?next=${encodeURIComponent(next)}`); // already logged in
    assert.equal(page.url(), url + ends);
    await page.context().close();
  }
});

test("a forgotten password can be replaced with the emailed link, once, and it logs out every device", async () => {
  const user = await store.user();
  const oldDevice = await store.visitor({ user });
  await oldDevice.goto(`${url}/account`);
  await oldDevice.getByRole("heading", { name: "Hi, Jane Q. Doe" }).waitFor();

  store.forgetCalls();
  const page = await store.visitor();
  await page.goto(`${url}/login`);
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.waitForURL("**/forgot-password");
  await askForLink(page, user.email.toUpperCase());
  await page.getByText(/we've sent a link/).waitFor();
  assert.deepEqual(store.calls("email").map((e) => [e.body.to, e.body.subject]), [[[user.email], "Reset your Rose Gold Labs password"]]);
  const link = resetLink();
  const [saved] = await store.db.passwordReset.findMany({ where: { userId: user.id } });
  assert.ok(!link.includes(saved.tokenHash), "only a hash of the code is stored");

  // Mail programs open links to check them. That must not use the link up.
  await fetch(link);
  const seen = await page.goto(link);
  assert.match(await seen!.text(), /<meta name="referrer" content="no-referrer"/);
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.getByText("Your password is changed. Log in with the new one.").waitFor();
  assert.equal(store.calls("email").at(-1)?.body.subject, "Your Rose Gold Labs password was changed");

  await oldDevice.goto(`${url}/account`);
  assert.match(oldDevice.url(), /\/login/);
  await logIn(page, user.email, password);
  await page.getByText("That email and password don't match.").waitFor();
  await logIn(page, user.email, "a brand new password");
  await page.waitForURL("**/account");

  await page.goto(link);
  await page.getByText("This link doesn't work anymore").waitFor();
});

test("asking for a link says the same thing whether or not there's an account", async () => {
  store.forgetCalls();
  const page = await store.visitor();
  await askForLink(page, "nobody@example.test");
  await page.getByText(/If there's an account for nobody@example\.test, we've sent a link/).waitFor();
  assert.deepEqual(store.calls("email"), []);
});

test("links expire, and asking again and again doesn't flood someone's inbox", async () => {
  const user = await store.user();
  const page = await store.visitor();
  store.forgetCalls();
  await askForLink(page, user.email);
  await page.getByText(/we've sent a link/).waitFor();
  await askForLink(page, user.email);
  await page.getByText(/we've sent a link/).waitFor();
  assert.equal(store.calls("email").length, 1);
  await store.db.passwordReset.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  await page.goto(resetLink());
  await page.getByText("This link doesn't work anymore").waitFor();
});

test("if the email can't be sent, they can try again right away", async () => {
  const user = await store.user();
  const page = await store.visitor();
  store.forgetCalls();
  store.answers({ emailError: "daily_quota_exceeded" });
  await askForLink(page, user.email);
  await page.getByText(/we've sent a link/).waitFor();
  store.answers({});
  await askForLink(page, user.email);
  await page.getByText(/we've sent a link/).waitFor();
  assert.equal(store.calls("email").length, 2);
  await page.goto(resetLink());
  await page.getByLabel("New password").waitFor();
});

test("a mistake in a form doesn't wipe what was typed", async () => {
  const { email } = await store.user();
  const page = await store.visitor();
  await page.goto(`${url}/signup`);
  await page.getByLabel("Name").fill("Sam Lee");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("long enough");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText(/already exists/).waitFor();
  assert.equal(await page.getByLabel("Name").inputValue(), "Sam Lee");
  assert.equal(await page.getByLabel("Email").inputValue(), email);
  assert.equal(await page.getByLabel("Password").inputValue(), "");

  await page.goto(`${url}/wholesale`);
  await page.getByLabel("Your name").fill("Sam Lee");
  await page.getByLabel("Shop / spa name").fill("Lee's Gifts");
  await page.getByLabel("Email", { exact: true }).fill("sam@shop"); // the browser accepts it, the store doesn't
  await page.getByLabel("Interested in", { exact: true }).selectOption("private-label");
  await page.getByLabel("Estimated quantity").fill("50 bars");
  await page.getByLabel("Anything else?").fill("A long message about our shop.");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await page.getByText("Enter a valid email").waitFor();
  assert.equal(await page.getByLabel("Anything else?").inputValue(), "A long message about our shop.");
  assert.equal(await page.getByLabel("Interested in", { exact: true }).inputValue(), "private-label");

  store.forgetCalls();
  await page.getByLabel("Email", { exact: true }).fill("sam@shop.test");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await page.getByText("We got your inquiry").waitFor();
  const [alert] = store.calls("email");
  assert.deepEqual([alert.body.to, alert.body.reply_to, alert.body.subject], [["owner@example.test"], "sam@shop.test", "Wholesale inquiry: Lee's Gifts"]);
  assert.match(alert.body.text, /Interested in: Private label[^]*A long message about our shop\./);
});

test("the billing page opens, and when it can't, the customer is told what to do", async () => {
  const page = await store.visitor({ user: await store.user({ stripeCustomerId: "cus_1" }) });
  const open = () => page.getByRole("button", { name: "Manage subscriptions & billing" }).click();
  await page.goto(`${url}/account`);
  await open();
  await page.waitForURL("**/account?portal=opened");
  store.answers({ stripeError: "No configuration provided" });
  await open();
  await page.getByText(/couldn't open the billing page.*we'll cancel or change it for you/i).waitFor();
});
