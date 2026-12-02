package sa.abunawaf.shell;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * جسر فحص سيارتي: يتكلم مع قطعة OBD بلوتوث (ELM327 مثل KONNWEI MAXOBD) والصفحة تستخدمه من window.Obd.
 * الأحداث ترجع للصفحة عن طريق obdEvent({...}).
 */
@SuppressLint("MissingPermission")
public class Extra {
    static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

    public static void attach(final Activity a, final WebView w) {
        w.addJavascriptInterface(new Js(a, w), "Obd");
    }

    static class Js {
        final Activity a;
        final WebView w;
        volatile BluetoothSocket sock;
        volatile InputStream in;
        volatile OutputStream out;
        volatile boolean polling;
        volatile String state = "off";
        final Object io = new Object();
        final Set<String> unsupported = new HashSet<>();
        Thread poller;

        Js(Activity a, WebView w) { this.a = a; this.w = w; }

        void emit(final JSONObject o) {
            final String js = "window.obdEvent&&obdEvent(" + o + ")";
            a.runOnUiThread(new Runnable() { public void run() { try { w.evaluateJavascript(js, null); } catch (Exception ignored) {} } });
        }

        void status(String s, String msg) {
            state = s;
            try { emit(new JSONObject().put("type", "state").put("state", s).put("msg", msg == null ? "" : msg)); } catch (Exception ignored) {}
        }

        boolean hasPerm() {
            if (Build.VERSION.SDK_INT < 31) return true;
            return a.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public String state() { return state; }

        @JavascriptInterface
        public boolean hasPermission() { return hasPerm(); }

        @JavascriptInterface
        public void askPermission() {
            if (Build.VERSION.SDK_INT >= 31)
                a.runOnUiThread(new Runnable() { public void run() { a.requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN}, 7301); } });
        }

        @JavascriptInterface
        public boolean btOn() {
            BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
            return ad != null && ad.isEnabled();
        }

