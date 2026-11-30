package sa.abunawaf.shell;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * لانشراتي: يسمح لنا نقرأ اسم الأغنية من مشغّل البلوتوث ونتحكم فيه (بعد ما المستخدم يفعّل الإذن).
 * بعض شاشات السيارة ما تعطي اسم الأغنية إلا في إشعار برنامج البلوتوث، فنحفظ آخر عنوان ونص بس
 * لكل برنامج في الذاكرة (ما ينحفظ شي ولا يطلع من الجهاز) • برمجة أبو نواف
 */
public class BtListener extends NotificationListenerService {
    /** pkg -> {title, text, time} */
    static final Map<String, String[]> LAST = new LinkedHashMap<>();

    @Override
    public void onListenerConnected() {
        try { for (StatusBarNotification n : getActiveNotifications()) keep(n); } catch (Exception ignored) {}
    }

    @Override
    public void onNotificationPosted(StatusBarNotification n) { keep(n); }

    @Override
    public void onNotificationRemoved(StatusBarNotification n) {
        synchronized (LAST) { LAST.remove(n.getPackageName()); }
    }

    private void keep(StatusBarNotification n) {
        try {
            if (getPackageName().equals(n.getPackageName())) return;
            Bundle e = n.getNotification().extras;
            if (e == null) return;
            CharSequence t = e.getCharSequence(Notification.EXTRA_TITLE), x = e.getCharSequence(Notification.EXTRA_TEXT);
            if (t == null && x == null) return;
            synchronized (LAST) {
                LAST.remove(n.getPackageName());
                LAST.put(n.getPackageName(), new String[]{t == null ? "" : t.toString(), x == null ? "" : x.toString(), String.valueOf(System.currentTimeMillis())});
                while (LAST.size() > 20) LAST.remove(LAST.keySet().iterator().next());
            }
        } catch (Exception ignored) {}
    }
}
