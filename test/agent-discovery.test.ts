/**
 * @file fetchAgentList + parseAgentDiscoveryResponse 测试 (#5)
 *
 * GET /api/agent/ (必须带尾斜杠) → {agents: [...]}
 * 每个 agent: {name, displayName, description, suggestedPrompts, tools}
 *
 * 错误情况统一 graceful fallback 返回 []（不阻塞插件主功能）
 */

import { describe, it, expect, afterEach } from "bun:test";
import {
  parseAgentDiscoveryResponse,
  fetchAgentList,
  AGENT_DISCOVERY_TIMEOUT_MS,
  type AgentMetadata,
} from "../lib/agent-discovery";

const HAPPY_PATH_RAW = {
  agents: [
    {
      name: "university",
      displayName: "院校顾问",
      description: "查询院校 985/211/QS 排名等背景信息",
      suggestedPrompts: ["查一下清华大学"],
      tools: ["university_lookup"],
    },
    {
      name: "wish",
      displayName: "功能许愿",
      description: "通过对话整理需求",
      suggestedPrompts: ["我想要一个功能:..."],
      tools: ["create_gitlab_issue"],
    },
  ],
};

describe("parseAgentDiscoveryResponse — happy path (#5)", () => {
  it("extracts all agents with full metadata", () => {
    const result = parseAgentDiscoveryResponse(HAPPY_PATH_RAW);
    expect(result).toHaveLength(2);
    expect(result[0]?.name).toBe("university");
    expect(result[0]?.displayName).toBe("院校顾问");
    expect(result[0]?.suggestedPrompts).toEqual(["查一下清华大学"]);
    expect(result[1]?.name).toBe("wish");
    expect(result[1]?.tools).toEqual(["create_gitlab_issue"]);
  });

  it("fills missing optional fields with defaults", () => {
    const raw = {
      agents: [
        {
          name: "minimal",
          displayName: "Minimal",
          description: "",
          // suggestedPrompts + tools 缺失
        },
      ],
    };
    const [agent] = parseAgentDiscoveryResponse(raw);
    expect(agent?.suggestedPrompts).toEqual([]);
    expect(agent?.tools).toEqual([]);
  });
});

describe("parseAgentDiscoveryResponse — error / malformed input (#5)", () => {
  it("null → []", () => {
    expect(parseAgentDiscoveryResponse(null)).toEqual([]);
  });

  it("undefined → []", () => {
    expect(parseAgentDiscoveryResponse(undefined)).toEqual([]);
  });

  it("non-object (string) → []", () => {
    expect(parseAgentDiscoveryResponse("not json")).toEqual([]);
  });

  it("array instead of object → []", () => {
    expect(parseAgentDiscoveryResponse([])).toEqual([]);
  });

  it("missing agents field → []", () => {
    expect(parseAgentDiscoveryResponse({ version: "1.0" })).toEqual([]);
  });

  it("agents is not an array → []", () => {
    expect(parseAgentDiscoveryResponse({ agents: "wut" })).toEqual([]);
  });

  it("agent without name is skipped", () => {
    const raw = {
      agents: [
        { name: "valid", displayName: "Valid", description: "" },
        { displayName: "No name" }, // skipped
        { name: "", displayName: "Empty name" }, // skipped
      ],
    };
    const result = parseAgentDiscoveryResponse(raw);
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe("valid");
  });

  it("agent with non-string name is skipped", () => {
    const raw = { agents: [{ name: 123, displayName: "Bad" }] };
    expect(parseAgentDiscoveryResponse(raw)).toEqual([]);
  });

  it("suggestedPrompts with non-strings filtered", () => {
    const raw = {
      agents: [
        {
          name: "x",
          displayName: "X",
          description: "",
          suggestedPrompts: ["keep", 123, null, "also"],
        },
      ],
    };
    const [agent] = parseAgentDiscoveryResponse(raw);
    expect(agent?.suggestedPrompts).toEqual(["keep", "also"]);
  });
});

describe("fetchAgentList — network layer (#5)", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("200 with valid response → AgentMetadata[]", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(HAPPY_PATH_RAW), {
        status: 200,
      })) as unknown as typeof fetch;
    const list = await fetchAgentList();
    expect(list).toHaveLength(2);
    expect(list[0]?.name).toBe("university");
  });

  it("non-200 → []", async () => {
    globalThis.fetch = (async () =>
      new Response("error", { status: 500 })) as unknown as typeof fetch;
    expect(await fetchAgentList()).toEqual([]);
  });

  it("network error → []", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("Network failed");
    }) as unknown as typeof fetch;
    expect(await fetchAgentList()).toEqual([]);
  });

  it("AbortError → []", async () => {
    globalThis.fetch = (async () => {
      throw new DOMException("aborted", "AbortError");
    }) as unknown as typeof fetch;
    expect(await fetchAgentList()).toEqual([]);
  });

  it("JSON parse error → []", async () => {
    globalThis.fetch = (async () =>
      new Response("<<not json>>", { status: 200 })) as unknown as typeof fetch;
    expect(await fetchAgentList()).toEqual([]);
  });

  it("passes AbortSignal to fetch (for timeout)", async () => {
    let captured: AbortSignal | null = null;
    globalThis.fetch = (async (_u: RequestInfo | URL, init?: RequestInit) => {
      captured = init?.signal ?? null;
      return new Response(JSON.stringify({ agents: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    await fetchAgentList();
    expect(captured).not.toBeNull();
    expect(captured).toBeInstanceOf(AbortSignal);
  });

  it("uses /api/agent/ URL with trailing slash (nginx 301 trap)", async () => {
    let capturedUrl: string | null = null;
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      capturedUrl = String(url);
      return new Response(JSON.stringify({ agents: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    await fetchAgentList();
    expect(capturedUrl).not.toBeNull();
    expect(capturedUrl).toMatch(/\/api\/agent\/$/);
  });

  it("AGENT_DISCOVERY_TIMEOUT_MS is exported and reasonable", () => {
    expect(typeof AGENT_DISCOVERY_TIMEOUT_MS).toBe("number");
    expect(AGENT_DISCOVERY_TIMEOUT_MS).toBeGreaterThan(0);
    expect(AGENT_DISCOVERY_TIMEOUT_MS).toBeLessThanOrEqual(10000);
  });
});
