import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kilonotestudio.app',
  appName: 'KiloNote Studio',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#F6F3EE',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
