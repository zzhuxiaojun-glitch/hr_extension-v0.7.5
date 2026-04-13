/**
 * @file Agent API client tests (pure logic)
 * @description 测试 SSE chunk 解析、消息历史构建、上下文压缩等纯函数
 */

import { describe, it, expect } from "bun:test";
import {
  parseSSEChunks,
  extractAgentTextFromUpdate,
  buildMessageHistory,
  collectSourcesFromSteps,
  isAbortError,
  type ChatMessage,
  type Source,
} from "../lib/agent";

/* ── parseSSEChunks ────────────────────────────────────────── */

describe("parseSSEChunks", () => {
  it("returns empty array for empty input", () => {
    expect(parseSSEChunks("")).toEqual([]);
  });

  it("parses single data line", () => {
    const chunks = parseSSEChunks('data: {"hello":"world"}\n\n');
    expect(chunks).toEqual([{ type: "data", data: { hello: "world" } }]);
  });

  it("parses multiple data lines", () => {
    const input = 'data: {"a":1}\n\ndata: {"b":2}\n\n';
    const chunks = parseSSEChunks(input);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ type: "data", data: { a: 1 } });
    expect(chunks[1]).toEqual({ type: "data", data: { b: 2 } });
  });

  it("recognizes [DONE] marker", () => {
    const chunks = parseSSEChunks("data: [DONE]\n\n");
    expect(chunks).toEqual([{ type: "done" }]);
  });

  it("ignores invalid JSON", () => {
    const chunks = parseSSEChunks("data: not-json\n\n");
    expect(chunks).toEqual([]);
  });

  it("handles partial chunks (no trailing \\n\\n)", () => {
    // Partial chunk should not produce output (caller buffers)
    const chunks = parseSSEChunks("data: {\"a\":1}");
    expect(chunks).toEqual([]);
  });

  it("returns done at end of stream", () => {
    const input = 'data: {"a":1}\n\ndata: [DONE]\n\n';
    const chunks = parseSSEChunks(input);
    expect(chunks).toHaveLength(2);
    expect(chunks[1].type).toBe("done");
  });
});

/* ── extractAgentTextFromUpdate ────────────────────────────── */

