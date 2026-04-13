/**
 * @file Wish chat 持久化到 browser.storage.local，7 天 TTL (#5)
 *
 * 许愿对话和院校对话语义不同：院校是"查完就走"的短任务（Plan D 切院校直接清空），
 * 许愿可能整理需求花十几分钟，用户不经意关了 Side Panel 再打开不应该丢。所以只
 * 给 wish agent 做持久化，不影响 university 的现有 Plan D 行为。
 *
 * 7 天 TTL 是防 stale：超过一周没动的许愿多半是已经废弃的 draft，再 restore 反而
 * 让用户困惑。
 *
 * 存储结构：
 *   key: `${CHAT_STORAGE_PREFIX}${agentName}`
 *   value: { messages: StoredChatMessage[], updatedAt: number }
 *
 * 不存 Source / 不存 streaming / 不存 issue-created 卡片（只存 user/assistant
 * 两种 role 的纯对话——restore 之后这就是 LLM 的上下文）。
 */

export interface StoredChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Storage key 前缀：最终 key = `${CHAT_STORAGE_PREFIX}${agentName}` */
export const CHAT_STORAGE_PREFIX = "chat:";

/** 7 天毫秒数 */
export const CHAT_TTL_MS = 7 * 24 * 3600 * 1000;

interface PersistedChat {
  messages: StoredChatMessage[];
  updatedAt: number;
}

/**
 * 判断一个 updatedAt 时间戳是否已经过期（超过 CHAT_TTL_MS）。
 * 纯函数，方便单测。
 *
 * @param updatedAt - 保存时的 Date.now()
 * @param now - 当前 Date.now()
 */
export function isExpired(updatedAt: number, now: number): boolean {
  if (updatedAt < 0) return true;
  return now - updatedAt >= CHAT_TTL_MS;
}

/** 从原始 storage 值安全提取 PersistedChat；corrupted 或 missing 返回 null */
function safeParse(raw: unknown): PersistedChat | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.updatedAt !== "number") return null;
  if (!Array.isArray(obj.messages)) return null;
  const messages: StoredChatMessage[] = [];
  for (const m of obj.messages) {
    if (!m || typeof m !== "object" || Array.isArray(m)) continue;
    const mo = m as Record<string, unknown>;
    if (mo.role !== "user" && mo.role !== "assistant") continue;
    if (typeof mo.content !== "string") continue;
    messages.push({ role: mo.role, content: mo.content });
  }
  return { messages, updatedAt: obj.updatedAt };
}

/** 获取 browser.storage.local（兼容 wxt 的 browser 全局 + 测试桩） */
function getLocalStorage(): {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
} {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (globalThis as any).browser.storage.local;
}

/**
 * 把给定 agent 的 chat history 写入 browser.storage.local，戳新 updatedAt。
 *
 * **静默失败保护**（#6 review followup）：browser.storage.local 可能因
 * quota 超限 / 权限问题 / transient error 抛 exception。这里用 try-catch
 * 保证 save 失败**不阻塞 UI**（许愿对话继续可用，只是下次打开不 restore）。
 * 失败时 console.warn，方便调试时发现。
 */
export async function saveChatHistory(
  agentName: string,
  messages: StoredChatMessage[],
): Promise<void> {
  const key = `${CHAT_STORAGE_PREFIX}${agentName}`;
  const record: PersistedChat = {
    messages,
    updatedAt: Date.now(),
  };
  try {
    await getLocalStorage().set({ [key]: record });
  } catch (err) {
    console.warn("[chat-storage] saveChatHistory failed:", err);
  }
}

/**
 * 从 browser.storage.local 读给定 agent 的 chat history。
 *
 * - 未保存过 → []
 * - storage 损坏 / 字段缺失 / messages 非数组 → []
 * - 超过 7 天 TTL → [] **并自动 clear 掉 key**
 * - 正常 → 对应 messages
 */
export async function loadChatHistory(
  agentName: string,
): Promise<StoredChatMessage[]> {
  const key = `${CHAT_STORAGE_PREFIX}${agentName}`;
  const store = getLocalStorage();
  const result = await store.get(key);
  const raw = result[key];
  if (raw === undefined) return [];
  const parsed = safeParse(raw);
  if (!parsed) return [];
  if (isExpired(parsed.updatedAt, Date.now())) {
    // 过期的记录自动清理，避免永久占用存储
    await store.remove(key);
    return [];
  }
  return parsed.messages;
}

/** 主动清除给定 agent 的 chat history（用户"重置对话"按钮会调这个） */
export async function clearChatHistory(agentName: string): Promise<void> {
  const key = `${CHAT_STORAGE_PREFIX}${agentName}`;
  await getLocalStorage().remove(key);
}
