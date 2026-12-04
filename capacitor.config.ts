import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.devium.pricemonitor',
  appName: '森系价格监控',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#3E8E5A',
      sound: 'default',
    },
  },
};

export default config;
