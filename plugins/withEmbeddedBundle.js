const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// 1. Embed the JS bundle in debug builds too, so the APK runs standalone
//    without Metro. By default React Native treats "debug" as a debuggable
//    variant and skips bundling, which makes the installed APK show the red
//    "Unable to load script" Metro error on a real phone. Clearing
//    debuggableVariants forces createBundleDebugJsAndAssets to run and pack
//    assets/index.android.bundle into the APK.
// 2. Build only arm64-v8a (Galaxy A15 and virtually every modern Android
//    phone). The universal APK carried four ABIs of native libraries
//    (~102 MB) and was too large to send over WhatsApp; arm64-only cuts
//    roughly 74 MB. abiFilters also stops prefab libraries from packaging
//    the other ABIs.
// 3. Enable minify/shrink for release builds via gradle properties. The
//    current workflow builds the debug variant, so these only take effect
//    if the workflow ever switches to assembleRelease; debug stays
//    unminified to avoid R8 runtime risk for a size target the ABI cut
//    already meets.
module.exports = function withEmbeddedBundle(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const androidDir = path.join(config.modRequest.projectRoot, 'android');

      const buildGradle = path.join(androidDir, 'app', 'build.gradle');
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
      // Package only arm64-v8a native libraries.
      if (!/abiFilters/.test(contents)) {
        contents = contents.replace(
          /defaultConfig\s*\{/,
          'defaultConfig {\n        ndk {\n            abiFilters "arm64-v8a"\n        }'
        );
      }
      fs.writeFileSync(buildGradle, contents);

      const gradleProperties = path.join(androidDir, 'gradle.properties');
      let properties = fs.readFileSync(gradleProperties, 'utf8');
      const setProperty = (key, value) => {
        const line = `${key}=${value}`;
        const pattern = new RegExp(`^${key.replace(/\./g, '\\.')}=.*$`, 'm');
        properties = pattern.test(properties)
          ? properties.replace(pattern, line)
          : `${properties.trimEnd()}\n${line}\n`;
      };
      setProperty('reactNativeArchitectures', 'arm64-v8a');
      setProperty('android.enableMinifyInReleaseBuilds', 'true');
      setProperty('android.enableShrinkResourcesInReleaseBuilds', 'true');
      fs.writeFileSync(gradleProperties, properties);

      return config;
    },
  ]);
};
