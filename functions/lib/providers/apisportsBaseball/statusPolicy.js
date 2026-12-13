"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APISPORTS_BASEBALL_STATUS_NEEDS_DECISION = exports.APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED = void 0;
exports.apiSportsBaseballGameStatus = apiSportsBaseballGameStatus;
exports.knownApiSportsBaseballStatusCodes = knownApiSportsBaseballStatusCodes;
/**
 * API-SPORTS baseball status.short → stored GameStatus.
 *
 * NOT VERIFIED against a real response yet (no key on 2026-12-14). The codes
 * are candidates taken from the API-BASEBALL documentation as recalled and
 * from the unused mapBaseballStatus in utils/timezone.ts. A sync must not
 * use this table until APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED is true,
 * which happens only after the dry-run shows every code NPB actually returns.
 *
 * Rules from docs/npb-game-data-source-review.md:
 * - rain delay / interruption during play stays live
 * - suspended (to be resumed later) is postponed, not live
 * - an unknown code rejects the game instead of defaulting to scheduled
 */
exports.APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED = false;
const STATUS_MAP = Object.freeze({
    NS: "scheduled",
    IN1: "live",
    IN2: "live",
    IN3: "live",
    IN4: "live",
    IN5: "live",
    IN6: "live",
    IN7: "live",
    IN8: "live",
    IN9: "live",
    IN: "live",
    INTR: "live",
    FT: "finished",
    POST: "postponed",
    SUSP: "postponed",
    CANC: "cancelled",
});
/**
 * Codes deliberately left out until the owner decides:
 * - ABD (abandoned): in NPB a game called before it becomes official is a
 *   no-game and is replayed (postponed), but a called game after that has a
 *   result (finished). The code alone may not tell which.
 */
exports.APISPORTS_BASEBALL_STATUS_NEEDS_DECISION = Object.freeze(["ABD"]);
function apiSportsBaseballGameStatus(short) {
    return Object.prototype.hasOwnProperty.call(STATUS_MAP, short) ? STATUS_MAP[short] : undefined;
}
function knownApiSportsBaseballStatusCodes() {
    return Object.keys(STATUS_MAP);
}
//# sourceMappingURL=statusPolicy.js.map