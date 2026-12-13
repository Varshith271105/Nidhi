# Install Nidhi on your phone, from a personal Windows PC

You need a Windows 10 or 11 PC, an Android 11 or later phone, and both on the same home Wi-Fi.
Do not do this on public Wi-Fi.

## 1. Unzip
Extract `Nidhi-source.zip` to `C:\Nidhi`.

## 2. Install Java (once)
Download **Temurin 17 (JDK, Windows x64, .msi)** from https://adoptium.net
In the installer, turn on **Set JAVA_HOME variable**.

## 3. Install the Android tools (once)
1. Open https://developer.android.com/studio and scroll to **Command line tools only**. Download the Windows zip.
2. Extract it so that this file exists:
   `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat`
   (the zip holds a folder called `cmdline-tools`; its contents go into `latest`).
3. Open a new **PowerShell** window (Start menu, type PowerShell) and run:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat" "platforms;android-36" "build-tools;36.0.0" "platform-tools"
```

Read the licence and type `y` to accept it.

## 4. Build the app
```powershell
cd C:\Nidhi
```
```powershell
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
```
It ends with `Built C:\Nidhi\dist\Nidhi.apk`. If it shows an error, copy the whole message.

- `Nidhi.apk` has no internet permission at all, so nothing can leave the phone except files you choose to share.


Then copy the `C:\Nidhi\keys` folder somewhere private. Without it you cannot update the app later
without uninstalling it, which deletes your data.

## 5. Prepare the phone
1. Settings > About phone > tap **Build number** 7 times.
2. Developer options > turn on **Wireless debugging**.
3. Tap **Pair device with pairing code**. Keep that screen open.

## 6. Pair, connect, install
Replace `IP:PORT` with what the phone shows. Never share the pairing code.

Pair, using the address on the pairing screen, then type the 6-digit code:
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" pair IP:PORT
```
Connect, using the address on the main Wireless debugging screen (a different port):
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" connect IP:PORT
```
Install:
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r C:\Nidhi\dist\Nidhi.apk
```
It should print `Success`.

## 7. Close the door
Turn off **Wireless debugging** and **Developer options** on the phone.

## 8. Set up the app
1. Allow notifications, for reminders.
2. More > **App lock PIN**.
3. Add your accounts and opening balances.
4. More > **Auto-capture** > Turn on (optional).
5. More > **Back up** regularly. Backup files are not encrypted, so keep them private.

## First-run check
Add one expense and one income, close and reopen the app and check they are still there.
Then try the number keypad, a reminder set a few minutes ahead, Excel download and Back up.
These have only been tested in a desktop browser, so note anything that behaves differently.

## Sharing the app with other people
Build the share copy and send `dist\Nidhi-share.apk`, not `Nidhi.apk`:

```powershell
.\build-apk.ps1 -Share
```

It is the same app without Auto-capture, so it asks for no notification access. That access is what makes
Google Play Protect block an app installed from a file. A phone may still ask the person to allow installing
from an unknown source; publishing on Google Play is the only way to remove that.
Never send your `keys` folder or a backup file.
