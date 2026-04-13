/**
 * @file Agent API client + 纯函数辅助
 * @description 调用 hr-backend 的 /api/agent/:name 系列端点
 *              SSE 流式响应解析、消息历史构建、内部思考块过滤
 */

const API_BASE =
  (import.meta as any).env?.VITE_API_BASE ?? "https://hrapi.keiten-jp.com";

/**
 * 构造 agent endpoint URL（#6 review followup — 消除 URL 重复硬编码）。
 *
 * @param agentName - agent 名，如 "university" / "wish"
 * @param streaming - 是否用 /stream SSE 端点；false 走非流式 POST
 */
export function agentEndpoint(agentName: string, streaming: boolean): string {
  return streaming
    ? `${API_BASE}/api/agent/${agentName}/stream`
    : `${API_BASE}/api/agent/${agentName}`;
}

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface SSEChunk {
  type: "data" | "done";
  data?: any;
}

export interface Source {
  id: number;
  url: string;
  title: string;
}

/**
 * 解析 SSE 文本块（每行 \`data: {...}\\n\\n\` 或 \`data: [DONE]\\n\\n\`）
 *
 * 注意：调用方需要自己缓冲不完整的 chunks（最后没有 \\n\\n 的部分留到下次解析）
 */
export function parseSSEChunks(text: string): SSEChunk[] {
  if (!text) return [];

  const result: SSEChunk[] = [];
  // SSE events are separated by \n\n
  // Only process complete events (those followed by \n\n)
  const events = text.split("\n\n");

  // The last element after split is either empty (text ends with \n\n) or a partial event
  // We only process complete ones (all but the last if last is partial)
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (!event) continue;

    // Skip the last item if it doesn't have a trailing \n\n in the original text
    if (i === events.length - 1 && !text.endsWith("\n\n")) continue;

    // Each event may have multiple lines; we look for "data: ..." line
    const dataLine = event
      .split("\n")
      .find((line) => line.startsWith("data:"));
    if (!dataLine) continue;

    const payload = dataLine.slice("data:".length).trim();
    if (payload === "[DONE]") {
      result.push({ type: "done" });
      continue;
    }

    try {
      const data = JSON.parse(payload);
      result.push({ type: "data", data });
    } catch {
      // Skip invalid JSON
    }
  }

  return result;
}

/**
 * 移除 MiniMax M2.7 返回的 <think>...</think> 思考块
 */
export function stripThinkTags(content: string): string {
  return content.replace(/<think>[\s\S]*?<\/think>\s*/gi, "").trim();
}

/**
 * 从 LangChain 序列化消息中提取 content 字符串
 *
 * 流式 stream 返回的消息是 LangChain serialized 格式：
 *   { lc: 1, type: 'constructor', id: [...], kwargs: { content: '...' } }
 *
 * 而非流式（非 SSE）的响应则是直接 { content: '...' }
 *
 * 这个函数兼容两种结构。
 */
function getMessageContent(message: any): string | null {
  if (!message) return null;
  // Direct content (non-stream API or simple shape)
  if (typeof message.content === "string") return message.content;
  // LangChain serialized format
  if (message.kwargs && typeof message.kwargs.content === "string") {
    return message.kwargs.content;
  }
  return null;
}

/**
 * 从 LangGraph stream 的 update 块中提取最新的 agent 文本输出
 *
 * Update 形如：
 *   { agent: { messages: [{ kwargs: { content: "..." } }] } }  ← LLM 输出
 *   { tools: { messages: [{ kwargs: { name: "x", content: "..." } }] } }  ← 工具结果，不是文本
 *
 * 工具结果不算文本输出，返回 null。
 * 空字符串 content（LLM 仅触发 tool_calls 时）也返回 null。
 */
export function extractAgentTextFromUpdate(update: any): string | null {
  if (!update || typeof update !== "object") return null;

  const agent = update.agent;
  if (!agent || !agent.messages || !Array.isArray(agent.messages)) return null;

  const messages = agent.messages;
  if (messages.length === 0) return null;

  const last = messages[messages.length - 1];
  const content = getMessageContent(last);
  if (!content) return null;

  const stripped = stripThinkTags(content);
  return stripped || null;
}

