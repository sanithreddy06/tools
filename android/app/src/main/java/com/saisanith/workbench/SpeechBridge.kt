package com.saisanith.workbench

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.annotation.RequiresApi
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/**
 * Speech to text and text to speech for the page, using Android's speech services
 * (see assets/shell/polyfills.js for the page side).
 *
 * @param send posts a message to the page.
 * @param requestMic asks for the microphone permission if needed, then calls back.
 */
class SpeechBridge(
    private val context: Context,
    private val send: (JSONObject) -> Unit,
    private val requestMic: ((Boolean) -> Unit) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())

    // ---------------- Speech recognition ----------------

    private var recognizer: SpeechRecognizer? = null
    private var srId: String? = null
    private var srContinuous = false
    private var srStopping = false
    private var srIntent: Intent? = null

    val recognitionAvailable: Boolean
        get() = SpeechRecognizer.isRecognitionAvailable(context) || onDeviceAvailable

    private val onDeviceAvailable: Boolean
        get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && SpeechRecognizer.isOnDeviceRecognitionAvailable(context)

    fun startRecognition(id: String, lang: String, interim: Boolean, continuous: Boolean, local: Boolean) {
        if (srId != null) {
            srEvent(id, "error", "error" to "aborted")
            srEvent(id, "end")
            return
        }
        srId = id
        requestMic { granted ->
            if (srId != id) return@requestMic
            if (!granted) {
                failRecognition("not-allowed")
                return@requestMic
            }
            val useOnDevice = local && onDeviceAvailable
            if (!useOnDevice && !SpeechRecognizer.isRecognitionAvailable(context)) {
                failRecognition("service-not-allowed", "This device has no speech recognition service.")
                return@requestMic
            }
            val r = if (useOnDevice && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
            } else {
                SpeechRecognizer.createSpeechRecognizer(context)
            }
            recognizer = r
            srContinuous = continuous
            srStopping = false
            srIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, interim)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
                if (local) putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            }
            r.setRecognitionListener(listener)
            r.startListening(srIntent)
            srEvent(id, "start")
        }
    }

    fun stopRecognition(id: String) {
        if (srId != id) return
        srStopping = true
        recognizer?.stopListening() ?: endRecognition()
    }

    fun abortRecognition(id: String) {
        if (srId != id) return
        srEvent(id, "error", "error" to "aborted")
        endRecognition()
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partialResults: Bundle?) {
            val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            val id = srId ?: return
            if (!text.isNullOrBlank()) srEvent(id, "result", "final" to false, "text" to text)
        }

        override fun onResults(results: Bundle?) {
            val id = srId ?: return
            val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            if (!text.isNullOrBlank()) srEvent(id, "result", "final" to true, "text" to text)
            if (srContinuous && !srStopping) restart() else endRecognition()
        }

        override fun onError(error: Int) {
            val id = srId ?: return
            val quiet = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
            if (quiet && srContinuous && !srStopping) {
                restart()
                return
            }
            if (!(quiet && srStopping)) srEvent(id, "error", "error" to errorCode(error))
            endRecognition()
        }
    }

    private fun restart() {
        val r = recognizer ?: return
        main.post { if (srId != null && !srStopping) r.startListening(srIntent) }
    }

    private fun failRecognition(code: String, message: String = "") {
        val id = srId ?: return
        srEvent(id, "error", "error" to code, "message" to message)
        endRecognition()
    }

    private fun endRecognition() {
        val id = srId ?: return
        srId = null
        recognizer?.destroy()
        recognizer = null
        srEvent(id, "end")
    }

    /** Whether the given language can be recognised on the device, Chrome-style. */
    fun recognitionStatus(id: String, lang: String) {
        fun reply(status: String) {
            main.post { send(JSONObject().put("t", "sr-available").put("id", id).put("status", status)) }
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || !onDeviceAvailable) {
            reply("unavailable")
            return
        }
        checkOnDevice(lang) { reply(it) }
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun checkOnDevice(lang: String, done: (String) -> Unit) {
        val r = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        fun matches(list: List<String>) = list.any { it.equals(lang, true) || it.replace('_', '-').equals(lang, true) }
        r.checkRecognitionSupport(intent, context.mainExecutor, object : RecognitionSupportCallback {
            override fun onSupportResult(support: RecognitionSupport) {
                r.destroy()
                done(
                    when {
                        matches(support.installedOnDeviceLanguages) -> "available"
                        matches(support.supportedOnDeviceLanguages) || matches(support.pendingOnDeviceLanguages) -> "downloadable"
                        else -> "unavailable"
                    },
                )
            }

            override fun onError(error: Int) {
                r.destroy()
                done("unavailable")
            }
        })
    }

    private fun errorCode(error: Int): String = when (error) {
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "not-allowed"
        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "no-speech"
        SpeechRecognizer.ERROR_AUDIO -> "audio-capture"
        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> "network"
        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED, SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> "language-not-supported"
        SpeechRecognizer.ERROR_CLIENT -> "aborted"
        else -> "service-not-allowed"
    }

    private fun srEvent(id: String, type: String, vararg extra: Pair<String, Any>) {
        val o = JSONObject().put("t", "sr-event").put("id", id).put("type", type)
        extra.forEach { (k, v) -> o.put(k, v) }
        send(o)
    }

    // ---------------- Text to speech ----------------

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val onReady = mutableListOf<() -> Unit>()

    private fun withTts(block: (TextToSpeech) -> Unit) {
        val existing = tts
        if (existing != null && ttsReady) {
            block(existing)
            return
        }
        onReady += { tts?.let(block) }
        if (existing != null) return
        tts = TextToSpeech(context) { status ->
            main.post {
                ttsReady = status == TextToSpeech.SUCCESS
                tts?.setOnUtteranceProgressListener(progress)
                val pending = onReady.toList()
                onReady.clear()
                if (ttsReady) pending.forEach { it() } else sendVoices(emptyList())
            }
        }
    }

    fun requestVoices() = withTts { sendVoices(voiceList(it)) }

    private fun voiceList(t: TextToSpeech): List<JSONObject> {
        val default = runCatching { t.defaultVoice?.name }.getOrNull()
        val voices = runCatching { t.voices }.getOrNull().orEmpty()
        return voices
            .filter { !it.features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) }
            .sortedBy { it.name }
            .map {
                JSONObject()
                    .put("name", it.name)
                    .put("lang", it.locale.toLanguageTag())
                    .put("local", !it.isNetworkConnectionRequired)
                    .put("default", it.name == default)
            }
    }

    private fun sendVoices(list: List<JSONObject>) {
        send(JSONObject().put("t", "tts-voices").put("voices", JSONArray(list)))
    }

    fun speak(id: String, text: String, voice: String, lang: String, rate: Double, pitch: Double, volume: Double) = withTts { t ->
        val v = if (voice.isNotEmpty()) runCatching { t.voices }.getOrNull()?.firstOrNull { it.name == voice } else null
        if (v != null) t.voice = v else if (lang.isNotEmpty()) t.language = Locale.forLanguageTag(lang)
        t.setSpeechRate(rate.toFloat().coerceIn(0.1f, 10f))
        t.setPitch(pitch.toFloat().coerceIn(0.1f, 2f))
        val params = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume.toFloat().coerceIn(0f, 1f)) }
        if (t.speak(text, TextToSpeech.QUEUE_FLUSH, params, id) != TextToSpeech.SUCCESS) ttsEvent(id, "error")
    }

    fun stopSpeaking() {
        if (ttsReady) tts?.stop()
    }

    private val progress = object : UtteranceProgressListener() {
        override fun onStart(utteranceId: String) = ttsEvent(utteranceId, "start")
        override fun onDone(utteranceId: String) = ttsEvent(utteranceId, "end")

        @Deprecated("Deprecated in Java")
        override fun onError(utteranceId: String) = ttsEvent(utteranceId, "error")
        override fun onError(utteranceId: String, errorCode: Int) = ttsEvent(utteranceId, "error")
        override fun onStop(utteranceId: String, interrupted: Boolean) {}
    }

    private fun ttsEvent(id: String, type: String) {
        main.post { send(JSONObject().put("t", "tts-event").put("id", id).put("type", type)) }
    }

    fun release() {
        srId?.let { endRecognition() }
        tts?.shutdown()
        tts = null
        ttsReady = false
    }
}
