import type { CapacitorConfig } from '@capacitor/cli'

// Capacitor (free, MIT) wraps the React app into an Android APK.
const config: CapacitorConfig = {
  appId: 'in.syllabustracker.app',
  appName: 'Syllabus Tracker',
  webDir: '../backend/wwwroot',
}

export default config
