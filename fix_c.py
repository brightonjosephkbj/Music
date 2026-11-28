p = "plugins/withCefrium.js"
s = open(p).read()
anchor = "    config.modResults.contents = contents;\n    return config;\n  });\n\n  return config;\n}\n\nmodule.exports"
assert s.count(anchor) == 1, "anchor not found"
block = '''    // Cefrium's classes are Java 25 class files: compile :app against Java 25.
    if (!contents.includes("THROTH_JAVA_25")) {
      const sdkLine = /(\\n[ \\t]*compileSdk[ \\t]+rootProject\\.ext\\.compileSdkVersion[ \\t]*\\n)/;
      if (!sdkLine.test(contents)) {
        throw new Error("Could not find compileSdk line to add Java 25 compileOptions.");
      }
      contents = contents.replace(
        sdkLine,
        "$1    // THROTH_JAVA_25\\n    compileOptions {\\n        sourceCompatibility JavaVersion.VERSION_25\\n        targetCompatibility JavaVersion.VERSION_25\\n    }\\n"
      );
    }

'''
if "THROTH_JAVA_25" not in s:
    s = s.replace(anchor, block + anchor, 1)
    open(p, "w").write(s)
    print("plugin patched")

w = ".github/workflows/build.yml"
y = open(w).read()
a2 = "      - name: Build debug APK\n"
assert a2 in y, "build step anchor not found"
diag = '''      - name: Show JDK used by Gradle
        working-directory: android
        run: |
          java -version
          echo "JAVA_HOME=$JAVA_HOME"
          ./gradlew -version

'''
if "Show JDK used by Gradle" not in y:
    y = y.replace(a2, diag + a2, 1)
    open(w, "w").write(y)
    print("workflow step added")
