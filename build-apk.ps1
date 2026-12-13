# Builds dist\Nidhi.apk (offline, no internet permission).
# Uses the Android SDK command line tools only (no Gradle, no third-party libraries).
# Needs: a JDK (JAVA_HOME) and the SDK packages "platforms;android-36" and "build-tools;36.0.0".
param([switch]$Share)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$tools = "$sdk\build-tools\36.0.0"
$androidJar = "$sdk\platforms\android-36\android.jar"
foreach ($p in $tools, $androidJar, "$env:JAVA_HOME\bin\javac.exe") {
    if (-not (Test-Path $p)) { throw "Missing: $p" }
}
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

function Invoke-Tool {
    param([string]$Exe)
    & $Exe @args
    if ($LASTEXITCODE -ne 0) { throw "$Exe failed ($LASTEXITCODE)" }
}

$build = "$root\build"
$dist = "$root\dist"
if (Test-Path $build) { Remove-Item $build -Recurse -Force }
New-Item -ItemType Directory -Force "$build\classes", "$build\dex", $dist | Out-Null

# The signing key proves updates come from you. Keep the keys\ folder safe: without it you
# cannot update the installed app without uninstalling it (which deletes its data).
$keys = "$root\keys"
$store = "$keys\mymoney.jks"
$passFile = "$keys\password.txt"
if (-not (Test-Path $store)) {
    New-Item -ItemType Directory -Force $keys | Out-Null
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join ($bytes | ForEach-Object { $_.ToString('x2') }) | Set-Content $passFile -NoNewline -Encoding ascii
    # The two quoted options stop PowerShell from splitting them at the colon.
    Invoke-Tool keytool -genkeypair -keystore $store -alias mymoney -keyalg RSA -keysize 3072 -validity 10000 `
        -dname 'CN=Nidhi' '-storepass:file' $passFile '-keypass:file' $passFile
}

# The app has no internet permission at all, so it can never go online.
$manifest = "$root\android\AndroidManifest.xml"
$apk = 'Nidhi.apk'
# -Share builds the copy you hand to other people: no notification access (Auto-capture), which is what makes
# Google Play Protect block an app that is installed from a file.
if ($Share) {
    $xml = (Get-Content $manifest -Raw -Encoding UTF8) -replace '(?s)\s*<service\b.*?</service>', ''
    $manifest = "$build\AndroidManifest.xml"
    Set-Content $manifest $xml -Encoding UTF8
    $apk = 'Nidhi-share.apk'
}

# Version code = minutes since 2026, so every rebuild installs over the previous one.
$versionCode = [int]([DateTime]::UtcNow - [DateTime]'2026-01-01').TotalMinutes

Invoke-Tool "$tools\aapt2.exe" compile --dir "$root\android\res" -o "$build\res.zip"
Invoke-Tool "$tools\aapt2.exe" link -o "$build\unsigned.apk" -I $androidJar --manifest $manifest `
    --java "$build\gen" --min-sdk-version 26 --target-sdk-version 36 --version-code $versionCode --version-name "1.0.$versionCode" "$build\res.zip"

$sources = (Get-ChildItem "$root\android\java", "$build\gen" -Recurse -Filter *.java).FullName
Invoke-Tool javac -encoding UTF-8 --release 11 -classpath $androidJar -d "$build\classes" @sources
$classes = (Get-ChildItem "$build\classes" -Recurse -Filter *.class).FullName
Invoke-Tool "$tools\d8.bat" --release --min-api 26 --lib $androidJar --output "$build\dex" @classes
Invoke-Tool jar uf "$build\unsigned.apk" -C "$build\dex" classes.dex

# The app's files are added with jar, not aapt2: on Windows aapt2 can store sub-folder files with a backslash in the name,
# and then the phone cannot find them (no bots, no fonts).
New-Item -ItemType Directory -Force "$build\stage\assets" | Out-Null
Copy-Item "$root\app\*" "$build\stage\assets" -Recurse -Force
Invoke-Tool jar uf "$build\unsigned.apk" -C "$build\stage" assets

Invoke-Tool "$tools\zipalign.exe" -f -p 4 "$build\unsigned.apk" "$build\aligned.apk"
Invoke-Tool "$tools\apksigner.bat" sign --ks $store --ks-key-alias mymoney --ks-pass "file:$passFile" --out "$dist\$apk" "$build\aligned.apk"
Invoke-Tool "$tools\apksigner.bat" verify "$dist\$apk"

# Fail loudly if files are not where the app looks for them. The bots are optional: the public source has none.
$needed = @('assets/index.html')
if (Test-Path "$root\app\vendor") { $needed += 'assets/vendor/lucy3d.js', 'assets/vendor/lucy-model.js', 'assets/vendor/bots/ironclad.js' }
$entries = & "$env:JAVA_HOME\bin\jar.exe" tf "$dist\$apk"
foreach ($need in $needed) {
    if ($entries -notcontains $need) { throw "The APK is missing $need" }
}
Write-Host "Built $dist\$apk"
