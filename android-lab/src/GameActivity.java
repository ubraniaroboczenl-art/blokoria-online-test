package pl.blokoria.lab;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.util.Collections;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** The APK contains the game. Only the health check and game socket need LAB. */
public final class GameActivity extends Activity {
    private static final String HOST = "blokoria-2-0-lab.onrender.com";
    private static final String HOME = "https://" + HOST + "/";
    private static final int EXPORT = 10, IMPORT = 11;
    private WebView game;
    private String pendingSave;
    private ValueCallback<Uri[]> chooser;
    private boolean ready;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(16, 28, 42));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        game = new WebView(this);
        root.addView(game, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        game.setBackgroundColor(Color.rgb(16, 28, 42));
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        game.setWebViewClient(new LocalGame());
        game.setWebChromeClient(new SavePicker());
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        game.loadUrl(HOME);
    }

    private final class LocalGame extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
            String url = r.getUrl().toString();
            if (r.isForMainFrame() && r.hasGesture() && "GET".equals(r.getMethod())
                    && HOME.equals(w.getUrl()) && (HOME + "usun-postac.html").equals(url)) {
                // User-initiated external form, never forward a token or key.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        .addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (android.content.ActivityNotFoundException | SecurityException unavailable) {
                    Toast.makeText(GameActivity.this, "Brak przeglądarki. Użyj menu w pokoju.", Toast.LENGTH_LONG).show();
                }
            }
            return !HOME.equals(url);
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
            String url = r.getUrl().toString();
            if ("GET".equals(r.getMethod())) {
                if ((HOME + "health").equals(url) && !r.isForMainFrame()) return null;
                boolean main = HOME.equals(url) && r.isForMainFrame();
                boolean sound = (HOME + "sound-bank.js").equals(url);
                if (main || sound || (HOME + "combat-geometry.js").equals(url)) {
                    String csp = "default-src 'none'; script-src 'self' 'unsafe-inline'; "
                        + "style-src 'unsafe-inline'; img-src data:; connect-src " + HOME
                        + "health wss://" + HOST + "/ws; frame-src 'none'; base-uri 'none'; form-action 'none'";
                    try {
                        InputStream file = getAssets().open(main ? "index.html" : sound ? "sound-bank.js" : "combat-geometry.js");
                        return new WebResourceResponse(main ? "text/html" : "application/javascript",
                            "UTF-8", 200, "OK", Collections.singletonMap("Content-Security-Policy", csp), file);
                    } catch (IOException ignored) { /* never load replacement code remotely */ }
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null, null);
        }

        @Override public void onPageFinished(WebView w, String url) {
            ready = HOME.equals(url);
        }
    }

    private void goBack() {
        if (!ready) { moveTaskToBack(true); return; }
        game.evaluateJavascript("window.blokoriaBack ? window.blokoriaBack() : false",
            result -> { if ("false".equals(result)) moveTaskToBack(true); });
    }

    @Override public void onBackPressed() { goBack(); }
    @Override protected void onPause() {
        game.evaluateJavascript("document.dispatchEvent(new Event('freeze'))", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        if (ready) game.evaluateJavascript("document.dispatchEvent(new Event('resume'))", null);
    }
    @Override protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        game.stopLoading();
        ((FrameLayout) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }

    private void notifyUser(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    // Android's document picker grants access only to the user's chosen file.
    // No JavaScript bridge, shared storage permission or guest token export.
    private final class SavePicker extends WebChromeClient {
        @Override public boolean onJsPrompt(WebView w, String url, String message,
                                              String data, JsPromptResult result) {
            if (!HOME.equals(url) || !"blokoria:save".equals(message) || pendingSave != null) {
                result.cancel();
                return true;
            }
            try {
                if (data == null || data.length() > 600000) throw new IOException();
                JSONObject save = new JSONObject(data);
                if (save.getInt("version") != 1 || save.getString("w").length() != 40536)
                    throw new IOException();
                pendingSave = data;
                Intent pick = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, "BLOKORIA-zapis.json");
                startActivityForResult(pick, EXPORT);
                result.confirm("");
            } catch (Exception e) {
                pendingSave = null;
                result.confirm("Nie udało się przygotować zapisu.");
            }
            return true;
        }

        @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback,
                                                     FileChooserParams params) {
            if (!HOME.equals(w.getUrl()) || chooser != null) return false;
            chooser = callback;
            try {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"), IMPORT);
            } catch (android.content.ActivityNotFoundException e) {
                chooser = null;
                callback.onReceiveValue(null);
                notifyUser("Brak aplikacji do wyboru pliku.");
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int request, int code, Intent intent) {
        super.onActivityResult(request, code, intent);
        Uri uri = code == RESULT_OK && intent != null ? intent.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == IMPORT && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        }
        if (request != EXPORT) return;
        final String save = pendingSave;
        pendingSave = null;
        if (uri == null || save == null) return;
        final Uri target = uri;
        new Thread(() -> {
            try {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(save.getBytes(StandardCharsets.UTF_8));
                }
                runOnUiThread(() -> notifyUser("Zapisano świat solo."));
            } catch (Exception e) {
                runOnUiThread(() -> notifyUser("Nie udało się zapisać pliku."));
            }
        }).start();
    }
}
