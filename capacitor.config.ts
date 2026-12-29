import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.suitepro.app",
  appName: "SuitePro",
  webDir: "dist",
  plugins: {
    SplashScreen: {
      // La app la oculta apenas está lista (src/main.tsx); el plazo es solo un resguardo.
      launchAutoHide: true,
      launchShowDuration: 8000,
      launchFadeOutDuration: 250,
      backgroundColor: "#2F75EE",
      showSpinner: false,
    },
  },
};

export default config;
