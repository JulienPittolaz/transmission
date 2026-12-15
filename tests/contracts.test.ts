import { it, expect, vi, afterEach } from "vitest";
import { parse, clean } from "../src/plan";
import { compare, markdown, route } from "../src/report";
import { ChromeAIProvider } from "../src/ai";

const plan = {
	version: 1,
	status: "ready",
	summary: "OK",
	warnings: [],
	operations: [],
};
const style = {
	action: "setStyle",
	target: "t1",
	properties: { color: "red" },
};
const raw = (op: unknown) => JSON.stringify({ ...plan, operations: [op] });
it.each([
	"{",
	"{}",
	raw({ ...style, extra: 1 }),
	raw({ ...style, target: 1 }),
	raw({ ...style, action: "click" }),
	raw({ ...style, properties: { position: "fixed" } }),
	raw({
		action: "insert",
		anchor: "t1",
		placement: "append",
		node: { tag: "script" },
	}),
	raw({
		action: "insert",
		anchor: "t1",
		placement: "append",
		node: {
			tag: "div",
			children: [{ tag: "div", children: [{ tag: "div", children: [] }] }],
		},
	}),
	JSON.stringify({ ...plan, operations: Array(21).fill(style) }),
])("rejects invalid plan %#", (s) => {
	expect(() => parse(s)).toThrow();
});
it.each([
	"url(https://example.org)",
	"u\\72l(x)",
	"var(--x, url(x))",
	"expression(x)",
	"9999px",
	"-5px",
	"red!important",
	"red;display:block",
	"calc(2px)",
])("rejects CSS %s", (v) => {
	expect(() => parse(raw({ ...style, properties: { color: v } }))).toThrow();
});
it("accepts CSS tokens", () => {
	expect(
		parse(raw({ ...style, properties: { gap: "var(--space)" } })).operations,
	).toHaveLength(1);
});
const frame = {
	route: "/news",
	width: 1200,
	height: 800,
	x: 0,
	y: 0,
	zoom: 1,
	dpr: 1,
	doc: "x",
	date: "2026",
	pixels: "1200 × 800",
};
it.each([
	{ x: 1 },
	{ height: 799 },
	{ doc: "y" },
	{ zoom: 1.2 },
	{ pixels: "0" },
	{ width: NaN },
])("compares frame %#", (delta) => {
	expect(() => compare(frame, { ...frame, ...delta })).toThrow();
});
it("keeps readable filtered Markdown", () => {
	expect(route("/news/123?token=bad#bad")).toBe("/news/…");
	expect(clean("a@b.org token=123")).not.toContain("123");
	const md = markdown(
		[
			{
				label: "Été|<x>",
				key: "texte",
				before: "",
				after: "oui",
				initial: "",
				observed: "",
				warning: "Simulation",
			},
		],
		["https://secret.test/test"],
		frame,
	);
	expect(md).toContain("Été&#124;");
	expect(md).not.toContain("secret");
	expect(md).toContain("Simulation");
});
afterEach(() => vi.unstubAllGlobals());
it("checks model availability, schema, cancellation signal and disposal", async () => {
	const destroy = vi.fn(),
		prompt = vi.fn().mockResolvedValue(raw(style));
	vi.stubGlobal("LanguageModel", {
		availability: async () => "downloadable",
		create: async () => ({ prompt, destroy }),
	});
	const ai = new ChromeAIProvider("fr"),
		signal = new AbortController().signal;
	expect(await ai.availability()).toBe("downloadable");
	await ai.prepare(signal, () => {});
	const result = await ai.generatePlan(
		{
			context: { nodes: [{ id: "t1" }], count: 1, truncated: false },
			diff: undefined,
		},
		"Rouge",
		signal,
	);
	expect(result.operations[0]).toEqual(style);
	expect(prompt.mock.calls[0][1].responseConstraint.type).toBe("object");
	expect(prompt.mock.calls[0][1].signal).toBe(signal);
	expect(destroy).toHaveBeenCalledOnce();
});
it("does not simulate missing model", async () => {
	expect(await new ChromeAIProvider("en").availability()).toBe("unavailable");
});
it("disposes a rejected prompt without fabricating a plan", async () => {
	const destroy = vi.fn();
	vi.stubGlobal("LanguageModel", {
		create: async () => ({
			prompt: async () => {
				throw new DOMException("Stopped", "AbortError");
			},
			destroy,
		}),
	});
	const ai = new ChromeAIProvider("en");
	const signal = new AbortController().signal;
	await ai.prepare(signal, () => {});
	await expect(
		ai.generatePlan(
			{
				context: { nodes: [{ id: "t1" }], count: 1, truncated: false },
				diff: undefined,
			},
			"red",
			signal,
		),
	).rejects.toMatchObject({ name: "AbortError" });
	expect(destroy).toHaveBeenCalledOnce();
});
