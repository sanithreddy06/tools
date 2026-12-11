/*
 * Workbench Android app: Web Speech API backed by Android's own speech services.
 * Android WebView doesn't provide speech recognition or speech synthesis to pages,
 * so the app injects these before the page's scripts run. They talk to the app
 * through the WorkbenchNative message port (see SpeechBridge.kt).
 */
(function () {
  "use strict";
  var port = window.WorkbenchNative;
  if (!port || window.__workbenchSpeech) return;
  window.__workbenchSpeech = true;

  var handlers = {};
  port.addEventListener("message", function (e) {
    var m;
    try { m = JSON.parse(e.data); } catch { return; }
    var h = handlers[m.t];
    if (h) h(m);
  });
  function post(m) { port.postMessage(JSON.stringify(m)); }
  var seq = 0;
  function nextId() { seq += 1; return "s" + seq + "-" + Date.now().toString(36); }

  function Emitter() { this._l = {}; }
  Emitter.prototype.addEventListener = function (type, fn) { (this._l[type] = this._l[type] || []).push(fn); };
  Emitter.prototype.removeEventListener = function (type, fn) { var a = this._l[type]; if (a) { var i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } };
  function fire(target, fn, ev) {
    try { fn.call(target, ev); } catch (err) { setTimeout(function () { throw err; }); }
  }
  Emitter.prototype.dispatchEvent = function (ev) {
    var on = this["on" + ev.type];
    if (typeof on === "function") fire(this, on, ev);
    var list = (this._l[ev.type] || []).slice();
    for (var i = 0; i < list.length; i++) fire(this, list[i], ev);
    return true;
  };
  function makeEvent(type, target, extra) {
    var ev = { type: type, target: target, currentTarget: target };
    if (extra) for (var k in extra) ev[k] = extra[k];
    return ev;
  }

  /* ---------- Speech recognition ---------- */
  if (window.__WB_CAPS && window.__WB_CAPS.recognition) {
    var recognisers = {};
    handlers["sr-event"] = function (m) { var r = recognisers[m.id]; if (r) r._event(m); };
    var availWaiters = {};
    handlers["sr-available"] = function (m) { var w = availWaiters[m.id]; if (w) { delete availWaiters[m.id]; w(m.status); } };

    function result(text, isFinal) {
      var alt = { transcript: text, confidence: isFinal ? 0.9 : 0 };
      var r = [alt]; r.isFinal = isFinal; r.item = function (i) { return r[i]; };
      return r;
    }
    function resultList(arr) { var l = arr.slice(); l.item = function (i) { return l[i]; }; return l; }

    function SpeechRecognitionPolyfill() {
      Emitter.call(this);
      this.lang = document.documentElement.lang || "en-US";
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.processLocally = false;
      this.onresult = this.onerror = this.onend = this.onstart = this.onaudiostart = this.onspeechstart = this.onspeechend = this.onnomatch = null;
      this._id = null;
      this._finals = [];
    }
    SpeechRecognitionPolyfill.prototype = Object.create(Emitter.prototype);
    SpeechRecognitionPolyfill.prototype.constructor = SpeechRecognitionPolyfill;
    SpeechRecognitionPolyfill.prototype.start = function () {
      if (this._id) throw new DOMException("Recognition has already started.", "InvalidStateError");
      this._id = nextId();
      this._finals = [];
      recognisers[this._id] = this;
      post({ t: "sr-start", id: this._id, lang: this.lang, interim: !!this.interimResults, continuous: !!this.continuous, local: !!this.processLocally });
    };
    SpeechRecognitionPolyfill.prototype.stop = function () { if (this._id) post({ t: "sr-stop", id: this._id }); };
    SpeechRecognitionPolyfill.prototype.abort = function () { if (this._id) post({ t: "sr-abort", id: this._id }); };
    SpeechRecognitionPolyfill.prototype._event = function (m) {
      if (m.type === "start") {
        this.dispatchEvent(makeEvent("start", this));
        this.dispatchEvent(makeEvent("audiostart", this));
      } else if (m.type === "result") {
        var list;
        if (m.final) { this._finals.push(result(m.text, true)); list = resultList(this._finals); this.dispatchEvent(makeEvent("result", this, { resultIndex: this._finals.length - 1, results: list })); }
        else if (this.interimResults) { list = resultList(this._finals.concat([result(m.text, false)])); this.dispatchEvent(makeEvent("result", this, { resultIndex: this._finals.length, results: list })); }
      } else if (m.type === "error") {
        this.dispatchEvent(makeEvent("error", this, { error: m.error, message: m.message || "" }));
      } else if (m.type === "end") {
        delete recognisers[this._id];
        this._id = null;
        this.dispatchEvent(makeEvent("end", this));
      }
    };
    /** Chrome's on-device check: "available", "downloadable" or "unavailable". */
    SpeechRecognitionPolyfill.available = function (opts) {
      var id = nextId();
      var lang = opts && opts.langs && opts.langs[0] || "en-US";
      return new Promise(function (resolve) {
        availWaiters[id] = resolve;
        post({ t: "sr-available", id: id, lang: lang, local: !!(opts && opts.processLocally) });
        setTimeout(function () { if (availWaiters[id]) { delete availWaiters[id]; resolve("unavailable"); } }, 8000);
      });
    };
    window.SpeechRecognition = SpeechRecognitionPolyfill;
    window.webkitSpeechRecognition = SpeechRecognitionPolyfill;
  } else {
    try { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; } catch {}
    window.SpeechRecognition = undefined;
    window.webkitSpeechRecognition = undefined;
  }

  /* ---------- Speech synthesis ---------- */
  function Utterance(text) {
    Emitter.call(this);
    this.text = text == null ? "" : String(text);
    this.lang = "";
    this.voice = null;
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.onstart = this.onend = this.onerror = this.onpause = this.onresume = this.onboundary = this.onmark = null;
  }
  Utterance.prototype = Object.create(Emitter.prototype);
  Utterance.prototype.constructor = Utterance;

  function Synth() {
    Emitter.call(this);
    this._voices = [];
    this._queue = [];
    this._current = null;
    this._currentId = null;
    this.speaking = false;
    this.pending = false;
    this.paused = false;
    this.onvoiceschanged = null;
  }
  Synth.prototype = Object.create(Emitter.prototype);
  Synth.prototype.constructor = Synth;
  Synth.prototype.getVoices = function () { return this._voices.slice(); };
  Synth.prototype.speak = function (u) {
    this._queue.push(u);
    this.pending = this._queue.length > 0 && !!this._current;
    if (!this._current && !this.paused) this._next();
  };
  Synth.prototype._next = function () {
    var u = this._queue.shift();
    this.pending = this._queue.length > 0;
    if (!u) { this._current = null; this.speaking = false; return; }
    this._current = u;
    this.speaking = true;
    this._send(u, true);
  };
  Synth.prototype._send = function (u, fresh) {
    this._currentId = nextId();
    this._fresh = fresh;
    post({ t: "tts-speak", id: this._currentId, text: u.text, voice: u.voice ? u.voice.voiceURI : "", lang: u.lang || (u.voice && u.voice.lang) || "", rate: +u.rate || 1, pitch: +u.pitch || 1, volume: u.volume == null ? 1 : +u.volume });
  };
  Synth.prototype._event = function (m) {
    if (m.id !== this._currentId || !this._current) return;
    var u = this._current;
    if (m.type === "start") {
      if (this._fresh) u.dispatchEvent(makeEvent("start", u, { utterance: u, charIndex: 0, elapsedTime: 0 }));
    } else if (m.type === "end") {
      this._current = null;
      u.dispatchEvent(makeEvent("end", u, { utterance: u, charIndex: u.text.length, elapsedTime: 0 }));
      if (!this._current) this._next();
    } else if (m.type === "error") {
      this._current = null;
      u.dispatchEvent(makeEvent("error", u, { utterance: u, error: "synthesis-failed" }));
      if (!this._current) this._next();
    }
  };
  Synth.prototype.cancel = function () {
    var cur = this._current, queued = this._queue;
    this._queue = [];
    this._current = null;
    this._currentId = null;
    this.speaking = this.pending = this.paused = false;
    post({ t: "tts-stop" });
    if (cur) cur.dispatchEvent(makeEvent("error", cur, { utterance: cur, error: "interrupted" }));
    queued.forEach(function (q) { q.dispatchEvent(makeEvent("error", q, { utterance: q, error: "canceled" })); });
  };
  // Android's speech engine can't pause mid-sentence: pausing stops it, and resuming
  // speaks the current sentence again from its start.
  Synth.prototype.pause = function () {
    if (this.paused) return;
    this.paused = true;
    if (this._current) { this._currentId = null; post({ t: "tts-stop" }); this._current.dispatchEvent(makeEvent("pause", this._current, { utterance: this._current })); }
  };
  Synth.prototype.resume = function () {
    if (!this.paused) return;
    this.paused = false;
    if (this._current) { this._current.dispatchEvent(makeEvent("resume", this._current, { utterance: this._current })); this._send(this._current, false); }
    else this._next();
  };

  var synth = new Synth();
  handlers["tts-event"] = function (m) { synth._event(m); };
  handlers["tts-voices"] = function (m) {
    synth._voices = (m.voices || []).map(function (v) {
      return { name: v.name, lang: v.lang, voiceURI: v.name, localService: !!v.local, "default": !!v["default"] };
    });
    synth.dispatchEvent(makeEvent("voiceschanged", synth));
  };
  try { Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true, writable: true }); } catch { window.speechSynthesis = synth; }
  window.SpeechSynthesisUtterance = Utterance;
  var asked = false;
  var origGet = synth.getVoices;
  // The speech engine starts only when a page first asks for voices.
  synth.getVoices = function () { if (!asked) { asked = true; post({ t: "tts-voices" }); } return origGet.call(synth); };
  var origSpeak = synth.speak;
  synth.speak = function (u) { if (!asked) { asked = true; post({ t: "tts-voices" }); } return origSpeak.call(synth, u); };
})();
