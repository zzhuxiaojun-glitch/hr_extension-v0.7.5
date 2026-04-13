/**
 * @file /health 端点客户端 + 解析 (#3)
 *
 * hr-backend v2.14.0 在 /health 响应新增了 version/commit/startedAt 三个字段
 * 完全向后兼容。本模块：
 * 1. 提供 fetchBackendHealth() 网络调用（带错误 graceful degrade）
 * 2. parseHealthResponse() 纯函数解析 + 老格式 fallback
 * 3. formatBackendVersion() 显示格式化 helper
 *
 * 对应 hr_extension issue #3 — 在插件 UI 里显示前后端版本，方便运维定位。
 */

const API_BASE = import.meta.env.VITE_API_BASE ?? "https://hrapi.keiten-jp.com";

/**
 * fetchBackendHealth 的请求超时（毫秒）— 来自 MR !16 review 建议 A。
 *
 * 3s 的选择：/health 在生产一般 <100ms 返回；3s 够覆盖 P99 + 一些网络抖动；
 * 但后端完全挂掉时不会让 UI 一直 loading。导出以便单元测试和未来调整。
 */
export const HEALTH_TIMEOUT_MS = 3000;

export interface BackendHealth {
  status: string;
  /** hr-backend v2.14.0+ 注入，否则 "unknown" 或 "dev" */
  version: string;
  /** git commit SHA 前 8 字符，否则 "unknown" */
  commit: string;
  /** 后端进程启动时刻 ISO，老后端没有则 null */
  startedAt: string | null;
}

/**
 * 从任意 /health 响应原始对象解析为结构化 BackendHealth。
 *
 * @param raw - 来自 JSON.parse 的任意值
 * @returns 结构化健康信息，或在输入不是"类健康对象"时返回 null
 *
 * @remarks
 * - v2.14.0+ 新格式：直接提取字段
 * - pre-v2.14.0（只有 status/timestamp）：version/commit 填 "unknown"，startedAt 填 null
 * - 完全不像健康响应（缺 status / 是 error / 不是对象）：返回 null
 */
export function parseHealthResponse(raw: unknown): BackendHealth | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object") return null;
  if (Array.isArray(raw)) return null;

  const obj = raw as Record<string, unknown>;
  if (typeof obj.status !== "string") return null;

  return {
    status: obj.status,
    version: typeof obj.version === "string" ? obj.version : "unknown",
    commit: typeof obj.commit === "string" ? obj.commit : "unknown",
    startedAt: typeof obj.startedAt === "string" ? obj.startedAt : null,
  };
}

/**
 * 格式化 BackendHealth 为简短的显示字符串。
 *
 * @example
 * formatBackendVersion({version:"v2.14.0",commit:"5ec81ff7",...})  // => "v2.14.0 (5ec81ff7)"
 * formatBackendVersion({version:"dev",commit:"abc12345",...})       // => "dev (abc12345)"
 * formatBackendVersion({version:"unknown",commit:"unknown",...})    // => "unknown"
 * formatBackendVersion(null)                                          // => "—"
 */
export function formatBackendVersion(h: BackendHealth | null): string {
  if (!h) return "—";
  if (h.version === "unknown") return "unknown";
  return `${h.version} (${h.commit})`;
}

/**
 * 调用 /health 端点。静默失败：网络错误 / 非 200 响应 / JSON 解析错 /
 * 超时（见 HEALTH_TIMEOUT_MS）→ 返回 null。
 *
 * 超时实现：用 AbortController.abort() 在 HEALTH_TIMEOUT_MS 后 abort，
 * 兼容所有 fetch 实现（不依赖 AbortSignal.timeout，后者在老 Chrome 上
 * 可能未 polyfill）。MR !16 review 建议 A。
 */
export async function fetchBackendHealth(): Promise<BackendHealth | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    if (!res.ok) return null;
    const raw = await res.json();
    return parseHealthResponse(raw);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
