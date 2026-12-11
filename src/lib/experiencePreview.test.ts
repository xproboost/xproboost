import { describe, expect, it } from "vitest";
import {
  createInitialBotPreviewState,
  getBotPreviewScreen,
  reduceBotPreview,
} from "./experiencePreview";

describe("bot experience preview navigation", () => {
  it("starts at home with no selected game or service", () => {
    const state = createInitialBotPreviewState();
    expect(getBotPreviewScreen(state)).toBe("home");
    expect(state.selectedGameId).toBeNull();
    expect(state.selectedServiceId).toBeNull();
  });

  it("opens the catalog from the home menu", () => {
    const state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    expect(state.screen).toBe("catalog");
  });

  it("selects a game and clears any previous service", () => {
    const initial = {
      ...createInitialBotPreviewState(),
      screen: "catalog" as const,
      selectedServiceId: "rank-boost",
    };
    const state = reduceBotPreview(initial, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    expect(state.screen).toBe("services");
    expect(state.selectedGameId).toBe("pubg-mobile");
    expect(state.selectedServiceId).toBeNull();
  });

  it("rejects unknown games and services", () => {
    const initial = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    expect(reduceBotPreview(initial, { type: "SELECT_GAME", gameId: "not-a-game" })).toEqual(initial);

    const selectedGame = reduceBotPreview(initial, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    expect(reduceBotPreview(selectedGame, { type: "SELECT_SERVICE", serviceId: "not-a-service" })).toEqual(selectedGame);
  });

  it("only creates a local draft for a service belonging to the selected game", () => {
    const state = reduceBotPreview(
      reduceBotPreview(
        reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" }),
        { type: "SELECT_GAME", gameId: "pubg-mobile" },
      ),
      { type: "SELECT_SERVICE", serviceId: "rank-boost" },
    );

    const draft = reduceBotPreview(state, { type: "CREATE_DRAFT" });
    expect(draft.screen).toBe("draft");
    expect(draft.draftId).toBe("DEMO-pubg-mobile-rank-boost");
    expect(reduceBotPreview(createInitialBotPreviewState(), { type: "CREATE_DRAFT" }))
      .toEqual(createInitialBotPreviewState());
  });

  it("returns one level at a time and preserves valid selections", () => {
    let state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    state = reduceBotPreview(state, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    state = reduceBotPreview(state, { type: "SELECT_SERVICE", serviceId: "rank-boost" });
    state = reduceBotPreview(state, { type: "BACK" });
    expect(state.screen).toBe("services");
    expect(state.selectedGameId).toBe("pubg-mobile");
    expect(state.selectedServiceId).toBe("rank-boost");
  });

  it("home resets every selection and draft value", () => {
    const state = reduceBotPreview(
      {
        ...createInitialBotPreviewState(),
        screen: "draft",
        selectedGameId: "pubg-mobile",
        selectedServiceId: "rank-boost",
        draftId: "DEMO-pubg-mobile-rank-boost",
      },
      { type: "HOME" },
    );
    expect(state).toEqual(createInitialBotPreviewState());
  });
});
