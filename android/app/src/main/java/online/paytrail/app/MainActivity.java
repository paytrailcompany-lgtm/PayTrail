package online.paytrail.app;

import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        Bridge currentBridge = getBridge();
        if (currentBridge == null) {
            return;
        }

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
        // Flush cookies immediately so WebView state persists when switching to the
        // system browser during Google OAuth sign-in.
        try {
            CookieManager.getInstance().flush();
        } catch (Throwable ignored) {
            // Safe no-op if WebView cookie store is not initialized yet
        }
    }
}
