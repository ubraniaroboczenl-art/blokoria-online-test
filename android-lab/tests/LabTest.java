package pl.blokoria.lab.tests;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.pm.ActivityInfo;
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
        Bundle progress = new Bundle();
        progress.putString("stage", name);
        sendStatus(1, progress);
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
            if ("previous".equals(mode)) {
                check("LAB 10 baseline", "document.getElementById('soloCopies') && !localStorage.blokoria_save_v1", 5);
                click("goCraft");
                click("makePlank");
                click("back");
                js("document.dispatchEvent(new Event('freeze'))");
                check("old workshop save", "JSON.parse(localStorage.blokoria_save_v1).inv[8]===4 && JSON.parse(localStorage.blokoria_save_v1).xp===4", 10);
                // Public CI fixture only. Do not copy real device identities to the runner.
                js("localStorage.setItem('blokoria_lab_guest_token_v1','cd'.repeat(32));localStorage.setItem('ciPriorWorld',localStorage.blokoria_save_v1)");
                SystemClock.sleep(7500);
            } else if ("solo".equals(mode)) {
                check("in-place update", "typeof window.BlokoriaCombat.moveAvatar==='function' && document.getElementById('soloCopies') && document.getElementById('resetWorld') && localStorage.ciPriorWorld", 12);
                check("saved solo world after update", "JSON.parse(localStorage.ciPriorWorld).w===JSON.parse(localStorage.blokoria_save_v1).w && JSON.parse(localStorage.blokoria_save_v1).inv[8]===4 && JSON.parse(localStorage.blokoria_save_v1).coins===26 && JSON.parse(localStorage.blokoria_save_v1).xp===4", 8);
                click("campaign80");
                check("offline campaign chapters", "document.querySelectorAll('.part80').length===4", 10);
                click("menu61");
                click("meter80");
                check("offline device test", "document.getElementById('start80')", 10);
                click("resume80");
                runOnMainSync(app::onBackPressed);
                check("identity survived installation", "localStorage.blokoria_lab_guest_token_v1==='cd'.repeat(32)", 8);
                click("sparkStart");
                check("offline island", "document.getElementById('sparkCard').dataset.step==='0' && document.getElementById('sparkArt')", 8);
                click("sparkNext");
                check("first log saved", "localStorage.blokoria_island_v1==='1'", 8);
                runOnMainSync(app::onBackPressed);
                check("back from island", "document.getElementById('sparkStart').innerText.includes('Wznów')", 8);
                click("sparkStart");
                check("continue practice", "document.getElementById('sparkCard').dataset.step==='1'", 8);
                click("sparkPause");
                click("soloCopies");
                check("solo inventory in memory", "document.getElementById('soloPanel').innerText.includes('26') && document.getElementById('soloPanel').innerText.includes('4 XP')", 8);
                click("copyBack");
                click("screenOptions");
                check("standard graphics on upgrade", "document.getElementById('graphicsStandard').getAttribute('aria-pressed')==='true'", 10);
                click("graphicsSmooth");
                check("smooth 3D only", "document.getElementById('game').width===Math.floor(Math.floor(innerWidth*Math.min(devicePixelRatio,1.7))*0.7) && document.getElementById('game').clientWidth===innerWidth && localStorage.blokoria_graphics_v1==='smooth'", 10);
                click("screenBack");
                click("soundOpen");
                check("offline effects", "Object.keys(window.blokoriaSounds).length===4 && !!document.getElementById('soundLevel')", 10);
                click("soundMute");
                check("mute game", "JSON.parse(localStorage.blokoria_effects_v1).muted && document.querySelector('[data-cue]').disabled", 10);
                runOnMainSync(app::onBackPressed);
                check("back from sound", "!document.getElementById('soundPanel') && document.getElementById('startGame')", 10);
                click("techOpen");
                check("report starts local", "document.getElementById('techCopy').disabled && document.getElementById('techPreview').value.includes('2.0-lab.91-rc · Android')", 10);
                js("document.getElementById('techIssue').selectedIndex=6;document.getElementById('techIssue').dispatchEvent(new Event('change'))");
                check("report privacy", "document.getElementById('techPreview').value.includes('Sterowanie') && !document.getElementById('techPreview').value.includes(localStorage.blokoria_lab_guest_token_v1)", 10);
                runOnMainSync(app::onBackPressed);
                check("back to menu after report", "!document.getElementById('techPanel') && document.getElementById('startGame')", 10);
                click("dataSummary");
                check("offline data guide", "document.getElementById('dataGuide').open && localStorage.getItem('blokoria_lab_guest_token_v1')==='cd'.repeat(32)", 5);
                click("privacyPage");
                check("offline privacy text", "document.getElementById('offlinePrivacy').open && document.getElementById('offlinePrivacy').innerText.includes('Jak usunąć postać?') && document.getElementById('erasePage').href===location.origin+'/usun-postac.html' && localStorage.getItem('blokoria_lab_guest_token_v1')==='cd'.repeat(32)", 5);
                click("dataSummary");
                click("startGame");
                check("solo", "document.getElementById('overlay').hidden", 5);
                check("camp status clears the toolbar", "document.getElementById('shield').getBoundingClientRect().bottom <= document.getElementById('openCraft').getBoundingClientRect().top", 5);
                runOnMainSync(app::onBackPressed);
                check("Android back", "!document.getElementById('overlay').hidden && document.getElementById('startGame')", 8);
                check("solo save", "JSON.parse(localStorage.getItem('blokoria_save_v1')).w.length===40536", 8);
                check("backup after upgrade", "JSON.parse(localStorage.blokoria_solo_copy_v1).w===JSON.parse(localStorage.ciPriorWorld).w", 8);
                // Simulate leaving via Android Back. Let WebView flush its on-disk
                // store before instrumentation forcibly terminates this process.
                runOnMainSync(app::onBackPressed);
                SystemClock.sleep(7500);
            } else if ("shortcut".equals(mode)) {
                check("remembered after process restart", "document.getElementById('roomShortcut').innerText.includes('72DE0A') && document.getElementById('onlineIndicator').hidden", 10);
                click("missionPinned");
                check("fresh mission after relaunch", "document.getElementById('missionBack') && document.getElementById('missionCard').innerText.includes('Wydobądźcie') && document.getElementById('onlineIndicator').innerText.includes('72DE0A')", 120);
                check("solo isolated on shortcut", "JSON.parse(localStorage.blokoria_save_v1).w===JSON.parse(localStorage.ciPriorWorld).w", 8);
                click("missionBack");
                click("openMenu");
                click("goOnline");
                click("pinRoom");
                check("shortcut removed", "!localStorage.blokoria_pinned_room_v1", 10);
            } else {
                click("screenOptions");
                check("smooth graphics after restart", "document.getElementById('graphicsSmooth').getAttribute('aria-pressed')==='true'", 10);
                click("graphicsStandard");
                check("standard restored", "document.getElementById('game').width===Math.floor(innerWidth*Math.min(devicePixelRatio,1.7)) && localStorage.blokoria_graphics_v1==='standard'", 10);
                click("screenBack");
                click("soundOpen");
                check("mute survived restart", "document.getElementById('soundMute').dataset.silent==='true'", 10);
                click("soundMute");
                click("soundBack");
                check("solo reload from disk", "localStorage.getItem('blokoria_save_v1')", 8);
                check("practice survived app restart", "localStorage.blokoria_island_v1==='1'", 8);
                check("world restored", "document.getElementById('resetWorld')", 8);
                // Only the existing synthetic CI profile and room from live-persistence-test.mjs.
                check("retained online identity", "localStorage.blokoria_lab_guest_token_v1==='cd'.repeat(32)", 6);
                js("window.joins=0;window.checked=false;const original=WebSocket.prototype.send;WebSocket.prototype.send=function(m){const t=JSON.parse(m).type;if(t==='join'){window.joins++;window.roomSocket=this}if(t==='session_check')window.checked=true;return original.call(this,m)}");
                click("goOnline");
                js("document.getElementById('onlineNick').value='CIProbe';document.getElementById('onlineCode').value='72DE0A'");
                click("dataSummary");
                check("privacy before joining", "document.getElementById('onlineNick').value==='CIProbe' && document.getElementById('onlineCode').value==='72DE0A' && document.getElementById('dataGuide').open && !document.getElementById('dataGuide').innerText.includes('cd'.repeat(32))", 5);
                click("dataSummary");
                click("onlineJoin");
                check("LAB room", "!document.getElementById('onlineIndicator').hidden && document.getElementById('onlineIndicator').innerText.includes('72DE0A')", 120);
                check("mission ready", "!document.getElementById('missionOpen').hidden", 15);
                click("missionOpen");
                check("open mission before disconnect", "document.getElementById('missionBack')", 10);
                js("window.beforeDrop=localStorage.blokoria_save_v1; window.roomSocket.close()");
                check("reconnection after socket loss", "window.joins>=2 && !document.getElementById('overlay').hidden && document.getElementById('missionReturn') && !document.getElementById('onlineIndicator').hidden && document.getElementById('onlineIndicator').innerText.includes('72DE0A')", 35);
                check("no cross-save or identity change", "window.beforeDrop===localStorage.blokoria_save_v1 && localStorage.blokoria_lab_guest_token_v1==='cd'.repeat(32)", 8);
                runOnMainSync(() -> app.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
                check("landscape mission", "innerWidth>innerHeight && document.getElementById('missionCard') && document.getElementById('missionBack').getBoundingClientRect().bottom<=innerHeight", 15);
                js("window.checked=false");
                runOnMainSync(() -> { callActivityOnPause(app); callActivityOnResume(app); });
                check("resume", "window.checked && !document.querySelector('.hud').inert && !document.getElementById('onlineIndicator').hidden", 20);
                check("mission kept after pause", "document.getElementById('missionForest') && document.getElementById('missionCard').innerText.includes('Wydobądźcie')", 10);
                runOnMainSync(() -> app.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
                check("portrait mission", "innerWidth<innerHeight && document.getElementById('missionForest').getBoundingClientRect().bottom<=innerHeight", 15);
                click("missionBack");
                check("tools after rotation", "!document.getElementById('toolList').hidden && window.beforeDrop===localStorage.blokoria_save_v1", 10);
                click("toolToggle");
                check("tools collapse", "document.getElementById('toolList').hidden", 8);
                click("toolToggle");
                click("openShop");
                click("budgetTab");
                check("energy calculator", "document.getElementById('netCoins').innerText.includes('40')", 10);
                click("allHunts");
                check("hunting estimate", "document.getElementById('netCoins').innerText.includes('+16')", 8);
                click("energyBack");
                click("openMenu");
                click("openTrip");
                check("first trip after reconnect", "document.getElementById('firstTrip').innerText.includes('Surowce')", 10);
                click("tripClose");
                click("openMenu");
                click("openJourney");
                check("journey after reconnect", "document.getElementById('journeyTime').innerText.length===8 && document.getElementById('journeyEarned').innerText==='+0' && document.getElementById('journeyUsed').innerText.startsWith('0 ')", 10);
                click("journeyBack");
                click("goOnline");
                click("openSafety");
                check("safety panel", "document.getElementById('safetyPanel').innerText.includes('Moje blokady')", 10);
                click("safeBack");
                check("decision indicator", "document.getElementById('decisionInfo')", 6);
                check("room invitation", "document.getElementById('inviteCode').value==='72DE0A' && document.getElementById('roomSeats').innerText.includes('/4')", 10);
                click("copyRoom");
                check("copy or select only room code", "document.getElementById('copyNote').dataset.state==='done' || (document.getElementById('copyNote').dataset.state==='manual' && document.getElementById('inviteCode').selectionEnd===6)", 10);
                check("shared profile", "document.getElementById('sharedProfile').innerText.includes('Wspólny profil')", 10);
                click("pinRoom");
                check("room pinned", "JSON.parse(localStorage.blokoria_pinned_room_v1).code==='72DE0A'", 10);
                SystemClock.sleep(7500);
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
