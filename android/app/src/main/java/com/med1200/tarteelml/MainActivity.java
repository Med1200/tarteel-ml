package com.med1200.tarteelml;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

/**
 * Native Android host activity for Tarteel ML.
 *
 * Serves the 100% offline Tarteel mobile interface from assets/www/ over an
 * isolated virtual HTTPS origin and bridges native Android SpeechRecognizer,
 * real-time RMS audio loudness, haptic mistake alerts, system bar styling,
 * screen wake-lock, and native sharing to the UI.
 */
public class MainActivity extends Activity {

    private static final String VIRTUAL_HOST = "appassets.tarteel.local";
    private static final String START_URL = "https://" + VIRTUAL_HOST + "/index.html";
    private static final int REQ_RECORD_AUDIO = 1001;

    private WebView webView;
    private SpeechRecognizer speechRecognizer;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private boolean isListeningRequested = false;
    private boolean isRestartScheduled = false;
    private String activeLocale = "ar-SA";

    private final Runnable restartListeningRunnable = new Runnable() {
        @Override
        public void run() {
            isRestartScheduled = false;
            if (isListeningRequested && !isFinishing() && !isDestroyed()) {
                beginRecognitionSession();
            }
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setBackgroundColor(Color.parseColor("#FFFFFF"));
        webView.addJavascriptInterface(new TarteelJsBridge(), "AndroidTarteel");

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    return serveLocalAsset(uri.getPath());
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && !VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });

