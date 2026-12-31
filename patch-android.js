const fs = require('fs');
const path = require('path');

const pkgDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'arcanesteps', 'app');
fs.mkdirSync(pkgDir, { recursive: true });

// Copy Kotlin files
fs.copyFileSync(path.join('native-android', 'StepService.kt'), path.join(pkgDir, 'StepService.kt'));
fs.copyFileSync(path.join('native-android', 'StepTrackerPlugin.kt'), path.join(pkgDir, 'StepTrackerPlugin.kt'));

// Patch build.gradle for Kotlin support if missing
const appGradlePath = path.join('android', 'app', 'build.gradle');
let appGradle = fs.readFileSync(appGradlePath, 'utf8');
if (!appGradle.includes('kotlin-android')) {
  appGradle = appGradle.replace(
    "apply plugin: 'com.android.application'",
    "apply plugin: 'com.android.application'\napply plugin: 'kotlin-android'"
  );
  fs.writeFileSync(appGradlePath, appGradle);
}

// Patch root build.gradle classpath for Kotlin
const rootGradlePath = path.join('android', 'build.gradle');
let rootGradle = fs.readFileSync(rootGradlePath, 'utf8');
if (!rootGradle.includes('kotlin-gradle-plugin')) {
  rootGradle = rootGradle.replace(
    'dependencies {',
    'dependencies {\n        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.22"'
  );
  fs.writeFileSync(rootGradlePath, rootGradle);
}

// Patch AndroidManifest.xml
const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
const perms = [
  'android.permission.ACTIVITY_RECOGNITION',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_HEALTH',
  'android.permission.POST_NOTIFICATIONS'
];
for (const p of perms) {
  if (!manifest.includes(p)) {
    manifest = manifest.replace('<application', `<uses-permission android:name="${p}" />\n    <application`);
  }
}
if (!manifest.includes('.StepService')) {
  manifest = manifest.replace(
    '</application>',
    '    <service android:name=".StepService" android:enabled="true" android:exported="false" android:foregroundServiceType="health" />\n    </application>'
  );
}
fs.writeFileSync(manifestPath, manifest);

// Register plugin in MainActivity.java
const mainActivityPath = path.join(pkgDir, 'MainActivity.java');
if (fs.existsSync(mainActivityPath)) {
  let ma = fs.readFileSync(mainActivityPath, 'utf8');
  if (!ma.includes('StepTrackerPlugin')) {
    ma = ma.replace(
      'public class MainActivity extends BridgeActivity {}',
      `import android.os.Bundle;\npublic class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(StepTrackerPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}`
    );
    fs.writeFileSync(mainActivityPath, ma);
  }
}


// Copy Arcane Ascent launcher icons to all mipmap densities
const resDirs = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
for (const dir of resDirs) {
  const targetDir = path.join('android', 'app', 'src', 'main', 'res', dir);
  fs.mkdirSync(targetDir, { recursive: true });
  for (const name of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
    const src = path.join('native-android', 'res', dir, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(targetDir, name));
    }
  }
}

// Update app_name in strings.xml
const stringsPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(/>Arcane Steps</g, '>Arcane Ascent<');
  fs.writeFileSync(stringsPath, stringsXml);
}

console.log('Android native background step service & icons patched successfully.');
