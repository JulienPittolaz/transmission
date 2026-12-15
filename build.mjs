import { build } from "vite";
import { build as bundle } from "esbuild";
const demo = process.argv[2] === "demo";
const outDir = demo ? "demo" : "dist";
await build({ build: { outDir }, define: { __DEMO__: JSON.stringify(demo) } });
await bundle({
	entryPoints: ["src/content.ts", "src/background.ts"],
	bundle: true,
	outdir: outDir,
	format: "iife",
	target: "chrome120",
	minify: true,
});
