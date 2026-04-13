export type UniversityTier = "S" | "A" | "B" | "C" | "D";

export const TIER_SCORE_MAP: Record<UniversityTier, number> = {
  S: 95.0,
  A: 85.0,
  B: 70.0,
  C: 55.0,
  D: 30.0,
};

export function tierColor(tier: UniversityTier): string {
  const map: Record<UniversityTier, string> = {
    S: "bg-red-500",
    A: "bg-orange-500",
    B: "bg-blue-500",
    C: "bg-green-500",
    D: "bg-gray-400",
  };
  return map[tier];
}

export function tierLabel(tier: UniversityTier): string {
  const map: Record<UniversityTier, string> = {
    S: "顶尖",
    A: "重点",
    B: "优良",
    C: "普通",
    D: "一般",
  };
  return map[tier];
}

export function tierColorHex(tier: UniversityTier): string {
  const map: Record<UniversityTier, string> = {
    S: "#ef4444",
    A: "#f97316",
    B: "#3b82f6",
    C: "#22c55e",
    D: "#9ca3af",
  };
  return map[tier];
}
