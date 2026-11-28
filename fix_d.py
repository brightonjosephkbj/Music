p = "plugins/withCefrium.js"
s = open(p).read()

old_req = "const { withAppBuildGradle, withProjectBuildGradle, withSettingsGradle } = require('@expo/config-plugins');"
new_req = "const { withAppBuildGradle, withProjectBuildGradle, withSettingsGradle, withGradleProperties } = require('@expo/config-plugins');"
assert old_req in s, "require line not found"

anchor = "  // 1. Configure settings.gradle for pluginManagement and dependencyResolutionManagement repositories\n"
assert s.count(anchor) == 1, "anchor not found"

block = '''  // React Native's Gradle plugin forces a Java 17 toolchain on every module, which
  // makes Cefrium refuse to compile. Turn that alignment off (the check is hasProperty).
  config = withGradleProperties(config, (config) => {
    const key = 'react.internal.disableJavaVersionAlignment';
    config.modResults = config.modResults.filter((i) => !(i.type === 'property' && i.key === key));
    config.modResults.push({ type: 'property', key, value: 'true' });
    return config;
  });

'''
if "disableJavaVersionAlignment" not in s:
    s = s.replace(old_req, new_req, 1)
    s = s.replace(anchor, block + anchor, 1)
    open(p, "w").write(s)
    print("plugin patched")
else:
    print("already patched")
