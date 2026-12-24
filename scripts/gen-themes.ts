import { writeFileSync } from "node:fs";
import { themeCss } from "../src/lib/themes";

writeFileSync(new URL("../src/themes.generated.css", import.meta.url), themeCss());
console.log("wrote src/themes.generated.css");
