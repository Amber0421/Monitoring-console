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

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * 熄屏/锁屏下的常驻轮询服务。
 * 与 Web 层共享 CapacitorStorage SharedPreferences：配置、告警状态、小时采样桶、分析报告。
 */
public class MonitorForegroundService extends Service {
    private static final String CHANNEL_ID = "price_alert_channel";
    private static final int NOTIFY_ID = 1001;
    private static final String PREFS_NAME = "CapacitorStorage";
    private static final String CFG_KEY = "devium-monitor.config.v1";
    private static final String STATE_KEY = "devium-monitor.alertState.v1";
    private static final String TICKS_KEY = "devium-monitor.hourTicks.v1";
    private static final String ANALYSIS_KEY = "devium-monitor.hourlyAnalysis.v1";
    private static final long HOUR_MS = 3_600_000L;
    private static final int BUCKET_COUNT = 10;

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
            long now = System.currentTimeMillis();
            long cooldownMs = Math.max(0, config.optLong("cooldownMinutes", 15)) * 60_000L;
            boolean cooldownEnabled = config.optBoolean("cooldownEnabled", true);

            boolean dirty = false;
            for (int i = 0; i < IDS.length; i++) {
                JSONObject tokenConfig = tokens.optJSONObject(IDS[i]);
                double price = fetchPrice(PAIRS[i]);
                if (Double.isNaN(price)) continue;

                // 即使币种监控关闭也继续采集，保证小时分析数据完整
                ingestHourPrice(prefs, IDS[i], price, now);
                if (tokenConfig == null || !tokenConfig.optBoolean("enabled", false)) continue;

                JSONObject tokenState = state.optJSONObject(IDS[i]);
                if (tokenState == null) {
                    tokenState = new JSONObject();
                    state.put(IDS[i], tokenState);
                }
                dirty |= checkSide(IDS[i], tokenConfig.optJSONObject("buy"), tokenState,
                        "Buy", "buy", price, now, cooldownMs, cooldownEnabled);
                dirty |= checkSide(IDS[i], tokenConfig.optJSONObject("sell"), tokenState,
                        "Sell", "sell", price, now, cooldownMs, cooldownEnabled);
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

    private boolean checkSide(String id, JSONObject rule, JSONObject state, String sideCap,
                              String sideLower, double price, long now, long cooldownMs,
                              boolean cooldownEnabled) throws Exception {
        if (rule == null || !rule.optBoolean("enabled", false)) return false;
        String rawThreshold = rule.optString("threshold", "");
        if (rawThreshold.trim().isEmpty()) return false;
        double threshold;
        try {
            threshold = Double.parseDouble(rawThreshold);
        } catch (NumberFormatException e) {
            return false;
        }

        boolean hit = hitAlert(price, rawThreshold, sideLower);
        String hitKey = "lastIn" + sideCap + "Range";
        String timeKey = "last" + sideCap + "AlertAt";
        boolean wasHit = state.optBoolean(hitKey, false);
        long lastAt = state.optLong(timeKey, 0L);
        state.put(hitKey, hit);
        if (!hit || wasHit || (cooldownEnabled && now - lastAt < cooldownMs)) return false;

        sendAlert(id, sideLower, truncateTo(price, decimalPlaces(rawThreshold)));
        state.put(timeKey, now);
        return true;
    }

    /** 按设置价的小数位数截断实时价；买入 <=，卖出 >= */
    private static boolean hitAlert(double price, String threshold, String side) {
        int digits = decimalPlaces(threshold);
        double current = truncateTo(price, digits);
        double expected = truncateTo(Double.parseDouble(threshold), digits);
        return side.equals("buy") ? current <= expected : current >= expected;
    }

    private static int decimalPlaces(String input) {
        String value = input.trim();
        int dot = value.indexOf('.');
        return dot < 0 ? 0 : value.length() - dot - 1;
    }

    /** 按指定小数位截断（舍弃，不四舍五入），带浮点误差容差 */
    private static double truncateTo(double value, int digits) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return Double.NaN;
        if (digits <= 0) return Math.floor(value);
        double factor = Math.pow(10, Math.min(12, digits));
        double scaled = value * factor;
        double epsilon = Math.max(1e-9, Math.abs(scaled) * 1e-9);
        return Math.floor(scaled + epsilon) / factor;
    }

    /** 把每秒采样价写入当前小时桶；跨小时时结算上一小时并保存报告 */
    private void ingestHourPrice(SharedPreferences prefs, String token, double price, long now) {
        try {
            long hour = (now / HOUR_MS) * HOUR_MS;
            String ticksRaw = readPref(prefs, TICKS_KEY);
            JSONObject ticks = ticksRaw != null ? new JSONObject(ticksRaw) : new JSONObject();
            JSONObject bucket = ticks.optJSONObject(token);

            if (bucket == null || bucket.optLong("hourStart", 0L) != hour) {
                if (bucket != null) {
                    JSONObject report = analyzeHour(token, bucket);
                    if (report != null) saveReport(prefs, report);
                }
                JSONObject fresh = new JSONObject();
                fresh.put("hourStart", hour);
                fresh.put("prices", new JSONArray().put(price));
                ticks.put(token, fresh);
            } else {
                JSONArray prices = bucket.optJSONArray("prices");
                if (prices == null) prices = new JSONArray();
                prices.put(price);
                if (prices.length() > 4000) {
                    JSONArray trimmed = new JSONArray();
                    for (int i = prices.length() - 4000; i < prices.length(); i++) {
                        trimmed.put(prices.optDouble(i));
                    }
                    prices = trimmed;
                }
                bucket.put("prices", prices);
                ticks.put(token, bucket);
            }
            prefs.edit().putString(TICKS_KEY, ticks.toString()).apply();
        } catch (Exception ignored) {
            // 分析失败不影响告警轮询
        }
    }

