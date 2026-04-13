import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { lookupUniversity, type UniversityResult } from "~/lib/api";
import { getDisplayBadge, getCNBatch, getEquivalentCNLevel } from "~/lib/badge";
import { getUniversityIntro } from "~/lib/intro";
import { pickDisplayName } from "~/lib/display-name";
import {
  streamAgent,
  askAgentOneShot,
  isAbortError,
  type ChatMessage,
  type Source,
  type AgentStep,
} from "~/lib/agent";
import {
  fetchAgentList,
  type AgentMetadata,
} from "~/lib/agent-discovery";
import {
  saveChatHistory,
  loadChatHistory,
  clearChatHistory,
  type StoredChatMessage,
} from "~/lib/chat-storage";
import { formatLastUpdatedAt, formatNationalRank } from "~/lib/format";
import {
  fetchBackendHealth,
  type BackendHealth,
} from "~/lib/health";
import { getCountryLabel } from "~/lib/country-label";
import { t } from "~/lib/i18n";

/** 两个 tab 的 agent name，allowlist 防止 discovery 带进未知 agent */
type AgentName = "university" | "wish";
const KNOWN_AGENTS: AgentName[] = ["university", "wish"];

interface UniState {
  query: string;
  result: UniversityResult | null;
  error: string;
  loading: boolean;
}

/** University chat entry — 和之前 ChatMessageWithSources 相同 */
interface UniMessage extends ChatMessage {
  sources?: Source[];
}

/**
 * Wish chat 的扩展 entry 类型。
 * - role=user/assistant: 正常对话（含可选 sources）
 * - role=issue_created: tool call 成功后插入的成功卡片
 * - role=error: 网络/HTTP 错，带 retry
 */
interface WishEntry {
  role: "user" | "assistant" | "issue_created" | "error";
  content: string;
  sources?: Source[];
  issue?: { iid: number; url: string };
  retry?: () => void;
}

/** 从 wish entries 里挑出纯对话，存到 storage.local */
function toStoredMessages(entries: WishEntry[]): StoredChatMessage[] {
  return entries
    .filter(
      (e): e is WishEntry & { role: "user" | "assistant" } =>
        e.role === "user" || e.role === "assistant",
    )
    .map((e) => ({ role: e.role, content: e.content }));
}

/** 从 storage 里的纯对话还原 wish entries（丢掉过期的 issue_created/error 卡片） */
function fromStoredMessages(stored: StoredChatMessage[]): WishEntry[] {
  return stored.map((m) => ({ role: m.role, content: m.content }));
}

