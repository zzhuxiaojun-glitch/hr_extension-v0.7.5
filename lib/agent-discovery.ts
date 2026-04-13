/**
 * @file GET /api/agent/ discovery client (#5)
 *
 * hr-backend v2.15.0+ 给 agent registry 暴露了 `/api/agent/`（必须带尾斜杠）
 * 返回 {agents:[{name, displayName, description, suggestedPrompts, tools}]}。
 *
 * 前端用它做 feature detection：启动时拉一次，决定 Side Panel 显示哪些 agent tab。
 *
 * 静默失败：网络错 / 非 200 / JSON 错 / 超时 → 返回 []，插件仍可用（会降级到
 * 只显示院校 agent；当 backend 还没部署 wish agent 时 wish tab 不渲染）。
 */

const API_BASE = import.meta.env.VITE_API_BASE ?? "https://hrapi.keiten-jp.com";

/**
 * /api/agent/ discovery 的超时时间。3s 够 P99，不至于让 Side Panel 打开时卡太久。
 */
export const AGENT_DISCOVERY_TIMEOUT_MS = 3000;

export interface AgentMetadata {
  name: string;
  displayName: string;
  description: string;
  suggestedPrompts: string[];
  tools: string[];
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string");
}

/**
 * 从任意 JSON 对象解析出 AgentMetadata[]，严格类型守卫。
 *
 * @param raw - fetch(.../api/agent/).json() 的结果
 * @returns AgentMetadata[]，解析失败或字段缺失返回空数组
 */
export function parseAgentDiscoveryResponse(raw: unknown): AgentMetadata[] {
  if (raw === null || raw === undefined) return [];
  if (typeof raw !== "object") return [];
  if (Array.isArray(raw)) return [];

  const obj = raw as Record<string, unknown>;
  const agents = obj.agents;
  if (!Array.isArray(agents)) return [];

  const result: AgentMetadata[] = [];
  for (const a of agents) {
    if (!a || typeof a !== "object" || Array.isArray(a)) continue;
    const ao = a as Record<string, unknown>;
    const name = ao.name;
    if (typeof name !== "string" || !name) continue;
    result.push({
      name,
      displayName: typeof ao.displayName === "string" ? ao.displayName : name,
      description: typeof ao.description === "string" ? ao.description : "",
      suggestedPrompts: asStringArray(ao.suggestedPrompts),
      tools: asStringArray(ao.tools),
    });
  }
  return result;
}

/**
 * 调 hr-backend 的 `/api/agent/` endpoint 拿 agent 列表。
 *
 * 静默失败：任何错误（网络 / 非 200 / 解析 / 超时）都返回 []。
 * UI 层根据返回的 agent name 列表决定渲染哪些 tab。
 *
 * ⚠️ URL 必须带**尾斜杠**——`/api/agent` 不带斜杠时 nginx 会返回 301 HTML 页面，
 *    解析失败。
 */
export async function fetchAgentList(): Promise<AgentMetadata[]> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    AGENT_DISCOVERY_TIMEOUT_MS,
  );
  try {
    const res = await fetch(`${API_BASE}/api/agent/`, {
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const raw = await res.json();
    return parseAgentDiscoveryResponse(raw);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