        webView.loadUrl(START_URL);
    }

    private WebResourceResponse serveLocalAsset(String rawPath) {
        String path = rawPath == null ? "" : rawPath;
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        if (path.isEmpty()) {
            path = "index.html";
        }
        // Prevent path traversal outside www/
        if (path.contains("..")) {
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
        }

        String assetPath = "www/" + path;
        try {
            InputStream stream = getAssets().open(assetPath);
            String mime = guessMimeType(path);
            String encoding = isBinaryMime(mime) ? null : "UTF-8";
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            headers.put("Cache-Control", "no-cache");
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
        }
    }

    private String guessMimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private boolean isBinaryMime(String mime) {
        return mime.startsWith("image/") || mime.startsWith("font/") || mime.startsWith("audio/") || mime.equals("application/octet-stream");
    }

    private void evalJs(String script) {
        mainHandler.post(() -> {
            if (webView != null && !isDestroyed()) {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    private void ensureRecognizerInitialized() {
        if (speechRecognizer != null) return;
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {
                evalJs("window.__onNativeSpeechState && window.__onNativeSpeechState('ready')");
            }

            @Override
            public void onBeginningOfSpeech() {
                evalJs("window.__onNativeSpeechState && window.__onNativeSpeechState('speaking')");
            }

            @Override
            public void onRmsChanged(float rmsdB) {
                evalJs("window.__onNativeRms && window.__onNativeRms(" + rmsdB + ")");
            }

            @Override
            public void onBufferReceived(byte[] buffer) {
            }

            @Override
            public void onEndOfSpeech() {
            }

            @Override
            public void onError(int error) {
                if (!isListeningRequested) return;
                // Transient pauses between ayahs: restart smoothly for continuous Tarteel follow-along
                if (error == SpeechRecognizer.ERROR_NO_MATCH
                        || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                        || error == SpeechRecognizer.ERROR_CLIENT
                        || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                    scheduleRestart(260);
                    return;
                }
                String msg = mapSpeechError(error);
                isListeningRequested = false;
                evalJs("window.__onNativeSpeechError && window.__onNativeSpeechError(" + error + ", " + JSONObject.quote(msg) + ")");
            }

            @Override
            public void onResults(Bundle results) {
                ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (matches != null && !matches.isEmpty()) {
                    String best = matches.get(0);
                    evalJs("window.__onNativeSpeechFinal && window.__onNativeSpeechFinal(" + JSONObject.quote(best) + ")");
                }
                if (isListeningRequested) {
                    scheduleRestart(180);
                }
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                ArrayList<String> partial = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (partial != null && !partial.isEmpty()) {
                    String text = partial.get(0);
                    if (text != null && !text.trim().isEmpty()) {
                        evalJs("window.__onNativeSpeechPartial && window.__onNativeSpeechPartial(" + JSONObject.quote(text) + ")");
                    }
                }
            }

            @Override
            public void onEvent(int eventType, Bundle params) {
            }
        });
    }

    private void scheduleRestart(long delayMs) {
        if (isRestartScheduled) return;
        isRestartScheduled = true;
        mainHandler.postDelayed(restartListeningRunnable, delayMs);
    }

    private void beginRecognitionSession() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            isListeningRequested = false;
            evalJs("window.__onNativeSpeechError && window.__onNativeSpeechError(-1, "
                    + JSONObject.quote("Speech recognition service unavailable on this device") + ")");
            return;
        }
        try {
            ensureRecognizerInitialized();
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, activeLocale);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, activeLocale);
            intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, activeLocale);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2800L);
            intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2200L);
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            isListeningRequested = false;
            evalJs("window.__onNativeSpeechError && window.__onNativeSpeechError(-2, "
                    + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
        }
    }

    private void stopRecognitionInternal() {
        isListeningRequested = false;
        isRestartScheduled = false;
        mainHandler.removeCallbacks(restartListeningRunnable);
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
            } catch (Exception ignored) {
            }
        }
        evalJs("window.__onNativeSpeechState && window.__onNativeSpeechState('stopped')");
    }

    private String mapSpeechError(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_AUDIO: return "Audio recording error";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "Microphone permission required";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "Network required for online speech engine";
            case SpeechRecognizer.ERROR_SERVER: return "Speech server error";
            default: return "Speech error (" + code + ")";
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                isListeningRequested = true;
                beginRecognitionSession();
            } else {
                isListeningRequested = false;
                evalJs("window.__onNativeSpeechError && window.__onNativeSpeechError(9, "
                        + JSONObject.quote("Microphone permission denied") + ")");
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void triggerVibration(long[] pattern) {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createWaveform(pattern, -1));
            } else {
                v.vibrate(pattern, -1);
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void applySystemBars(boolean isDark, String bgHex, String navHex) {
        Window window = getWindow();
        try {
            window.setStatusBarColor(Color.parseColor(bgHex));
            window.setNavigationBarColor(Color.parseColor(navHex));
        } catch (Exception ignored) {
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isDark ? 0 : mask, mask);
            }
        } else {
            int flags = window.getDecorView().getSystemUiVisibility();
            if (isDark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("window.__onAndroidBack ? window.__onAndroidBack() : false", value -> {
                if (!"true".equals(value)) {
                    runOnUiThread(() -> super.onBackPressed());
                }
            });
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (isListeningRequested) {
            stopRecognitionInternal();
        }
    }

    @Override
    protected void onDestroy() {
        stopRecognitionInternal();
        if (speechRecognizer != null) {
            try {
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private final class TarteelJsBridge {

        @JavascriptInterface
        public boolean isNativeSpeechAvailable() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
        }

        @JavascriptInterface
        public void startListening(String locale) {
            mainHandler.post(() -> {
                activeLocale = (locale != null && !locale.isEmpty()) ? locale : "ar-SA";
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                    return;
                }
                isListeningRequested = true;
                beginRecognitionSession();
            });
        }

        @JavascriptInterface
        public void stopListening() {
            mainHandler.post(MainActivity.this::stopRecognitionInternal);
        }

        @JavascriptInterface
        public void vibrateMistake() {
            // Double subtle pulse — Tarteel mistake alert signature
            triggerVibration(new long[]{0, 45, 55, 65});
        }

        @JavascriptInterface
        public void vibrateSuccess() {
            // Crisp single tick when an ayah is completed
            triggerVibration(new long[]{0, 26});
        }

        @JavascriptInterface
        public void keepScreenOn(boolean enable) {
            mainHandler.post(() -> {
                if (enable) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void setSystemBars(boolean isDark, String bgHex, String navHex) {
            mainHandler.post(() -> applySystemBars(isDark, bgHex, navHex));
        }

        @JavascriptInterface
        public void shareText(String title, String text) {
            mainHandler.post(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, text);
                try {
                    startActivity(Intent.createChooser(send, title));
                } catch (Exception ignored) {
                }
            });
        }
    }
}
