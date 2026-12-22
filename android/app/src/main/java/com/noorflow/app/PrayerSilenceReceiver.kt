package com.noorflow.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PrayerSilenceReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    when (action) {
      PrayerSilenceScheduler.ACTION_SILENCE_START -> {
        if (PrayerSilenceScheduler.isEnabled(context)) {
          // Only enter silent mode if we are actually still inside the prayer window;
          // otherwise a delayed broadcast would lock silent mode until tomorrow.
          if (PrayerSilenceScheduler.isCurrentlyInsideStoredWindow(context)) {
            PrayerSilenceScheduler.enterSilentMode(context)
          } else {
            PrayerSilenceScheduler.restoreRingerIfOwned(context)
          }
          PrayerSilenceScheduler.rescheduleFromStorage(context, applyImmediateWindowCheck = false)
        }
      }
      PrayerSilenceScheduler.ACTION_SILENCE_END -> {
        PrayerSilenceScheduler.restoreRingerIfOwned(context)
        if (PrayerSilenceScheduler.isEnabled(context)) {
          PrayerSilenceScheduler.rescheduleFromStorage(
            context,
            applyImmediateWindowCheck = false,
            endMinLeadMillis = 30_000L
          )
        }
      }
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_MY_PACKAGE_REPLACED -> {
        PrayerSilenceScheduler.rescheduleFromStorage(context, applyImmediateWindowCheck = true)
      }
    }
  }
}