/**
 * 从 agent 响应的 steps 数组中递归提取所有信源 URL
 *
 * 识别策略：
 * 1. 任何字符串值如果以 http(s):// 开头都视为 URL
 * 2. 同一对象内有 `url` 字段时，优先用 `title` 字段作为标题
 * 3. 同 URL 自动去重，按出现顺序编号
 *
 * 这样能同时支持：
 * - 平铺：{ url, title }
 * - 数组：{ results: [{url, title}, ...] }
 * - 自定义字段：{ sourceUrl, nationalRankSource }（lookup tool）
 */
export function collectSourcesFromSteps(steps: any[]): Source[] {
  const seen = new Map<string, Source>();
  let nextId = 1;

  function addSource(url: string, title?: string) {
    if (!seen.has(url)) {
      seen.set(url, {
        id: nextId++,
        url,
        title: title ?? url,
      });
    }
  }

  function visit(node: any) {
    if (node == null) return;
    if (typeof node === "string") {
      // Standalone string in array — check if it's a URL
      if (node.startsWith("http://") || node.startsWith("https://")) {
        addSource(node);
      }
      return;
    }
    if (typeof node !== "object") return;

    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }

    // Pass 1: object has explicit url + title pair
    if (
      typeof node.url === "string" &&
      (node.url.startsWith("http://") || node.url.startsWith("https://"))
    ) {
      addSource(
        node.url,
        typeof node.title === "string" ? node.title : undefined,
      );
    }

    // Pass 2: any other field that looks like a URL
    for (const [key, value] of Object.entries(node)) {
      if (key === "url" || key === "title") continue;
      if (
        typeof value === "string" &&
        (value.startsWith("http://") || value.startsWith("https://"))
      ) {
        addSource(value);
      } else {
        visit(value);
      }
    }
  }

  for (const step of steps) {
    visit(step?.result);
  }

  return [...seen.values()];
}

/**
 * 判断一个错误是否是 AbortError（fetch 被取消）
 */
export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (err as any).name === "AbortError";
}

/**
 * 构建发往 Agent API 的消息历史（追加新的 user 消息）
 */
export function buildMessageHistory(
  prior: ChatMessage[],
  newUserMessage: string,
): ChatMessage[] {
  return [...prior, { role: "user", content: newUserMessage }];
}

/* ── HTTP API calls ────────────────────────────────────────── */

/**
 * 单条消息查询（同步，返回完整 reply）
 *
 * v0.2.0 用这个 — backend issue #26 的 messages array 还没实现，
 * 所以多轮对话暂时降级为单条 message（每次重新查询，无记忆）
 */
