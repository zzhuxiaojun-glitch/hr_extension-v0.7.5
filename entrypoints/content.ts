import { createTooltip, createNotFoundTooltip, removeTooltip } from "~/lib/tooltip";
import { showFloatingIcon, removeFloatingIcon } from "~/lib/floating-icon";
import { shouldShowIconForSelection } from "~/lib/selection";
import { extractUniversityCandidates } from "~/lib/extract";
import { pickDisplayName } from "~/lib/display-name";

const TIER_SCORE: Record<string, number> = {
  S: 95, A: 85, B: 70, C: 55, D: 30,
};

interface LookupResponse {
  name?: string;
  tier?: string;
  country?: string;
  aliases?: string[] | null;
  qsRank?: number | null;
  domesticTag?: string | null;
  lastUpdatedAt?: string | null;
  sourceUrl?: string | null;
  nationalRank?: number | null;
  nationalRankSource?: string | null;
  shanghaiRankingScore?: number | null;
  equivalentCn?: string | null;
  error?: string;
}

interface SuggestResponse {
  query?: string;
  results?: Array<{
    name: string;
    tier: "S" | "A" | "B" | "C" | "D";
    country: string;
    aliases?: string[] | null;
    qsRank?: number | null;
    domesticTag?: string | null;
    nationalRank?: number | null;
  }>;
  error?: string;
}

export default defineContentScript({
  matches: ["*://*/*"],
  main() {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    document.addEventListener("mouseup", (e) => {
      const target = e.target as HTMLElement;
      if (target.closest("#hr-uni-tooltip") || target.closest("#hr-uni-floating-icon")) {
        return;
      }

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => handleSelection(), 50);
    });

    document.addEventListener("mousedown", (e) => {
      const target = e.target as HTMLElement;
      const onIcon = target.closest("#hr-uni-floating-icon");
      const onTooltip = target.closest("#hr-uni-tooltip");
      if (!onIcon && !onTooltip) {
        removeFloatingIcon();
        removeTooltip();
      }
    });

    function handleSelection() {
      const selection = window.getSelection();
      const text = selection?.toString() ?? "";

      if (!shouldShowIconForSelection(text)) {
        removeFloatingIcon();
        return;
      }

      const range = selection!.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const trimmed = text.trim();

      showFloatingIcon({
        rect,
        onClick: () => lookupAndShow(trimmed, rect),
      });
    }

    async function tryLookup(name: string): Promise<LookupResponse | null> {
      try {
        const result = (await browser.runtime.sendMessage({
          type: "LOOKUP_UNIVERSITY",
          name,
        })) as LookupResponse;
        if (result && !result.error && result.name) return result;
        return null;
      } catch {
        return null;
      }
    }

    async function trySuggest(query: string): Promise<SuggestResponse["results"]> {
      try {
        const result = (await browser.runtime.sendMessage({
          type: "SUGGEST_UNIVERSITIES",
          query,
          limit: 5,
        })) as SuggestResponse;
        return result?.results ?? [];
      } catch {
        return [];
      }
    }

    async function lookupAndShow(text: string, rect: DOMRect) {
      removeFloatingIcon();

      const tooltipPos = {
        x: rect.left + rect.width / 2,
        y: rect.bottom + window.scrollY + 8,
      };

      // Step 1: Try the raw text
      let result = await tryLookup(text);
      // hitQuery tracks the query that actually produced a hit — used later
      // as the suggest() query for sibling alternatives (issue #8).
      let hitQuery = text;

      // Step 2: If failed, try extracted candidates from regex
      if (!result) {
        const candidates = extractUniversityCandidates(text);
        for (const candidate of candidates) {
          if (candidate === text) continue;
          result = await tryLookup(candidate);
          if (result) {
            hitQuery = candidate;
            break;
          }
        }
      }

      if (result && result.name) {
        // issue #8: siblings use the original user query, not a prefix derived
        // from the main result (which used to produce same-city unrelated unis).
        const alternatives = await fetchSiblings(hitQuery, result.name);
        showResultTooltip(result, tooltipPos, alternatives);
        return;
      }

      // Step 3: Fall back to suggest API for alternatives (no exact match found)
      const suggestions = await trySuggest(text);
      const validSuggestions = (suggestions ?? []).filter((s) => s?.name);

      if (validSuggestions.length > 0) {
        // Show top match as the main result + others as alternatives
        const top = validSuggestions[0];
        const topResult = await tryLookup(top.name);
        if (topResult && topResult.name) {
          showResultTooltip(topResult, tooltipPos, validSuggestions.slice(1));
          return;
        }
      }

      // Final: nothing found
      createNotFoundTooltip(text, tooltipPos);
    }

    /**
     * 用"用户原始 hover 文本"拉取同类院校作为备选，dedupe 主结果自身。
     *
     * issue #8: 以前这里用 deriveAlternativePrefix(currentName) 派生前缀
     * (例 上海交通大学 → "上海")，结果候补全是 "上海*大学" 跟用户语义无关。
     * 现在直接传原始 query (例 "交通大学") 给 /suggest，后端已做好国家 +
     * QS 排序，前端只负责 dedupe + 取前 4。
     */
    async function fetchSiblings(
      query: string,
      mainResultName: string,
    ): Promise<SuggestResponse["results"]> {
      const q = query.trim();
      if (!q) return [];
      try {
        const sugs = await trySuggest(q);
        if (!sugs) return [];
        return sugs
          .filter((s) => s?.name && s.name !== mainResultName)
          .slice(0, 4);
      } catch {
        return [];
      }
    }

    function showResultTooltip(
      result: LookupResponse,
      pos: { x: number; y: number },
      alternatives?: SuggestResponse["results"],
    ) {
      createTooltip(
        {
          name: result.name!,
          tier: result.tier as any,
          score: TIER_SCORE[result.tier ?? "D"] ?? 30,
          country: result.country!,
          aliases: result.aliases,
          qsRank: result.qsRank,
          domesticTag: result.domesticTag,
          lastUpdatedAt: result.lastUpdatedAt,
          sourceUrl: result.sourceUrl,
          nationalRank: result.nationalRank,
          nationalRankSource: result.nationalRankSource,
          shanghaiRankingScore: result.shanghaiRankingScore,
          equivalentCn: result.equivalentCn,
        },
        pos,
        () => openSidePanel(result.name!),
        alternatives?.map((a) => ({
          name: pickDisplayName({
            name: a.name,
            tier: a.tier,
            score: TIER_SCORE[a.tier] ?? 30,
            country: a.country,
            aliases: a.aliases,
          }),
          onClick: async () => {
            const switchResult = await tryLookup(a.name);
            if (switchResult && switchResult.name) {
              // (#24) swap: 旧主结果加回候选，新主结果移除
              const oldMain: NonNullable<SuggestResponse["results"]>[number] = {
                name: result.name!,
                tier: (result.tier ?? "D") as any,
                country: result.country!,
                aliases: result.aliases,
                qsRank: result.qsRank,
                domesticTag: result.domesticTag,
                nationalRank: result.nationalRank,
              };
              const swapped = [
                oldMain,
                ...(alternatives ?? []).filter((x) => x.name !== a.name),
              ];
              showResultTooltip(switchResult, pos, swapped);
            }
          },
        })),
      );
    }

    function openSidePanel(initialQuery: string) {
      browser.runtime.sendMessage({
        type: "OPEN_SIDE_PANEL",
        query: initialQuery,
      });
    }
  },
});
