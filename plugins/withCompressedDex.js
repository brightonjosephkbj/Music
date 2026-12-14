const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withCompressedDex(config) {
  return withAppBuildGradle(config, (c) => {
    const marker = '// compressed-dex';
    if (!c.modResults.contents.includes(marker)) {
      c.modResults.contents +=
        '\n' + marker + '\nandroid {\n    packagingOptions {\n        dex {\n            useLegacyPackaging true\n        }\n    }\n}\n';
    }
    return c;
  });
};