export default function App() {
  // ── University state ────────────────────────────────
  const [uni, setUni] = useState<UniState>({
    query: "",
    result: null,
    error: "",
    loading: false,
  });
  const [uniMessages, setUniMessages] = useState<UniMessage[]>([]);
  const [uniStreaming, setUniStreaming] = useState(false);
  const [uniInput, setUniInput] = useState("");
  const abortUniRef = useRef<AbortController | null>(null);

  // ── Wish state ──────────────────────────────────────
  const [wishEntries, setWishEntries] = useState<WishEntry[]>([]);
  const [wishLoading, setWishLoading] = useState(false);
  const [wishInput, setWishInput] = useState("");
  const abortWishRef = useRef<AbortController | null>(null);
  const wishRestoredRef = useRef(false); // storage 只 load 一次

  // ── Tabs + discovery ────────────────────────────────
  const [activeAgent, setActiveAgent] = useState<AgentName>("university");
  const [availableAgents, setAvailableAgents] = useState<AgentMetadata[]>([]);
  const wishMetadata = availableAgents.find((a) => a.name === "wish") ?? null;
  const wishAvailable = wishMetadata !== null;

  // ── Backend health ──────────────────────────────────
  const [health, setHealth] = useState<BackendHealth | null>(null);

  // Fetch /health once on mount (#3)
  useEffect(() => {
    let mounted = true;
    fetchBackendHealth().then((h) => {
      if (mounted) setHealth(h);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch agent discovery once on mount (#5)
  useEffect(() => {
    let mounted = true;
    fetchAgentList().then((list) => {
      if (mounted) setAvailableAgents(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Restore wish chat from storage.local once on mount (#5)
  useEffect(() => {
    let mounted = true;
    loadChatHistory("wish").then((stored) => {
      if (mounted && stored.length > 0 && !wishRestoredRef.current) {
        wishRestoredRef.current = true;
        setWishEntries(fromStoredMessages(stored));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced save of wish chat to storage.local (500ms after last change)
  useEffect(() => {
    const stored = toStoredMessages(wishEntries);
    if (stored.length === 0) return;
    const timer = setTimeout(() => {
      saveChatHistory("wish", stored);
    }, 500);
    return () => clearTimeout(timer);
  }, [wishEntries]);

  // ── Plan D: pendingQuery → auto-switch to university tab ──
  useEffect(() => {
    let mounted = true;
    let attempts = 0;
    const tryRead = async (): Promise<void> => {
      const stored = await browser.storage.session.get([
        "pendingQuery",
        "pendingQueryAt",
        "pendingTab",
      ]);
      const q = stored.pendingQuery as string | undefined;
      const tab = stored.pendingTab as "university" | "wish" | undefined;
      // (#13) wish tab 直接跳转，不需要 pendingQuery
      if (tab === "wish" && mounted) {
        await browser.storage.session.remove(["pendingTab", "pendingQueryAt"]);
        setActiveAgent("wish");
        return;
      }
      if (q && mounted) {
        await browser.storage.session.remove(["pendingQuery", "pendingQueryAt", "pendingTab"]);
        setActiveAgent("university");
        await loadUniversity(q);
        return;
      }
      if (mounted && attempts < 10) {
        attempts++;
        setTimeout(() => tryRead(), 100);
      }
    };
    tryRead();

    const onStorageChange = (
      changes: Record<string, { newValue?: unknown; oldValue?: unknown }>,
      area: string,
    ) => {
      if (area !== "session") return;
      // (#13) wish tab 直接切换
      if (changes.pendingTab?.newValue === "wish") {
        browser.storage.session.remove(["pendingTab", "pendingQueryAt"]);
        if (mounted) setActiveAgent("wish");
        return;
      }
      const change = changes.pendingQuery;
      if (!change || typeof change.newValue !== "string") return;
      const newQuery = change.newValue;
      browser.storage.session.remove(["pendingQuery", "pendingQueryAt", "pendingTab"]);
      if (mounted) {
        // (#5) 切到 university tab，但 wish chat 完全不动
        setActiveAgent("university");
        loadUniversity(newQuery);
      }
    };
    browser.storage.onChanged.addListener(onStorageChange);

    return () => {
      mounted = false;
      browser.storage.onChanged.removeListener(onStorageChange);
      abortUniRef.current?.abort();
      abortWishRef.current?.abort();
    };
  }, []);

  // ── University chat ─────────────────────────────────
  async function loadUniversity(name: string) {
    abortUniRef.current?.abort();
    abortUniRef.current = null;
    setUniStreaming(false);
    setUniInput("");
    setUniMessages([]); // 只清 university chat，wish chat 不受影响 (#5)
    setUni({ query: name, result: null, error: "", loading: true });

    try {
      const data = await lookupUniversity(name);
      if (data) {
        setUni({ query: name, result: data, error: "", loading: false });
        triggerUniAgent(`${t("app.wish.queryPrefix")}${pickDisplayName(data)}`);
      } else {
        setUni({
          query: name,
          result: null,
          error: t("app.error.notFoundInDB"),
          loading: false,
        });
      }
    } catch (e) {
      setUni({
        query: name,
        result: null,
        error: e instanceof Error ? e.message : t("app.error.lookupFailed"),
        loading: false,
      });
    }
  }

  function triggerUniAgent(question: string) {
    abortUniRef.current?.abort();
    const controller = new AbortController();
    abortUniRef.current = controller;

    setUniStreaming(true);
    setUniMessages((prev) => [
      ...prev,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);

    streamAgent(
      question,
      (text) => {
        if (controller.signal.aborted) return;
        setUniMessages((prev) => {
          if (prev.length === 0) return prev;
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: text };
          return next;
        });
      },
      (sources) => {
        if (controller.signal.aborted) return;
        setUniMessages((prev) => {
          if (prev.length === 0) return prev;
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], sources };
          return next;
        });
        setUniStreaming(false);
      },
      (err) => {
        if (isAbortError(err) || controller.signal.aborted) return;
        setUniMessages((prev) => {
          if (prev.length === 0) return prev;
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: `❌ ${t("app.error.generic")}: ${err.message}`,
          };
          return next;
        });
        setUniStreaming(false);
      },
      controller.signal,
    );
  }

  function handleUniSend() {
    const q = uniInput.trim();
    if (!q || uniStreaming) return;
    setUniInput("");
    triggerUniAgent(q);
  }

  // ── Wish chat ───────────────────────────────────────
  async function sendWishMessage(content: string) {
    const trimmed = content.trim();
    if (!trimmed || wishLoading) return;

    abortWishRef.current?.abort();
    const controller = new AbortController();
    abortWishRef.current = controller;

    // 先把 user message 加到 entries + 清 input
    const newEntries: WishEntry[] = [
      ...wishEntries,
      { role: "user", content: trimmed },
    ];
    setWishEntries(newEntries);
    setWishInput("");
    setWishLoading(true);

    try {
      const history: ChatMessage[] = toStoredMessages(newEntries);
      const resp = await askAgentOneShot("wish", history, controller.signal);
      if (controller.signal.aborted) return;

      // append assistant message
      const afterAssistant: WishEntry[] = [
        ...newEntries,
        { role: "assistant", content: resp.reply, sources: resp.sources },
      ];

      // 检测 tool call: create_gitlab_issue
      const createdStep = resp.steps.find(
        (s: AgentStep) =>
          s.tool === "create_gitlab_issue" && s.result?.success === true,
      );
      if (createdStep?.result?.iid && createdStep.result.url) {
        afterAssistant.push({
          role: "issue_created",
          content: "",
          issue: {
            iid: createdStep.result.iid,
            url: createdStep.result.url,
          },
        });
      }

      setWishEntries(afterAssistant);
      setWishLoading(false);
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) return;
      const msg = err instanceof Error ? err.message : t("app.error.unknown");
      setWishEntries((prev) => [
        ...prev,
        {
          role: "error",
          content: `${t("app.error.sendFailed")}: ${msg}`,
          retry: () => sendWishMessage(trimmed),
        },
      ]);
      setWishLoading(false);
    }
  }

  async function handleWishClear() {
    abortWishRef.current?.abort();
    setWishEntries([]);
    setWishInput("");
    setWishLoading(false);
    await clearChatHistory("wish");
  }

  // ── Render ──────────────────────────────────────────
  return (
    <div className="h-screen flex flex-col bg-white text-gray-800">
      <header className="px-4 py-3 border-b border-gray-200 flex items-center gap-3 flex-shrink-0">
        <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-blue-700 rounded flex items-center justify-center text-white text-sm font-bold shrink-0">
          HR
        </div>
        {wishAvailable ? (
          <SegmentedTabs
            active={activeAgent}
            onChange={setActiveAgent}
            wishLabel={wishMetadata?.displayName ?? t("app.tabs.wishFallback")}
          />
        ) : (
          <h1 className="text-lg font-bold">{t("app.sidepanel.title")}</h1>
        )}
        <div
          className="text-xs text-gray-400 ml-auto cursor-help shrink-0 leading-tight text-right whitespace-nowrap"
          title={
            health
              ? `${t("app.version.pluginLabel")} v${browser.runtime.getManifest().version}\n${t("app.version.apiLabel")} ${health.version} (${health.commit})\n${t("app.version.backendStarted")} ${health.startedAt ?? "—"}`
              : `${t("app.version.pluginLabel")} v${browser.runtime.getManifest().version}\n${t("app.version.apiNotConnected")}`
          }
        >
          <div>v{browser.runtime.getManifest().version}</div>
          <div>{t("app.version.apiLabel")} {health?.version ?? "—"}</div>
        </div>
      </header>

      {activeAgent === "university" && (
        <UniversityPane
          uni={uni}
          messages={uniMessages}
          streaming={uniStreaming}
          input={uniInput}
          onInputChange={setUniInput}
          onSend={handleUniSend}
          onSearch={(q) => loadUniversity(q)}
        />
      )}

      {activeAgent === "wish" && wishAvailable && wishMetadata && (
        <WishPane
          metadata={wishMetadata}
          entries={wishEntries}
          loading={wishLoading}
          input={wishInput}
          onInputChange={setWishInput}
          onSend={() => sendWishMessage(wishInput)}
          onSendPrompt={(prompt) => sendWishMessage(prompt)}
          onClear={handleWishClear}
        />
      )}
    </div>
  );
}

// ── SegmentedTabs ─────────────────────────────────────

function SegmentedTabs({
  active,
  onChange,
  wishLabel,
}: {
  active: AgentName;
  onChange: (a: AgentName) => void;
  wishLabel: string;
}) {
  return (
    <div className="flex bg-gray-100 rounded-lg p-0.5 text-sm font-medium">
      <button
        onClick={() => onChange("university")}
        className={`px-3 py-1 rounded-md transition-colors ${
          active === "university"
            ? "bg-white text-gray-900 shadow-sm"
            : "text-gray-500 hover:text-gray-700"
        }`}
      >
        {t("app.tabs.university")}
      </button>
      <button
        onClick={() => onChange("wish")}
        className={`px-3 py-1 rounded-md transition-colors ${
          active === "wish"
            ? "bg-white text-gray-900 shadow-sm"
            : "text-gray-500 hover:text-gray-700"
        }`}
      >
        💡 {wishLabel}
      </button>
    </div>
  );
}

// ── UniversityPane (原 Side Panel 的主体内容) ──────────

function UniversityPane({
  uni,
  messages,
  streaming,
  input,
  onInputChange,
  onSend,
  onSearch,
}: {
  uni: UniState;
  messages: UniMessage[];
  streaming: boolean;
  input: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onSearch: (q: string) => void;
}) {
  return (
    <>
      <SearchBar loading={uni.loading} onSearch={onSearch} />

      <main className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {uni.error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-base text-red-600">
            {uni.error}
          </div>
        )}

        {uni.loading && (
          <div className="text-center py-4 text-gray-400 text-base">{t("app.searchBar.loading")}</div>
        )}

        {uni.result && <UniversityCard result={uni.result} />}

        {messages.length > 0 && (
          <div className="space-y-3">
            {messages.map((m, i) => (
              <ChatBubble key={i} message={m} streaming={streaming && i === messages.length - 1} />
            ))}
          </div>
        )}
      </main>

      {uni.result && (
        <footer className="px-4 py-3 border-t border-gray-200 flex-shrink-0">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSend()}
              disabled={streaming}
              placeholder={t("app.chat.continuePlaceholder")}
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-50"
            />
            <button
              onClick={onSend}
              disabled={streaming || !input.trim()}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg text-base font-medium hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t("app.chat.sendButton")}
            </button>
          </div>
          <p className="text-xs text-gray-300 text-center mt-2">
            {t("app.chat.singleRoundNotice")}
          </p>
        </footer>
      )}
    </>
  );
}

function SearchBar({
  loading,
  onSearch,
}: {
  loading: boolean;
  onSearch: (q: string) => void;
}) {
  const [val, setVal] = useState("");
  return (
    <div className="px-4 py-3 border-b border-gray-100 flex gap-2 flex-shrink-0">
      <input
        type="text"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && val.trim()) {
            onSearch(val.trim());
          }
        }}
        placeholder={t("app.searchBar.placeholder")}
        className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-400"
      />
      <button
        onClick={() => val.trim() && onSearch(val.trim())}
        disabled={loading || !val.trim()}
        className="px-4 py-2 bg-blue-500 text-white rounded-lg text-base font-medium hover:bg-blue-600 disabled:opacity-40"
      >
        {t("app.searchBar.button")}
      </button>
    </div>
  );
}

function UniversityCard({ result }: { result: UniversityResult }) {
  const badge = getDisplayBadge(result);
  const country = getCountryLabel(result.country);
  const isCN = result.country === "CN";
  const equivalent = getEquivalentCNLevel(result);
  const batch = getCNBatch(result.domesticTag);
  const intro = getUniversityIntro(result.name);
  const nationalRankText = formatNationalRank(result.nationalRank);

  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-3 py-2.5 flex items-center gap-2">
        <span
          className="px-3 py-1 rounded text-white text-sm font-bold whitespace-nowrap"
          style={{ background: badge.color }}
        >
          {badge.label}
        </span>
        <span className="font-semibold text-base">{pickDisplayName(result)}</span>
      </div>
      <div className="px-3 py-2.5 text-base space-y-2">
        {isCN && result.domesticTag && (
          <Row
            label={t("card.row.category")}
            value={`${result.domesticTag}${batch ? `（${batch}）` : ""}`}
          />
        )}
        {isCN && nationalRankText && (
          <Row label={t("card.row.nationalRank")} value={nationalRankText} />
        )}
        {result.qsRank != null && <Row label={t("card.row.qsRank")} value={`#${result.qsRank}`} />}
        {!isCN && equivalent && <Row label={t("card.row.equivalent")} value={equivalent} />}
        <Row label={isCN ? t("card.row.countryCN") : t("card.row.countryForeign")} value={country} />
        {intro && <div className="mt-2 pt-2 border-t border-gray-100 text-sm text-gray-600 leading-relaxed">{intro}</div>}
      </div>
      <UpdateInfo result={result} />
    </div>
  );
}

function UpdateInfo({ result }: { result: UniversityResult }) {
  const updated = formatLastUpdatedAt(result.lastUpdatedAt);
  if (!updated) return null;
  return (
    <div className="px-3 py-1.5 text-xs text-gray-400 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
      <span>{t("card.row.updatedAt")}: {updated}</span>
      {result.sourceUrl && (
        <a
          href={result.sourceUrl}
          target="_blank"
          rel="noopener"
          className="text-gray-400 underline hover:text-gray-600"
        >
          {t("card.row.sourceLink")}
        </a>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="text-gray-400 min-w-[5em]">{label}</span>
      <span className="text-gray-700 font-semibold">{value}</span>
    </div>
  );
}

function ChatBubble({
  message,
  streaming,
}: {
  message: UniMessage;
  streaming: boolean;
}) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[90%] rounded-lg px-3 py-2 text-base ${
          isUser
            ? "bg-blue-500 text-white"
            : "bg-gray-50 text-gray-800 border border-gray-100"
        }`}
      >
        {isUser ? (
          <span>{message.content}</span>
        ) : (
          <div className="hr-md">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content || (streaming ? t("app.chat.thinking") : "")}
            </ReactMarkdown>
          </div>
        )}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2 pt-2 border-t border-gray-200">
            <div className="text-xs text-gray-500 mb-1">{t("app.chat.sources")}</div>
            {message.sources.map((s) => (
              <a
                key={s.id}
                href={s.url}
                target="_blank"
                rel="noopener"
                className="block text-xs text-blue-600 hover:underline truncate"
              >
                [{s.id}] {s.title || s.url}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── WishPane ─────────────────────────────────────────

function WishPane({
  metadata,
  entries,
  loading,
  input,
  onInputChange,
  onSend,
  onSendPrompt,
  onClear,
}: {
  metadata: AgentMetadata;
  entries: WishEntry[];
  loading: boolean;
  input: string;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onSendPrompt: (p: string) => void;
  onClear: () => void;
}) {
  const isEmpty = entries.length === 0;

  return (
    <>
      <main className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {isEmpty && (
          <WishEmptyState
            metadata={metadata}
            onPick={(p) => onSendPrompt(p)}
          />
        )}
        {!isEmpty && (
          <div className="space-y-3">
            {entries.map((e, i) => (
              <WishEntryView key={i} entry={e} />
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-sm text-gray-500">
                  <span className="inline-block w-2 h-2 bg-gray-400 rounded-full animate-pulse mr-1" />
                  {t("app.wish.aiThinking")}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="px-4 py-3 border-t border-gray-200 flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSend()}
            disabled={loading}
            placeholder={
              isEmpty
                ? t("app.wish.emptyPlaceholder")
                : t("app.wish.continuePlaceholder")
            }
            className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-purple-400 disabled:bg-gray-50"
          />
          <button
            onClick={onSend}
            disabled={loading || !input.trim()}
            className="px-4 py-2 bg-purple-500 text-white rounded-lg text-base font-medium hover:bg-purple-600 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t("app.chat.sendButton")}
          </button>
        </div>
        {!isEmpty && (
          <button
            onClick={onClear}
            className="text-xs text-gray-400 hover:text-gray-600 mt-2"
          >
            {t("app.wish.clearChat")}
          </button>
        )}
      </footer>
    </>
  );
}

function WishEmptyState({
  metadata,
  onPick,
}: {
  metadata: AgentMetadata;
  onPick: (p: string) => void;
}) {
  return (
    <div className="text-center py-6 space-y-4">
      <div className="text-4xl">💡</div>
      <div className="font-semibold text-gray-700">{metadata.displayName}</div>
      <div className="text-xs text-gray-500 max-w-[280px] mx-auto">
        {metadata.description}
      </div>
      {metadata.suggestedPrompts.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-2">
          {metadata.suggestedPrompts.map((p) => (
            <button
              key={p}
              onClick={() => onPick(p)}
              className="px-3 py-1.5 border border-gray-200 rounded-full text-xs text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-colors"
            >
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function WishEntryView({ entry }: { entry: WishEntry }) {
  if (entry.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[90%] bg-purple-500 text-white rounded-lg px-3 py-2 text-base">
          {entry.content}
        </div>
      </div>
    );
  }
  if (entry.role === "assistant") {
    return (
      <div className="flex justify-start">
        <div className="max-w-[90%] bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-base text-gray-800">
          <div className="hr-md">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {entry.content}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    );
  }
  if (entry.role === "issue_created" && entry.issue) {
    return (
      <div className="flex justify-start">
        <div className="max-w-[95%] bg-green-50 border border-green-200 rounded-lg px-3 py-3 text-sm w-full">
          <div className="font-semibold text-green-800 mb-1">
            ✅ {t("app.wish.issueCreated", { iid: entry.issue.iid })}
          </div>
          <a
            href={entry.issue.url}
            target="_blank"
            rel="noopener"
            className="inline-block mt-1 px-3 py-1 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700"
          >
            {t("app.wish.openGitlab")}
          </a>
        </div>
      </div>
    );
  }
  if (entry.role === "error") {
    return (
      <div className="flex justify-start">
        <div className="max-w-[90%] bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-base text-red-700">
          ❌ {entry.content}
          {entry.retry && (
            <button
              onClick={entry.retry}
              className="ml-2 underline hover:text-red-900"
            >
              {t("app.wish.retry")}
            </button>
          )}
        </div>
      </div>
    );
  }
  return null;
}
