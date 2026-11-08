import { modules } from "../frontend/src/shared/modules/index.ts";
import { writeFileSync } from "node:fs";
writeFileSync("docs/user-guide-modules.json", JSON.stringify(modules, null, 2));
