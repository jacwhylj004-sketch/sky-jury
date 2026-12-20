/* Sky Jury: the Update button. The Android app does the checking and downloading (Updater.java), the same way as
 * Lamplight Bible; this keeps track of what is happening so the screens can show it. */
(function (root) {
  "use strict";
  var APP = root.AndroidApp || null;
  var state = { checking: false, newer: null, progress: null, message: "", asked: false };
  var changed = function () {};
  function info() { try { return APP && APP.info ? JSON.parse(APP.info()) : { name: "", build: 0 }; } catch (e) { return { name: "", build: 0 }; } }

  function check(asked) {
    if (state.checking || state.progress) return;
    state.asked = !!asked; state.message = "";
    if (!APP || !APP.check) { state.message = "Updates arrive in the Android app."; return changed(); }
    if (!navigator.onLine) { if (asked) state.message = "Connect to the internet to check for updates."; return changed(); }
    state.checking = true; changed();
    APP.check();
  }
  /* Once when the app is opened, but no more than every six hours. The list it fetches is a few KB. */
  function quietly() {
    var last = +localStorage.getItem("sj.lastUpdateCheck") || 0;
    if (!APP || !APP.check || Date.now() - last < 6 * 36e5) return;
    check(false);
  }
  root.updateResult = function (r) {
    state.checking = false; state.progress = null;
    if (r.state === "newer") { state.newer = r; localStorage.removeItem("sj.lastUpdateCheck"); }
    else if (r.state === "current") { state.newer = null; localStorage.setItem("sj.lastUpdateCheck", Date.now()); if (state.asked) state.message = "You have the newest version."; }
    else if (state.asked) state.message = r.message || "The update did not work. Try again later.";
    changed();
  };
  root.updateProgress = function (done, total) { state.progress = { done: done, total: total }; changed(); };
  function install() {
    if (!state.newer || state.progress) return;
    state.asked = true; state.message = ""; state.progress = { done: 0, total: 1 }; changed();
    APP.install(); // the screens open again by themselves on the new version
  }
  root.SJUpdate = { state: state, info: info, check: check, quietly: quietly, install: install,
    revert: function () { if (APP && APP.revert) APP.revert(); }, listen: function (f) { changed = f; } };
})(this);
