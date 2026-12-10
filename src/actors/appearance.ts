export interface Appearance {
  hair: "messy" | "side-part";
  skin: "reference" | "warm" | "deep";
  outfit: "uniform" | "hoodie" | "casual";
  palette: "campus" | "mint" | "berry";
  backpack: "none" | "patch" | "pins";
}
export const standardAppearance: Appearance = {
  hair: "messy",
  skin: "reference",
  outfit: "uniform",
  palette: "campus",
  backpack: "none",
};
export function normalizeAppearance(
  value: Partial<Appearance> | undefined,
): Appearance {
  const a = value ?? {};
  return {
    hair: a.hair === "side-part" ? "side-part" : "messy",
    skin: a.skin === "warm" || a.skin === "deep" ? a.skin : "reference",
    outfit:
      a.outfit === "hoodie" || a.outfit === "casual" ? a.outfit : "uniform",
    palette:
      a.palette === "mint" || a.palette === "berry" ? a.palette : "campus",
    backpack:
      a.backpack === "patch" || a.backpack === "pins" ? a.backpack : "none",
  };
}
