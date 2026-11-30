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

    /** [اسم اليوم، الهجري، الميلادي] */
    static String[] today(Context c) {
        try {
            JSONObject d = new JSONObject(sp(c).getString("days", "{}"));
            JSONArray a = d.optJSONArray(todayKey());
            if (a != null) return new String[]{a.getString(0), a.getString(1), a.getString(2)};
        } catch (Exception ignored) {}
        return new String[]{"تقويمي", "افتح التطبيق مرة", "عشان يتحدّث التاريخ"};
    }

    static void digits(Context c, String[] s) {
        if (!sp(c).getBoolean("ar", false)) return;
        String ad = "٠١٢٣٤٥٦٧٨٩";
        for (int i = 0; i < s.length; i++) {
            StringBuilder b = new StringBuilder();
            for (char ch : s[i].toCharArray()) b.append(ch >= '0' && ch <= '9' ? ad.charAt(ch - '0') : ch);
            s[i] = b.toString();
        }
    }

    static void updateWidgets(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, TqWidget.class));
        if (ids == null || ids.length == 0) return;
        String[] t = today(c);
        digits(c, t);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tq_widget);
        v.setTextViewText(R.id.tqWd, t[0]);
        v.setTextViewText(R.id.tqH, t[1]);
        v.setTextViewText(R.id.tqG, t[2]);
        v.setOnClickPendingIntent(R.id.tqRoot, openApp(c, 11));
        m.updateAppWidget(ids, v);
    }

    static void updateLock(Context c) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!sp(c).getBoolean("lock", false)) { nm.cancel(LOCK_ID); return; }
        channels(c);
        String[] t = today(c);
        digits(c, t);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_LOCK)
                .setSmallIcon(R.drawable.tq_small)
                .setContentTitle(t[0] + " · " + t[1])
                .setContentText(t[2])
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
