"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiSportsBaseballClient = exports.ApiSportsBaseballError = exports.APISPORTS_BASEBALL_BASE_URL = void 0;
exports.parseGames = parseGames;
const axios_1 = __importDefault(require("axios"));
/**
 * API-SPORTS API-BASEBALL client (NPB first).
 *
 * Built before any real response was seen (no key yet, 2026-12-14). The
 * shapes below are the minimum this repo needs and are validated at runtime;
 * anything that does not match is rejected, never guessed. Confirm against
 * the dry-run output of scripts/fetchNpbGamesFromApiSports.js before a sync
 * uses it.
 */
exports.APISPORTS_BASEBALL_BASE_URL = "https://v1.baseball.api-sports.io";
class ApiSportsBaseballError extends Error {
    constructor(kind, message, status, providerErrors) {
        super(message);
        this.kind = kind;
        this.status = status;
        this.providerErrors = providerErrors;
        this.name = "ApiSportsBaseballError";
    }
}
exports.ApiSportsBaseballError = ApiSportsBaseballError;
/** Envelope `errors` keys seen in API-SPORTS responses and what they mean here. */
const ERROR_KIND_BY_KEY = Object.freeze({
    token: "auth",
    plan: "plan_restricted",
    requests: "rate_limited",
    rateLimit: "rate_limited",
});
class ApiSportsBaseballClient {
    constructor(apiKey, http = axios_1.default, timeoutMs = 15000) {
        this.apiKey = apiKey;
        this.http = http;
        this.timeoutMs = timeoutMs;
        if (!apiKey)
            throw new Error("API-SPORTS key is required");
    }
    async leagues(params = {}) {
        const items = await this.request("/leagues", params);
        return items.map((item, index) => {
            const league = normalizeLeague(item);
            if (!league)
                throw new ApiSportsBaseballError("invalid_response", `Invalid league at index ${index}`);
            return league;
        });
    }
    async teams(params) {
        const items = await this.request("/teams", params);
        return items.map((item, index) => {
            const team = normalizeTeam(item);
            if (!team)
                throw new ApiSportsBaseballError("invalid_response", `Invalid team at index ${index}`);
            return team;
        });
    }
    async games(params) {
        return parseGames(await this.request("/games", params));
    }
    async request(path, params) {
        let body;
        try {
            const response = await this.http.get(`${exports.APISPORTS_BASEBALL_BASE_URL}${path}`, {
                headers: { "x-apisports-key": this.apiKey },
                params,
                timeout: this.timeoutMs,
            });
            body = response.data;
        }
        catch (error) {
            const candidate = error;
            const status = candidate.response?.status;
            if (status === 429)
                throw new ApiSportsBaseballError("rate_limited", "API-SPORTS rate limit exceeded", 429);
            if (status === 401 || status === 403)
                throw new ApiSportsBaseballError("auth", `API-SPORTS rejected the key (${status})`, status);
            if (candidate.code === "ECONNABORTED" || candidate.code === "ETIMEDOUT") {
                throw new ApiSportsBaseballError("timeout", "API-SPORTS request timed out");
            }
            throw new ApiSportsBaseballError("http", `API-SPORTS request failed${status ? ` (${status})` : ""}`, status);
        }
        if (!body || typeof body !== "object") {
            throw new ApiSportsBaseballError("invalid_response", "API-SPORTS response is not an object");
        }
        const envelope = body;
        const errors = providerErrors(envelope.errors);
        if (errors === undefined) {
            throw new ApiSportsBaseballError("invalid_response", "API-SPORTS errors field has an unexpected shape");
        }
        const keys = Object.keys(errors);
        if (keys.length > 0) {
            const kind = keys.map((key) => ERROR_KIND_BY_KEY[key]).find((value) => value !== undefined) ?? "provider_error";
            throw new ApiSportsBaseballError(kind, `API-SPORTS error: ${keys.map((k) => `${k}: ${errors[k]}`).join("; ")}`, undefined, errors);
        }
        if (!Array.isArray(envelope.response)) {
            throw new ApiSportsBaseballError("invalid_response", "API-SPORTS response field is not an array");
        }
        return envelope.response;
    }
}
exports.ApiSportsBaseballClient = ApiSportsBaseballClient;
/** `errors` is `[]` when empty and an object of messages otherwise. */
function providerErrors(value) {
    if (value === undefined || value === null)
        return {};
    if (Array.isArray(value)) {
        if (value.length === 0)
            return {};
        return Object.fromEntries(value.map((message, index) => [String(index), String(message)]));
    }
    if (typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, String(v)]));
    }
    return undefined;
}
function parseGames(items) {
    const games = [];
    const rejected = [];
    items.forEach((item, index) => {
        const result = normalizeGame(item);
        if (typeof result === "string")
            rejected.push({ index, reason: result });
        else
            games.push(result);
    });
    return { games, rejected };
}
function isObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}
function normalizeTeam(value) {
    // /teams items may be the team itself or wrap it as { team: {...} }.
    const candidate = isObject(value) && isObject(value.team) ? value.team : value;
    if (!isObject(candidate))
        return undefined;
    const { id, name } = candidate;
    if (!Number.isSafeInteger(id) || typeof name !== "string" || name.trim() === "")
        return undefined;
    return { id: id, name };
}
function normalizeLeague(value) {
    if (!isObject(value))
        return undefined;
    const { id, name, type, country, seasons } = value;
    if (!Number.isSafeInteger(id) || typeof name !== "string")
        return undefined;
    const countryName = isObject(country) && typeof country.name === "string" ? country.name :
        typeof country === "string" ? country : undefined;
    const seasonYears = Array.isArray(seasons) ?
        seasons.map((s) => (isObject(s) ? Number(s.season) : Number(s))).filter((n) => Number.isSafeInteger(n)) : [];
    return {
        id: id,
        name,
        ...(typeof type === "string" ? { type } : {}),
        ...(countryName ? { country: countryName } : {}),
        seasons: seasonYears,
    };
}
function normalizeScore(value) {
    if (value === undefined)
        return undefined;
    if (value === null)
        return null;
    // Baseball scores may be nested as { total, hits, errors, innings }.
    const total = isObject(value) ? value.total : value;
    if (total === null || total === undefined)
        return null;
    return Number.isSafeInteger(total) && total >= 0 ? total : "invalid";
}
function normalizeGame(value) {
    if (!isObject(value))
        return "not an object";
    const { id, date, timestamp, status, league, teams, scores } = value;
    if (!Number.isSafeInteger(id) && !(typeof id === "string" && /^\d+$/.test(id)))
        return "missing game id";
    if (typeof date !== "string")
        return "missing date";
    if (!isObject(status) || typeof status.short !== "string" || status.short === "")
        return "missing status.short";
    if (!isObject(league) || !Number.isSafeInteger(league.id) || typeof league.name !== "string")
        return "missing league";
    if (!isObject(teams))
        return "missing teams";
    const homeTeam = normalizeTeam(teams.home);
    const awayTeam = normalizeTeam(teams.away);
    if (!homeTeam || !awayTeam)
        return "missing home/away team";
    if (homeTeam.id === awayTeam.id)
        return "home and away are the same team";
    const home = normalizeScore(isObject(scores) ? scores.home : undefined);
    const away = normalizeScore(isObject(scores) ? scores.away : undefined);
    if (home === "invalid" || away === "invalid")
        return "invalid score";
    return {
        id: String(id),
        date,
        ...(Number.isSafeInteger(timestamp) ? { timestamp: timestamp } : {}),
        status: { short: status.short, ...(typeof status.long === "string" ? { long: status.long } : {}) },
        league: {
            id: league.id,
            name: league.name,
            ...(typeof league.season === "number" || typeof league.season === "string" ? { season: league.season } : {}),
        },
        homeTeam,
        awayTeam,
        ...(home !== undefined ? { homeScore: home } : {}),
        ...(away !== undefined ? { awayScore: away } : {}),
    };
}
//# sourceMappingURL=apiClient.js.map