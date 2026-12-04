package com.devium.pricemonitor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * 熄屏/锁屏下的常驻轮询服务。
 * 配置与告警状态直接读写 Capacitor Preferences 使用的 SharedPreferences，
 * 与 Web 层共享同一份数据，避免前后台切换产生重复告警。
 */
public class MonitorForegroundService extends Service {
    private static final String CHANNEL_ID = "price_alert_channel";
    private static final int NOTIFY_ID = 1001;
    private static final String PREFS_NAME = "CapacitorStorage";
    private static final String CFG_KEY = "devium-monitor.config.v1";
    private static final String STATE_KEY = "devium-monitor.alertState.v1";

    private static final String[] IDS = {"Dev", "TB", "WIUM"};
    private static final String[] PAIRS = {
        "0x0c258205fae0b064b7180b81cacc1ec4f31db0fe",
        "0x29fd4568fc61dcd9dda50c85df92a02c100c6bc3",
        "0x34bd3e3a6e885014890930474f75df0270285799"
    };

    private ScheduledExecutorService scheduler;
    private PowerManager.WakeLock wakeLock;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFY_ID, buildPersistentNotification());
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && wakeLock == null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pricemonitor::poll");
            try {
                wakeLock.acquire();
            } catch (Exception ignored) {
                // 部分厂商限制 WakeLock，失败不影响前台服务
            }
        }
        if (scheduler == null) {
            scheduler = Executors.newSingleThreadScheduledExecutor();
            scheduler.scheduleAtFixedRate(this::tick, 0, 1, TimeUnit.SECONDS);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        if (wakeLock != null) {
            try {
                if (wakeLock.isHeld()) wakeLock.release();
            } catch (Exception ignored) {
                // ignore
            }
            wakeLock = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "价格告警", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("买进与卖出阈值提醒");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    private Notification buildPersistentNotification() {
        Intent open = new Intent(this, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getActivity(this, 0, open, flags);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("价格监控运行中")
                .setContentText("每秒刷新 Dev / TB / WIUM，熄屏持续监控")
                .setContentIntent(pending)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    private void tick() {
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            String configRaw = readPref(prefs, CFG_KEY);
            if (configRaw == null) return;
            JSONObject config = new JSONObject(configRaw);
            JSONObject tokens = config.optJSONObject("tokens");
            if (tokens == null) return;

            String stateRaw = readPref(prefs, STATE_KEY);
            JSONObject state = stateRaw != null ? new JSONObject(stateRaw) : new JSONObject();
            long cooldownMs = Math.max(0, config.optLong("cooldownMinutes", 15)) * 60_000L;

            boolean dirty = false;
            for (int i = 0; i < IDS.length; i++) {
                JSONObject tokenConfig = tokens.optJSONObject(IDS[i]);
                if (tokenConfig == null || !tokenConfig.optBoolean("enabled", false)) continue;

                double price = fetchPrice(PAIRS[i]);
                if (Double.isNaN(price)) continue;

                JSONObject tokenState = state.optJSONObject(IDS[i]);
                if (tokenState == null) {
                    tokenState = new JSONObject();
                    state.put(IDS[i], tokenState);
                }
                dirty |= checkSide(IDS[i], tokenConfig.optJSONObject("buy"), tokenState,
                        "Buy", "buy", price, cooldownMs);
                dirty |= checkSide(IDS[i], tokenConfig.optJSONObject("sell"), tokenState,
                        "Sell", "sell", price, cooldownMs);
            }
            if (dirty) prefs.edit().putString(STATE_KEY, state.toString()).apply();
        } catch (Exception ignored) {
            // 单次失败不影响下一秒继续轮询
        }
    }

    /** Web 端 localStorage 键带 CapacitorStorage. 前缀，原生 Preferences 不带，两者都兼容 */
    private String readPref(SharedPreferences prefs, String key) {
        String value = prefs.getString(key, null);
        if (value == null) value = prefs.getString("CapacitorStorage." + key, null);
        return value;
    }

    private boolean checkSide(String id, JSONObject rule, JSONObject state,
                              String sideCap, String sideLower, double price, long cooldownMs)
            throws Exception {
        if (rule == null || !rule.optBoolean("enabled", false)) return false;
        String rawThreshold = rule.optString("threshold", "");
        if (rawThreshold.trim().isEmpty()) return false;
        double threshold;
        try {
            threshold = Double.parseDouble(rawThreshold);
        } catch (NumberFormatException e) {
            return false;
        }

        boolean hit = truncate4(price) >= truncate4(threshold);
        String hitKey = "lastIn" + sideCap + "Range";
        String timeKey = "last" + sideCap + "AlertAt";
        boolean wasHit = state.optBoolean(hitKey, false);
        long lastAt = state.optLong(timeKey, 0L);
        state.put(hitKey, hit);
        if (!hit || wasHit || System.currentTimeMillis() - lastAt < cooldownMs) return false;

        sendAlert(id, sideLower, price);
        state.put(timeKey, System.currentTimeMillis());
        return true;
    }

    /** 与 Web 层相同的截断规则：只保留小数点后 4 位，非四舍五入 */
    private static double truncate4(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return Double.NaN;
        return Math.floor(value * 10000.0 + 1e-6) / 10000.0;
    }

    private void sendAlert(String token, String side, double price) {
        String verb = side.equals("buy") ? "买进" : "卖出";
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(token + " " + verb + "！！！")
                .setContentText("触发价 $" + price)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true);
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify((int) (System.currentTimeMillis() % 100000), builder.build());
        }
    }

    private double fetchPrice(String pair) {
        HttpURLConnection connection = null;
        try {
            URL url = new URL("https://dex.devium.vip/dapp/blockchainSwapPool/info?pairAddress=" + pair);
            connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(6000);
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) return Double.NaN;

            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8));
            StringBuilder body = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) body.append(line);
            reader.close();

            JSONObject json = new JSONObject(body.toString());
            if (json.optInt("code", -1) != 200) return Double.NaN;
            return json.getJSONObject("data").getDouble("price");
        } catch (Exception e) {
            return Double.NaN;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
