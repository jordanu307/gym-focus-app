import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" lets the same build work at https://<user>.github.io/<repo>/ and on localhost.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: true },
});
