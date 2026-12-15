import { Engine, allowed } from "./engine";
import { clean, requireSafe } from "./plan";
import { route } from "./report";
export type Action =
	| "status"
	| "pick"
	| "cancel"
	| "up"
	| "down"
	| "clear"
	| "context"
	| "apply"
	| "undo"
	| "redo"
	| "reset"
	| "preview"
	| "frame"
	| "diff";
export type Message = {
	action: Action;
	doc?: string;
	version?: number;
	raw?: string;
	intent?: string;
};
function install() {
	let engine = new Engine(),
		version = 0,
		doc = crypto.randomUUID(),
		url = location.href;
	let selected: HTMLElement | undefined,
		hover: HTMLElement | undefined,
		overlay: HTMLElement | undefined;
	const children = new WeakMap<HTMLElement, HTMLElement>();
	function stop() {
		overlay?.remove();
		overlay = undefined;
		hover = undefined;
	}
	function paint(e: HTMLElement) {
		if (!overlay) return;
		hover = e;
		const r = e.getBoundingClientRect();
		Object.assign(overlay.style, {
			top: `${r.top}px`,
			left: `${r.left}px`,
			width: `${r.width}px`,
			height: `${r.height}px`,
		});
		overlay.textContent = e.localName;
	}
	function relative(el: HTMLElement | undefined, up: boolean) {
		const next = up
			? el?.parentElement
			: el && (children.get(el) ?? el.firstElementChild);
		if (
			allowed(next ?? null) &&
			el &&
			next instanceof HTMLElement &&
			(!up ? el.contains(next) : true)
		) {
			if (up) children.set(next, el);
			return next;
		}
		return el;
	}
	function choose(e?: HTMLElement) {
		selected = e;
		version++;
		stop();
	}
	window.addEventListener(
		"pointermove",
		(event) => {
			if (!overlay) return;
			const e = event.target;
			if (e instanceof Element && allowed(e)) paint(e);
			else {
				hover = undefined;
				overlay.style.width = "0";
				overlay.textContent = "";
			}
		},
		true,
	);
	for (const name of [
		"pointerdown",
		"pointerup",
		"mousedown",
		"mouseup",
		"click",
		"auxclick",
		"keydown",
		"keyup",
	]) {
		window.addEventListener(
			name,
			(event) => {
				if (!overlay || !event.isTrusted) return;
				event.preventDefault();
				event.stopImmediatePropagation();
				if (
					name === "click" &&
					event.target instanceof Element &&
					allowed(event.target)
				)
					choose(hover?.contains(event.target) ? hover : event.target);
				if (event instanceof KeyboardEvent && name === "keydown") {
					if (event.key === "Escape") stop();
					if (event.key === "Enter" && hover) choose(hover);
					if (event.key === "ArrowUp" || event.key === "ArrowDown") {
						const next = relative(hover, event.key === "ArrowUp");
						if (next) paint(next);
					}
					if (["Tab", "ArrowRight", "ArrowLeft"].includes(event.key)) {
						const all = Array.from(document.body.querySelectorAll("*")).filter(
							allowed,
						);
						const delta = event.shiftKey || event.key === "ArrowLeft" ? -1 : 1;
						const e =
							all[
								(all.indexOf(hover ?? document.body) + delta + all.length) %
									all.length
							];
						if (e) paint(e);
					}
				}
			},
			true,
		);
	}
	let lease: number | undefined;
	function handle(m: Message) {
		requireSafe(
			!m.doc || m.doc === doc,
			"Session remplacée. Rouvrez le panneau.",
		);
		if (m.action === "reset") {
			stop();
			if (engine.cursor && !engine.original) engine.history("reset");
			engine.dispose();
			engine = new Engine();
			choose();
			doc = crypto.randomUUID();
			url = location.href;
		}
		if (location.href !== url && !m.doc && !engine.cursor) {
			stop();
			engine.dispose();
			engine = new Engine();
			choose();
			doc = crypto.randomUUID();
			url = location.href;
		}
		if (location.href !== url) {
			stop();
			throw new Error("Route modifiée. Réinitialisez la session.");
		}
		try {
			engine.check();
		} catch (error) {
			stop();
			throw error;
		}
		const a = m.action;
		if (a === "status" || a === "pick") {
			clearTimeout(lease);
			if (overlay || a === "pick") lease = window.setTimeout(stop, 4000);
		}
		if (a === "pick") {
			stop();
			overlay = document.createElement("div");
			overlay.style.cssText =
				"all:initial;position:fixed;pointer-events:none;z-index:2147483647;outline:3px solid #7046ed;background:#7046ed1a;color:#4a18cc;font:bold 14px system-ui";
			document.documentElement.append(overlay);
			const first =
				selected ??
				document.querySelector("main") ??
				document.body.firstElementChild;
			if (allowed(first)) paint(first);
		} else if (a === "cancel") stop();
		else if (a === "up" || a === "down") choose(relative(selected, a === "up"));
		else if (a === "clear") choose();
		else if (a === "undo" || a === "redo" || a === "preview") {
			engine.history(a);
			version++;
		} else if (a === "apply") {
			requireSafe(
				m.version === version && selected && m.raw && !overlay,
				"Contexte obsolète. Sélectionnez à nouveau.",
			);
			engine.apply(selected, m.raw, m.intent ?? "");
			version++;
		}
		if (selected && !allowed(selected)) choose();
		if (a === "context") version++;
		const context =
			a === "context" && selected ? engine.context(selected) : undefined;
		const diff = a === "diff" || context ? engine.diff() : undefined;
		if (a === "frame")
			requireSafe(
				document.visibilityState === "visible" && !overlay,
				"Revenez sur la page sélectionnée.",
			);
		return {
			doc,
			version,
			picking: !!overlay,
			label: selected
				? [
						selected.localName,
						clean(
							Array.from(selected.childNodes).find((n) => n instanceof Text)
								?.nodeValue ?? "",
						).slice(0, 40),
					].join(" ")
				: undefined,
			route: route(location.pathname),
			cursor: engine.cursor,
			total: engine.total,
			original: engine.original,
			context,
			diff,
			frame:
				a === "frame"
					? {
							width: innerWidth,
							height: innerHeight,
							x: scrollX,
							y: scrollY,
							dpr: devicePixelRatio,
							doc,
							route: route(location.pathname),
						}
					: undefined,
		};
	}
	chrome.runtime.onMessage.addListener((m: Message, sender, send) => {
		if (
			sender.id !== chrome.runtime.id ||
			sender.url !== chrome.runtime.getURL("index.html") ||
			(!m.doc && m.action !== "status")
		)
			return;
		try {
			send(handle(m));
		} catch (e) {
			send({ error: e instanceof Error ? e.message : "Session invalide." });
		}
	});
	return handle;
}
export type State = ReturnType<ReturnType<typeof install>>;
const host = globalThis as typeof globalThis & {
	uiAssistantInstalled?: boolean;
};
if (!host.uiAssistantInstalled) {
	install();
	host.uiAssistantInstalled = true;
}
