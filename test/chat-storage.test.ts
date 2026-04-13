/**
 * @file chat-storage 测试 (#5 — 许愿对话持久化)
 *
 * 持久化 wish chat history 到 browser.storage.local，7 天 TTL。
 * - saveChatHistory / loadChatHistory / clearChatHistory 都是 async
 * - load 时检查 updatedAt，超过 CHAT_TTL_MS 返回 [] 并自动 clear
 * - 纯函数 isExpired(updatedAt, now) 方便单测
 */

import { describe, it, expect, beforeEach } from "bun:test";
import {
  saveChatHistory,
  loadChatHistory,
  clearChatHistory,
  isExpired,
  CHAT_TTL_MS,
  CHAT_STORAGE_PREFIX,
  type StoredChatMessage,
} from "../lib/chat-storage";

// ── stub browser.storage.local ──────────────────────────────
interface StorageStub {
  data: Record<string, unknown>;
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

function makeStorageStub(): StorageStub {
  const stub: StorageStub = {
    data: {},
    async get(keys) {
      if (keys === null) return { ...stub.data };
      const arr = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of arr) if (k in stub.data) out[k] = stub.data[k];
      return out;
    },
    async set(items) {
      Object.assign(stub.data, items);
    },
    async remove(keys) {
      const arr = Array.isArray(keys) ? keys : [keys];
      for (const k of arr) delete stub.data[k];
    },
  };
  return stub;
}

// 在 test 生命周期里替换 globalThis.browser.storage.local
let stub: StorageStub;

beforeEach(() => {
  stub = makeStorageStub();
  (globalThis as any).browser = {
    storage: {
      local: stub,
    },
  };
});

// ── tests ───────────────────────────────────────────────────

const SAMPLE: StoredChatMessage[] = [
  { role: "user", content: "我想加表情包功能" },
  { role: "assistant", content: "好的，我整理一下需求..." },
];

describe("isExpired (#5)", () => {
  it("刚写入：未过期", () => {
    const now = 1000000;
    expect(isExpired(now, now)).toBe(false);
  });

  it("差 1ms：未过期", () => {
    const now = 1000000;
    expect(isExpired(now - 1, now)).toBe(false);
  });

  it("刚到 7 天：已过期（edge）", () => {
    const now = 1000000;
    expect(isExpired(now - CHAT_TTL_MS, now)).toBe(true);
  });

  it("8 天前：已过期", () => {
    const now = 1000000;
    expect(isExpired(now - CHAT_TTL_MS - 1, now)).toBe(true);
  });

  it("negative updatedAt（坏数据）：已过期", () => {
    expect(isExpired(-1, 1000000)).toBe(true);
  });
});

describe("saveChatHistory + loadChatHistory roundtrip (#5)", () => {
  it("save then load: same messages", async () => {
    await saveChatHistory("wish", SAMPLE);
    const loaded = await loadChatHistory("wish");
    expect(loaded).toEqual(SAMPLE);
  });

  it("save uses CHAT_STORAGE_PREFIX + agent name as key", async () => {
    await saveChatHistory("wish", SAMPLE);
    expect(stub.data).toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
  });

  it("different agents 互不干扰", async () => {
    await saveChatHistory("wish", SAMPLE);
    await saveChatHistory(
      "university",
      [{ role: "user", content: "清华大学" }],
    );
    expect(await loadChatHistory("wish")).toEqual(SAMPLE);
    expect(await loadChatHistory("university")).toEqual([
      { role: "user", content: "清华大学" },
    ]);
  });

  it("empty messages: load returns []", async () => {
    await saveChatHistory("wish", []);
    expect(await loadChatHistory("wish")).toEqual([]);
  });

  it("未 save 过的 agent: load returns []", async () => {
    expect(await loadChatHistory("neverUsed")).toEqual([]);
  });
});

describe("loadChatHistory expiry (#5)", () => {
  it("过期的记录：return [] 并自动 clear", async () => {
    const eightDaysAgo = Date.now() - 8 * 24 * 3600 * 1000;
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = {
      messages: SAMPLE,
      updatedAt: eightDaysAgo,
    };
    const loaded = await loadChatHistory("wish");
    expect(loaded).toEqual([]);
    // clear 后 key 应该不存在
    expect(stub.data).not.toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
  });

  it("刚好到 TTL 边界：已过期，清掉", async () => {
    const atBoundary = Date.now() - CHAT_TTL_MS;
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = {
      messages: SAMPLE,
      updatedAt: atBoundary,
    };
    expect(await loadChatHistory("wish")).toEqual([]);
    expect(stub.data).not.toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
  });

  it("TTL 内的记录：正常返回", async () => {
    const oneHourAgo = Date.now() - 3600 * 1000;
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = {
      messages: SAMPLE,
      updatedAt: oneHourAgo,
    };
    expect(await loadChatHistory("wish")).toEqual(SAMPLE);
    // 没被清
    expect(stub.data).toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
  });
});

describe("loadChatHistory — corrupted storage (#5)", () => {
  it("stored value is not an object: return []", async () => {
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = "oops";
    expect(await loadChatHistory("wish")).toEqual([]);
  });

  it("stored value missing updatedAt: return []", async () => {
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = { messages: SAMPLE };
    expect(await loadChatHistory("wish")).toEqual([]);
  });

  it("stored value missing messages: return []", async () => {
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = { updatedAt: Date.now() };
    expect(await loadChatHistory("wish")).toEqual([]);
  });

  it("messages is not an array: return []", async () => {
    stub.data[`${CHAT_STORAGE_PREFIX}wish`] = {
      messages: "not array",
      updatedAt: Date.now(),
    };
    expect(await loadChatHistory("wish")).toEqual([]);
  });
});

describe("clearChatHistory (#5)", () => {
  it("existing key: removed", async () => {
    await saveChatHistory("wish", SAMPLE);
    expect(stub.data).toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
    await clearChatHistory("wish");
    expect(stub.data).not.toHaveProperty(`${CHAT_STORAGE_PREFIX}wish`);
  });

  it("non-existent key: no-op (no throw)", async () => {
    await clearChatHistory("never");
    // no throw
  });
});

describe("saveChatHistory — graceful failure (#6 review followup)", () => {
  it("storage.set 抛 error（quota 超限等）→ 不 throw，warn 到 console", async () => {
    // 替换 stub 的 set 成抛 error 的版本
    stub.set = async () => {
      throw new DOMException(
        "QuotaExceededError: Storage quota exceeded",
        "QuotaExceededError",
      );
    };
    const originalWarn = console.warn;
    const warnings: unknown[][] = [];
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    try {
      // 不应该 throw
      await saveChatHistory("wish", SAMPLE);
      // 应该至少有一条 warn 被调
      expect(warnings.length).toBeGreaterThan(0);
      // warn 消息里应该能看到 chat-storage 的标识
      const firstMsg = String(warnings[0]?.[0] ?? "");
      expect(firstMsg).toContain("chat-storage");
    } finally {
      console.warn = originalWarn;
    }
  });

  it("storage.set 抛普通 Error → 静默失败", async () => {
    stub.set = async () => {
      throw new Error("arbitrary storage error");
    };
    const originalWarn = console.warn;
    console.warn = () => {};
    try {
      // 不应该 throw
      await saveChatHistory("wish", SAMPLE);
    } finally {
      console.warn = originalWarn;
    }
  });
});
