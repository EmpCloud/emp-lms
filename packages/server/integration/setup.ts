import dotenv from "dotenv";
import { resolve } from "node:path";

// Load credentials inside each isolated test worker, rather than relying on
// config-process environment mutations being forwarded by the selected pool.
dotenv.config({ path: resolve(process.cwd(), "../../.env"), quiet: true });
