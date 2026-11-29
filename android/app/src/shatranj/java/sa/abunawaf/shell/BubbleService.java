package sa.abunawaf.shell;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/** خدمة بسيطة تبقي الفقاعة شغّالة وأنت في تطبيق ثاني */
public class BubbleService extends Service {
    static volatile boolean running = false;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        running = true;
        try { goForeground(); } catch (Throwable e) { Bubble.lastError = "الخدمة: " + e; }
        if (!Bubble.show(getApplicationContext(), this::stopSelf)) stopSelf();
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (i != null && "stop".equals(i.getAction())) { Bubble.hide(); stopSelf(); }
        return START_NOT_STICKY;
    }

    private void goForeground() {
        String ch = "bubble";
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(ch, "فقاعة المساعد", NotificationManager.IMPORTANCE_LOW);
            c.setShowBadge(false);
            nm.createNotificationChannel(c);
        }
        int fl = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, BubbleService.class).setAction("stop"), fl);
        PendingIntent open = PendingIntent.getActivity(this, 2, new Intent(this, MainActivity.class), fl);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, ch) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_menu_view)
                .setContentTitle("مساعد الشطرنج شغّال ♞")
                .setContentText("اضغط الفقاعة عشان تشوف أفضل نقلة")
                .setContentIntent(open)
                .setOngoing(true)
                .addAction(0, "إيقاف", stop);
        Notification n = b.build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(7, n);
    }

    @Override
    public void onDestroy() {
        running = false;
        Bubble.hide();
        super.onDestroy();
    }
}
