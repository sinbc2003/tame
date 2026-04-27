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
    wsPath: "",
  };

  // ---------- WebSocket — tame.shared 백엔드 ----------
  var ws = null;
  var wsReady = false;
  var wsQueue = [];
  var subscriptions = {};      // key -> [callbacks]
  var answerListeners = [];    // [callbacks]
  var pendingGets = {};        // key -> [resolvers]
  var lastValues = {};         // key -> value (cache)
  var studentId = "anon-" + Math.random().toString(36).slice(2, 8);

  function wsConnect() {
    if (!cfg.wsPath) return;
    var proto = location.protocol === "https:" ? "wss:" : "ws:";
    var url = proto + "//" + location.host + cfg.wsPath;
    try {
      ws = new WebSocket(url);
    } catch (_e) {
      return;
    }
    ws.onopen = function () {
      wsReady = true;
      while (wsQueue.length) ws.send(wsQueue.shift());
      Object.keys(subscriptions).forEach(function (k) {
        wsSend({ type: "subscribe", key: k });
      });
    };
    ws.onmessage = function (ev) {
      try {
        var msg = JSON.parse(ev.data);
        if (msg.type === "hello" && msg.studentId) {
          studentId = msg.studentId;
        } else if (msg.type === "update") {
          lastValues[msg.key] = msg.value;
          (subscriptions[msg.key] || []).forEach(function (cb) {
            try { cb(msg.value); } catch (_e) { /* ignore */ }
          });
          (pendingGets[msg.key] || []).forEach(function (r) { r(msg.value); });
          pendingGets[msg.key] = [];
        } else if (msg.type === "answer" && msg.entry) {
          answerListeners.forEach(function (cb) {
            try { cb(msg.entry); } catch (_e) { /* ignore */ }
          });
        }
      } catch (_e) { /* ignore */ }
    };
    ws.onclose = function () {
      wsReady = false;
      ws = null;
      // 재연결 (5s, 학생이 잠깐 끊겼다 돌아올 수 있음)
      setTimeout(wsConnect, 5000);
    };
    ws.onerror = function () { /* close 콜백에서 재시도 */ };
  }

  function wsSend(obj) {
    var s = JSON.stringify(obj);
    if (wsReady && ws) {
      try { ws.send(s); } catch (_e) { wsQueue.push(s); }
    } else {
      wsQueue.push(s);
    }
  }
  if (cfg.wsPath) wsConnect();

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
    shared: {
      set: function (key, value) {
        wsSend({ type: "set", key: key, value: value });
        lastValues[key] = value;
        return Promise.resolve();
      },
      get: function (key) {
        if (key in lastValues) return Promise.resolve(lastValues[key]);
        // 구독으로 다음 update를 기다림 (서버는 subscribe 시 현재 값 즉시 전송)
        return new Promise(function (resolve) {
          if (!pendingGets[key]) pendingGets[key] = [];
          pendingGets[key].push(resolve);
          if (!subscriptions[key]) {
            subscriptions[key] = [];
            wsSend({ type: "subscribe", key: key });
          }
          // 1.5s 안에 못 오면 null
          setTimeout(function () {
            var arr = pendingGets[key] || [];
            var i = arr.indexOf(resolve);
            if (i >= 0) { arr.splice(i, 1); resolve(null); }
          }, 1500);
        });
      },
      list: function () {
        return Promise.resolve(Object.keys(lastValues));
      },
      subscribe: function (key, cb) {
        if (!subscriptions[key]) {
          subscriptions[key] = [];
          wsSend({ type: "subscribe", key: key });
        }
        subscriptions[key].push(cb);
        if (key in lastValues) {
          try { cb(lastValues[key]); } catch (_e) { /* ignore */ }
        }
        return function () {
          var arr = subscriptions[key] || [];
          var i = arr.indexOf(cb);
          if (i >= 0) arr.splice(i, 1);
        };
      },
      submitAnswer: function (payload) {
        wsSend({ type: "submitAnswer", payload: payload });
        return Promise.resolve();
      },
      listAnswers: function () {
        // 학생 측은 응답 목록 조회 권한 없음 (교사 전용)
        return reject("PERMISSION_DENIED", "answers list is teacher-only");
      },
      onAnswer: function (cb) {
        // 학생 측은 응답 푸시 못 받음 (교사 전용)
        // (교사도 학생 모드로 접속할 수 있어 무해하지만, listAnswers와 일관성 위해 빈 unsubscribe)
        void cb;
        return function () { /* noop */ };
      },
      clearAnswers: function () {
        return reject("PERMISSION_DENIED", "clearAnswers is teacher-only");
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
