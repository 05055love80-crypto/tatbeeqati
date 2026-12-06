package sa.abunawaf.shell;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;

/** جسر برّي (window.BR): تسجيل وتشغيل الصوت لغرفة الرحلة، وتنبيهات المطر والاستغاثة بالخلفية • برمجة أبو نواف */
public class Extra {
    public static void attach(Activity a, WebView w) {
        w.addJavascriptInterface(new Js(a), "BR");
        if (Build.VERSION.SDK_INT >= 23 && ContextCompat.checkSelfPermission(a, "android.permission.ACCESS_FINE_LOCATION") != PackageManager.PERMISSION_GRANTED)
            ActivityCompat.requestPermissions(a, new String[]{"android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION"}, 78);
        Br.schedule(a.getApplicationContext());
    }

    static class Js {
        final Activity a;
        MediaRecorder rec; File recFile; MediaPlayer player;
        Js(Activity a) { this.a = a; }

        boolean has(String p) { return Build.VERSION.SDK_INT < 23 || ContextCompat.checkSelfPermission(a, p) == PackageManager.PERMISSION_GRANTED; }

        @JavascriptInterface
        public boolean hasMic() { return has("android.permission.RECORD_AUDIO"); }

        @JavascriptInterface
        public void askMic() { a.runOnUiThread(() -> ActivityCompat.requestPermissions(a, new String[]{"android.permission.RECORD_AUDIO"}, 79)); }

        @JavascriptInterface
        public synchronized boolean startRec() {
            if (!hasMic()) { askMic(); return false; }
            try {
                stopQuiet();
                recFile = new File(a.getCacheDir(), "br_rec.m4a");
                rec = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(a) : new MediaRecorder();
                rec.setAudioSource(MediaRecorder.AudioSource.MIC);
                rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                rec.setAudioChannels(1);
                rec.setAudioSamplingRate(16000);
                rec.setAudioEncodingBitRate(24000);
                rec.setMaxDuration(30000);
                rec.setOutputFile(recFile.getAbsolutePath());
                rec.prepare(); rec.start();
                return true;
            } catch (Exception e) { stopQuiet(); return false; }
        }

        void stopQuiet() { try { if (rec != null) { rec.stop(); } } catch (Exception ignored) {} try { if (rec != null) rec.release(); } catch (Exception ignored) {} rec = null; }

        @JavascriptInterface
        public synchronized String stopRec() {
            if (rec == null) return "";
            stopQuiet();
            try {
                byte[] b = new byte[(int) recFile.length()];
                FileInputStream in = new FileInputStream(recFile); int off = 0, r;
                while (off < b.length && (r = in.read(b, off, b.length - off)) > 0) off += r;
                in.close();
                return b.length < 300 ? "" : Base64.encodeToString(b, Base64.NO_WRAP);
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void play(String b64) {
            a.runOnUiThread(() -> {
                try {
                    if (player != null) { player.release(); player = null; }
                    File f = new File(a.getCacheDir(), "br_play.m4a");
                    FileOutputStream o = new FileOutputStream(f); o.write(Base64.decode(b64, Base64.DEFAULT)); o.close();
                    player = new MediaPlayer(); player.setDataSource(f.getAbsolutePath()); player.prepare(); player.start();
                } catch (Exception ignored) {}
            });
        }

        // تنبيه المطر والسيول عند مكان محدد
        @JavascriptInterface
        public void setAlert(boolean on, double lat, double lon) {
            Br.sp(a).edit().putBoolean("alert", on).putFloat("lat", (float) lat).putFloat("lon", (float) lon).apply();
            if (on && Build.VERSION.SDK_INT >= 33 && !has("android.permission.POST_NOTIFICATIONS"))
                a.runOnUiThread(() -> ActivityCompat.requestPermissions(a, new String[]{"android.permission.POST_NOTIFICATIONS"}, 77));
            if (on) Br.checkSoon(a.getApplicationContext());
        }

        @JavascriptInterface
        public boolean alertOn() { return Br.sp(a).getBoolean("alert", false); }

        // غرفة الرحلة: عشان توصلك الاستغاثة حتى والتطبيق مقفل
        @JavascriptInterface
        public void setRoom(String code, String dev, long lastId) {
            Br.sp(a).edit().putString("room", code == null ? "" : code).putString("dev", dev == null ? "" : dev).putLong("sosId", lastId).apply();
            if (code != null && !code.isEmpty() && Build.VERSION.SDK_INT >= 33 && !has("android.permission.POST_NOTIFICATIONS"))
                a.runOnUiThread(() -> ActivityCompat.requestPermissions(a, new String[]{"android.permission.POST_NOTIFICATIONS"}, 77));
        }

        @JavascriptInterface
        public void notify(String title, String text) { Br.notify(a.getApplicationContext(), 700, title, text); }
    }
}
