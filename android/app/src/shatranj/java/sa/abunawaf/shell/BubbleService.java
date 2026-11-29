package sa.abunawaf.shell;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.webkit.WebViewAssetLoader;

/** الفقاعة اللي تطلع فوق تطبيق الشطرنج، وتفتح لوحة المساعد */
public class BubbleService extends Service {
    static volatile boolean running = false;

    private WindowManager wm;
    private FrameLayout bubble;
    private LinearLayout panel;
    private WebView web;
    private WindowManager.LayoutParams bp, pp;
    private boolean panelShown = false;

    @Override public IBinder onBind(Intent i) { return null; }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private int overlayType() {
        return Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        running = true;
        goForeground();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        makeBubble();
        makePanel();
        wm.addView(bubble, bp);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (i != null && "stop".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
        return START_NOT_STICKY;
    }

    private void goForeground() {
        String ch = "bubble";
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(ch, "فقاعة المساعد", NotificationManager.IMPORTANCE_MIN);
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

    @SuppressLint("ClickableViewAccessibility")
    private void makeBubble() {
        bubble = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.parseColor("#1f7a34"));
        bg.setStroke(dp(2), Color.WHITE);
        bubble.setBackground(bg);
        bubble.setElevation(dp(6));
        TextView t = new TextView(this);
        t.setText("♞");
        t.setTextColor(Color.WHITE);
        t.setTextSize(30);
        t.setGravity(Gravity.CENTER);
        bubble.addView(t, new FrameLayout.LayoutParams(-1, -1));

        bp = new WindowManager.LayoutParams(dp(56), dp(56), overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        bp.gravity = Gravity.TOP | Gravity.START;
        bp.x = getSharedPreferences("chess", 0).getInt("bx", dp(8));
        bp.y = getSharedPreferences("chess", 0).getInt("by", dp(160));

        bubble.setOnTouchListener(new Dragger(bp, true, this::showPanel));
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void makePanel() {
        DisplayMetrics m = getResources().getDisplayMetrics();
        int w = Math.min(m.widthPixels - dp(12), dp(360));
        int h = Math.min(m.heightPixels - dp(60), w + dp(150));

        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#16181d"));
        bg.setCornerRadius(dp(14));
        bg.setStroke(dp(1), Color.parseColor("#3a404c"));
        panel.setBackground(bg);
        panel.setClipToOutline(true);
        panel.setElevation(dp(10));

        // الشريط العلوي: للسحب + تصغير + إغلاق
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(dp(10), 0, dp(4), 0);
        head.setBackgroundColor(Color.parseColor("#22262e"));
        TextView title = new TextView(this);
        title.setText("♞ مساعد الشطرنج  ·  برمجة أبو نواف v" + BuildConfig.VERSION_NAME);
        title.setTextColor(Color.parseColor("#c9d1d9"));
        title.setTextSize(12);
        title.setSingleLine(true);
        head.addView(title, new LinearLayout.LayoutParams(0, -1, 1f));
        title.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        head.addView(headBtn("—", v -> hidePanel()), new LinearLayout.LayoutParams(dp(40), -1));
        head.addView(headBtn("✕", v -> stopSelf()), new LinearLayout.LayoutParams(dp(40), -1));
        panel.addView(head, new LinearLayout.LayoutParams(-1, dp(38)));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.setBackgroundColor(Color.parseColor("#16181d"));
        web.loadUrl("https://appassets.androidplatform.net/assets/panel.html");
        panel.addView(web, new LinearLayout.LayoutParams(-1, 0, 1f));

        pp = new WindowManager.LayoutParams(w, h, overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        pp.gravity = Gravity.TOP | Gravity.START;
        pp.x = (m.widthPixels - w) / 2;
        pp.y = getSharedPreferences("chess", 0).getInt("py", dp(70));
        head.setOnTouchListener(new Dragger(pp, false, null));
    }

    private TextView headBtn(String txt, View.OnClickListener l) {
        TextView b = new TextView(this);
        b.setText(txt);
        b.setTextColor(Color.WHITE);
        b.setTextSize(17);
        b.setGravity(Gravity.CENTER);
        b.setOnClickListener(l);
        return b;
    }

    private void showPanel() {
        if (panelShown) return;
        panelShown = true;
        try { wm.removeView(bubble); } catch (Exception ignored) {}
        wm.addView(panel, pp);
        web.evaluateJavascript("window.reloadGame&&reloadGame()", null);
    }

    private void hidePanel() {
        if (!panelShown) return;
        panelShown = false;
        try { wm.removeView(panel); } catch (Exception ignored) {}
        wm.addView(bubble, bp);
    }

    /** سحب النافذة بالإصبع، والضغطة الخفيفة = فتح */
    private class Dragger implements View.OnTouchListener {
        final WindowManager.LayoutParams p; final boolean isBubble; final Runnable onTap;
        int sx, sy; float tx, ty; boolean moved;
        Dragger(WindowManager.LayoutParams p, boolean isBubble, Runnable onTap) { this.p = p; this.isBubble = isBubble; this.onTap = onTap; }

        @Override public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    sx = p.x; sy = p.y; tx = e.getRawX(); ty = e.getRawY(); moved = false; return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - tx, dy = e.getRawY() - ty;
                    if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true;
                    if (moved) {
                        p.x = sx + (int) dx; p.y = Math.max(0, sy + (int) dy);
                        try { wm.updateViewLayout(isBubble ? bubble : panel, p); } catch (Exception ignored) {}
                    }
                    return true;
                case MotionEvent.ACTION_UP:
                    if (!moved) { if (onTap != null) onTap.run(); else v.performClick(); }
                    else getSharedPreferences("chess", 0).edit()
                            .putInt(isBubble ? "bx" : "px", p.x).putInt(isBubble ? "by" : "py", p.y).apply();
                    return true;
            }
            return false;
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        try { if (panelShown) wm.removeView(panel); else wm.removeView(bubble); } catch (Exception ignored) {}
        try { web.destroy(); } catch (Exception ignored) {}
        super.onDestroy();
    }
}