export async function askAgentOnce(message: string): Promise<{
  reply: string;
  steps: any[];
  sources?: Source[];
} | null> {
  try {
    const res = await fetch(agentEndpoint("university", false), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * 流式查询（SSE），通过 callback 接收增量 chunk
 *
 * @param message 用户问题
 * @param onChunk 每收到一个 SSE 事件触发；agent 文本会被自动 strip think 后传入
 * @param onDone 流结束触发，传入收集到的 sources
 * @param onError 出错时触发；如果是 AbortError 调用方应该忽略
 * @param signal 可选 AbortSignal — 用于切换院校时取消进行中的请求
 */
export async function streamAgent(
  message: string,
  onChunk: (text: string) => void,
  onDone: (sources: Source[]) => void,
  onError: (err: Error) => void,
  signal?: AbortSignal,
): Promise<void> {
  try {
    const res = await fetch(agentEndpoint("university", true), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal,
    });

    if (!res.ok || !res.body) {
      onError(new Error(`HTTP ${res.status}`));
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const collectedSteps: any[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Try to parse complete events from buffer
      const events = parseSSEChunks(buffer);
      // Find where the last complete event ended in the buffer
      const lastCompleteEnd = buffer.lastIndexOf("\n\n");
      if (lastCompleteEnd !== -1) {
        buffer = buffer.slice(lastCompleteEnd + 2);
      }

      for (const chunk of events) {
        if (chunk.type === "done") {
          onDone(collectSourcesFromSteps(collectedSteps));
          return;
        }
        if (chunk.type === "data") {
          const text = extractAgentTextFromUpdate(chunk.data);
          if (text) onChunk(text);

          // Collect tool messages for source extraction
          const toolUpdate = chunk.data?.tools;
          if (toolUpdate?.messages) {
            for (const m of toolUpdate.messages) {
              const content = getMessageContent(m);
              const name = m?.name ?? m?.kwargs?.name ?? "unknown";
              if (content) {
                try {
                  collectedSteps.push({
                    tool: name,
                    result: JSON.parse(content),
                  });
                } catch {
                  // Non-JSON tool output, skip
                }
              }
            }
          }
        }
      }
    }

    onDone(collectSourcesFromSteps(collectedSteps));
  } catch (e) {
    onError(e instanceof Error ? e : new Error(String(e)));
  }
}

// ── askAgentOneShot (#5 — multi-agent 非流式接口) ─────────────

/**
 * 非流式 agent 响应的 step 条目（#43 契约）。
 *
 * 当 tool === "create_gitlab_issue" 且 result.success === true 时，
 * 前端展示成功卡片，用 result.url 跳转。
 */
export interface AgentStep {
  tool: string;
  result?: {
    success?: boolean;
    iid?: number;
    url?: string;
    error?: string;
    [k: string]: unknown;
  };
  [k: string]: unknown;
}

/**
 * POST /api/agent/:name 的非流式响应结构（对齐 hr_backend #43）。
 * 前端 wish / 未来其它 one-shot agent 用这个类型接收 reply。
 */
export interface AgentOneShotResponse {
  reply: string;
  steps: AgentStep[];
  sources: Source[];
}

/**
 * askAgentOneShot 的内部默认超时（毫秒）。
 *
 * 30s 的选择：wish agent 要跑 LLM 多轮 tool calling，tool 执行（创建 GitLab
 * issue）也可能慢，给够 headroom。但如果超过 30s，基本是后端挂了，让 UI
 * 抛错让用户看到而不是无限 loading。
 *
 * 调用者自己传 signal 时，内部依然会叠加这个超时（双保险）。
 */
export const AGENT_ONESHOT_TIMEOUT_MS = 30_000;

/**
 * 非流式 agent 调用（适合 wish / 需要 tool-calling 结果一次性返回的场景）。
 *
 * @param agentName - agent 名（必须在 /api/agent/ discovery 列表里）
 * @param messages - 完整历史（后端无状态，需前端每轮带上）
 * @param signal - AbortSignal 供用户取消或切换 agent 时中断
 * @throws 非 200 / 网络错 / JSON 错 / 超时 — 让 UI 展示红气泡 retry
 *
 * @remarks
 * 宽容解析：reply / steps / sources 字段缺失时用默认值（""/\[\]），不 throw。
 * 只有 HTTP 层或 JSON parse 错才 throw。
 *
 * **内部超时保护**（#6 review followup）：无论调用者是否传 signal，都会叠加
 * AGENT_ONESHOT_TIMEOUT_MS 的内部 AbortController。如果外部 signal 提前
 * abort，内部 controller 也会 abort；如果内部 timer 先触发，fetch 也会被取消。
 * 两条路径任一触发都会让 fetch 抛 AbortError。
 */
export async function askAgentOneShot(
  agentName: string,
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<AgentOneShotResponse> {
  const internal = new AbortController();
  const timer = setTimeout(
    () => internal.abort(),
    AGENT_ONESHOT_TIMEOUT_MS,
  );

  // 合并外部 signal：外部 abort → 内部也 abort
  if (signal) {
    if (signal.aborted) {
      internal.abort();
    } else {
      signal.addEventListener("abort", () => internal.abort(), { once: true });
    }
  }

  try {
    const res = await fetch(agentEndpoint(agentName, false), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
      signal: internal.signal,
    });
    if (!res.ok) {
      throw new Error(`agent ${agentName} returned HTTP ${res.status}`);
    }
    const raw = (await res.json()) as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`agent ${agentName} returned invalid response shape`);
    }
    const obj = raw as Record<string, unknown>;
    return {
      reply: typeof obj.reply === "string" ? obj.reply : "",
      steps: Array.isArray(obj.steps) ? (obj.steps as AgentStep[]) : [],
      sources: Array.isArray(obj.sources) ? (obj.sources as Source[]) : [],
    };
  } finally {
    clearTimeout(timer);
  }
}
