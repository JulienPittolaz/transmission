import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
	const page = await browser.newPage();
	const requests = [];
	page.on("request", (req) => requests.push(req.url()));
	const fixture = await readFile("fixtures/index.html", "utf8");
	await page.route("http://localhost:8174/", (r) =>
		r.fulfill({ contentType: "text/html", body: fixture }),
	);
	await page.goto("http://localhost:8174/");
	const bundle = await build({
		stdin: {
			contents: `import {Engine} from './src/engine';import {compose} from './src/browser';import './src/content';Object.assign(window,{Engine,compose})`,
			resolveDir: process.cwd(),
		},
		bundle: true,
		write: false,
	});
	await page.evaluate(() => {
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
		window.clicks = 0;
		document
			.querySelector("h2")
			.addEventListener("click", () => window.clicks++);
	});
	await page.addScriptTag({ content: bundle.outputFiles[0].text });
	const { doc } = await page.evaluate(() => window.send({ action: "status" }));
	await page.evaluate((doc) => window.send({ doc, action: "pick" }), doc);
	await page.locator("h2").first().click();
	assert.equal(await page.evaluate(() => window.clicks), 0);
	const state = await page.evaluate(
		(doc) => window.send({ doc, action: "context" }),
		doc,
	);
	assert.equal(state.label, "h2 Gravure");
	assert.equal(state.context.count, 1);
	const report = await page.evaluate(async () => {
		const results = [];
		function check(test, name) {
			if (!test) throw Error(name);
			results.push(name);
		}
		function rejects(fn, name) {
			let rejected = false;
			try {
				fn();
			} catch {
				rejected = true;
			}
			check(rejected, name);
		}
		const engine = new window.Engine();
		const root = document.querySelector("main"),
			grid = document.querySelector("section"),
			title = document.querySelector("h2");
		const ctx = engine.context(root);
		check(
			!ctx.nodes.some((n) => n.tag === "input" || n.tag === "form"),
			"form excluded",
		);
		check(!JSON.stringify(ctx).includes("EXCLUDED"), "filtered context");
		const id = (e) => engine.ids.get(e),
			target = id(title);
		const apply = (...operations) =>
			engine.apply(
				root,
				JSON.stringify({
					version: 1,
					status: "ready",
					summary: "ok",
					warnings: [],
					operations,
				}),
				"test",
			);
		const style = (value) => ({
			action: "setStyle",
			target,
			properties: { "font-size": value },
		});
		const diff = () => engine.diff().changes;
		apply(style("22px"));
		apply(style("18px"));
		check(
			diff().length === 1 &&
				diff()[0].initial === "16px" &&
				diff()[0].observed === "18px",
			"net CSS",
		);
		engine.history("undo");
		check(title.style.fontSize === "22px", "undo");
		engine.history("redo");
		engine.history("preview");
		check(!title.hasAttribute("style"), "original");
		engine.history("preview");
		check(title.style.fontSize === "18px", "proposal");
		engine.history("undo");
		apply(style("20px"));
		check(engine.total === engine.cursor, "discard redo");
		engine.history("reset");
		engine.context(root);
		const first = grid.firstElementChild,
			second = first.nextElementSibling;
		apply({
			action: "move",
			target: id(first),
			anchor: id(second),
			placement: "after",
		});
		apply({
			action: "move",
			target: id(first),
			anchor: id(second),
			placement: "before",
		});
		check(!diff().length, "inverse move");
		apply({
			action: "setStyle",
			target: id(grid),
			properties: {
				display: "flex",
				"flex-direction": "column",
				gap: "var(--space)",
			},
		});
		check(
			second.offsetTop > first.offsetTop &&
				diff().some((c) => c.observed === "24px" && c.after === "var(--space)"),
			"layout and token",
		);
		const insert = {
			action: "insert",
			anchor: id(grid),
			placement: "append",
			node: { tag: "button", text: "Exporter" },
		};
		apply(insert);
		check(
			grid.lastChild.disabled &&
				grid.lastChild.inert &&
				grid.lastChild.type === "button" &&
				diff().some((c) => c.warning.includes("Simulation")),
			"inert mock",
		);
		engine.history("undo");
		rejects(
			() => apply(style("22px"), { action: "remove", target: "unknown" }),
			"unknown ID",
		);
		rejects(
			() => apply({ action: "remove", target: id(root) }),
			"root protected",
		);
		rejects(
			() => apply({ ...style("20px"), properties: { display: "banana" } }),
			"invalid CSS",
		);
		rejects(
			() => apply({ action: "remove", target: id(first) }, style("22px")),
			"rollback",
		);
		check(
			grid.firstElementChild === first && title.style.fontSize === "",
			"no partial changes",
		);
		engine.history("reset");
		engine.context(root);
		apply({ action: "replaceText", target, value: "Été" });
		apply({ action: "replaceText", target, value: "Gravure" });
		check(diff().length === 0, "text A B A");
		apply(style("18px"));
		apply({ action: "remove", target: id(first) });
		check(diff().length === 1, "removed subtree");
		engine.history("undo");
		check(
			grid.firstElementChild === first && title === first.firstElementChild,
			"identity",
		);
		engine.history("reset");
		engine.context(root);
		apply(
			{ ...insert, node: { tag: "div", text: "Démo" }, newId: "fresh" },
			{ action: "remove", target: "fresh" },
		);
		check(!diff().length, "insert remove");
		engine.history("reset");
		engine.context(root);
		apply({
			action: "duplicate",
			target: id(first),
			anchor: id(grid),
			placement: "append",
		});
		const clone = grid.lastElementChild;
		check(
			clone.inert &&
				!clone.id &&
				clone !== first &&
				diff()[0].observed.includes("Gravure"),
			"safe duplicate",
		);
		engine.history("undo");
		apply({
			action: "replace",
			target: id(first),
			node: { tag: "article", children: [{ tag: "h2", text: "Essai" }] },
		});
		check(grid.firstElementChild.inert && diff().length === 2, "replace");
		engine.history("undo");
		check(grid.firstElementChild === first, "replace inverse");
		rejects(() => apply({ ...insert, newId: target }), "new ID collision");
		rejects(
			() =>
				apply({
					action: "move",
					anchor: target,
					target: id(first),
					placement: "append",
				}),
			"cycle",
		);
		rejects(
			() =>
				apply({ action: "remove", target: id(document.querySelector("nav")) }),
			"protected descendant",
		);
		rejects(
			() => apply({ ...style("18px"), properties: { gap: "var(--unknown)" } }),
			"missing variable",
		);
		const source = title.firstChild.data;
		rejects(
			() =>
				apply(
					{ action: "replaceText", target, value: "Test" },
					{
						action: "insert",
						anchor: target,
						placement: "append",
						node: { tag: "span", text: "x" },
					},
					{ action: "replaceText", target, value: "Other" },
				),
			"late failure",
		);
		check(
			title.childNodes.length === 1 && title.firstChild.data === source,
			"inverse execution",
		);
		engine.context(title);
		rejects(
			() =>
				engine.apply(
					title,
					JSON.stringify({
						version: 1,
						status: "ready",
						summary: "",
						warnings: [],
						operations: [{ action: "remove", target: id(second) }],
					}),
					"",
				),
			"scope",
		);
		grid.replaceWith(grid.cloneNode(true));
		rejects(() => apply(style("20px")), "SPA");
		const img = new Image();
		img.src = document.createElement("canvas").toDataURL();
		await img.decode();
		const blob = await window.compose(img, img);
		const png = await createImageBitmap(blob);
		check(png.width === 600 && png.height === 202, "native PNG");
		return results;
	});
	assert.deepEqual(requests, ["http://localhost:8174/"]);
	console.log("Chromium:", report.join(", "), ", picker, no induced requests");
} finally {
	await browser.close();
}
