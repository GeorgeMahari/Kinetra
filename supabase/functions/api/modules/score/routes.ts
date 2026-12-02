/** /score: the Physical Score (one number, 0–100) and how it is made up. */
import { route } from "../../core/http.ts";
import { currentUser, userOf } from "../auth/deps.ts";
import * as service from "./service.ts";

route({
  method: "GET", path: "/api/v1/score", deps: [currentUser],
  handler: (ctx) => service.physicalScore(ctx.db, userOf(ctx)),
});
