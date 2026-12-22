import { build } from "esbuild";
await build({
  entryPoints: ["standalone/widget.tsx"],
  bundle: true,
  jsx: "automatic",
  minify: true,
  loader: { ".css": "text" },
  outfile: "cloud/widget.txt",
  define: { "process.env.NODE_ENV": '"production"' },
});
