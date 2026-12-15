// Exercise the compiled demo with two real pages. Only the extension APIs are substituted.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
	const tab = await browser.newPage({ viewport: { width: 1040, height: 720 } });
	const panel = await browser.newPage({
		viewport: { width: 360, height: 850 },
	});
	panel.setDefaultTimeout(5000);
	const errors = [];
	panel.on("pageerror", (e) => errors.push(e.message));
	await tab.route("http://localhost:8174/", async (r) =>
		r.fulfill({
			contentType: "text/html",
			body: await readFile("fixtures/index.html"),
		}),
	);
	await tab.goto("http://localhost:8174/");
	await tab.evaluate(() => {
		window.chrome.runtime = {
			id: "test",
			getURL: () => "/panel",
			onMessage: {
				addListener: (fn) => {
					window.send = (message) => {
						let result;
						fn(message, { id: "test", url: "/panel" }, (value) => {
							result = value;
						});
						return result;
					};
				},
			},
		};
	});
	await tab.addScriptTag({ path: "demo/content.js" });
	await panel.exposeFunction("relay", (m) =>
		tab.evaluate((msg) => window.send(msg), m),
	);
	await panel.exposeFunction(
		"takeShot",
		async () =>
			`data:image/png;base64,${(await tab.screenshot()).toString("base64")}`,
	);
	await panel.addInitScript(() => {
		const event = { addListener() {}, removeListener() {} };
		window.chrome.tabs = {
			query: async () => [
				{ active: true, id: 1, windowId: 2, url: "http://localhost:8174/" },
			],
			getZoom: async () => 1,
			sendMessage: (_, m) => window.relay(m),
			captureVisibleTab: window.takeShot,
			onActivated: event,
		};
		window.chrome.scripting = {
			executeScript: async () => [{ documentId: "fixture" }],
		};
	});
	await panel.route("http://localhost:8175/**", async (r) => {
		const path = new URL(r.request().url()).pathname;
		const file = path === "/" ? "index.html" : path;
		await r.fulfill({ path: join("demo", file) });
	});
	await panel.goto("http://localhost:8175/");
	const click = (name) =>
		panel.getByRole("button", { name, exact: true }).click();
	const title = tab.locator("h2").first();
	await click("Sélectionner une zone");
	await panel.getByText("Choisissez dans la page").waitFor();
	await title.click();
	await panel.getByText(/h2 Gravure/).waitFor();
	await panel.locator("textarea").fill("Agrandir ce titre");
	await click("Envoyer ↗");
	await panel.getByText(/1 lot\(s\)/).waitFor();
	assert.equal(
		await title.evaluate((t) => getComputedStyle(t).fontSize),
		"22px",
	);
	await click("Original");
	await panel
		.getByRole("button", { name: "Proposition", exact: true })
		.waitFor();
	assert.equal(
		await title.evaluate((t) => getComputedStyle(t).fontSize),
		"16px",
	);
	await click("Proposition");
	await click("Exporter");
	await panel.getByText("comparaison.png ↓").waitFor();
	assert.match(await panel.locator("pre").innerText(), /font-size.*16px.*22px/);
	assert.equal(await panel.locator("img").count(), 2);
	assert.equal(
		await panel.evaluate(() => document.documentElement.scrollWidth),
		360,
	);
	await click("Réinitialiser");
	await panel.getByText(/0 lot\(s\)/).waitFor();
	assert.equal(
		await title.evaluate((t) => getComputedStyle(t).fontSize),
		"16px",
	);
	assert.deepEqual(errors, []);
	console.log(
		"Demo integration: compiled React panel, selection, application, comparison, PNG, Markdown, reset",
	);
} finally {
	await browser.close();
}
