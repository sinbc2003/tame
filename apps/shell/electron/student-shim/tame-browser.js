/**
 * tame-browser.js — 학생 측 브라우저용 window.tame shim.
 * 실제 SDK(@tame/sdk)와 시그니처 호환. 시스템 자원 접근 메서드는 stub 또는 disabled.
 *
 * 주입 방식: student-server가 ui.html의 <head>에 다음을 삽입한다:
 *   <script>window.__tameCfg = {...};</script>
 *   <script src="/__tame/shim.js"></script>
 */
(function () {
  "use strict";

  var cfg = window.__tameCfg || {
    appId: "unknown",
    version: "0.0.0",
    tier: 1,
    locale: "ko",
    audience: "students",
    token: "",
  };

  function reject(code, msg) {
    var err = new Error(code + ": " + msg);
    err.code = code;
    return Promise.reject(err);
  }

  function ssKey(k) { return "tame:" + cfg.appId + ":" + k; }

  function readJSON(k) {
    try { var v = sessionStorage.getItem(ssKey(k)); return v == null ? null : JSON.parse(v); }
    catch (_e) { return null; }
  }
  function writeJSON(k, v) {
    try { sessionStorage.setItem(ssKey(k), JSON.stringify(v)); } catch (_e) { }
  }

  var manifestPromise = null;
  function fetchManifest() {
    if (!manifestPromise) {
      manifestPromise = fetch("/__tame/manifest.json", { credentials: "omit" })
        .then(function (r) { return r.json(); })
        .catch(function () { return null; });
    }
    return manifestPromise;
  }

  var listeners = {};
  function emit(name) {
    var arr = listeners[name] || [];
    for (var i = 0; i < arr.length; i++) {
      try { arr[i](); } catch (_e) { /* ignore */ }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(function () { emit("activate"); }, 0);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") emit("beforeClose");
  });

  var api = {
    app: {
      id: cfg.appId,
      version: cfg.version,
      tier: cfg.tier,
      dataDir: "(student session)",
      locale: cfg.locale,
      audience: cfg.audience,
      getConfig: function (k) { return Promise.resolve(readJSON("__cfg:" + k)); },
      setConfig: function (k, v) { writeJSON("__cfg:" + k, v); return Promise.resolve(); },
      reload: function () { window.location.reload(); return Promise.resolve(); },
      close: function () { window.close(); return Promise.resolve(); },
      manifest: fetchManifest,
    },
    storage: {
      get: function (k) { return Promise.resolve(readJSON(k)); },
      set: function (k, v) { writeJSON(k, v); return Promise.resolve(); },
      delete: function (k) { sessionStorage.removeItem(ssKey(k)); return Promise.resolve(); },
      list: function (prefix) {
        var pre = "tame:" + cfg.appId + ":";
        var keys = [];
        for (var i = 0; i < sessionStorage.length; i++) {
          var key = sessionStorage.key(i);
          if (key && key.indexOf(pre) === 0) {
            var k = key.slice(pre.length);
            if (!prefix || k.indexOf(prefix) === 0) keys.push(k);
          }
        }
        return Promise.resolve(keys);
      },
      clear: function () {
        var pre = "tame:" + cfg.appId + ":";
        var rm = [];
        for (var i = 0; i < sessionStorage.length; i++) {
          var key = sessionStorage.key(i);
          if (key && key.indexOf(pre) === 0) rm.push(key);
        }
        rm.forEach(function (k) { sessionStorage.removeItem(k); });
        return Promise.resolve();
      },
    },
    fs: {
      pickOpenFile: function () { return reject("PERMISSION_DENIED", "학생 측은 임의 파일 읽기 불가"); },
      pickOpenFiles: function () { return reject("PERMISSION_DENIED", "학생 측은 임의 파일 읽기 불가"); },
      pickFolder: function () { return reject("PERMISSION_DENIED", "학생 측은 폴더 접근 불가"); },
      pickSaveFile: function (opts) {
        return Promise.resolve({
          id: "browser-save",
          name: (opts && opts.suggestedName) || "result",
          path: "(download)",
          size: 0,
        });
      },
      readText: function () { return reject("PERMISSION_DENIED", "학생 측 fs 읽기 불가"); },
      readBytes: function () { return reject("PERMISSION_DENIED", "학생 측 fs 읽기 불가"); },
      writeText: function (handle, text) {
        triggerDownload(handle.name || "result.txt", new Blob([text], { type: "text/plain;charset=utf-8" }));
        return Promise.resolve();
      },
      writeBytes: function (handle, bytes) {
        triggerDownload(handle.name || "result.bin", new Blob([bytes], { type: "application/octet-stream" }));
        return Promise.resolve();
      },
      tempDir: function () { return reject("PERMISSION_DENIED", "학생 측은 tempDir 불가"); },
    },
    dialog: {
      alert: function (opts) {
        var msg = typeof opts === "string" ? opts : (opts && opts.message) || "";
        window.alert(msg);
        return Promise.resolve();
      },
      confirm: function (opts) {
        var msg = typeof opts === "string" ? opts : (opts && opts.message) || "";
        return Promise.resolve(window.confirm(msg));
      },
      prompt: function (opts) {
        var o = typeof opts === "string" ? { message: opts } : (opts || {});
        var msg = o.message || o.placeholder || "";
        var def = o.defaultValue == null ? "" : o.defaultValue;
        var ans = window.prompt(msg, def);
        return Promise.resolve(ans);
      },
    },
    clipboard: {
      readText: function () {
        if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText();
        return reject("PERMISSION_DENIED", "clipboard read 불가");
      },
      writeText: function (text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
        return reject("PERMISSION_DENIED", "clipboard write 불가");
      },
    },
    print: {
      print: function () { window.print(); return Promise.resolve(true); },
    },
    network: {
      fetch: function () { return reject("PERMISSION_DENIED", "Tier 2 (학생 측 미허용)"); },
    },
    shell: {
      exec: function () { return reject("PERMISSION_DENIED", "Tier 2 (학생 측 미허용)"); },
    },
    notify: {
      show: function (opts) {
        if (!("Notification" in window)) return Promise.resolve();
        if (Notification.permission === "granted") {
          new Notification(opts.title, { body: opts.body });
        } else if (Notification.permission !== "denied") {
          Notification.requestPermission().then(function (p) {
            if (p === "granted") new Notification(opts.title, { body: opts.body });
          });
        }
        return Promise.resolve();
      },
    },
    log: {
      debug: function (m, meta) { console.debug("[tame]", m, meta); },
      info:  function (m, meta) { console.info("[tame]", m, meta); },
      warn:  function (m, meta) { console.warn("[tame]", m, meta); },
      error: function (m, meta) { console.error("[tame]", m, meta); },
    },
    i18n: {
      locale: cfg.locale,
      t: function (key) { return key; },
    },
    events: {
      on: function (event, cb) {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(cb);
        return function () {
          var arr = listeners[event] || [];
          var i = arr.indexOf(cb);
          if (i >= 0) arr.splice(i, 1);
        };
      },
    },
  };

  function triggerDownload(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  Object.defineProperty(window, "tame", { value: api, writable: false, configurable: false });
})();
