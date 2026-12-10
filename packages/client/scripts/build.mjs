// The shared backend .env uses NODE_ENV=development. Set this before Vite
// resolves config so release builds always use production React and PWA flags.
process.env.NODE_ENV = "production";
const { build } = await import("vite");
await build();
