import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listGames from "./tools/list_games";
import getGame from "./tools/get_game";
import listServices from "./tools/list_services";
import getMyProfile from "./tools/get_my_profile";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "xproboost-mcp",
  title: "XproBOOST",
  version: "0.1.0",
  instructions:
    "Tools for the XproBOOST gaming boost platform. Use `list_games` to browse supported games, `get_game` for full details of a single game by id, `list_services` to see boosting/top-up services, and `get_my_profile` to fetch the signed-in user's profile and role.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listGames, getGame, listServices, getMyProfile],
});
