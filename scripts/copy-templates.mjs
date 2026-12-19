import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const source = new URL("../src/templates/", import.meta.url);
const destination = new URL("../dist/templates/", import.meta.url);

await mkdir(fileURLToPath(destination), { recursive: true });
await cp(source, destination, { recursive: true, force: true });
