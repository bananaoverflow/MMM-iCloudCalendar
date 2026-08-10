/*
 *  MagicMirror²
 *  Module: MMM-iCloudCalendar
 * 
 *  By BananaOverflow 
 *  https://github.com/BananaOverflow/MMM-iCloudCalendar
 *  MIT Licensed.
 */
 
Module.register("MMM-iCloudCalendar", {
  defaults: {
    username: "",
    password: "",
    fetchInterval: 30 * 60 * 1000,
    maxPastDays: 30,
    maxFutureDays: 30,
    calendars: [],
    debug: false
  },

  start: function () {
    this.sendSocketNotification("ICLOUD_INIT", this.config);
  },

  socketNotificationReceived: function (notification, payload) {
    if (notification === "ICLOUD_ERROR") {
      Log.error(`${payload.id} - ${payload.message}`);
    }
    
    if (notification === "CALENDAR_UPDATED") {
      this.sendNotification("FETCH_CALENDAR", { url: payload.url });
    }
  },

  getDom: function () {
    return document.createElement("div");
  },
});