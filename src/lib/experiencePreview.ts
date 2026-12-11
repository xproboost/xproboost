export type ExperienceScreen =
  | "home"
  | "catalog"
  | "services"
  | "service"
  | "orders"
  | "account"
  | "help"
  | "support"
  | "draft";

export type PreviewService = {
  id: string;
  name: string;
  description: string;
  deliveryLabel: string;
};

export type PreviewGame = {
  id: string;
  name: string;
  subtitle: string;
  emoji: string;
  accent: string;
  services: PreviewService[];
};

export const previewGames: PreviewGame[] = [
  {
    id: "pubg-mobile",
    name: "PUBG Mobile",
    subtitle: "رفع الرتبة وتطوير الأداء",
    emoji: "🎯",
    accent: "from-amber-500/25 to-orange-950/30",
    services: [
      { id: "rank-boost", name: "رفع الرتبة", description: "خطة تجريبية للوصول إلى الرتبة المستهدفة وتحسين مستوى اللعب.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
      { id: "kd-coaching", name: "تدريب وتحسين الأداء", description: "مراجعة أسلوب اللعب وتطوير القرارات والاشتباكات.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
    ],
  },
  {
    id: "mobile-legends",
    name: "Mobile Legends: Bang Bang",
    subtitle: "ترتيب ومهارات الأبطال",
    emoji: "⚔️",
    accent: "from-sky-500/25 to-indigo-950/30",
    services: [
      { id: "rank-boost-mlbb", name: "رفع الرتبة", description: "مساعدة تجريبية في التقدم داخل التصنيف وتحسين نتائج المباريات.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
      { id: "emblem-coaching", name: "تدريب احترافي", description: "تطوير اختيار الأبطال والبناء والتكتيكات المناسبة.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
    ],
  },
  {
    id: "free-fire",
    name: "Free Fire",
    subtitle: "تطوير المستوى والمهام",
    emoji: "🔥",
    accent: "from-rose-500/25 to-red-950/30",
    services: [
      { id: "rank-boost-freefire", name: "رفع الرتبة", description: "خطة تجريبية لتحسين الترتيب والتقدم في الموسم.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
      { id: "training-session", name: "جلسة تدريب", description: "تطوير الحركة والتصويب واتخاذ القرار داخل المواجهات.", deliveryLabel: "يُحدد بعد اعتماد الخدمة" },
    ],
  },
];

export type BotPreviewState = {
  screen: ExperienceScreen;
  selectedGameId: string | null;
  selectedServiceId: string | null;
  draftId: string | null;
  playerTag: string;
  history: ExperienceScreen[];
};

export type BotPreviewAction =
  | { type: "OPEN_CATALOG" }
  | { type: "OPEN_ORDERS" }
  | { type: "OPEN_ACCOUNT" }
  | { type: "OPEN_HELP" }
  | { type: "OPEN_SUPPORT" }
  | { type: "SELECT_GAME"; gameId: string }
  | { type: "SELECT_SERVICE"; serviceId: string }
  | { type: "SET_PLAYER_TAG"; value: string }
  | { type: "CREATE_DRAFT" }
  | { type: "BACK" }
  | { type: "HOME" };

export function createInitialBotPreviewState(): BotPreviewState {
  return {
    screen: "home",
    selectedGameId: null,
    selectedServiceId: null,
    draftId: null,
    playerTag: "",
    history: [],
  };
}

function navigate(state: BotPreviewState, screen: ExperienceScreen, updates: Partial<BotPreviewState> = {}): BotPreviewState {
  return { ...state, ...updates, screen, history: [...state.history, state.screen].slice(-20) };
}

export function getBotPreviewScreen(state: BotPreviewState): ExperienceScreen {
  return state.screen;
}

export function reduceBotPreview(
  state: BotPreviewState,
  action: BotPreviewAction,
): BotPreviewState {
  switch (action.type) {
    case "OPEN_CATALOG":
      return navigate(state, "catalog", { draftId: null });
    case "OPEN_ORDERS":
      return navigate(state, "orders");
    case "OPEN_ACCOUNT":
      return navigate(state, "account");
    case "OPEN_HELP":
      return navigate(state, "help");
    case "OPEN_SUPPORT":
      return navigate(state, "support");
    case "SELECT_GAME": {
      const game = previewGames.find((item) => item.id === action.gameId);
      if (!game || state.screen !== "catalog") return state;
      return navigate(state, "services", {
        selectedGameId: game.id,
        selectedServiceId: null,
        draftId: null,
        playerTag: "",
      });
    }
    case "SELECT_SERVICE": {
      const game = previewGames.find((item) => item.id === state.selectedGameId);
      const service = game?.services.find((item) => item.id === action.serviceId);
      if (!game || !service || state.screen !== "services") return state;
      return navigate(state, "service", {
        selectedServiceId: service.id,
        draftId: null,
        playerTag: "",
      });
    }
    case "SET_PLAYER_TAG":
      if (state.screen !== "service") return state;
      return { ...state, playerTag: action.value.slice(0, 80) };
    case "CREATE_DRAFT": {
      const game = previewGames.find((item) => item.id === state.selectedGameId);
      const service = game?.services.find((item) => item.id === state.selectedServiceId);
      if (!game || !service || state.screen !== "service" || state.playerTag.trim().length < 2) return state;
      return navigate(state, "draft", {
        draftId: `DEMO-${game.id}-${service.id}`,
      });
    }
    case "BACK": {
      const previous = state.history[state.history.length - 1];
      if (!previous) return createInitialBotPreviewState();
      return {
        ...state,
        screen: previous,
        draftId: previous === "draft" ? state.draftId : null,
        history: state.history.slice(0, -1),
      };
    }
    case "HOME":
      return createInitialBotPreviewState();
    default:
      return state;
  }
}
