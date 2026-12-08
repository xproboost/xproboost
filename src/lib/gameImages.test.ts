import { describe, expect, it } from "vitest";
import { GAME_ASSETS, resolveGameAsset, getGameImage, getGameBanner, registerGameMedia, clearGameMediaRegistry, isSafeMediaUrl } from "./gameImages";
describe("bundled game assets", () => {
  for (const [key, asset] of Object.entries(GAME_ASSETS)) {
    it(`${key} has all six local responsive variants`, () => {
      expect(resolveGameAsset(asset.name)).toBe(asset);
      for (const [media, widths] of [[asset.icon, [96,192,384]], [asset.banner,[480,800,1280]]] as const) {
        expect(media.src).toMatch(/games\//);
        for (const width of widths) expect(media.srcSet).toContain(`-${width}.webp ${width}w`);
      }
    });
  }
  it("normalizes known aliases and casing", () => {
    expect(resolveGameAsset("PUBG")?.name).toBe("PUBG Mobile");
    expect(resolveGameAsset("mobile legends")?.name).toBe("Mobile Legends: Bang Bang");
    expect(resolveGameAsset("CALL OF DUTY MOBILE")?.name).toBe("Call of Duty: Mobile");
    expect(resolveGameAsset("Fortnite")?.name).toBe("Fortnite Mobile");
  });
  it("prefers local media to third-party catalog URLs", () => {
    registerGameMedia([{name:"PUBG Mobile",image_url:"https://untrusted.invalid/icon.jpg",banner_url:"/broken.jpg"}]);
    expect(getGameImage("PUBG Mobile")).toBe(GAME_ASSETS.pubg.icon.src);
    expect(getGameBanner("PUBG Mobile")).toBe(GAME_ASSETS.pubg.banner.src);
    clearGameMediaRegistry();
  });
  it("rejects unsafe override paths", () => {
    expect(isSafeMediaUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMediaUrl("//external.invalid/icon.png")).toBe(false);
    expect(isSafeMediaUrl("/assets/../private.png")).toBe(false);
    expect(isSafeMediaUrl("/__l5e/assets-v1/example/icon.png")).toBe(true);
  });
});