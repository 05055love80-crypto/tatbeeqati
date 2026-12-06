package sa.abunawaf.shell;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

/** برّي: نطلب الموقع الدقيق من أول فتحة عشان البوصلة ومكان السيارة يطلعون صح • برمجة أبو نواف */
public class Extra {
    public static void attach(Activity a, WebView w) {
        if (Build.VERSION.SDK_INT >= 23 && ContextCompat.checkSelfPermission(a, "android.permission.ACCESS_FINE_LOCATION") != PackageManager.PERMISSION_GRANTED)
            ActivityCompat.requestPermissions(a, new String[]{"android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION"}, 78);
    }
}
