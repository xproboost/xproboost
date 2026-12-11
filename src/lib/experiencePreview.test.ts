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
      history: [],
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

    const ready = reduceBotPreview(state, { type: "SET_PLAYER_TAG", value: "Player-123" });
    const draft = reduceBotPreview(ready, { type: "CREATE_DRAFT" });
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

  it("returns to the actual previous menu from help and support screens", () => {
    let state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_ORDERS" });
    state = reduceBotPreview(state, { type: "OPEN_HELP" });
    expect(reduceBotPreview(state, { type: "BACK" }).screen).toBe("orders");
    state = reduceBotPreview(state, { type: "OPEN_SUPPORT" });
    expect(reduceBotPreview(state, { type: "BACK" }).screen).toBe("orders");
  });

  it("preserves a draft when the user opens help and returns", () => {
    let state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    state = reduceBotPreview(state, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    state = reduceBotPreview(state, { type: "SELECT_SERVICE", serviceId: "rank-boost" });
    state = reduceBotPreview(state, { type: "SET_PLAYER_TAG", value: "Player-123" });
    state = reduceBotPreview(state, { type: "CREATE_DRAFT" });
    state = reduceBotPreview(state, { type: "OPEN_HELP" });
    state = reduceBotPreview(state, { type: "BACK" });
    expect(state.screen).toBe("draft");
    expect(state.draftId).toBe("DEMO-pubg-mobile-rank-boost");
    expect(state.selectedGameId).toBe("pubg-mobile");
  });

  it("bounds navigation history to the latest twenty screens", () => {
    let state = createInitialBotPreviewState();
    for (let index = 0; index < 30; index += 1) {
      state = reduceBotPreview(state, { type: "OPEN_HELP" });
    }
    expect(state.history).toHaveLength(20);
  });

  it("requires a player identifier before creating a bot order draft", () => {
    let state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    state = reduceBotPreview(state, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    state = reduceBotPreview(state, { type: "SELECT_SERVICE", serviceId: "rank-boost" });
    expect(reduceBotPreview(state, { type: "CREATE_DRAFT" })).toEqual(state);
    state = reduceBotPreview(state, { type: "SET_PLAYER_TAG", value: "A" });
    expect(reduceBotPreview(state, { type: "CREATE_DRAFT" })).toEqual(state);
  });

  it("limits player identifiers and includes them in the local draft state", () => {
    let state = reduceBotPreview(createInitialBotPreviewState(), { type: "OPEN_CATALOG" });
    state = reduceBotPreview(state, { type: "SELECT_GAME", gameId: "pubg-mobile" });
    state = reduceBotPreview(state, { type: "SELECT_SERVICE", serviceId: "rank-boost" });
    state = reduceBotPreview(state, { type: "SET_PLAYER_TAG", value: "P".repeat(100) });
    expect(state.playerTag).toHaveLength(80);
    state = reduceBotPreview(state, { type: "CREATE_DRAFT" });
    expect(state.screen).toBe("draft");
    expect(state.playerTag).toHaveLength(80);
  });
});
