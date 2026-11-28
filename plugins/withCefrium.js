const { withAppBuildGradle, withProjectBuildGradle, withSettingsGradle, withGradleProperties } = require('@expo/config-plugins');

/**
 * Robust brace-aware helper to inject a repository into a block's `repositories` sub-block.
 * If `repositories` block is missing inside the target block, it creates one with default repos + cefrium.
 * Scoped check is used so that each target block is checked independently.
 */
function injectIntoRepositories(contents, blockName, repoString, defaultRepos = []) {
  const blockRegex = new RegExp(`\\b${blockName}\\s*\\{`, 's');
  const match = contents.match(blockRegex);
  if (!match) return contents;

  const startIndex = match.index + match[0].length;
  let braceCount = 1;
  let idx = startIndex;

  while (idx < contents.length && braceCount > 0) {
    if (contents[idx] === '{') braceCount++;
    else if (contents[idx] === '}') braceCount--;
    idx++;
  }

  if (braceCount !== 0) return contents;

  const outerBody = contents.substring(startIndex, idx - 1);
  const repoMatch = outerBody.match(/\brepositories\s*\{/);

  if (repoMatch) {
    const repoStartIndex = startIndex + repoMatch.index + repoMatch[0].length;
    let repoBraceCount = 1;
    let repoIdx = repoStartIndex;

    while (repoIdx < contents.length && repoBraceCount > 0) {
      if (contents[repoIdx] === '{') repoBraceCount++;
      else if (contents[repoIdx] === '}') repoBraceCount--;
      repoIdx++;
    }

    if (repoBraceCount !== 0) return contents;

    const innerRepoBody = contents.substring(repoStartIndex, repoIdx - 1);
    if (innerRepoBody.includes("maven.cefrium.com")) {
      return contents;
    }

    const updatedRepoBody = `${innerRepoBody.trimEnd()}\n        ${repoString}\n    `;
    return contents.substring(0, repoStartIndex) + updatedRepoBody + contents.substring(repoIdx - 1);
  } else {
    // repositories block missing inside blockName, insert it right after blockName {
    const reposList = defaultRepos.length > 0
      ? defaultRepos.map(r => `        ${r}`).join('\n') + `\n        ${repoString}`
      : `        ${repoString}`;
    const newRepoBlock = `\n    repositories {\n${reposList}\n    }\n`;
    return contents.substring(0, startIndex) + newRepoBlock + contents.substring(startIndex, idx - 1) + contents.substring(idx - 1);
  }
}

function withCefriumAndroid(config) {
  // React Native's Gradle plugin forces a Java 17 toolchain on every module, which
  // makes Cefrium refuse to compile. Turn that alignment off (the check is hasProperty).
  config = withGradleProperties(config, (config) => {
    const key = 'react.internal.disableJavaVersionAlignment';
    config.modResults = config.modResults.filter((i) => !(i.type === 'property' && i.key === key));
    config.modResults.push({ type: 'property', key, value: 'true' });
    return config;
  });

  // 1. Configure settings.gradle for pluginManagement and dependencyResolutionManagement repositories
  config = withSettingsGradle(config, (config) => {
    let contents = config.modResults.contents;
    const cefriumRepo = `maven { url "https://maven.cefrium.com" }`;
    const defaultSettingsRepos = [`google()`, `mavenCentral()`, `gradlePluginPortal()`];

    // A. pluginManagement repositories
    if (contents.includes("pluginManagement {")) {
      contents = injectIntoRepositories(contents, "pluginManagement", cefriumRepo, defaultSettingsRepos);
    } else {
      contents = `pluginManagement {\n    repositories {\n        google()\n        mavenCentral()\n        gradlePluginPortal()\n        ${cefriumRepo}\n    }\n}\n` + contents;
    }

    // B. dependencyResolutionManagement repositories (if present)
    if (contents.includes("dependencyResolutionManagement {")) {
      contents = injectIntoRepositories(contents, "dependencyResolutionManagement", cefriumRepo, defaultSettingsRepos);
    }

    config.modResults.contents = contents;
    return config;
  });

  // 2. Configure project build.gradle for allprojects repositories and remove kotlin-gradle-plugin classpath
  config = withProjectBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    const allprojectsRepo = `maven { url "https://maven.cefrium.com" }`;
    const defaultAllprojectsRepos = [`google()`, `mavenCentral()`];

    if (contents.includes("allprojects {")) {
      contents = injectIntoRepositories(contents, "allprojects", allprojectsRepo, defaultAllprojectsRepos);
    } else {
      contents += `\nallprojects {\n    repositories {\n        google()\n        mavenCentral()\n        ${allprojectsRepo}\n    }\n}\n`;
    }

    // Keep Kotlin compilation aligned with Android Java's JVM 17 target using pluginManager.withPlugin callbacks.
    const kotlinJvmTargetConfig = `
subprojects {
    project.pluginManager.withPlugin("kotlin-android") {
        project.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompilationTask.class).configureEach { task ->
            task.compilerOptions.jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
            task.doFirst {
                def target = task.compilerOptions.jvmTarget.getOrNull()
                if (target == null || target.toString() != "JVM_17") {
                    throw new GradleException("GradleException: Task " + task.path + " has invalid JVM target: " + target)
                }
            }
        }
    }
    project.pluginManager.withPlugin("org.jetbrains.kotlin.android") {
        project.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompilationTask.class).configureEach { task ->
            task.compilerOptions.jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
            task.doFirst {
                def target = task.compilerOptions.jvmTarget.getOrNull()
                if (target == null || target.toString() != "JVM_17") {
                    throw new GradleException("GradleException: Task " + task.path + " has invalid JVM target: " + target)
                }
            }
        }
    }
}
`;
    if (!contents.includes("THROTH_KOTLIN_JVM_TARGET_17")) {
      contents += `\n// THROTH_KOTLIN_JVM_TARGET_17\n${kotlinJvmTargetConfig}\n`;
    }

    config.modResults.contents = contents;
    return config;
  });

  // 3. Configure app build.gradle for plugin application, SDK dependency, and remove legacy kotlin android plugin application
  config = withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    const cefriumPluginDeclaration = `id 'com.cefrium' version '0.22.0' apply false`;

    // Remove legacy apply plugin: "org.jetbrains.kotlin.android" or apply plugin: 'org.jetbrains.kotlin.android'

    // Apply plugin in plugins {}
    if (!contents.includes("com.cefrium")) {
      const pluginsMatch = contents.match(/\bplugins\s*\{/);
      if (pluginsMatch) {
        const startIndex = pluginsMatch.index + pluginsMatch[0].length;
        let braceCount = 1;
        let idx = startIndex;
        while (idx < contents.length && braceCount > 0) {
          if (contents[idx] === '{') braceCount++;
          else if (contents[idx] === '}') braceCount--;
          idx++;
        }
        if (braceCount === 0) {
          const innerPlugins = contents.substring(startIndex, idx - 1);
          if (!innerPlugins.includes("com.cefrium")) {
            const updatedPlugins = `${innerPlugins.trimEnd()}\n    ${cefriumPluginDeclaration}\n`;
            contents = contents.substring(0, startIndex) + updatedPlugins + contents.substring(idx - 1);
          }
        }
      } else {
        contents = `plugins {\n    ${cefriumPluginDeclaration}\n}\n\n` + contents;
      }
    }

    // Apply Cefrium only after Android Gradle Plugin creates androidComponents.
    if (!/apply plugin:\s*["']com\.cefrium["']/.test(contents)) {
      const androidPluginApply = /^(\s*apply plugin:\s*["']com\.android\.application["']\s*)$/m;
      if (!androidPluginApply.test(contents)) {
        throw new Error("Could not find the Android application plugin line for Cefrium ordering.");
      }
      contents = contents.replace(androidPluginApply, "$1\napply plugin: 'com.cefrium'");
    }

    // Add SDK dependency implementation 'com.cefrium:cefrium-sdk:0.22.0'
    const sdkDep = `implementation 'com.cefrium:cefrium-sdk:0.22.0'`;
    if (!contents.includes("com.cefrium:cefrium-sdk")) {
      const depsMatch = contents.match(/\bdependencies\s*\{/);
      if (depsMatch) {
        const startIndex = depsMatch.index + depsMatch[0].length;
        let braceCount = 1;
        let idx = startIndex;
        while (idx < contents.length && braceCount > 0) {
          if (contents[idx] === '{') braceCount++;
          else if (contents[idx] === '}') braceCount--;
          idx++;
        }
        if (braceCount === 0) {
          const innerDeps = contents.substring(startIndex, idx - 1);
          if (!innerDeps.includes("com.cefrium:cefrium-sdk")) {
            const updatedDeps = `${innerDeps.trimEnd()}\n    ${sdkDep}\n`;
            contents = contents.substring(0, startIndex) + updatedDeps + contents.substring(idx - 1);
          }
        }
      } else {
        contents += `\ndependencies {\n    ${sdkDep}\n}\n`;
      }
    }

    // Cefrium's classes are Java 25 class files: compile :app against Java 25.
    if (!contents.includes("THROTH_JAVA_25")) {
      const sdkLine = /(\n[ \t]*compileSdk[ \t]+rootProject\.ext\.compileSdkVersion[ \t]*\n)/;
      if (!sdkLine.test(contents)) {
        throw new Error("Could not find compileSdk line to add Java 25 compileOptions.");
      }
      contents = contents.replace(
        sdkLine,
        "$1    // THROTH_JAVA_25\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_25\n        targetCompatibility JavaVersion.VERSION_25\n    }\n"
      );
    }

    config.modResults.contents = contents;
    return config;
  });

  return config;
}

module.exports = withCefriumAndroid;
