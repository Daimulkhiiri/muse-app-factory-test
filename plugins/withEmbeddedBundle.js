const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Embed the JS bundle in debug builds too, so the APK runs standalone
// without Metro. By default React Native treats "debug" as a debuggable
// variant and skips bundling, which makes the installed APK show the red
// "Unable to load script" Metro error on a real phone. Clearing
// debuggableVariants forces createBundleDebugJsAndAssets to run and pack
// assets/index.android.bundle into the APK.
module.exports = function withEmbeddedBundle(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const buildGradle = path.join(
        config.modRequest.projectRoot,
        'android',
        'app',
        'build.gradle'
      );
      let contents = fs.readFileSync(buildGradle, 'utf8');
      if (/debuggableVariants\s*=/.test(contents)) {
        contents = contents.replace(
          /debuggableVariants\s*=\s*\[[^\]]*\]/,
          'debuggableVariants = []'
        );
      } else {
        contents = contents.replace(
          /react\s*\{/,
          'react {\n    debuggableVariants = []'
        );
      }
      fs.writeFileSync(buildGradle, contents);
      return config;
    },
  ]);
};
