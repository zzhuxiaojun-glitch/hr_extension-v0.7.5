import { useEffect, useState } from "react";
import { lookupUniversity, type UniversityResult } from "~/lib/api";
import { getDisplayBadge, getEquivalentCNLevel, getCNBatch } from "~/lib/badge";
import { getUniversityIntro } from "~/lib/intro";
import { pickDisplayName } from "~/lib/display-name";
import {
  fetchBackendHealth,
  type BackendHealth,
} from "~/lib/health";
import { fetchAgentList } from "~/lib/agent-discovery";
import { getCountryLabel } from "~/lib/country-label";
import { t } from "~/lib/i18n";

export default function App() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<UniversityResult | null | "not_found">(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Backend /health 信息 (#3)
  const [health, setHealth] = useState<BackendHealth | null>(null);
  // Agent discovery (#13): wish 可用时显示许愿入口
  const [wishAvailable, setWishAvailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchBackendHealth().then((h) => {
      if (mounted) setHealth(h);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchAgentList().then((list) => {
      if (mounted) setWishAvailable(list.some((a) => a.name === "wish"));
    });
    return () => {
      mounted = false;
    };
  }, []);

  /**
   * #11: 从 popup 打开 side panel 加载某院校。调完 window.close() 关掉 popup。
   * OPEN_SIDE_PANEL handler 在 background.ts,它会 fire-and-forget storage 写入
   * pendingQuery 然后同步调 chrome.sidePanel.open() 保留 user gesture。
   */
  async function openSidePanelAndClose(name: string) {
    try {
      // Popup 没有 sender.tab，需要主动获取当前 tab ID 传给 background (#22)
      const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
      await browser.runtime.sendMessage({
        type: "OPEN_SIDE_PANEL",
        query: name,
        tabId: activeTab?.id,
      });
    } catch (err) {
      // 即使消息发送失败也尽力 close,避免残留 popup
      console.error("[Popup] openSidePanelAndClose failed:", err);
    }
    window.close();
  }

  // (#13) 直接打开侧边栏 wish tab，不需要先查院校
  async function openWishSidePanelAndClose() {
    try {
      const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
      await browser.runtime.sendMessage({
        type: "OPEN_SIDE_PANEL",
        targetTab: "wish",
        tabId: activeTab?.id,
      });
    } catch (err) {
      console.error("[Popup] openWishSidePanelAndClose failed:", err);
    }
    window.close();
  }

  async function handleSearch() {
    const name = query.trim();
    if (!name) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const data = await lookupUniversity(name);
      setResult(data ?? "not_found");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("app.error.lookupFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-[380px] p-4 bg-white text-gray-800">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 bg-blue-500 rounded flex items-center justify-center text-white text-sm font-bold">
          HR
        </div>
        <h1 className="text-lg font-bold">{t("app.popup.title")}</h1>
        <div
          className="text-xs text-gray-400 ml-auto cursor-help leading-tight text-right whitespace-nowrap"
          title={
            health
              ? `${t("app.version.pluginLabel")} v${browser.runtime.getManifest().version}\n${t("app.version.apiLabel")} ${health.version} (${health.commit})\n${t("app.version.backendStarted")} ${health.startedAt ?? "—"}`
              : `${t("app.version.pluginLabel")} v${browser.runtime.getManifest().version}\n${t("app.version.apiNotConnected")}`
          }
        >
          <div>v{browser.runtime.getManifest().version}</div>
          <div>{t("app.version.apiLabel")} {health?.version ?? "—"}</div>
        </div>
      </div>

      {/* #11: 用 <form onSubmit> + type="submit" 替代手写 onKeyDown,避免
          Chrome 扩展 popup 里 Enter 隐式提交导致 popup 关闭的 bug。 */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch();
        }}
        className="flex gap-2 mb-3"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("app.searchBar.placeholderExample")}
          autoFocus
          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg text-base font-medium hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            t("app.searchBar.button")
          )}
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-base text-red-600">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-center py-6 text-gray-400 text-base">{t("app.searchBar.loading")}</div>
      )}

      {result === "not_found" && (
        <div className="bg-gray-50 rounded-lg p-3 text-base text-gray-500 text-center">
          {t("app.error.notFound")}
        </div>
      )}

      {result && result !== "not_found" && (
        <UniversityCard
          result={result}
          onAskAgent={() => openSidePanelAndClose(result.name)}
        />
      )}

      {wishAvailable && (
        <button
          type="button"
          onClick={openWishSidePanelAndClose}
          className="w-full mt-3 px-3 py-2 border border-purple-200 text-purple-600 rounded-lg text-sm font-medium hover:bg-purple-50 transition-colors"
        >
          💡 {t("app.popup.wishEntry")}
        </button>
      )}

      <a
        href="https://hr.keiten-jp.com"
        target="_blank"
        rel="noopener noreferrer"
        className="w-full mt-3 flex items-center justify-center px-3 py-2 border border-blue-200 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors"
      >
        📋 {t("app.popup.openHRSystem")}
      </a>

      <p className="text-xs text-gray-300 text-center mt-3">
        {t("app.popup.footer")}
      </p>
    </div>
  );
}

function UniversityCard({
  result,
  onAskAgent,
}: {
  result: UniversityResult;
  onAskAgent?: () => void;
}) {
  const badge = getDisplayBadge(result);
  const country = getCountryLabel(result.country);
  const isCN = result.country === "CN";
  const equivalent = getEquivalentCNLevel(result);
  const batch = getCNBatch(result.domesticTag);
  const intro = getUniversityIntro(result.name);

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
        {isCN && !result.domesticTag && batch && (
          <Row label={t("card.row.batch")} value={batch} />
        )}
        {result.qsRank && (
          <Row label={t("card.row.qsRank")} value={`#${result.qsRank}`} />
        )}
        {equivalent && (
          <Row
            label={t("card.row.equivalent")}
            value={equivalent.replace("相当于国内", "").trim()}
          />
        )}
        <Row label={isCN ? t("card.row.countryCN") : t("card.row.countryForeign")} value={country} />
      </div>
      {intro && (
        <div className="px-3 py-2.5 text-sm text-gray-600 leading-relaxed border-t border-gray-100 bg-gray-50">
          {intro}
        </div>
      )}
      {onAskAgent && (
        <div className="px-3 py-2.5 border-t border-gray-100 bg-white">
          <button
            type="button"
            onClick={onAskAgent}
            className="w-full px-3 py-2 bg-gradient-to-br from-blue-500 to-blue-700 text-white rounded-md text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            {t("tooltip.askButton.default")}
          </button>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
