package com.noorflow.app

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.AudioAttributes
import android.media.ExifInterface
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.media.PlaybackParams
import android.media.SoundPool
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class NoorFlowSoundModule(private val reactCtx: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactCtx) {

  companion object {
    const val NAME = "NoorFlowSound"
    private const val TAG = "NoorFlowSound"
    private const val MAX_VOICE_DURATION_MS = 60_000
  }

  private val loadedIds = ConcurrentHashMap.newKeySet<Int>()
  private var soundPool: SoundPool? = null

  private var prayerJamaatId = 0
  private var prayerQazaId = 0
  private var tasbihTapId = 0
  private var tasbihMilestoneId = 0
  private var slideWhooshId = 0

  private var mediaRecorder: MediaRecorder? = null
  private var recordingFile: File? = null
  private var recordingStartMs: Long = 0L

  private var mediaPlayer: MediaPlayer? = null
  private var playbackFile: File? = null
  private var playingMessageId: String? = null
  private var currentDurationMs: Int = 0
  private val isInvalidated = AtomicBoolean(false)
  private val audioExecutor = Executors.newSingleThreadExecutor()
  private val mainHandler = Handler(Looper.getMainLooper())
  @Volatile private var progressTickerToken: Long = 0L
  @Volatile private var desiredPlaybackSpeed: Float = 1.0f

  init {
    audioExecutor.execute {
      if (!isInvalidated.get()) {
        initSoundPool()
      }
    }
  }

  private fun initSoundPool() {
    try {
      val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

      val pool = SoundPool.Builder()
        .setMaxStreams(8)
        .setAudioAttributes(attrs)
        .build()

      pool.setOnLoadCompleteListener { _, sampleId, status ->
        if (status == 0) {
          loadedIds.add(sampleId)
        } else {
          Log.w(TAG, "Failed to load sound sampleId=$sampleId status=$status")
        }
      }

      prayerJamaatId = pool.load(reactCtx, R.raw.nf_prayer_jamaat, 1)
      prayerQazaId = pool.load(reactCtx, R.raw.nf_prayer_qaza, 1)
      tasbihTapId = pool.load(reactCtx, R.raw.nf_tasbih_tap, 1)
      tasbihMilestoneId = pool.load(reactCtx, R.raw.nf_tasbih_milestone, 1)
      slideWhooshId = pool.load(reactCtx, R.raw.nf_slide_whoosh, 1)

      soundPool = pool
      Log.d(TAG, "Initialized SoundPool with 5 NoorFlow sounds")
    } catch (e: Exception) {
      Log.e(TAG, "SoundPool init error", e)
    }
  }

  override fun getName(): String = NAME

  private fun playLoaded(sampleId: Int, volume: Float, rate: Float = 1.0f) {
    val pool = soundPool ?: return
    if (sampleId == 0) return
    try {
      pool.play(sampleId, volume, volume, 1, 0, rate)
    } catch (e: Exception) {
      Log.w(TAG, "Play failed for sampleId=$sampleId", e)
    }
  }

  @ReactMethod
  fun playPrayerDroplet(variant: String) {
    when (variant) {
      "jamaat" -> playLoaded(prayerJamaatId, 0.96f, 1.0f)
      "unmark" -> playLoaded(prayerQazaId, 0.45f, 0.85f)
      else -> playLoaded(prayerQazaId, 0.90f, 1.0f)
    }
  }

  @ReactMethod
  fun playTasbihDroplet(milestone: Boolean) {
    if (milestone) {
      playLoaded(tasbihMilestoneId, 1.0f, 1.0f)
    } else {
      playLoaded(tasbihTapId, 0.92f, 1.0f)
    }
  }

  @ReactMethod
  fun playSlideWhoosh(_progress: Double) {
    // Slide whoosh/air sound intentionally muted per user preference
  }

  private fun emitVoiceEnded(msgId: String) {
    try {
      if (reactCtx.hasActiveReactInstance()) {
        reactCtx
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("nfVoiceEnded", msgId)
      }
    } catch (_: Exception) {
    }
  }

  private fun emitVoiceProgress(msgId: String, positionMs: Int, durationMs: Int) {
    try {
      if (reactCtx.hasActiveReactInstance()) {
        val map = Arguments.createMap()
        map.putString("messageId", msgId)
        map.putDouble("positionMs", positionMs.toDouble())
        map.putDouble("durationMs", durationMs.toDouble())
        reactCtx
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("nfVoiceProgress", map)
      }
    } catch (_: Exception) {
    }
  }

  private fun scheduleProgressTick(token: Long) {
    if (isInvalidated.get()) return
    mainHandler.postDelayed({
      if (isInvalidated.get() || token != progressTickerToken || audioExecutor.isShutdown) return@postDelayed
      audioExecutor.execute {
        if (isInvalidated.get() || token != progressTickerToken) return@execute
        val mp = mediaPlayer ?: return@execute
        val msgId = playingMessageId ?: return@execute
        try {
          if (mp.isPlaying) {
            val durMs = currentDurationMs.coerceAtLeast(mp.duration.coerceAtLeast(1000))
            val posMs = mp.currentPosition.coerceIn(0, durMs)
            emitVoiceProgress(msgId, posMs, durMs)
            scheduleProgressTick(token)
          }
        } catch (_: Exception) {
        }
      }
    }, 80L)
  }

  private fun releaseRecorder() {
    try {
      mediaRecorder?.reset()
    } catch (_: Exception) {
    }
    try {
      mediaRecorder?.release()
    } catch (_: Exception) {
    }
    mediaRecorder = null
  }

  private fun cleanupPlayback(notifyEnded: Boolean) {
    progressTickerToken += 1L
    val prevId = playingMessageId
    playingMessageId = null
    currentDurationMs = 0
    try {
      mediaPlayer?.setOnCompletionListener(null)
      mediaPlayer?.setOnErrorListener(null)
      if (mediaPlayer?.isPlaying == true) {
        mediaPlayer?.stop()
      }
      mediaPlayer?.reset()
      mediaPlayer?.release()
    } catch (_: Exception) {
    } finally {
      mediaPlayer = null
    }
    try {
      playbackFile?.delete()
    } catch (_: Exception) {
    } finally {
      playbackFile = null
    }
    if (notifyEnded && prevId != null) {
      emitVoiceEnded(prevId)
    }
  }

  @ReactMethod
  fun startVoiceRecording(promise: Promise) {
    val granted = ContextCompat.checkSelfPermission(
      reactCtx,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED
    if (!granted) {
      promise.reject("PERMISSION_DENIED", "Microphone permission is required")
      return
    }

    audioExecutor.execute {
      try {
        cleanupPlayback(true)
        try {
          mediaRecorder?.stop()
        } catch (_: Exception) {
        }
        releaseRecorder()
        try {
          recordingFile?.delete()
        } catch (_: Exception) {
        }
        recordingFile = null

        val outFile = File(reactCtx.cacheDir, "nf_rec_${System.currentTimeMillis()}.m4a")
        val mr = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          MediaRecorder(reactCtx)
        } else {
          @Suppress("DEPRECATION")
          MediaRecorder()
        }
        mr.setAudioSource(MediaRecorder.AudioSource.MIC)
        mr.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
        mr.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
        mr.setAudioSamplingRate(16000)
        mr.setAudioEncodingBitRate(24000)
        mr.setAudioChannels(1)
        mr.setMaxDuration(MAX_VOICE_DURATION_MS)
        mr.setOutputFile(outFile.absolutePath)
        mr.prepare()
        mr.start()

        mediaRecorder = mr
        recordingFile = outFile
        recordingStartMs = SystemClock.elapsedRealtime()
        promise.resolve(true)
      } catch (e: Exception) {
        releaseRecorder()
        try {
          recordingFile?.delete()
        } catch (_: Exception) {
        }
        recordingFile = null
        Log.e(TAG, "startVoiceRecording error", e)
        promise.reject("RECORD_ERROR", e.message ?: "Failed to start voice recording", e)
      }
    }
  }

  @ReactMethod
  fun stopVoiceRecording(promise: Promise) {
    audioExecutor.execute {
      val mr = mediaRecorder
      val file = recordingFile
      recordingFile = null
      if (mr == null || file == null) {
        releaseRecorder()
        promise.reject("NOT_RECORDING", "No active recording")
        return@execute
      }

      var stopError: Exception? = null
      try {
        mr.stop()
      } catch (e: Exception) {
        stopError = e
      } finally {
        releaseRecorder()
      }

      val durationMs = (SystemClock.elapsedRealtime() - recordingStartMs).coerceAtLeast(0L)
      if (stopError != null || durationMs < 400L || !file.exists() || file.length() < 256L) {
        try {
          file.delete()
        } catch (_: Exception) {
        }
        promise.reject("TOO_SHORT", "Voice message too short — speak for at least 1 second")
        return@execute
      }

      try {
        val bytes = file.readBytes()
        file.delete()
        val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
        val res = Arguments.createMap()
        res.putString("dataUrl", "data:audio/mp4;base64,$b64")
        res.putInt("durationSec", ((durationMs + 500L) / 1000L).toInt().coerceAtLeast(1))
        promise.resolve(res)
      } catch (e: Exception) {
        try {
          file.delete()
        } catch (_: Exception) {
        }
        promise.reject("ENCODE_ERROR", e.message ?: "Failed to save voice recording", e)
      }
    }
  }

  @ReactMethod
  fun cancelVoiceRecording(promise: Promise) {
    audioExecutor.execute {
      try {
        mediaRecorder?.stop()
      } catch (_: Exception) {
      }
      releaseRecorder()
      try {
        recordingFile?.delete()
      } catch (_: Exception) {
      }
      recordingFile = null
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun playVoiceDataUrl(
    dataUrl: String,
    messageId: String,
    speed: Double,
    startPositionMs: Double,
    promise: Promise
  ) {
    val safeSpeed = speed.coerceIn(0.5, 2.5).toFloat()
    desiredPlaybackSpeed = safeSpeed
    audioExecutor.execute {
      try {
        cleanupPlayback(false)
        val b64 = dataUrl.substringAfter("base64,", dataUrl)
        val bytes = Base64.decode(b64, Base64.DEFAULT)
        if (bytes.isEmpty()) {
          promise.reject("EMPTY_AUDIO", "Empty audio payload")
          return@execute
        }
        val playFile = File(reactCtx.cacheDir, "nf_play_${System.currentTimeMillis()}.m4a")
        playFile.writeBytes(bytes)

        val mp = MediaPlayer()
        val attrs = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()
        mp.setAudioAttributes(attrs)
        mp.setDataSource(playFile.absolutePath)
        mp.setOnCompletionListener {
          audioExecutor.execute {
            val completedId = playingMessageId
            val completedDur = currentDurationMs.coerceAtLeast(1000)
            if (completedId != null) {
              emitVoiceProgress(completedId, 0, completedDur)
            }
            cleanupPlayback(true)
          }
        }
        mp.setOnErrorListener { _, _, _ ->
          audioExecutor.execute { cleanupPlayback(true) }
          true
        }
        mp.prepare()
        val durMs = mp.duration.coerceAtLeast(1000)
        val durSec = ((durMs + 500) / 1000).coerceAtLeast(1)
        val seekMs = startPositionMs.toInt().coerceIn(0, (durMs - 150).coerceAtLeast(0))
        if (seekMs > 0) {
          mp.seekTo(seekMs)
        }
        mediaPlayer = mp
        playbackFile = playFile
        playingMessageId = messageId
        currentDurationMs = durMs
        mp.start()

        val activeSpeed = desiredPlaybackSpeed
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && kotlin.math.abs(activeSpeed - 1.0f) > 0.01f) {
          try {
            mp.playbackParams = PlaybackParams().setSpeed(activeSpeed).setPitch(1.0f)
          } catch (speedErr: Exception) {
            Log.w(TAG, "Playback speed apply skipped", speedErr)
          }
        }

        val token = progressTickerToken + 1L
        progressTickerToken = token
        emitVoiceProgress(messageId, seekMs, durMs)
        scheduleProgressTick(token)

        val res = Arguments.createMap()
        res.putInt("durationSec", durSec)
        res.putDouble("durationMs", durMs.toDouble())
        res.putString("playingId", messageId)
        promise.resolve(res)
      } catch (e: Exception) {
        cleanupPlayback(false)
        Log.e(TAG, "playVoiceDataUrl error", e)
        promise.reject("PLAY_ERROR", e.message ?: "Failed to play voice message", e)
      }
    }
  }

  @ReactMethod
  fun seekVoiceTo(messageId: String, positionMs: Double, promise: Promise) {
    audioExecutor.execute {
      val mp = mediaPlayer
      if (mp == null || playingMessageId != messageId) {
        promise.resolve(false)
        return@execute
      }
      try {
        val durMs = currentDurationMs.coerceAtLeast(mp.duration.coerceAtLeast(1000))
        val targetMs = positionMs.toInt().coerceIn(0, (durMs - 100).coerceAtLeast(0))
        mp.seekTo(targetMs)
        emitVoiceProgress(messageId, targetMs, durMs)
        promise.resolve(true)
      } catch (e: Exception) {
        Log.w(TAG, "seekVoiceTo warning", e)
        promise.resolve(false)
      }
    }
  }

  @ReactMethod
  fun setVoicePlaybackSpeed(speed: Double, promise: Promise) {
    val safeSpeed = speed.coerceIn(0.5, 2.5).toFloat()
    desiredPlaybackSpeed = safeSpeed
    promise.resolve(true)
    audioExecutor.execute {
      val mp = mediaPlayer ?: return@execute
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return@execute
      try {
        val wasPlaying = mp.isPlaying
        mp.playbackParams = PlaybackParams().setSpeed(desiredPlaybackSpeed).setPitch(1.0f)
        if (!wasPlaying && mp.isPlaying) {
          mp.pause()
        }
      } catch (e: Exception) {
        Log.w(TAG, "setVoicePlaybackSpeed warning", e)
      }
    }
  }

  @ReactMethod
  fun stopVoicePlayback(promise: Promise) {
    audioExecutor.execute {
      cleanupPlayback(true)
      promise.resolve(true)
    }
  }

  private fun openUriStream(uriString: String): InputStream? {
    val parsed = Uri.parse(uriString)
    return if (parsed.scheme == "content") {
      reactCtx.contentResolver.openInputStream(parsed)
    } else if (parsed.scheme == "file" && parsed.path != null) {
      FileInputStream(File(parsed.path!!))
    } else {
      FileInputStream(File(uriString))
    }
  }

  @ReactMethod
  fun compressImageToDataUrl(uriString: String, maxDim: Int, maxBytes: Int, promise: Promise) {
    audioExecutor.execute {
      var bmp: Bitmap? = null
      try {
        val targetDim = maxDim.coerceIn(320, 1280)
        val byteLimit = maxBytes.coerceIn(20_000, 140_000)

        var rotationDeg = 0
        try {
          openUriStream(uriString)?.use { exStream ->
            val exif = ExifInterface(exStream)
            rotationDeg = when (exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
              ExifInterface.ORIENTATION_ROTATE_90 -> 90
              ExifInterface.ORIENTATION_ROTATE_180 -> 180
              ExifInterface.ORIENTATION_ROTATE_270 -> 270
              else -> 0
            }
          }
        } catch (_: Exception) {
        }

        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        openUriStream(uriString)?.use { BitmapFactory.decodeStream(it, null, opts) }
          ?: throw IllegalArgumentException("Could not read image stream")

        val rawW = opts.outWidth
        val rawH = opts.outHeight
        if (rawW <= 0 || rawH <= 0) {
          throw IllegalArgumentException("Invalid image dimensions")
        }

        var inSample = 1
        while (rawW / (inSample * 2) >= targetDim && rawH / (inSample * 2) >= targetDim) {
          inSample *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = inSample }
        var decoded = openUriStream(uriString)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
          ?: throw IllegalArgumentException("Could not decode image")

        if (rotationDeg != 0) {
          val matrix = Matrix().apply { postRotate(rotationDeg.toFloat()) }
          val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
          if (rotated != decoded) decoded.recycle()
          decoded = rotated
        }

        val maxSide = maxOf(decoded.width, decoded.height)
        if (maxSide > targetDim) {
          val scale = targetDim.toFloat() / maxSide.toFloat()
          val sw = (decoded.width * scale).toInt().coerceAtLeast(1)
          val sh = (decoded.height * scale).toInt().coerceAtLeast(1)
          val scaled = Bitmap.createScaledBitmap(decoded, sw, sh, true)
          if (scaled != decoded) decoded.recycle()
          decoded = scaled
        }
        bmp = decoded

        val baos = ByteArrayOutputStream()
        var quality = 72
        while (true) {
          baos.reset()
          decoded.compress(Bitmap.CompressFormat.JPEG, quality, baos)
          if (baos.size() <= byteLimit || quality <= 32) break
          quality -= 12
        }

        val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
        promise.resolve("data:image/jpeg;base64,$b64")
      } catch (e: Exception) {
        Log.w(TAG, "compressImageToDataUrl warning", e)
        promise.reject("IMG_COMPRESS_ERROR", e.message ?: "Failed to compress image", e)
      } finally {
        try {
          bmp?.recycle()
        } catch (_: Exception) {
        }
      }
    }
  }

  override fun invalidate() {
    super.invalidate()
    isInvalidated.set(true)
    progressTickerToken += 1L
    mainHandler.removeCallbacksAndMessages(null)
    try {
      mediaRecorder?.stop()
    } catch (_: Exception) {
    }
    releaseRecorder()
    try {
      recordingFile?.delete()
    } catch (_: Exception) {
    }
    recordingFile = null
    if (!audioExecutor.isShutdown) {
      audioExecutor.execute { cleanupPlayback(false) }
      audioExecutor.shutdown()
    }
    try {
      soundPool?.release()
    } catch (_: Exception) {
    } finally {
      soundPool = null
      loadedIds.clear()
    }
  }
}
