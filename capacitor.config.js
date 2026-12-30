const config = {
  appId: 'com.wakeup.app',
  appName: 'WakeUp',
  webDir: 'dist',
  backgroundColor: '#101323',
};

// The Capacitor 8 CLI loads this file with require(). This export name makes
// Node hand over the object itself, not an ES module wrapper around it.
export { config as 'module.exports' };
