import { clean, requireSafe } from "./plan";
export interface Frame {
	route: string;
	doc: string;
	width: number;
	height: number;
	x: number;
	y: number;
	dpr: number;
	zoom: number;
	date: string;
	pixels: string;
}
export function compare(a: Frame, b: Frame) {
	requireSafe(
		[a, b].every(
			(f) =>
				[f.width, f.height, f.zoom, f.dpr].every(
					(n) => Number.isFinite(n) && n > 0,
				) &&
				Number.isFinite(f.x) &&
				Number.isFinite(f.y) &&
				f.doc &&
				/^\d+ × \d+$/.test(f.pixels),
		) &&
			(Object.keys(a) as (keyof Frame)[]).every(
				(k) => k === "date" || a[k] === b[k],
			),
		"Cadrage différent. Rétablissez le défilement, la taille et le zoom ou réinitialisez.",
	);
}
export function route(path: string) {
	return `/${path
		.split(/[?#]/)[0]
		.split("/")
		.filter(Boolean)
		.map((s) => (/^[a-z-]{1,22}$/i.test(s) ? s : "…"))
		.join("/")}`;
}
export interface Change {
	label: string;
	key: string;
	before: string;
	after: string;
	initial: string;
	observed: string;
	warning: string;
}
export function markdown(
	changes: Change[],
	intentions: string[],
	frame: Frame,
) {
	const mdSafe = (s: string) =>
		clean(s).replace(/[&<>|\x60*_[\]\\!~]/g, (c) => `&#${c.charCodeAt(0)};`) ||
		"—";
	return [
		"# Proposition visuelle",
		`${mdSafe(frame.route)} · ${frame.width} × ${frame.height} CSS px · zoom ${Math.round(frame.zoom * 100)} % · DPR ${frame.dpr} · PNG ${frame.pixels} · défilement ${frame.x}, ${frame.y} · ${frame.date}`,
		"## Intentions",
		...intentions.map((s) => `- ${mdSafe(s)}`),
		`## Écart net · ${changes.length} changement(s)`,
		`| Cible | Propriété ou opération | Avant déclaré | Avant observé | Après déclaré | Après observé | Vigilance |\n|---|---|---|---|---|---|---|\n${changes.map((c) => `| ${[c.label, c.key, c.before, c.initial, c.after, c.observed, c.warning].map(mdSafe).join(" | ")} |`).join("\n")}`,
		"## Limites",
		"Proposition locale, aucune logique métier intégrée. Ajouts simulés et inertes. Sélecteurs indicatifs. Observations au premier changement et au cadrage final, sensibles à la cascade et au contenu dynamique. Responsive non vérifié. Extraits filtrés et limités à 160 caractères.",
	].join("\n\n");
}
