import type { Action, Message, State } from "./content";
import { requireSafe } from "./plan";
import { compare, type Frame } from "./report";
export const delay = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));
async function active() {
	const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
	requireSafe(
		tab?.id && /^https?:\/\//.test(tab.url ?? ""),
		"Sur une page HTTP(S) autorisée, cliquez sur l’icône de l’extension.",
	);
	return { tabId: tab.id, windowId: tab.windowId };
}
export async function connect() {
	const { tabId, windowId } = await active();
	const [injection] = await chrome.scripting.executeScript({
		target: { tabId },
		files: ["content.js"],
	});
	const documentId = injection.documentId;
	let doc: string | undefined;
	async function verify() {
		const tab = await active();
		requireSafe(
			tab.tabId === tabId && tab.windowId === windowId,
			"Revenez à l’onglet initial ou rouvrez le panneau.",
		);
	}
	async function send(
		action: Action,
		extra: Partial<Message> = {},
	): Promise<State> {
		await verify();
		const reply = await chrome.tabs.sendMessage(
			tabId,
			{ action, doc, ...extra },
			{ documentId },
		);
		requireSafe(
			reply && !reply.error,
			reply?.error || "Page inaccessible. Rouvrez le panneau.",
		);
		doc = reply.doc;
		return reply;
	}
	async function frame() {
		const { frame } = await send("frame");
		requireSafe(frame);
		return {
			...frame,
			zoom: await chrome.tabs.getZoom(tabId),
			date: new Date().toISOString(),
			pixels: "1 × 1",
		};
	}
	let last = 0;
	async function capture(reference?: Frame) {
		let changed = false;
		const invalidate = () => {
			changed = true;
		};
		chrome.tabs.onActivated.addListener(invalidate);
		try {
			await delay(Math.max(200, last + 600 - Date.now()));
			await verify();
			await chrome.scripting.executeScript({
				target: { tabId, documentIds: [documentId] },
				func: async () => {
					await Promise.race([
						document.fonts.ready,
						new Promise((resolve) => setTimeout(resolve, 900)),
					]);
					await Promise.race([
						new Promise((resolve) =>
							requestAnimationFrame(() =>
								requestAnimationFrame(() => resolve(true)),
							),
						),
						new Promise((resolve) => setTimeout(resolve, 1000)),
					]);
				},
			});
			const before = await frame();
			if (reference) compare({ ...reference, pixels: before.pixels }, before);
			await verify();
			requireSafe(!changed, "Onglet modifié. Réessayez.");
			last = Date.now();
			const src = await chrome.tabs.captureVisibleTab(windowId, {
				format: "png",
			});
			const after = await frame();
			compare(before, after);
			requireSafe(!changed, "Capture écartée après changement d’onglet.");
			const image = new Image();
			image.src = src;
			await image.decode();
			after.pixels = `${image.naturalWidth} × ${image.naturalHeight}`;
			if (reference) compare(reference, after);
			return { image, frame: after };
		} finally {
			chrome.tabs.onActivated.removeListener(invalidate);
		}
	}
	return { send, capture, initial: await send("status") };
}
export type Link = Awaited<ReturnType<typeof connect>>;
export type Shot = Awaited<ReturnType<Link["capture"]>>;
export async function compose(a: HTMLImageElement, b: HTMLImageElement) {
	const w = a.naturalWidth,
		h = a.naturalHeight + 52,
		vertical = w > 3000;
	const canvas = document.createElement("canvas");
	requireSafe(
		w * h * 2 < 32000000 && Math.max(w, h) * 2 < 16384,
		"Images trop grandes. Téléchargez les PNG séparés.",
	);
	canvas.width = w * (vertical ? 1 : 2);
	canvas.height = h * (vertical ? 2 : 1);
	const ctx = canvas.getContext("2d");
	requireSafe(ctx);
	ctx.fillStyle = "#f3f4f6";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.font = "bold 20px system-ui";
	ctx.fillStyle = "#17213c";
	for (const [i, img] of [a, b].entries()) {
		const x = vertical ? 0 : w * i,
			y = vertical ? h * i : 0;
		ctx.fillText(i ? "Après" : "Avant", x + 16, y + 33);
		ctx.drawImage(img, x, y + 52);
	}
	return new Promise<Blob>((resolve, reject) =>
		canvas.toBlob(
			(b) => (b ? resolve(b) : reject(new Error("PNG indisponible."))),
			"image/png",
		),
	);
}
