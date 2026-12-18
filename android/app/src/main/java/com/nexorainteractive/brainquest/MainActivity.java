package com.nexorainteractive.brainquest;

import android.annotation.SuppressLint;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        webView.setWebViewClient(new WebViewClient());
        setContentView(webView);
        webView.loadUrl("file:///android_asset/public/index.html");
    }

    private void triggerAutoSaveCheckpoint() {
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                "if(window.NexoraApp && window.NexoraApp.onAppBackgrounded){window.NexoraApp.onAppBackgrounded();}",
                null
            ));
        }
    }

    @Override
    protected void onPause() {
        triggerAutoSaveCheckpoint();
        super.onPause();
    }

    @Override
    protected void onStop() {
        triggerAutoSaveCheckpoint();
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                "if(window.NexoraApp && window.NexoraApp.onAppResumed){window.NexoraApp.onAppResumed();}",
                null
            ));
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            triggerAutoSaveCheckpoint();
            super.onBackPressed();
        }
    }
}
