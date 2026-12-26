package online.paytrail.app;

import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        Bridge currentBridge = getBridge();
        if (currentBridge == null) {
            return;
        }

        // Let Next.js render real HTTP 4xx/5xx pages (like 404) instead of replacing them
        // with the offline fallback page, while keeping offline/network errors on index.html.
        currentBridge.setWebViewClient(new BridgeWebViewClient(currentBridge) {
            @Override
            public void onReceivedHttpError(
                WebView view,
                WebResourceRequest request,
                WebResourceResponse errorResponse
            ) {
                if (currentBridge.getWebViewListeners() != null) {
                    for (WebViewListener listener : currentBridge.getWebViewListeners()) {
                        listener.onReceivedHttpError(view);
                    }
                }
            }
        });

        WebView webView = currentBridge.getWebView();
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setSupportMultipleWindows(false);
            CookieManager.getInstance().setAcceptCookie(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        // Flush cookies immediately so Supabase PKCE code_verifier survives backgrounding
        // during external-browser Google OAuth sign-in.
        try {
            CookieManager.getInstance().flush();
        } catch (Throwable ignored) {
            // Safe no-op if WebView cookie store is not initialized yet
        }
    }
}
