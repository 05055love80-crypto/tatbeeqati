package sa.abunawaf.shell;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

/** جسر مساعد الشطرنج: الصفحة تشغّل الفقاعة من هنا (window.Chess) */
public class Extra {
    public static void attach(Activity a, WebView w) {
        w.addJavascriptInterface(new Js(a), "Chess");
    }

    static boolean canDraw(Activity a) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(a);
    }

    static class Js {
        final Activity a;
        Js(Activity a) { this.a = a; }

        @JavascriptInterface
        public boolean hasPermission() { return canDraw(a); }

        @JavascriptInterface
        public void startBubble() {
            a.runOnUiThread(() -> {
                if (!canDraw(a)) {
                    Toast.makeText(a, "اسمح لـ«مساعد الشطرنج» بالظهور فوق التطبيقات، وارجع للتطبيق", Toast.LENGTH_LONG).show();
                    a.getSharedPreferences("chess", 0).edit().putBoolean("pending", true).apply();
                    try {
                        a.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + a.getPackageName())));
                    } catch (Exception e) {
                        try { a.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)); } catch (Exception ignored) {}
                    }
                    return;
                }
                start(a);
            });
        }

        /** لما يرجع من صفحة السماح: نشغّل الفقاعة لحالها */
        @JavascriptInterface
        public void resumePending() {
            a.runOnUiThread(() -> {
                if (a.getSharedPreferences("chess", 0).getBoolean("pending", false) && canDraw(a)) start(a);
            });
        }

        @JavascriptInterface
        public void stopBubble() {
            a.runOnUiThread(() -> a.stopService(new Intent(a, BubbleService.class)));
        }

        @JavascriptInterface
        public boolean running() { return BubbleService.running; }
    }

    static void start(Activity a) {
        a.getSharedPreferences("chess", 0).edit().putBoolean("pending", false).apply();
        Intent i = new Intent(a, BubbleService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) a.startForegroundService(i); else a.startService(i);
            Toast.makeText(a, "الفقاعة ♞ شغّالة، افتح تطبيق الشطرنج", Toast.LENGTH_LONG).show();
            a.moveTaskToBack(true);
        } catch (Exception e) {
            Toast.makeText(a, "ما قدرت أشغّل الفقاعة: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }
}
