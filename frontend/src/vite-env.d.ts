/// <reference types="vite/client" />

interface Window {
  pikoDesktop?: {
    isElectron: boolean;
    platform: string;
  };
}
