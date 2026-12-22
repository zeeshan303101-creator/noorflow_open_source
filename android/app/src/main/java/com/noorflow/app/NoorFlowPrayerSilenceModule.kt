package com.noorflow.app

import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

class NoorFlowPrayerSilenceModule(private val reactCtx: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactCtx) {

  companion object {
    const val NAME = "NoorFlowPrayerSilence"
  }

  private val ioExecutor = Executors.newSingleThreadExecutor()

  override fun getName(): String = NAME

  override fun invalidate() {
    super.invalidate()
    ioExecutor.shutdown()
  }

  @ReactMethod
  fun getStatus(promise: Promise) {
    ioExecutor.execute {
      try {
        val am = reactCtx.getSystemService(android.content.Context.AUDIO_SERVICE) as? AudioManager
        val map = Arguments.createMap().apply {
          putBoolean("hasDndAccess", PrayerSilenceScheduler.hasDndPolicyAccess(reactCtx))
          putBoolean("canScheduleExactAlarms", PrayerSilenceScheduler.canScheduleExactAlarmsCompat(reactCtx))
          putBoolean("enabled", PrayerSilenceScheduler.isEnabled(reactCtx))
          putBoolean("silencedByApp", PrayerSilenceScheduler.isSilencedByNoorFlow(reactCtx))
          putInt("ringerMode", am?.ringerMode ?: AudioManager.RINGER_MODE_NORMAL)
        }
        promise.resolve(map)
      } catch (e: Exception) {
        promise.reject("PRAYER_SILENCE_STATUS_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun openDndPolicySettings(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactCtx.startActivity(intent)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_DND_SETTINGS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun syncSchedule(timingsJson: String?, enabled: Boolean, promise: Promise) {
    ioExecutor.execute {
      try {
        PrayerSilenceScheduler.updateScheduleAndSync(reactCtx, timingsJson, enabled)
        promise.resolve(PrayerSilenceScheduler.hasDndPolicyAccess(reactCtx))
      } catch (e: Exception) {
        promise.reject("SYNC_PRAYER_SILENCE_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun restoreRingerNow(promise: Promise) {
    ioExecutor.execute {
      try {
        val restored = PrayerSilenceScheduler.restoreRingerIfOwned(reactCtx)
        promise.resolve(restored)
      } catch (e: Exception) {
        promise.reject("RESTORE_RINGER_ERROR", e.message, e)
      }
    }
  }
}