describe("extractAgentTextFromUpdate", () => {
  it("returns null for empty update", () => {
    expect(extractAgentTextFromUpdate({})).toBeNull();
  });

  it("extracts text from agent.messages with content", () => {
    const update = {
      agent: {
        messages: [
          { content: "清华大学是 985 院校" },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBe("清华大学是 985 院校");
  });

  it("ignores tool messages", () => {
    const update = {
      tools: {
        messages: [
          { name: "university_lookup", content: "{}" },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBeNull();
  });

  it("returns last agent message when multiple", () => {
    const update = {
      agent: {
        messages: [
          { content: "first" },
          { content: "last" },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBe("last");
  });

  it("strips think tags from agent text", () => {
    const update = {
      agent: {
        messages: [
          { content: "<think>thinking...</think>\n\n实际回复" },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBe("实际回复");
  });

  it("extracts text from LangChain serialized format (kwargs.content)", () => {
    const update = {
      agent: {
        messages: [
          {
            lc: 1,
            type: "constructor",
            id: ["langchain_core", "messages", "AIMessage"],
            kwargs: {
              content: "## 清华大学\n\n985 院校 [1]",
            },
          },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBe("## 清华大学\n\n985 院校 [1]");
  });

  it("strips think tags from kwargs.content too", () => {
    const update = {
      agent: {
        messages: [
          {
            kwargs: {
              content: "<think>分析中...</think>\n\n## 实际答案",
            },
          },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBe("## 实际答案");
  });

  it("returns null when content is empty string in kwargs", () => {
    const update = {
      agent: {
        messages: [
          { kwargs: { content: "" } },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBeNull();
  });

  it("ignores messages with only tool_calls (no text content)", () => {
    // When LLM only emits tool calls, content is empty string
    const update = {
      agent: {
        messages: [
          {
            kwargs: {
              content: "",
              additional_kwargs: { tool_calls: [{ function: { name: "x" } }] },
            },
          },
        ],
      },
    };
    expect(extractAgentTextFromUpdate(update)).toBeNull();
  });
});

/* ── buildMessageHistory ─────────────────────────────────────── */

describe("collectSourcesFromSteps", () => {
  it("returns empty array when steps is empty", () => {
    expect(collectSourcesFromSteps([])).toEqual([]);
  });

  it("extracts urls from a single step", () => {
    const steps = [
      {
        tool: "wikipedia_search",
        result: {
          found: true,
          title: "清华大学",
          url: "https://zh.wikipedia.org/wiki/清华大学",
        },
      },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources).toHaveLength(1);
    expect(sources[0].url).toBe("https://zh.wikipedia.org/wiki/清华大学");
    expect(sources[0].id).toBe(1);
  });

  it("dedupes urls across multiple steps", () => {
    const steps = [
      { tool: "wikipedia_search", result: { url: "https://wiki/A" } },
      { tool: "wikipedia_search", result: { url: "https://wiki/A" } },
      { tool: "web_search", result: { url: "https://wiki/B" } },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources).toHaveLength(2);
    expect(sources[0].url).toBe("https://wiki/A");
    expect(sources[1].url).toBe("https://wiki/B");
  });

  it("handles results with sources array (web_search shape)", () => {
    const steps = [
      {
        tool: "web_search",
        result: {
          results: [
            { title: "Tsinghua | QS", url: "https://qs.com/tsinghua" },
            { title: "Tsinghua website", url: "https://tsinghua.edu.cn" },
          ],
        },
      },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources).toHaveLength(2);
    expect(sources[0].title).toBe("Tsinghua | QS");
  });

  it("ignores steps without urls", () => {
    const steps = [
      { tool: "university_lookup", result: { name: "清华", tier: "S" } },
    ];
    expect(collectSourcesFromSteps(steps)).toEqual([]);
  });

  it("assigns sequential ids", () => {
    const steps = [
      { tool: "a", result: { url: "https://a" } },
      { tool: "b", result: { url: "https://b" } },
      { tool: "c", result: { url: "https://c" } },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources.map((s) => s.id)).toEqual([1, 2, 3]);
  });

  it("falls back to url as title when title missing", () => {
    const steps = [{ tool: "x", result: { url: "https://example.com" } }];
    const sources = collectSourcesFromSteps(steps);
    expect(sources[0].title).toBe("https://example.com");
  });

  it("recognizes URL fields with non-standard names (sourceUrl, nationalRankSource)", () => {
    const steps = [
      {
        tool: "university_lookup",
        result: {
          name: "浙江大学",
          sourceUrl: "https://zh.wikipedia.org/wiki/浙江大学",
          nationalRankSource: "https://www.shanghairanking.cn/rankings/bcur/2025",
        },
      },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources).toHaveLength(2);
    const urls = sources.map((s) => s.url);
    expect(urls).toContain("https://zh.wikipedia.org/wiki/浙江大学");
    expect(urls).toContain("https://www.shanghairanking.cn/rankings/bcur/2025");
  });

  it("ignores non-http strings", () => {
    const steps = [
      { tool: "x", result: { someField: "not a url", url: "https://valid.com" } },
    ];
    const sources = collectSourcesFromSteps(steps);
    expect(sources).toHaveLength(1);
    expect(sources[0].url).toBe("https://valid.com");
  });
});

describe("isAbortError", () => {
  it("returns true for AbortError", () => {
    const err = new Error("aborted");
    err.name = "AbortError";
    expect(isAbortError(err)).toBe(true);
  });

  it("returns true for DOMException AbortError", () => {
    // Use a plain object since DOMException may not exist in test env
    const err = { name: "AbortError", message: "The operation was aborted" };
    expect(isAbortError(err)).toBe(true);
  });

  it("returns false for normal Error", () => {
    expect(isAbortError(new Error("oops"))).toBe(false);
  });

  it("returns false for null/undefined", () => {
    expect(isAbortError(null)).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
  });

  it("returns false for non-error objects", () => {
    expect(isAbortError({ message: "x" })).toBe(false);
    expect(isAbortError("string")).toBe(false);
  });
});

describe("buildMessageHistory", () => {
  it("returns single user message for fresh chat", () => {
    const history = buildMessageHistory([], "查清华");
    expect(history).toEqual([{ role: "user", content: "查清华" }]);
  });

  it("appends new user message to existing history", () => {
    const prior: ChatMessage[] = [
      { role: "user", content: "查清华" },
      { role: "assistant", content: "清华是 985..." },
    ];
    const history = buildMessageHistory(prior, "工科最强专业是？");
    expect(history).toHaveLength(3);
    expect(history[2]).toEqual({ role: "user", content: "工科最强专业是？" });
  });

  it("preserves order", () => {
    const prior: ChatMessage[] = [
      { role: "user", content: "Q1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "Q2" },
      { role: "assistant", content: "A2" },
    ];
    const history = buildMessageHistory(prior, "Q3");
    expect(history.map((m) => m.content)).toEqual(["Q1", "A1", "Q2", "A2", "Q3"]);
  });
});
