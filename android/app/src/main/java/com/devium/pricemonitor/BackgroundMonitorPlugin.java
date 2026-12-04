package com.devium.pricemonitor;

import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 供 Web 层在 App 进入后台时启停原生前台轮询服务 */
@CapacitorPlugin(name = "BackgroundMonitor")
public class BackgroundMonitorPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        boolean running = call.getBoolean("running", true);
        if (!running) {
            call.resolve(new JSObject().put("started", false));
            return;
        }
        try {
            Intent intent = new Intent(getContext(), MonitorForegroundService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(intent);
            } else {
                getContext().startService(intent);
            }
            call.resolve(new JSObject().put("started", true));
        } catch (Exception e) {
            call.resolve(new JSObject().put("started", false));
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            getContext().stopService(new Intent(getContext(), MonitorForegroundService.class));
        } catch (Exception ignored) {
            // ignore
        }
        call.resolve();
    }
}
