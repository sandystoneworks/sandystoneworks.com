export const bannerCropPositions = {
  top: "center 0%",
  upper: "center 25%",
  center: "center 50%",
  lower: "center 75%",
  bottom: "center 100%",
} as const;

export type BannerCrop = keyof typeof bannerCropPositions;

/** CSS `object-position` for a `bannerCrop` front-matter value. */
export function bannerPosition(crop: string): string {
  return (
    bannerCropPositions[crop as BannerCrop] ?? bannerCropPositions.center
  );
}
