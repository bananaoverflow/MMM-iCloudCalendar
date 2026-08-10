/*
 *  MagicMirror²
 *  Module: MMM-iCloudCalendar
 * 
 *  By BananaOverflow 
 *  https://github.com/BananaOverflow/MMM-iCloudCalendar
 *  MIT Licensed.
 */

const fs = require("fs");
const path = require("path");
const NodeHelper = require("node_helper");
const { DAVClient } = require("tsdav");
const ical = require("node-ical");

const TIMEOUT_MS = 10000;

// Rejects if the promise takes too long, so a network issue doesn't hang forever
function timeout(promise, label) {
  let timer;

  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} Timed out. Please check your network connection`)), TIMEOUT_MS);
  });

  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

module.exports = NodeHelper.create({
  start: function () {
    this.timer = null;
    this.debug = false;
  },

  debugLog: function (...args) {
    if (this.debug) console.log(...args);
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification !== "ICLOUD_INIT") return;

    this.username = payload.username;
    this.password = payload.password;
    this.calendars = payload.calendars;
    this.maxPastDays = payload.maxPastDays;
    this.maxFutureDays = payload.maxFutureDays;
    this.debug = !!payload.debug;

    this.debugLog(
      `Config (user: ${this.username || "(none)"}, calendars: ${this.calendars.length}, ` +
        `fetchInterval: ${payload.fetchInterval}ms, maxPastDays: ${this.maxPastDays ?? "none"}, maxFutureDays: ${this.maxFutureDays ?? "none"})`
    );

    if (this.timer) return; // already running

    this.sync();
    this.timer = setInterval(() => this.sync(), payload.fetchInterval);
  },

  // Logs in once, then syncs every configured calendar with that login
  sync: async function () {
    if (!this.username || !this.password) {
      console.error("No username and/or password set in config");
      return;
    }

    this.debugLog("Starting sync");

    try {
      const client = new DAVClient({
        serverUrl: "https://caldav.icloud.com/",
        credentials: { username: this.username, password: this.password },
        authMethod: "Basic",
        defaultAccountType: "caldav",
      });

      this.debugLog("Logging in...");
      await timeout(client.login(), "login");
      this.debugLog("Login successful, fetching calendar list...");

      const davCalendars = await timeout(client.fetchCalendars(), "fetchCalendars");

      console.log(`Found calendars: [${davCalendars.map((c) => c.displayName).join(", ")}]`);

      for (const cal of this.calendars) {
        await this.syncOne(client, davCalendars, cal);
      }
    } catch (error) {
      console.error(`Sync failed: ${error.message}`);
      if (this.debug) console.error(error);
      this.sendSocketNotification("ICLOUD_ERROR", { id: "account", message: error.message });
    }
  },

  syncOne: async function (client, davCalendars, cal) {
    const label = cal.calendarName || "(first calendar)";

    if (!cal.filePath) {
      this.debugLog(`${label}: No filePath set - skipping`);
      return;
    }

    try {
      const target = cal.calendarName ? davCalendars.find((c) => c.displayName === cal.calendarName) : davCalendars[0];

      if (!target) {
        console.error(`Calendar "${cal.calendarName}" not found`);
        this.sendSocketNotification("ICLOUD_ERROR", { id: label, message: "Calendar not found" });
        return;
      }

      this.debugLog(`${label}: Matched iCloud calendar "${target.displayName}"`);

      const objects = await timeout(client.fetchCalendarObjects({ calendar: target }), `fetch ${label}`);
      this.debugLog(`${label}: Fetched ${objects.length} entries`);

      const filtered = this.filterByDate(objects, label);
      const count = this.saveIcsFile(cal.filePath, filtered);

      console.log(`${label}: Synced ${count} events`);

      // Sends a notification to the calendar module to reread the file
      if (cal.broadcastUpdate !== false && cal.calendarUrl) {
        this.sendSocketNotification("CALENDAR_UPDATED", { url: cal.calendarUrl });
        this.debugLog(`${label}: Notified calendar module for ${cal.calendarUrl}`);
      }
    } catch (error) {
      console.error(`${label} failed: ${error.message}`);
      if (this.debug) console.error(error);
      this.sendSocketNotification("ICLOUD_ERROR", { id: label, message: error.message });
    }
  },

  // Keeps events inside the configured date range. Recurring events use
  // their RRULE, since a single DTSTART doesn't tell us where the series lands
  filterByDate: function (objects, label) {
    if (this.maxPastDays == null && this.maxFutureDays == null) return objects;

    const now = Date.now();
    const rangeStart = this.maxPastDays != null ? now - this.maxPastDays * 86400000 : -8640000000000000;
    const rangeEnd = this.maxFutureDays != null ? now + this.maxFutureDays * 86400000 : 8640000000000000;

    const filtered = objects.filter((obj) => {
      const parsed = ical.parseICS(obj.data);
      return Object.values(parsed).some((event) => {
        if (event.type !== "VEVENT") return false;

        if (event.rrule) {
          return event.rrule.between(new Date(rangeStart), new Date(rangeEnd), true).length > 0;
        }

        if (!event.start) return true; // malformed - keep rather than silently drop it

        const start = event.start.getTime();
        const end = event.end ? event.end.getTime() : start;
        return end >= rangeStart && start <= rangeEnd;
      });
    });

    this.debugLog(`${label}: Dropped ${objects.length - filtered.length} of ${objects.length} entries because outside of date range`);

    return filtered;
  },

  // Pulls the VEVENT blocks out of the fetched objects and writes them into one .ics file
  saveIcsFile: function (filePath, objects) {
    const resolved = path.isAbsolute(filePath) ? filePath : path.join(__dirname, filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });

    const events = objects
      .map((obj) => (obj.data.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || []).join("\n"))
      .filter(Boolean)
      .join("\n");

    const count = (events.match(/BEGIN:VEVENT/g) || []).length;
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//MMM-iCloudCalendar//EN\n${events}\nEND:VCALENDAR`;

    fs.writeFileSync(resolved, ics);
    return count;
  },

  stop: function () {
    if (this.timer) clearInterval(this.timer);
  },
});