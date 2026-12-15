import { z } from "zod";

export function requireSafe(
	ok: unknown,
	message = "Opération refusée. Vérifiez la zone et la demande.",
): asserts ok {
	if (!ok) throw new Error(message);
}
export function clean(s: string) {
	return s
		.replace(
			/https?:\/\/\S+|\S+@\S+|(?:password|secret|token|bearer|mot de passe|api[_-]?key)\s*[:=]?\s*\S+|[\w-]{24,}|\d{7,}/gi,
			"[masqué]",
		)
		.replace(/[\s\u202a-\u202e\u2066-\u2069]+/g, " ")
		.trim()
		.slice(0, 160);
}
export const properties =
	"display flex-direction flex-wrap flex-grow flex-shrink flex-basis justify-content align-items align-self grid-template-columns gap row-gap column-gap margin margin-left margin-right margin-top margin-bottom padding padding-left padding-right padding-top padding-bottom color background-color font-size font-weight line-height letter-spacing text-align text-decoration border border-color border-width border-style border-radius width height max-width min-width min-height max-height object-fit order".split(
		" ",
	);
const keywords = new Set(
	"flex inline-flex grid block inline inline-block row column row-reverse column-reverse wrap nowrap center start end baseline stretch flex-start flex-end space-between space-around space-evenly auto left right justify normal bold solid dashed dotted double underline cover contain fill transparent black white red green blue gray grey inherit".split(
		" ",
	),
);
export function literal(value: string) {
	return (
		value.split(" ").every((part) => {
			if (
				keywords.has(part) ||
				/^#(?:[a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.test(part)
			)
				return true;
			const m = /^(\d{1,4}(?:\.\d{1,3})?)(px|%|rem|em|fr)?$/.exec(part);
			return (
				m &&
				Number(m[1]) <=
					({ px: 1600, "%": 100, em: 16, rem: 16, fr: 12 }[m[2]] ?? 1000)
			);
		}) && value.split(" ").length <= 6
	);
}
export const token = /^var\((--[a-zA-Z][\w-]{0,39})\)$/;
const styles = z.record(z.string(), z.string().min(1).max(80));
const id = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,15}$/);
const target = { target: id };
const place = {
	anchor: id,
	placement: z.enum(["before", "after", "prepend", "append"]),
};
const leaf = z.strictObject({
	tag: z.enum([
		"div",
		"span",
		"p",
		"h2",
		"h3",
		"h4",
		"ul",
		"ol",
		"li",
		"section",
		"article",
		"strong",
		"small",
		"button",
	]),
	text: z.string().max(160).optional(),
	styles: styles.optional(),
});
const branch = leaf.extend({ children: z.array(leaf).max(8).optional() });
const tree = branch.extend({ children: z.array(branch).max(8).optional() });
export type Tree = z.infer<typeof tree>;
const newId = id.optional();
const operation = z.discriminatedUnion("action", [
	z.strictObject({
		action: z.literal("setStyle"),
		...target,
		properties: styles,
	}),
	z.strictObject({
		action: z.literal("replaceText"),
		...target,
		value: z.string().max(160),
	}),
	z.strictObject({ action: z.literal("remove"), ...target }),
	z.strictObject({ action: z.literal("insert"), ...place, node: tree, newId }),
	z.strictObject({ action: z.literal("move"), ...target, ...place }),
	z.strictObject({
		action: z.literal("duplicate"),
		...target,
		...place,
		newId,
	}),
	z.strictObject({
		action: z.literal("replace"),
		...target,
		node: tree,
		newId,
	}),
]);
export const schema = z.strictObject({
	version: z.literal(1),
	status: z.enum(["ready", "unsupported", "clarification"]),
	summary: z.string().max(300),
	warnings: z.array(z.string().max(200)).max(5),
	question: z.string().max(300).optional(),
	operations: z.array(operation).max(20),
});
export type Plan = z.infer<typeof schema>;
export function parse(raw: string) {
	try {
		requireSafe(raw.length <= 20000);
		const plan = schema.parse(JSON.parse(raw));
		requireSafe(plan.status === "ready" || !plan.operations.length);
		let count = 0;
		function check(values: Record<string, string>) {
			requireSafe(Object.keys(values).length > 0);
			for (const [key, v] of Object.entries(values))
				requireSafe(
					++count <= 80 &&
						properties.includes(key) &&
						(literal(v) || token.test(v)),
				);
		}
		function walk(node: Tree) {
			if (node.styles) check(node.styles);
			node.children?.forEach(walk);
		}
		for (const op of plan.operations) {
			if ("properties" in op) check(op.properties);
			if ("node" in op) walk(op.node);
		}
		return plan;
	} catch {
		throw new Error("Plan invalide ou non autorisé. Simplifiez la demande.");
	}
}