        @JavascriptInterface
        public void openBtSettings() {
            try { a.startActivity(new android.content.Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)); } catch (Exception ignored) {}
        }

        /** القطع المقترنة بالجوال: [{n:الاسم, a:العنوان}] */
        @JavascriptInterface
        public String devices() {
            JSONArray r = new JSONArray();
            try {
                if (!hasPerm()) return r.toString();
                BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                if (ad == null) return r.toString();
                for (BluetoothDevice d : ad.getBondedDevices()) {
                    String n = d.getName() == null ? d.getAddress() : d.getName();
                    r.put(new JSONObject().put("n", n).put("a", d.getAddress()));
                }
            } catch (Exception ignored) {}
            return r.toString();
        }

        @JavascriptInterface
        public void connect(final String addr) {
            disconnect();
            status("connecting", "أتصل بالقطعة…");
            new Thread(new Runnable() { public void run() {
                try {
                    BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                    if (ad == null) throw new Exception("الجوال ما فيه بلوتوث");
                    ad.cancelDiscovery();
                    BluetoothDevice d = ad.getRemoteDevice(addr);
                    BluetoothSocket s;
                    try {
                        s = d.createRfcommSocketToServiceRecord(SPP);
                        s.connect();
                    } catch (Exception e1) {
                        try {
                            s = d.createInsecureRfcommSocketToServiceRecord(SPP);
                            s.connect();
                        } catch (Exception e2) {
                            s = (BluetoothSocket) d.getClass().getMethod("createRfcommSocket", int.class).invoke(d, 1);
                            s.connect();
                        }
                    }
                    sock = s; in = s.getInputStream(); out = s.getOutputStream();
                    status("init", "أجهّز القطعة…");
                    cmd("ATZ", 3000);
                    cmd("ATE0", 1500); cmd("ATL0", 1500); cmd("ATS0", 1500); cmd("ATH0", 1500); cmd("ATSP0", 1500);
                    String r = cmd("0100", 12000);
                    if (r == null || !r.replace(" ", "").contains("4100")) {
                        throw new Exception("القطعة اتصلت بس السيارة ما ردّت. شغّل السيارة (سويتش) وجرّب مرة ثانية");
                    }
                    a.getSharedPreferences("obd", 0).edit().putString("last", addr).apply();
                    status("on", "متصل");
                    readCodes();
                    startPolling();
                } catch (Exception e) {
                    closeQuiet();
                    status("off", e.getMessage() == null ? "ما قدرت أتصل بالقطعة" : e.getMessage());
                }
            }}).start();
        }

        @JavascriptInterface
        public String lastDevice() { return a.getSharedPreferences("obd", 0).getString("last", ""); }

        @JavascriptInterface
        public void disconnect() {
            polling = false;
            closeQuiet();
            if (!"off".equals(state)) status("off", "انفصلت القطعة");
        }

        void closeQuiet() {
            try { if (sock != null) sock.close(); } catch (Exception ignored) {}
            sock = null; in = null; out = null;
        }

        /** يرسل أمر للقطعة ويرجع الرد لين تطلع علامة > */
        String cmd(String c, long timeout) throws Exception {
            synchronized (io) {
                if (out == null || in == null) throw new Exception("القطعة مو متصلة");
                while (in.available() > 0) in.read();
                out.write((c + "\r").getBytes("US-ASCII"));
                out.flush();
                StringBuilder sb = new StringBuilder();
                long end = System.currentTimeMillis() + timeout;
                while (System.currentTimeMillis() < end) {
                    if (in.available() > 0) {
                        int ch = in.read();
                        if (ch < 0) throw new Exception("انقطع الاتصال");
                        if (ch == '>') break;
                        sb.append((char) ch);
                    } else Thread.sleep(10);
                }
                return sb.toString().replace("SEARCHING...", "").trim();
            }
        }

        /** يرجع بايتات الرد بعد 41 PID، أو null إذا ما فيه بيانات */
        int[] pid(String p) throws Exception {
            if (unsupported.contains(p)) return null;
            String r = cmd("01" + p, 2500).replace(" ", "").replace("\r", "\n");
            String want = "41" + p;
            for (String ln : r.split("\n")) {
                ln = ln.trim();
                if (ln.matches("^[0-9A-F]:.*")) ln = ln.substring(2);
                int i = ln.indexOf(want);
                if (i < 0) continue;
                String h = ln.substring(i + 4);
                int[] b = new int[h.length() / 2];
                for (int k = 0; k < b.length; k++) b[k] = Integer.parseInt(h.substring(k * 2, k * 2 + 2), 16);
                return b;
            }
            if (r.contains("NODATA") || r.contains("?")) unsupported.add(p);
            return null;
        }

        void startPolling() {
            polling = true;
            poller = new Thread(new Runnable() { public void run() {
                int fails = 0;
                while (polling) {
                    try {
                        JSONObject o = new JSONObject().put("type", "live");
                        int[] b;
                        if ((b = pid("0C")) != null && b.length >= 2) o.put("rpm", ((b[0] << 8) + b[1]) / 4.0);
                        if ((b = pid("0D")) != null && b.length >= 1) o.put("speed", b[0]);
                        if ((b = pid("05")) != null && b.length >= 1) o.put("temp", b[0] - 40);
                        if ((b = pid("42")) != null && b.length >= 2) o.put("volt", ((b[0] << 8) + b[1]) / 1000.0);
                        else {
                            String v = cmd("ATRV", 1500).replaceAll("[^0-9.]", "");
                            try { if (!v.isEmpty()) o.put("volt", Double.parseDouble(v)); } catch (Exception ignored) {}
                        }
                        if ((b = pid("04")) != null && b.length >= 1) o.put("load", b[0] * 100 / 255.0);
                        if ((b = pid("10")) != null && b.length >= 2) o.put("maf", ((b[0] << 8) + b[1]) / 100.0);
                        if ((b = pid("0F")) != null && b.length >= 1) o.put("iat", b[0] - 40);
                        if ((b = pid("11")) != null && b.length >= 1) o.put("throttle", b[0] * 100 / 255.0);
                        if ((b = pid("2F")) != null && b.length >= 1) o.put("fuel", b[0] * 100 / 255.0);
                        if ((b = pid("14")) != null && b.length >= 1) o.put("o2", b[0] / 200.0);
                        if ((b = pid("31")) != null && b.length >= 2) o.put("distClear", (b[0] << 8) + b[1]);
                        if ((b = pid("1F")) != null && b.length >= 2) o.put("runSec", (b[0] << 8) + b[1]);
                        emit(o);
                        fails = 0;
                        Thread.sleep(300);
                    } catch (Exception e) {
                        if (!polling) break;
                        if (++fails >= 3) { polling = false; closeQuiet(); status("off", "انقطع الاتصال بالقطعة"); break; }
                        try { Thread.sleep(800); } catch (Exception ignored) {}
                    }
                }
            }});
            poller.start();
        }

        /** يقرا الأعطال المسجلة (03) ويرسلها للصفحة */
        @JavascriptInterface
        public void readCodes() {
            new Thread(new Runnable() { public void run() {
                try {
                    String r = cmd("03", 6000).replace(" ", "");
                    JSONArray codes = new JSONArray();
                    StringBuilder all = new StringBuilder();
                    boolean can = false;
                    for (String ln : r.replace("\r", "\n").split("\n")) {
                        ln = ln.trim();
                        if (ln.isEmpty() || ln.matches("^[0-9A-F]{3}$")) continue; // طول الرسالة في CAN
                        if (ln.matches("^[0-9A-F]:.*")) { ln = ln.substring(2); can = true; }
                        int i = ln.indexOf("43");
                        if (i == 0) { ln = ln.substring(2); if (ln.length() % 4 == 2) { can = true; ln = ln.substring(2); } }
                        all.append(ln.replaceAll("[^0-9A-F]", ""));
                    }
                    String h = all.toString();
                    Set<String> seen = new HashSet<>();
                    for (int k = 0; k + 4 <= h.length(); k += 4) {
                        String q = h.substring(k, k + 4);
                        if (q.equals("0000")) continue;
                        int first = Integer.parseInt(q.substring(0, 1), 16);
                        String code = "PCBU".charAt(first >> 2) + Integer.toString(first & 3) + q.substring(1);
                        if (seen.add(code)) codes.put(code);
                    }
                    emit(new JSONObject().put("type", "codes").put("codes", codes).put("can", can));
                } catch (Exception e) {
                    try { emit(new JSONObject().put("type", "error").put("msg", "ما قدرت أقرا الأعطال")); } catch (Exception ignored) {}
                }
            }}).start();
        }

        /** يمسح الأعطال (04) */
        @JavascriptInterface
        public void clearCodes() {
            new Thread(new Runnable() { public void run() {
                try {
                    String r = cmd("04", 6000).replace(" ", "");
                    boolean ok = r.contains("44");
                    emit(new JSONObject().put("type", "cleared").put("ok", ok));
                    if (ok) readCodes();
                } catch (Exception e) {
                    try { emit(new JSONObject().put("type", "cleared").put("ok", false)); } catch (Exception ignored) {}
                }
            }}).start();
        }

        /** رقم الهيكل (0902) */
        @JavascriptInterface
        public void readVin() {
            new Thread(new Runnable() { public void run() {
                try {
                    String r = cmd("0902", 6000).replace(" ", "");
                    StringBuilder hex = new StringBuilder();
                    for (String ln : r.replace("\r", "\n").split("\n")) {
                        ln = ln.trim();
                        if (ln.matches("^[0-9A-F]:.*")) ln = ln.substring(2);
                        if (ln.startsWith("4902")) ln = ln.substring(6);
                        hex.append(ln.replaceAll("[^0-9A-F]", ""));
                    }
                    StringBuilder v = new StringBuilder();
                    String hs = hex.toString();
                    for (int k = 0; k + 2 <= hs.length(); k += 2) {
                        int c = Integer.parseInt(hs.substring(k, k + 2), 16);
                        if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z')) v.append((char) c);
                    }
                    String vin = v.length() > 17 ? v.substring(v.length() - 17) : v.toString();
                    if (vin.length() == 17) emit(new JSONObject().put("type", "vin").put("vin", vin));
                } catch (Exception ignored) {}
            }}).start();
        }
    }
}
