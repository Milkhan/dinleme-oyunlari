import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "dinleme-oyunlari",
		compatibilityDate: "2026-12-16",
		assets: {
			notFoundHandling: "single-page-application",
		},
	},
});
