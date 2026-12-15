import { clean, literal, parse, requireSafe, token, type Tree } from "./plan";
import type { Change } from "./report";

const blocked =
	"head,script,noscript,style,link,meta,template,iframe,object,embed,canvas,svg,form,input,textarea,select,option,output,[contenteditable],[hidden],[aria-hidden=true],[data-private],[data-confidential],[autocomplete],[role=textbox],[id*=login i],[id*=payment i],[class*=password i],[class*=checkout i]";
const risky = `${blocked},a,button,img,video,audio,source,picture,details,dialog,[onclick],[is]`;
export function allowed(e: Element | null): e is HTMLElement {
	return (
		e instanceof HTMLElement &&
		e.isConnected &&
		e !== document.body &&
		e !== document.documentElement &&
		!e.closest(blocked) &&
		!e.localName.includes("-") &&
		!e.shadowRoot &&
		e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
		e.getClientRects().length > 0
	);
}
function hint(e: HTMLElement) {
	return (
		e.localName +
		Array.from(e.classList)
			.filter((c) => /^[a-z-]{1,24}$/i.test(c))
			.slice(0, 2)
			.map((c) => `.${c}`)
			.join("")
	);
}
function own(e: HTMLElement) {
	return clean(
		Array.from(e.childNodes)
			.filter((n) => n instanceof Text)
			.map((n) => n.nodeValue)
			.join(" "),
	);
}
function editable(e: HTMLElement, simulated: WeakSet<HTMLElement>) {
	if (
		simulated.has(e) &&
		!e.querySelector(blocked) &&
		Array.from(e.querySelectorAll("*")).every(
			(n) => n instanceof HTMLElement && simulated.has(n),
		)
	)
		return;
	requireSafe(
		!e.matches(risky) &&
			!e.querySelector(risky) &&
			!e.closest("a,button") &&
			Array.from(e.querySelectorAll("*")).every(
				(n) => allowed(n) && !n.localName.includes("-"),
			),
		"Structure protégée ou interactive.",
	);
}
function safeStyle(el: HTMLElement, key: string, value: string) {
	if (
		el.closest("button,a") &&
		![
			"color",
			"background-color",
			"font-size",
			"font-weight",
			"border-radius",
			"border-color",
			"text-align",
			"padding",
		].includes(key)
	)
		throw new Error("Style non décoratif sur un contrôle.");
	const name = token.exec(value)?.[1];
	const resolved = name
		? getComputedStyle(el).getPropertyValue(name).trim()
		: value;
	requireSafe(
		literal(resolved) && CSS.supports(key, resolved),
		`Valeur CSS ou variable non autorisée : ${key}`,
	);
}
function accepts(parent: HTMLElement, el: HTMLElement) {
	const tag = parent.localName;
	requireSafe(
		!parent.closest("button,a") &&
			![
				"img",
				"br",
				"hr",
				"input",
				"table",
				"thead",
				"tbody",
				"tfoot",
				"tr",
				"colgroup",
				"audio",
				"video",
				"picture",
			].includes(tag),
		"Conteneur incompatible.",
	);
	if (["ul", "ol"].includes(tag)) requireSafe(el.localName === "li");
	if (el.localName === "li") requireSafe(["ul", "ol"].includes(tag));
	if (["p", "span", "strong", "small", "h1", "h2", "h3", "h4"].includes(tag))
		requireSafe(["span", "small", "strong", "button"].includes(el.localName));
}
type Step = {
	el: HTMLElement;
	key: string;
	before: string;
	initial: string;
	read: () => string;
	undo: () => void;
	redo: () => void;
	parent?: HTMLElement;
};
type Batch = { steps: Step[]; intent: string; date: string; id: string };
export class Engine {
	ids = new WeakMap<HTMLElement, string>();
	private serial = 0;
	private scope = new Map<string, HTMLElement>();
	private batches: Batch[] = [];
	private simulated = new WeakSet<HTMLElement>();
	private observer = new MutationObserver(() => {
		this.stale = true;
	});
	private watched = new Set<HTMLElement>();
	private connections = new Map<HTMLElement, Node | null>();
	private baseline = new WeakMap<HTMLElement, string>();
	stale = false;
	cursor = 0;
	original = false;
	get total() {
		return this.batches.length;
	}
	private id(e: HTMLElement) {
		let id = this.ids.get(e);
		if (!id) {
			id = `t${++this.serial}`;
			this.ids.set(e, id);
		}
		return id;
	}
	private label(e: HTMLElement) {
		return `${hint(e)} (${this.id(e)})`;
	}
	private position(e: HTMLElement) {
		const p = e.parentElement;
		return p
			? `${this.label(p)} · rang ${Array.from(p.children).indexOf(e) + 1}`
			: "absent";
	}
	private resume() {
		for (const e of this.watched) {
			this.connections.set(e, e.isConnected ? e.parentNode : null);
			this.observer.observe(e, {
				attributes: true,
				childList: true,
				characterData: true,
				subtree: true,
			});
		}
	}
	check() {
		if (
			this.observer.takeRecords().length ||
			Array.from(this.watched).some(
				(e) =>
					(e.isConnected ? e.parentNode : null) !== this.connections.get(e),
			)
		)
			this.stale = true;
		requireSafe(
			!this.stale,
			"Conflit avec la page. Rechargez l’onglet pour repartir.",
		);
	}
	dispose() {
		this.observer.disconnect();
		this.watched.clear();
		this.connections.clear();
	}
	private watch(root: HTMLElement) {
		this.watched.add(root);
		this.resume();
	}
	context(root: HTMLElement) {
		this.check();
		requireSafe(allowed(root), "Sélectionnez une zone visible et autorisée.");
		this.scope.clear();
		const nodes = [] as Record<string, unknown>[];
		let bytes = 0,
			truncated = false,
			visited = 0;
		const walk = (el: Element, depth: number, parent?: string) => {
			if (++visited > 120 || depth > 6 || nodes.length >= 80 || !allowed(el)) {
				truncated = true;
				return;
			}
			const id = this.id(el),
				css = getComputedStyle(el),
				r = el.getBoundingClientRect();
			const vars: Record<string, string> = {};
			if (!depth)
				for (
					let i = 0;
					i < Math.min(css.length, 1200) && Object.keys(vars).length < 6;
					i++
				) {
					const k = css.item(i);
					if (/^--(space|color|gap|size|radius)[a-z-]*$/i.test(k)) {
						const v = css.getPropertyValue(k).trim();
						if (literal(v)) vars[k] = v;
					}
				}
			const node = {
				id,
				parent,
				tag: hint(el),
				role: clean(el.getAttribute("role") || ""),
				text: own(el),
				width: Math.round(r.width),
				height: Math.round(r.height),
				display: css.display,
				direction: css.flexDirection,
				gap: css.gap,
				margin: css.margin,
				padding: css.padding,
				fontSize: css.fontSize,
				weight: css.fontWeight,
				color: css.color,
				background: css.backgroundColor,
				vars,
			};
			bytes += new TextEncoder().encode(JSON.stringify(node)).length + 1;
			if (bytes > 15500) {
				truncated = true;
				return;
			}
			if (!this.baseline.has(el)) this.baseline.set(el, this.position(el));
			this.scope.set(id, el);
			nodes.push(node);
			for (const child of el.children) {
				if (visited >= 120 || bytes > 15500) {
					truncated = true;
					break;
				}
				walk(child, depth + 1, id);
			}
		};
		walk(root, 0);
		this.watch(root);
		return { nodes, truncated, count: nodes.length };
	}
	private transaction(work: (record: (step: Step) => void) => void) {
		this.check();
		this.observer.disconnect();
		const done: Step[] = [];
		try {
			work((step) => {
				step.redo();
				done.push(step);
			});
		} catch (error) {
			try {
				for (const step of done.reverse()) step.undo();
			} catch {
				this.stale = true;
				throw new Error("Restauration incomplète. Rechargez la page.");
			}
			throw error;
		} finally {
			this.resume();
		}
		return done;
	}
	apply(root: HTMLElement, raw: string, intent: string) {
		this.check();
		requireSafe(
			!this.original && this.scope.get(this.id(root)) === root && allowed(root),
		);
		const plan = parse(raw);
		if (!plan.operations.length) return;
		const refs = new Map(this.scope);
		const added = new Set<HTMLElement>();
		let budget = 40;
		const make = (node: Tree, depth = 0): HTMLElement => {
			requireSafe(--budget >= 0 && depth <= 3);
			const e = document.createElement(node.tag);
			this.simulated.add(e);
			added.add(e);
			e.inert = true;
			if (e instanceof HTMLButtonElement) {
				e.type = "button";
				e.disabled = true;
			}
			if (node.text) e.textContent = node.text;
			for (const [k, v] of Object.entries(node.styles ?? {})) {
				safeStyle(root, k, v);
				e.style.setProperty(k, v);
			}
			for (const c of node.children ?? []) {
				const child = make(c, depth + 1);
				accepts(e, child);
				e.append(child);
			}
			return e;
		};
		const copy = (el: HTMLElement, depth = 0): HTMLElement => {
			requireSafe(depth <= 3 && allowed(el) && this.scope.has(this.id(el)));
			const clone = make({ tag: "div", text: own(el) });
			for (const c of el.children) {
				requireSafe(c instanceof HTMLElement);
				clone.append(copy(c, depth + 1));
			}
			return clone;
		};
		const get = (id: string) => {
			const e = refs.get(id);
			requireSafe(
				e && (added.has(e) || (allowed(e) && root.contains(e))),
				"Cible inconnue ou hors sélection.",
			);
			return e;
		};
		// Resolve all references and prepare inert nodes before touching the live DOM.
		const tasks = plan.operations.map((op) => {
			const el = "target" in op ? get(op.target) : undefined;
			const anchor = "anchor" in op ? get(op.anchor) : undefined;
			if (el && op.action !== "setStyle" && op.action !== "replaceText") {
				editable(el, this.simulated);
				if (op.action !== "duplicate")
					requireSafe(
						el !== root,
						"Sélectionnez le parent pour cette opération.",
					);
			}
			if (anchor && "placement" in op) {
				requireSafe(!anchor.closest("button,a") && anchor !== el);
				if (op.placement === "before" || op.placement === "after")
					requireSafe(anchor !== root);
			}
			if (op.action === "setStyle" && el)
				for (const [k, v] of Object.entries(op.properties))
					safeStyle(added.has(el) ? root : el, k, v);
			if (op.action === "replaceText" && el)
				requireSafe(
					el.childNodes.length === 1 && el.firstChild instanceof Text,
					"Texte complexe. Sélectionnez un libellé simple.",
				);
			const fresh =
				"node" in op
					? make(op.node)
					: op.action === "duplicate" && el
						? copy(el)
						: undefined;
			if (fresh && "newId" in op && op.newId) {
				requireSafe(!refs.has(op.newId) && !/^t\d+$/.test(op.newId));
				refs.set(op.newId, fresh);
			}
			return { op, el, anchor, fresh };
		});
		// Simulate parent changes so operations against a removed subtree fail before any write.
		const parents = new Map<HTMLElement, HTMLElement | null>();
		const parentOf = (e: HTMLElement) =>
			parents.has(e) ? (parents.get(e) ?? null) : e.parentElement;
		function ensureInside(e: HTMLElement, moving?: HTMLElement) {
			let current: HTMLElement | null = e;
			while (current) {
				requireSafe(current !== moving, "Déplacement circulaire.");
				if (current === root) return;
				current = parentOf(current);
			}
			throw new Error("La cible sort de la sélection.");
		}
		for (const { op, el, anchor, fresh } of tasks) {
			if (el) ensureInside(el);
			if (anchor && "placement" in op) {
				ensureInside(anchor);
				const parent =
					op.placement === "before" || op.placement === "after"
						? parentOf(anchor)
						: anchor;
				const item = fresh ?? el;
				requireSafe(parent && item);
				ensureInside(parent, item);
				accepts(parent, item);
				parents.set(item, parent);
			}
			if (el && (op.action === "remove" || op.action === "replace")) {
				const parent = parentOf(el);
				requireSafe(parent);
				if (fresh) {
					accepts(parent, fresh);
					parents.set(fresh, parent);
				}
				parents.set(el, null);
			}
		}
		const initials = new Map<HTMLElement, Map<string, string>>();
		for (const { op, el } of tasks)
			if (el && op.action === "setStyle") {
				const values = initials.get(el) ?? new Map();
				for (const key of Object.keys(op.properties))
					values.set(key, getComputedStyle(el).getPropertyValue(key));
				initials.set(el, values);
			}
		const steps = this.transaction((record) => {
			const relocate = (
				el: HTMLElement,
				parent: HTMLElement | null,
				next: ChildNode | null,
				old: string,
			) => {
				const from = el.parentElement,
					prev = el.nextSibling;
				if (parent) accepts(parent, el);
				const put = (p: HTMLElement | null, n: ChildNode | null) => {
					if (p) {
						requireSafe(p.isConnected && (!n || n.parentNode === p));
						p.insertBefore(el, n);
					} else el.remove();
				};
				record({
					el,
					key: "structure",
					before: this.baseline.get(el) ?? old,
					initial: old === "absent" ? "" : own(el),
					read: () => thisPosition(el),
					redo: () => put(parent, next),
					undo: () => put(from, prev),
					parent: from ?? undefined,
				});
			};
			const thisPosition = (e: HTMLElement) => this.position(e);
			for (const { op, el, anchor, fresh } of tasks) {
				for (const e of [el, anchor])
					if (e) requireSafe(root.contains(e) && allowed(e));
				if (op.action === "setStyle" && el) {
					for (const [key, v] of Object.entries(op.properties)) {
						safeStyle(el, key, v);
						const read = () =>
							el.style.getPropertyValue(key) +
							(el.style.getPropertyPriority(key) ? " !important" : "");
						const before = read(),
							attr = el.getAttribute("style");
						if (before === v) continue;
						const restore = () => {
							if (attr === null) el.removeAttribute("style");
							else el.setAttribute("style", attr);
						};
						record({
							el,
							key,
							before,
							initial: initials.get(el)?.get(key) ?? "",
							read,
							undo: restore,
							redo: () => el.style.setProperty(key, v),
						});
						requireSafe(el.style.getPropertyValue(key));
					}
				} else if (op.action === "replaceText" && el) {
					const text = el.firstChild;
					requireSafe(el.childNodes.length === 1 && text instanceof Text);
					const before = text.data,
						value = op.value;
					if (before !== value)
						record({
							el,
							key: "texte",
							before: clean(before),
							initial: "",
							read: () => clean(text.data),
							redo: () => {
								text.data = value;
							},
							undo: () => {
								text.data = before;
							},
						});
				} else if ((op.action === "remove" || op.action === "replace") && el) {
					editable(el, this.simulated);
					const old = this.position(el);
					if (fresh) relocate(fresh, el.parentElement, el, "absent");
					relocate(el, null, null, old);
				} else if (anchor && "placement" in op) {
					const item = fresh ?? el;
					const inside =
						op.placement === "append" || op.placement === "prepend";
					const p = inside ? anchor : anchor.parentElement;
					requireSafe(
						item &&
							p &&
							root.contains(p) &&
							!item.contains(p) &&
							!p.matches("img,br,hr,table,tr,thead,tbody,button,a,input"),
					);
					if (!fresh) editable(item, this.simulated);
					const next =
						op.placement === "before"
							? anchor
							: op.placement === "after"
								? anchor.nextSibling
								: op.placement === "prepend"
									? p.firstChild
									: null;
					if (
						next !== item &&
						!(item.parentElement === p && item.nextSibling === next)
					)
						relocate(item, p, next, this.position(item));
				} else throw new Error("Opération incompatible.");
			}
		});
		if (steps.length) {
			this.batches.splice(this.cursor++, Infinity, {
				steps,
				intent: clean(intent),
				date: new Date().toISOString(),
				id: crypto.randomUUID(),
			});
		}
	}
	history(action: "undo" | "redo" | "preview" | "reset") {
		this.check();
		if (action === "reset" && this.original) {
			this.cursor = 0;
			this.original = false;
		}
		const forward =
			action === "redo" || (action === "preview" && this.original);
		const active = this.batches.slice(0, this.cursor);
		const list =
			action === "redo"
				? [this.batches[this.cursor]]
				: action === "undo"
					? active.slice(-1)
					: active;
		requireSafe(
			action === "reset" ||
				((action === "preview" || !this.original) && list.length && list[0]),
		);
		const steps = list.flatMap((b) => b.steps);
		this.transaction((record) => {
			for (const step of forward ? steps : steps.reverse())
				record(forward ? step : { ...step, redo: step.undo, undo: step.redo });
		});
		if (action === "preview") this.original = !this.original;
		else if (action === "reset") {
			this.observer.disconnect();
			this.watched.clear();
			this.connections.clear();
			this.baseline = new WeakMap();
			this.batches = [];
			this.cursor = 0;
		} else this.cursor += forward ? 1 : -1;
	}
	diff() {
		this.check();
		const changes: Change[] = [];
		const active = this.batches.slice(0, this.original ? 0 : this.cursor);
		const first = new Map<string, Step>();
		for (const step of active.flatMap((b) => b.steps)) {
			const k = `${this.id(step.el)}:${step.key}`;
			if (!first.has(k)) first.set(k, step);
		}
		for (const { el, key, before, initial, read } of first.values()) {
			if (!el.isConnected && (key !== "structure" || el.parentElement))
				continue;
			const after = read();
			if (before === after) continue;
			const style = key !== "structure" && key !== "texte";
			const observed = style
				? getComputedStyle(el).getPropertyValue(key)
				: el.isConnected
					? own(el)
					: "";
			if (key === "structure" && before === "absent" && el.isConnected) {
				const description = [el, ...el.querySelectorAll("*")]
					.filter(
						(n) =>
							n instanceof HTMLElement && this.simulated.has(n) && allowed(n),
					)
					.map((n) => {
						if (!(n instanceof HTMLElement)) return "";
						return [n.localName, own(n), n.style.cssText].join(" ");
					})
					.join(" / ");
				changes.push({
					label: this.label(el),
					key: "ajout simulé",
					before,
					initial,
					after,
					observed: clean(description),
					warning: "Simulation inerte · comportement à définir",
				});
				continue;
			}
			const warning = this.simulated.has(el)
				? "Simulation inerte · comportement à définir"
				: style && observed !== after
					? "Cascade ou conversion à vérifier"
					: "";
			changes.push({
				label: this.label(el),
				key,
				before,
				initial,
				after,
				observed,
				warning,
			});
		}
		return { changes, intentions: active.map((b) => b.intent) };
	}
}
