package com.emberdash.game;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;

import java.io.ByteArrayInputStream;
import java.util.Arrays;
import java.util.List;

/** Shows the game, and gives it a native camera in place of the browser's. */
public class MainActivity extends ComponentActivity {
    /** The oldest web engine that can run the game. Phones update theirs through the app store. */
    private static final int OLDEST_ENGINE = 105;
    private static final String HOME = "https://appassets.androidplatform.net/index.html";

    /** Sign-in, staying signed in, and saved progress. The page can reach nothing else. */
    private static final List<String> FIREBASE = Arrays.asList("identitytoolkit.googleapis.com", "securetoken.googleapis.com", "firestore.googleapis.com");

    private WebView web;
    private HandCamera hands;
    private GoogleAccount google;
    private ActivityResultLauncher<String> ask;

    @SuppressLint({"SetJavaScriptEnabled"})
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        int engine = engine();
        if (engine < OLDEST_ENGINE) { explain(engine); return; }
        ask = registerForActivityResult(new ActivityResultContracts.RequestPermission(), ok -> {
            if (ok) hands.start(); else tell("failed('NotAllowedError')");
        });

        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(255, 197, 154));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        hands = new HandCamera(this, root, this::tell);
        google = new GoogleAccount(this, call -> runOnUiThread(() -> web.evaluateJavascript("window.emberGoogle&&emberGoogle." + call, null)));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);

        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                WebResourceResponse file = files.shouldInterceptRequest(r.getUrl());
                if (file != null) return file;
                String scheme = r.getUrl().getScheme();
                boolean fine = !"https".equals(scheme) && !"http".equals(scheme) // data: and blob:
                        || "https".equals(scheme) && FIREBASE.contains(r.getUrl().getHost());
                return fine ? null : new WebResourceResponse("text/plain", "utf-8", 403, "Not allowed", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOME.startsWith(r.getUrl().getScheme() + "://" + r.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest r) { // only for the fallback tracker
                runOnUiThread(() -> {
                    if (allowed()) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else r.deny();
                });
            }
        });
        web.addJavascriptInterface(new Bridge(), "EmberCam");
        web.loadUrl(HOME);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("window.emberBack ? emberBack() : false", used -> {
                    if (!"true".equals(used)) finish();
                });
            }
        });
    }

    private int engine() {
        PackageInfo p = WebViewCompat.getCurrentWebViewPackage(this);
        try { return p == null ? 0 : Integer.parseInt(p.versionName.split("\\.")[0]); } catch (RuntimeException e) { return OLDEST_ENGINE; }
    }

    private void explain(int engine) {
        TextView t = new TextView(this);
        t.setText(getString(engine == 0 ? R.string.no_engine : R.string.old_engine, engine));
        t.setTextColor(Color.rgb(43, 22, 54));
        t.setTextSize(20);
        t.setGravity(Gravity.CENTER);
        int pad = (int) (32 * getResources().getDisplayMetrics().density);
        t.setPadding(pad, pad, pad, pad);
        setContentView(t);
    }

    private boolean allowed() {
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private void tell(String call) {
        runOnUiThread(() -> web.evaluateJavascript("window.emberCam&&emberCam." + call, null));
    }

    private class Bridge {
        @JavascriptInterface
        public void start() {
            runOnUiThread(() -> { if (allowed()) hands.start(); else ask.launch(Manifest.permission.CAMERA); });
        }
        @JavascriptInterface
        public void stop() { runOnUiThread(hands::stop); }
        /** Where the live picture goes, in page pixels. */
        @JavascriptInterface
        public void place(float x, float y, float w, float h, float pageWidth, boolean show) {
            runOnUiThread(() -> hands.place(x, y, w, h, web.getWidth() / Math.max(1f, pageWidth), show));
        }
        @JavascriptInterface
        public void draw(String json) { hands.overlay.set(json); }
        @JavascriptInterface
        public void google(String webClientId) { runOnUiThread(() -> google.pick(webClientId)); }
        @JavascriptInterface
        public void googleOut() { runOnUiThread(google::forget); }
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullScreen();
    }

    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override
    protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override
    protected void onDestroy() { if (web != null) { hands.close(); web.destroy(); } super.onDestroy(); }
}
