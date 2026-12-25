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
      // The template ships debuggableVariants as a commented example, so
      // remove every existing line (commented or not) and insert one active
      // line right after the react block opens.
      contents = contents.replace(
        /^[ \t]*\/\/[ \t]*debuggableVariants\s*=.*$/gm,
        ''
      );
      contents = contents.replace(
        /^[ \t]*debuggableVariants\s*=.*$/gm,
        ''
      );
      if (!/debuggableVariants\s*=\s*\[\]/.test(contents)) {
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
