package com.mymoney.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Shows the app bundled in assets/ and gives it private file storage and a save/open dialog. */
public class MainActivity extends Activity {
    private static final int SAVE = 1;
    private static final int OPEN = 2;
    private static final int NOTIFY = 3;
    private static final int BACKGROUND = Color.rgb(0x1f, 0x20, 0x23);

    private WebView web;
    private ValueCallback<Uri[]> filePicker;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BACKGROUND);
        getWindow().setNavigationBarColor(BACKGROUND);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BACKGROUND);
        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        root.addView(web);
        root.setFilterTouchesWhenObscured(true); // ignore taps while another app draws over this one
        setContentView(root);

        // Keep content clear of the status bar, navigation bar and keyboard.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true); // the page itself can never go online
        settings.setGeolocationEnabled(false);

        // Remove files left over from an earlier share.
        if (state == null) {
            File[] shared = ShareProvider.folder(this).listFiles();
            if (shared != null) for (File f : shared) f.delete();
        }

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // never leave the bundled page
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePicker != null) filePicker.onReceiveValue(null);
                filePicker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*");
                try {
                    startActivityForResult(intent, OPEN);
                } catch (ActivityNotFoundException e) {
                    filePicker = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("file:///android_asset/index.html");

        // Ask once for permission to show reminders; the Reminders screen can ask again.
        if (Build.VERSION.SDK_INT >= 33 && state == null
                && !getPreferences(MODE_PRIVATE).getBoolean("askedNotifications", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("askedNotifications", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
        }
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request == NOTIFY) web.evaluateJavascript("window.onNotificationPermission && window.onNotificationPermission()", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.evaluateJavascript("window.onResumeApp && window.onResumeApp()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.onBack && window.onBack())", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == OPEN && filePicker != null) {
            filePicker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            filePicker = null;
        } else if (request == SAVE) {
            File pending = new File(getCacheDir(), "export.tmp");
            if (uri != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    out.write(new AtomicFile(pending).readFully());
                    toast("Saved");
                } catch (IOException | RuntimeException e) {
                    toast("Could not save the file");
                }
            }
            pending.delete();
        }
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    private static boolean write(File file, String text) {
        return write(file, text.getBytes(StandardCharsets.UTF_8));
    }

    private static boolean write(File file, byte[] bytes) {
        AtomicFile target = new AtomicFile(file); // a crash mid-write keeps the previous copy
        FileOutputStream out = null;
        try {
            out = target.startWrite();
            out.write(bytes);
            target.finishWrite(out);
            return true;
        } catch (IOException e) {
            if (out != null) target.failWrite(out);
            return false;
        }
    }

    private class Bridge {
        private File dataFile() {
            return new File(getFilesDir(), "data.json");
        }

        @JavascriptInterface
        public String loadData() {
            try {
                return new String(new AtomicFile(dataFile()).readFully(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveData(String json) {
            return write(dataFile(), json);
        }

        @JavascriptInterface
        public void keepCorrupt(String json) {
            write(new File(getFilesDir(), "data-unreadable-" + System.currentTimeMillis() + ".json"), json);
        }

        @JavascriptInterface
        public String peekCaptured() {
            return CaptureService.peek(MainActivity.this);
        }

        @JavascriptInterface
        public void ackCaptured(int count) {
            CaptureService.remove(MainActivity.this, count);
        }

        @JavascriptInterface
        public boolean captureSupported() {
            try {
                getPackageManager().getServiceInfo(new ComponentName(MainActivity.this, CaptureService.class), 0);
                return true;
            } catch (PackageManager.NameNotFoundException e) {
                return false; // the share edition does not declare the service
            }
        }

        @JavascriptInterface
        public boolean captureEnabled() {
            String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            String mine = new ComponentName(MainActivity.this, CaptureService.class).flattenToString();
            return enabled != null && (":" + enabled + ":").contains(":" + mine + ":");
        }

        @JavascriptInterface
        public void openCaptureSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                } catch (ActivityNotFoundException e) {
                    toast("Open Android settings and search for Notification access");
                }
            });
        }

        @JavascriptInterface
        public void exportFile(String name, String mime, String text) {
            if (write(new File(getCacheDir(), "export.tmp"), text)) chooseDestination(name, mime);
        }

        @JavascriptInterface
        public void exportBase64(String name, String mime, String base64) {
            if (write(new File(getCacheDir(), "export.tmp"), Base64.decode(base64, Base64.DEFAULT))) chooseDestination(name, mime);
        }

        @JavascriptInterface
        public void setReminders(String json) {
            ReminderReceiver.save(MainActivity.this, json);
        }

        @JavascriptInterface
        public boolean notificationsAllowed() {
            return ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled();
        }

        @JavascriptInterface
        public void requestNotifications() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                        && shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
                } else {
                    // Android no longer shows the prompt, so open this app's notification settings.
                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                }
            });
        }

        @JavascriptInterface
        public void shareText(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, "Share with")));
        }

        @JavascriptInterface
        public void shareFile(String name, String mime, String base64) {
            File folder = ShareProvider.folder(MainActivity.this);
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) f.delete();
            File file = new File(folder, new File(name).getName());
            if (!write(file, Base64.decode(base64, Base64.DEFAULT))) {
                runOnUiThread(() -> toast("Could not prepare the file"));
                return;
            }
            Uri uri = ShareProvider.uriFor(file);
            Intent send = new Intent(Intent.ACTION_SEND).setType(mime)
                    .putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(name, uri));
            runOnUiThread(() -> startActivity(Intent.createChooser(send, "Share with")));
        }

        @JavascriptInterface
        public void copyText(String text) {
            ClipData clip = ClipData.newPlainText("Nidhi", text);
            if (Build.VERSION.SDK_INT >= 33) { // do not show the figures in the clipboard preview
                PersistableBundle extras = new PersistableBundle();
                extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
                clip.getDescription().setExtras(extras);
            }
            runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(clip));
        }

        @JavascriptInterface
        public void setSecure(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }

        @JavascriptInterface
        public void printPage(String name) {
            // Android's print screen offers "Save as PDF".
            runOnUiThread(() -> {
                PrintManager printer = (PrintManager) getSystemService(PRINT_SERVICE);
                printer.print(name, web.createPrintDocumentAdapter(name), null);
            });
        }

        private void chooseDestination(String name, String mime) {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_TITLE, name);
            runOnUiThread(() -> {
                try {
                    startActivityForResult(intent, SAVE);
                } catch (ActivityNotFoundException e) {
                    toast("No file manager available");
                }
            });
        }
    }
}
