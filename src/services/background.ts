import { Capacitor, registerPlugin } from '@capacitor/core';

interface BackgroundMonitorPlugin {
  start(options: { running: boolean }): Promise<{ started: boolean }>;
  stop(): Promise<void>;
}

const plugin = registerPlugin<BackgroundMonitorPlugin>('BackgroundMonitor');

export function isAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/** App 退到后台时启动原生前台服务，返回是否真正启动 */
export async function startBackgroundMonitor(running: boolean): Promise<boolean> {
  if (!isAndroid()) return false;
  try {
    const result = await plugin.start({ running });
    return Boolean(result?.started);
  } catch {
    return false;
  }
}

/** 回到前台时停止原生服务，避免与 Web 轮询重复推送 */
export async function stopBackgroundMonitor(): Promise<void> {
  if (!isAndroid()) return;
  try {
    await plugin.stop();
  } catch {
    // 插件不可用时忽略
  }
}
