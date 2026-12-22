import { build } from "esbuild";
import { mkdir, copyFile, cp, readFile, writeFile } from "node:fs/promises";
const out = "standalone/dist";
await mkdir(out, { recursive: true });
await build({
  entryPoints: ["standalone/widget.tsx"],
  bundle: true,
  jsx: "automatic",
  minify: true,
  loader: { ".css": "text" },
  outfile: out + "/passless.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
for (const file of ["server.mjs", "config.mjs", "README.md"])
  await copyFile("standalone/" + file, out + "/" + file);
for (const module of ["core", "copy", "mail", "store"])
  await copyFile(
    "packages/passless/dist/" + module + ".js",
    out + "/" + module + ".js",
  );
await cp("standalone/stories", out + "/stories", { recursive: true });
await copyFile("LICENSE", out + "/LICENSE");
const licenses = await Promise.all(
  ["react", "react-dom", "scheduler"].map(
    async (name) =>
      name +
      "\n" +
      (await readFile("node_modules/" + name + "/LICENSE", "utf8")),
  ),
);
await writeFile(out + "/THIRD_PARTY_LICENSES.txt", licenses.join("\n"));

await writeFile(
  out + "/package.json",
  JSON.stringify(
    {
      name: "passless-reader",
      private: true,
      type: "module",
      scripts: { start: "node server.mjs", demo: "node server.mjs --demo" },
      engines: { node: ">=22" },
    },
    null,
    2,
  ),
);
