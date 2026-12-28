"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SYNTHETIC_EVENT_DURATION_MS = void 0;
/**
 * Length of the calendar block given to every game.
 *
 * Providers do not supply an authoritative end time, so the block is a fixed
 * display length. Google Calendar events and the personalized ICS feed share
 * this one value, so the same game occupies the same time slot in both.
 * Changing it moves DTEND / end.dateTime only; UIDs and DTSTART are untouched.
 */
exports.SYNTHETIC_EVENT_DURATION_MS = 2 * 60 * 60 * 1000;
//# sourceMappingURL=eventDuration.js.map