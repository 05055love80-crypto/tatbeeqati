package sa.abunawaf.shell;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** تقويمي: التنبيهات والويدجت والتاريخ على قفل الشاشة • برمجة أبو نواف */
public class Tq {
    static final String ACT_ALARM = "sa.abunawaf.tq.ALARM";
    static final String ACT_DAY = "sa.abunawaf.tq.DAY";
    static final String CH = "tq", CH_LOCK = "tq_lock";
    static final int LOCK_ID = 1;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("tq", Context.MODE_PRIVATE); }

    static int piFlags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (m == null) return;
        NotificationChannel a = new NotificationChannel(CH, "تنبيهات تقويمي", NotificationManager.IMPORTANCE_DEFAULT);
        a.setDescription("المناسبات ومواعيد الصرف والمواسم ومواعيدك");
        m.createNotificationChannel(a);
        NotificationChannel b = new NotificationChannel(CH_LOCK, "تاريخ اليوم", NotificationManager.IMPORTANCE_LOW);
        b.setDescription("تاريخ اليوم الهجري والميلادي على قفل الشاشة");
        b.setShowBadge(false);
        b.setSound(null, null);
        m.createNotificationChannel(b);
    }

    static PendingIntent openApp(Context c, int req) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, req, i, piFlags());
    }

    static void notify(Context c, int id, String title, String body) {
        channels(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH)
                .setSmallIcon(R.drawable.tq_small)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setContentIntent(openApp(c, 10))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try { NotificationManagerCompat.from(c).notify(id, b.build()); } catch (SecurityException ignored) {}
    }

    /* ===== التنبيهات المجدولة ===== */
    static void fireDue(Context c) {
        SharedPreferences p = sp(c);
        long last = p.getLong("lastFired", 0), now = System.currentTimeMillis(), maxT = last;
        try {
            JSONArray a = new JSONArray(p.getString("alarms", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long t = o.getLong("t");
                if (t > last && t <= now + 60000) {
                    // ما نرسل تنبيه قديم مرّ عليه أكثر من 6 ساعات (مثلًا الجوال كان طافي)
                    if (now - t < 6 * 3600000L) notify(c, (int) (t / 60000 % 100000) + i, o.optString("ti"), o.optString("b"));
                    if (t > maxT) maxT = t;
                }
            }
        } catch (Exception ignored) {}
        if (maxT > last) p.edit().putLong("lastFired", maxT).apply();
    }

    static void scheduleNext(Context c) {
        SharedPreferences p = sp(c);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        try {
            JSONArray a = new JSONArray(p.getString("alarms", "[]"));
            for (int i = 0; i < a.length(); i++) {
                long t = a.getJSONObject(i).getLong("t");
                if (t > now && t < next) next = t;
            }
        } catch (Exception ignored) {}
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, TqReceiver.class).setAction(ACT_ALARM);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, i, piFlags());
        am.cancel(pi);
        if (next == Long.MAX_VALUE) return;
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        else am.set(AlarmManager.RTC_WAKEUP, next, pi);
    }

    /* ===== كل يوم بعد نص الليل: الويدجت والقفل ===== */
    static void scheduleDay(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar k = Calendar.getInstance();
        k.add(Calendar.DAY_OF_MONTH, 1);
        k.set(Calendar.HOUR_OF_DAY, 0);
        k.set(Calendar.MINUTE, 0);
        k.set(Calendar.SECOND, 20);
        Intent i = new Intent(c, TqReceiver.class).setAction(ACT_DAY);
        PendingIntent pi = PendingIntent.getBroadcast(c, 2, i, piFlags());
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), pi);
        else am.set(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), pi);
    }

    static String todayKey() {
        Calendar k = Calendar.getInstance();
        return String.format(Locale.US, "%04d/%02d/%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    static JSONObject today(Context c) {
        try {
            JSONObject d = new JSONObject(sp(c).getString("days", "{}"));
            Object o = d.opt(todayKey());
            if (o instanceof JSONObject) return (JSONObject) o;
            if (o instanceof JSONArray) {
                JSONArray a = (JSONArray) o;
                return new JSONObject().put("w", a.getString(0)).put("h", a.getString(1)).put("g", a.getString(2));
            }
        } catch (Exception ignored) {}
        return null;
    }

    static String dg(Context c, String s) {
        if (s == null || !sp(c).getBoolean("ar", false)) return s == null ? "" : s;
        String ad = "٠١٢٣٤٥٦٧٨٩";
        StringBuilder b = new StringBuilder();
        for (char ch : s.toCharArray()) b.append(ch >= '0' && ch <= '9' ? ad.charAt(ch - '0') : ch);
        return b.toString();
    }

    static String num(JSONArray a) {
        int n = a.optInt(0, -1);
        return n < 0 ? "—" : n == 0 ? "اليوم" : String.valueOf(n);
    }

    static int[] ids(Context c, Class<?> k) {
        try { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, k)); } catch (Exception e) { return new int[0]; }
    }

    static final Object[][] COUNTS = {
            {TqWSal.class, "sal", R.drawable.tq_bg_sal},
            {TqWSea.class, "sea", R.drawable.tq_bg_sea},
            {TqWOcc.class, "occ", R.drawable.tq_bg_occ},
            {TqWRem.class, "rem", R.drawable.tq_bg_rem},
    };

    static void updateWidgets(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        JSONObject d = today(c);
        String w = d == null ? "تقويمي" : dg(c, d.optString("w")), h = d == null ? "افتح التطبيق مرة" : dg(c, d.optString("h")), g = d == null ? "عشان يتحدّث التاريخ" : dg(c, d.optString("g"));
        int[] a = ids(c, TqWidget.class);
        if (a != null && a.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tq_widget);
            v.setTextViewText(R.id.tqWd, w);
            v.setTextViewText(R.id.tqH, h);
            v.setTextViewText(R.id.tqG, g);
            v.setOnClickPendingIntent(R.id.tqRoot, openApp(c, 11));
            m.updateAppWidget(a, v);
        }
        for (Object[] k : COUNTS) {
            int[] x = ids(c, (Class<?>) k[0]);
            if (x == null || x.length == 0) continue;
            JSONArray q = d == null ? null : d.optJSONArray((String) k[1]);
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tq_count);
            v.setInt(R.id.tcRoot, "setBackgroundResource", (Integer) k[2]);
            if (q == null) {
                v.setTextViewText(R.id.tcT, "تقويمي");
                v.setTextViewText(R.id.tcN, "—");
                v.setTextViewText(R.id.tcU, "");
                v.setTextViewText(R.id.tcS, "افتح التطبيق مرة");
            } else {
                v.setTextViewText(R.id.tcT, dg(c, q.optString(1)));
                v.setTextViewText(R.id.tcN, dg(c, num(q)));
                v.setTextViewText(R.id.tcU, q.optInt(0, -1) > 0 ? "يوم" : "");
                v.setTextViewText(R.id.tcS, dg(c, q.optString(2)));
                String s2 = q.optString(3, "");
                v.setTextViewText(R.id.tcS2, dg(c, s2));
                v.setViewVisibility(R.id.tcS2, s2.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
            }
            v.setOnClickPendingIntent(R.id.tcRoot, openApp(c, 13));
            m.updateAppWidget(x, v);
        }
        int[] al = ids(c, TqWAll.class);
        if (al != null && al.length > 0) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tq_all);
            v.setTextViewText(R.id.taW, w);
            v.setTextViewText(R.id.taH, h);
            v.setTextViewText(R.id.taG, g);
            String[] keys = {"sal", "sea", "occ"};
            int[] tv = {R.id.taS, R.id.taE, R.id.taO};
            for (int i = 0; i < 3; i++) {
                JSONArray q = d == null ? null : d.optJSONArray(keys[i]);
                String t = q == null ? "" : q.optString(1) + " · " + (q.optInt(0, -1) == 0 ? "اليوم" : q.optInt(0) + " يوم");
                v.setTextViewText(tv[i], dg(c, t));
            }
            v.setOnClickPendingIntent(R.id.taRoot, openApp(c, 14));
            m.updateAppWidget(al, v);
        }
    }

    static void updateLock(Context c) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!sp(c).getBoolean("lock", false)) { nm.cancel(LOCK_ID); return; }
        channels(c);
        JSONObject d = today(c);
        if (d == null) return;
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_LOCK)
                .setSmallIcon(R.drawable.tq_small)
                .setContentTitle(dg(c, d.optString("w") + " · " + d.optString("h")))
                .setContentText(dg(c, d.optString("g")))
                .setContentIntent(openApp(c, 12))
                .setOngoing(true)
                .setShowWhen(false)
                .setOnlyAlertOnce(true)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_LOW);
        try { nm.notify(LOCK_ID, b.build()); } catch (SecurityException ignored) {}
    }

    static void refresh(Context c) {
        fireDue(c);
        scheduleNext(c);
        scheduleDay(c);
        updateWidgets(c);
        updateLock(c);
    }
}
