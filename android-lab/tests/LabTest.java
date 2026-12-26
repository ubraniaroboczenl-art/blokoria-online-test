package pl.blokoria.lab.tests;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

// Runs only in the emulator in a separate test APK. No test hooks in the game.
public final class LabTest extends Instrumentation {
    private WebView game;
    private String mode;
    private String stage;
    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        mode = args.getString("mode");
        start();
    }
    private WebView find(View v) {
        if (v instanceof WebView) return (WebView)v;
        if (v instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)v;
            for (int i=0; i<group.getChildCount(); i++) {
                WebView child = find(group.getChildAt(i));
                if (child != null) return child;
            }
        }
        return null;
    }
    private String js(String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        runOnMainSync(() -> game.evaluateJavascript(script, value -> {
            result.set(value);
            done.countDown();
        }));
        if (!done.await(15, TimeUnit.SECONDS)) throw new AssertionError("WebView timeout");
        return result.get();
    }
    private void check(String name, String expression, int seconds) throws Exception {
        stage = name;
        long deadline = SystemClock.elapsedRealtime() + seconds*1000L;
        do {
            if ("true".equals(js("Boolean(" + expression + ")"))) return;
            SystemClock.sleep(350);
        } while (SystemClock.elapsedRealtime() < deadline);
        throw new AssertionError(name);
    }
    private void click(String id) throws Exception {
        check(id, "document.getElementById('" + id + "')", 8);
        js("document.getElementById('" + id + "').click()");
    }
    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            stage = "launch";
            Activity app = startActivitySync(new Intent(Intent.ACTION_MAIN)
                .setClassName("pl.blokoria.lab", "pl.blokoria.lab.GameActivity")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            runOnMainSync(() -> game = find(app.getWindow().getDecorView()));
            check("WebGL menu", "document.getElementById('goOnline') && document.getElementById('game').getContext('webgl')", 45);
            if ("solo".equals(mode)) {
                click("dataSummary");
                check("offline data guide", "document.getElementById('dataGuide').open && !localStorage.getItem('blokoria_lab_guest_token_v1')", 5);
                click("privacyPage");
                check("offline privacy text", "document.getElementById('offlinePrivacy').open && document.getElementById('offlinePrivacy').innerText.includes('Jak usunąć postać?') && document.getElementById('erasePage').href===location.origin+'/usun-postac.html' && !localStorage.getItem('blokoria_lab_guest_token_v1')", 5);
                click("dataSummary");
                click("startGame");
                check("solo", "document.getElementById('overlay').hidden", 5);
                check("camp status clears the toolbar", "document.getElementById('shield').getBoundingClientRect().bottom <= document.getElementById('openCraft').getBoundingClientRect().top", 5);
                runOnMainSync(app::onBackPressed);
                check("Android back", "!document.getElementById('overlay').hidden && document.getElementById('startGame')", 8);
                check("solo save", "JSON.parse(localStorage.getItem('blokoria_save_v1')).w.length===40536", 8);
                // Simulate leaving via Android Back. Let WebView flush its on-disk
                // store before instrumentation forcibly terminates this process.
                runOnMainSync(app::onBackPressed);
                SystemClock.sleep(7500);
            } else {
                check("solo reload from disk", "localStorage.getItem('blokoria_save_v1')", 8);
                check("world restored", "document.getElementById('resetWorld')", 8);
                // Only the existing synthetic CI profile and room from live-persistence-test.mjs.
                js("localStorage.setItem('blokoria_lab_guest_token_v1','cd'.repeat(32))");
                click("goOnline");
                js("document.getElementById('onlineNick').value='CIProbe';document.getElementById('onlineCode').value='72DE0A'");
                click("dataSummary");
                check("privacy before joining", "document.getElementById('onlineNick').value==='CIProbe' && document.getElementById('onlineCode').value==='72DE0A' && document.getElementById('dataGuide').open && !document.getElementById('dataGuide').innerText.includes('cd'.repeat(32))", 5);
                click("dataSummary");
                click("onlineJoin");
                check("LAB room", "!document.getElementById('onlineIndicator').hidden && document.getElementById('onlineIndicator').innerText.includes('72DE0A')", 120);
                js("window.checked=false;const original=WebSocket.prototype.send; WebSocket.prototype.send=function(m){if(JSON.parse(m).type==='session_check')window.checked=true;return original.call(this,m)}");
                runOnMainSync(() -> { callActivityOnPause(app); callActivityOnResume(app); });
                check("resume", "window.checked && !document.querySelector('.hud').inert && !document.getElementById('onlineIndicator').hidden", 20);
                click("openMenu");
                click("goOnline");
                check("shared profile", "document.getElementById('sharedProfile').innerText.includes('Wspólny profil')", 10);
            }
            result.putString("result", "PASS-" + mode);
            finish(Activity.RESULT_OK, result);
        } catch (Throwable err) {
            result.putString("failure", stage + ": " + err.getClass().getName());
            try {
                if (game != null) result.putString("ui", js("document.body.innerText.slice(-260)"));
            } catch (Throwable ignored) {}
            finish(Activity.RESULT_CANCELED, result);
        }
    }
}
