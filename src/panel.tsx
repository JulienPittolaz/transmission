import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ChromeAIProvider, demo } from "./ai";
import { connect, compose, type Link, type Shot } from "./browser";
import type { Action, State } from "./content";
import { clean, requireSafe } from "./plan";
import { markdown } from "./report";
import "./panel.css";

const statuses = {
	available: "Disponible",
	downloadable: "À télécharger",
	downloading: "Téléchargement",
	unavailable: "Indisponible",
};
function App() {
	const [link, bind] = useState<Link>();
	const [s, set] = useState<State>();
	const [busy, work] = useState("Connexion…");
	const [error, fail] = useState("");
	const [intent, write] = useState("");
	const [chat, setChat] = useState<{ id: string; line: string }[]>([]);
	function append(line: string) {
		setChat((prev) => [...prev, { line, id: crypto.randomUUID() }]);
	}
	const [model, status] = useState("Détection…");
	const [provider, setProvider] = useState(() => new ChromeAIProvider("fr"));
	const [before, save] = useState<Shot>();
	const [zone, describe] = useState("");
	const [output, show] = useState<{ after: Shot; text: string; blob?: Blob }>();
	const [lost, orphan] = useState(false);
	const controller = useRef<AbortController | null>(null);
	const [stoppable, stop] = useState(false);
	const [offline, disconnect] = useState(false);
	useEffect(() => {
		connect()
			.then((l) => {
				bind(l);
				set(l.initial);
				orphan(l.initial.total > 0);
			})
			.catch((e) => fail(e.message))
			.finally(() => work(""));
	}, []);
	useEffect(() => {
		let mounted = true;
		provider
			.availability()
			.then((v) => {
				if (mounted) status(statuses[v]);
			})
			.catch(() => {
				if (mounted) status("Indisponible");
			});
		return () => {
			mounted = false;
			provider.dispose();
		};
	}, [provider]);
	useEffect(() => {
		if (!link || busy) return;
		let mounted = true;
		const timer = setInterval(async () => {
			try {
				const next = await link.send("status");
				if (mounted) {
					set(next);
					disconnect(false);
				}
			} catch (e) {
				if (mounted) {
					disconnect(true);
					fail((e as Error).message);
					show(undefined);
				}
			}
		}, 500);
		return () => {
			mounted = false;
			clearInterval(timer);
		};
	}, [link, busy]);
	async function run(label: string, fn: () => Promise<void>) {
		if (busy) return;
		fail("");
		work(label);
		try {
			await fn();
		} catch (e) {
			fail(
				e instanceof DOMException
					? e.name === "AbortError"
						? "Annulé."
						: `Chrome · ${e.name} — vérifiez les permissions, la langue ou réduisez la sélection.`
					: (e as Error).message,
			);
		} finally {
			work("");
			stop(false);
			controller.current = null;
		}
	}
	function command(a: Action) {
		if (!link) return;
		run("Mise à jour…", async () => {
			show(undefined);
			set(await link.send(a));
			describe("");
			if (a === "reset") {
				save(undefined);
				setChat([]);
				write("");
				orphan(false);
				disconnect(false);
				provider.dispose();
			}
		});
	}
	function generate(prepare = false) {
		if (!link || !s) return;
		run("Préparation…", async () => {
			show(undefined);
			const c = new AbortController();
			controller.current = c;
			stop(true);
			try {
				await provider.prepare(c.signal, (n) =>
					work(`Téléchargement · ${n} %`),
				);
				status("Prêt");
				if (prepare) return;
				const state = await link.send("context");
				describe(
					`${state.context?.count ?? 0} éléments inclus${state.context?.truncated ? " · zone tronquée ou protégée" : ""}`,
				);
				work(
					`Génération locale · ${state.context?.count} éléments${state.context?.truncated ? " · zone tronquée" : ""}`,
				);
				const plan = await provider.generatePlan(
					state,
					clean(intent),
					c.signal,
				);
				c.signal.throwIfAborted();
				if (plan.operations.length) {
					work("Vérification et capture…");
					const shot = before ?? (await link.capture());
					c.signal.throwIfAborted();
					stop(false);
					const next = await link.send("apply", {
						raw: JSON.stringify(plan),
						version: state.version,
						intent: clean(intent),
					});
					if (next.cursor > state.cursor) save(shot);
					set(next);
					const diff = (await link.send("diff")).diff;
					append(
						`${clean(intent)} — ${next.cursor === state.cursor ? "Aucune modification" : `${plan.operations.length} opération(s) · ${clean(plan.summary)}`} ${[...new Set(diff?.changes.map((c) => c.warning)), ...plan.warnings.map(clean)].join(" ")}`,
					);
				} else
					append(
						`Aucune modification · ${clean(plan.question || plan.summary)}`,
					);
				write("");
			} finally {
				if (!prepare) {
					provider.dispose();
					status(
						statuses[
							await provider.availability().catch(() => "unavailable" as const)
						],
					);
				}
			}
		});
	}
	function exportChanges() {
		if (!link || !before) return;
		run("Capture finale…", async () => {
			show(undefined);
			const after = await link.capture(before.frame);
			const d = (await link.send("diff")).diff;
			requireSafe(d);
			const text = markdown(d.changes, d.intentions, after.frame);
			show({ after, text });
			const blob = await compose(before.image, after.image);
			show({ after, text, blob });
		});
	}
	const locked = !!busy || offline || lost || !s;
	const disabled = locked || s?.picking || s?.original;
	return (
		<main>
			<header>
				<div>
					<small>ATELIER LOCAL</small>
					<h1>UI Assistant</h1>
				</div>
				<button
					type="button"
					disabled={!link || !!busy}
					onClick={() => command("reset")}
				>
					Réinitialiser
				</button>
			</header>
			<p className="path">
				{s?.route || "Aucune page liée"} · {s?.cursor ?? 0} lot(s)
			</p>
			{demo && <strong>MODE DÉMO · 22 px uniquement · sans IA</strong>}
			<section>
				<div className="row">
					<b>
						{demo ? "Démo" : "Gemini Nano"} · {model}
					</b>
					<select
						aria-label="Langue du modèle"
						disabled={!!busy}
						value={provider.language}
						onChange={(e) => setProvider(new ChromeAIProvider(e.target.value))}
					>
						<option value="fr">FR</option>
						<option value="en">EN</option>
					</select>
				</div>
				{model === "Indisponible" ? (
					<p>
						Vérifiez la Prompt API dans Chrome ou essayez EN. Aucun relais
						distant.
					</p>
				) : (
					<button
						type="button"
						disabled={!!busy || !link}
						onClick={() => generate(true)}
					>
						Préparer le modèle
					</button>
				)}
			</section>
			{lost && (
				<p>
					Session précédente sans capture d’origine. Réinitialisez avant de
					continuer.
				</p>
			)}
			<section>
				<small>01 / ZONE</small>
				<h2>
					{s?.picking
						? "Choisissez dans la page"
						: s?.label
							? `‹ ${s.label} ›`
							: "Quelle partie modifier ?"}
				</h2>
				<button
					className="primary"
					type="button"
					disabled={locked || s?.original}
					onClick={() => command(s?.picking ? "cancel" : "pick")}
				>
					{s?.picking ? "Quitter la sélection" : "Sélectionner une zone"}
				</button>
				{zone && <p>{zone}</p>}
				{s?.picking && (
					<p>
						Survol ou Tab · ↑ parent · ↓ enfant · Entrée ou clic · Échap pour
						quitter
					</p>
				)}
				{s?.label && (
					<div className="row">
						{(["up", "down", "clear"] as const).map((a, i) => (
							<button
								key={a}
								type="button"
								disabled={disabled}
								onClick={() => command(a)}
							>
								{["↑ Parent", "↓ Enfant", "Retirer"][i]}
							</button>
						))}
					</div>
				)}
			</section>
			<section>
				<small>02 / PROPOSITION</small>
				{chat.slice(-4).map(({ line, id }) => (
					<p key={id}>{line}</p>
				))}
				<label htmlFor="prompt">Votre demande</label>
				<textarea
					id="prompt"
					rows={4}
					maxLength={160}
					value={intent}
					disabled={disabled}
					onChange={(e) => write(e.target.value)}
					placeholder="Passe les titres à 18 px et aligne les dates à droite."
				/>
				<p>
					La première modification capture tout l’écran visible de la page.
					Masquez les données sensibles. Le filtrage des textes est partiel. La
					page peut réagir aux modifications.
				</p>
				{stoppable ? (
					<button type="button" onClick={() => controller.current?.abort()}>
						Arrêter
					</button>
				) : (
					<button
						className="primary"
						type="button"
						disabled={
							disabled ||
							!s?.label ||
							!intent.trim() ||
							model === "Indisponible"
						}
						onClick={() => generate()}
					>
						Envoyer ↗
					</button>
				)}
			</section>
			<div role="status">{busy || (s?.original ? "Aperçu original" : "")}</div>
			{error && (
				<aside role="alert">
					{error}{" "}
					<button type="button" onClick={() => location.reload()}>
						Reconnecter
					</button>
				</aside>
			)}
			<footer>
				<button
					type="button"
					disabled={disabled || !s?.cursor}
					onClick={() => command("undo")}
				>
					Annuler
				</button>
				<button
					type="button"
					disabled={disabled || s?.cursor === s?.total}
					onClick={() => command("redo")}
				>
					Rétablir
				</button>
				<button
					type="button"
					disabled={locked || s?.picking || !s?.cursor}
					onClick={() => command("preview")}
				>
					{s?.original ? "Proposition" : "Original"}
				</button>
				<button
					className="primary"
					type="button"
					disabled={disabled || !before || !s?.cursor}
					onClick={exportChanges}
				>
					Exporter
				</button>
			</footer>
			{output && before && (
				<section>
					<h2>Aperçu · vérifiez les données</h2>
					{[before, output.after].map((shot, i) => (
						<a
							key={shot.frame.date}
							download={i ? "apres.png" : "avant.png"}
							href={shot.image.src}
						>
							<img src={shot.image.src} alt={i ? "Après" : "Avant"} />
							Télécharger {i ? "après" : "avant"}
						</a>
					))}
					{output.blob && (
						<>
							<Download file="comparaison.png" blob={output.blob} />
							<button
								type="button"
								onClick={() =>
									run("Copie…", () =>
										navigator.clipboard.write([
											new ClipboardItem({ "image/png": output.blob as Blob }),
										]),
									)
								}
							>
								Copier le PNG
							</button>
						</>
					)}
					<pre>{output.text}</pre>
					<Download
						file="modifications.md"
						blob={new Blob([output.text], { type: "text/markdown" })}
					/>
					<button
						type="button"
						onClick={() =>
							run("Copie…", () => navigator.clipboard.writeText(output.text))
						}
					>
						Copier le Markdown
					</button>
				</section>
			)}
		</main>
	);
}
function Download({ file, blob }: { file: string; blob: Blob }) {
	const [url, update] = useState("");
	useEffect(() => {
		const u = URL.createObjectURL(blob);
		update(u);
		return () => URL.revokeObjectURL(u);
	}, [blob]);
	return (
		<a href={url} download={file}>
			{file} ↓
		</a>
	);
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