    /** 基于一小时采样价生成 OHLC / 支撑压力 / 参考区间 / 技术文本 */
    private JSONObject analyzeHour(String token, JSONObject bucket) {
        try {
            JSONArray arr = bucket.optJSONArray("prices");
            if (arr == null || arr.length() < 2) return null;
            double[] values = new double[arr.length()];
            int count = 0;
            for (int i = 0; i < arr.length(); i++) {
                double value = arr.optDouble(i, Double.NaN);
                if (!Double.isNaN(value) && value > 0) values[count++] = value;
            }
            if (count < 2) return null;

            double open = values[0];
            double close = values[count - 1];
            double high = open;
            double low = open;
            for (int i = 0; i < count; i++) {
                if (values[i] > high) high = values[i];
                if (values[i] < low) low = values[i];
            }
            double change = open > 0 ? (close - open) / open * 100.0 : 0.0;
            double span = high - low;
            int[] buckets = new int[BUCKET_COUNT];
            if (span > 0) {
                for (int i = 0; i < count; i++) {
                    int index = (int) Math.floor(((values[i] - low) / span) * BUCKET_COUNT);
                    buckets[Math.min(BUCKET_COUNT - 1, index)] += 1;
                }
            } else {
                buckets[BUCKET_COUNT / 2] = count;
            }

            int closeIndex = span > 0 ? (int) Math.floor(((close - low) / span) * BUCKET_COUNT) : BUCKET_COUNT / 2;
            int above = busiest(buckets, Math.min(BUCKET_COUNT - 1, closeIndex), BUCKET_COUNT - 1);
            int below = busiest(buckets, 0, closeIndex - 1);
            double[] resistance = bucketRange(low, span, above);
            double[] support = bucketRange(low, span, below);
            double[] buyRange = support[1] > support[0] ? support : new double[]{low, close};
            double[] sellRange = resistance[1] > resistance[0] ? resistance : new double[]{close, high};
            String direction = change >= 0 ? "上涨" : "下跌";
            String advice = "本小时" + direction + String.format(Locale.US, "%.2f", Math.abs(change))
                    + "%，共采集 " + count + " 个价格点，波动区间 $" + fmtPrice(low) + " ~ $" + fmtPrice(high)
                    + "。支撑参考 $" + fmtPrice(buyRange[0]) + " ~ $" + fmtPrice(buyRange[1])
                    + "，压力参考 $" + fmtPrice(sellRange[0]) + " ~ $" + fmtPrice(sellRange[1])
                    + "；技术上回踩支撑可关注买入机会，接近压力需注意卖出风险。（非投资建议，仅技术展示）";

            JSONObject report = new JSONObject();
            report.put("id", token + "-" + bucket.optLong("hourStart", 0L));
            report.put("token", token);
            report.put("hourStart", bucket.optLong("hourStart", 0L));
            report.put("open", open);
            report.put("close", close);
            report.put("high", high);
            report.put("low", low);
            report.put("changeRatio", change);
            report.put("resistance", new JSONArray().put(resistance[0]).put(resistance[1]));
            report.put("support", new JSONArray().put(support[0]).put(support[1]));
            report.put("buyRange", new JSONArray().put(buyRange[0]).put(buyRange[1]));
            report.put("sellRange", new JSONArray().put(sellRange[0]).put(sellRange[1]));
            report.put("advice", advice);
            report.put("sampleCount", count);
            report.put("createdAt", System.currentTimeMillis());
            return report;
        } catch (Exception e) {
            return null;
        }
    }

    private static int busiest(int[] counts, int from, int to) {
        int best = -1;
        int bestCount = 0;
        for (int i = Math.max(0, from); i <= Math.min(BUCKET_COUNT - 1, to); i++) {
            if (counts[i] > bestCount) {
                bestCount = counts[i];
                best = i;
            }
        }
        return best;
    }

    private static double[] bucketRange(double low, double span, int index) {
        if (span <= 0 || index < 0) return new double[]{low, low + span};
        double step = span / BUCKET_COUNT;
        return new double[]{low + index * step, low + (index + 1) * step};
    }

    private static String fmtPrice(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return "--";
        String text = String.format(Locale.US, "%.8f", value);
        while (text.endsWith("0")) text = text.substring(0, text.length() - 1);
        if (text.endsWith(".")) text = text.substring(0, text.length() - 1);
        return text;
    }

    private void saveReport(SharedPreferences prefs, JSONObject report) {
        String raw = readPref(prefs, ANALYSIS_KEY);
        JSONArray list = new JSONArray();
        if (raw != null) {
            try {
                list = new JSONArray(raw);
            } catch (Exception e) {
                list = new JSONArray();
            }
        }
        String id = report.optString("id", "");
        JSONArray filtered = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item != null && !id.equals(item.optString("id", ""))) filtered.put(item);
        }
        filtered.put(report);
        JSONArray trimmed = new JSONArray();
        int start = Math.max(0, filtered.length() - 504);
        for (int i = start; i < filtered.length(); i++) trimmed.put(filtered.opt(i));
        prefs.edit().putString(ANALYSIS_KEY, trimmed.toString()).apply();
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
