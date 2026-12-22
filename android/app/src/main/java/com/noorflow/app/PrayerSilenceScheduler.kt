package com.noorflow.app

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * Shared scheduler & ringer state manager for NoorFlow Auto-Silent Mode.
 * Silences the phone 3 minutes before scheduled Jamaat and restores previous ringer mode
 * 15 minutes after Jamaat (~18 min total, including Jummah timings on Fridays).
 */
object PrayerSilenceScheduler {
  private const val TAG = "PrayerSilence"
  private const val PREFS = "noorflow_prayer_silence"
  private const val KEY_ENABLED = "enabled"
  private const val KEY_TIMINGS_JSON = "timings_json"
  private const val KEY_SILENCED_BY_US = "silenced_by_us"
  private const val KEY_PREV_RINGER = "prev_ringer"

  const val ACTION_SILENCE_START = "com.noorflow.app.ACTION_PRAYER_SILENCE_START"
  const val ACTION_SILENCE_END = "com.noorflow.app.ACTION_PRAYER_SILENCE_END"
  const val EXTRA_PRAYER = "prayer"

  private val PRAYER_KEYS = listOf("fajr", "dhuhr", "asr", "maghrib", "isha")
  private const val BEFORE_JAMAAT_MINUTES = 3
  private const val EXTRA_AFTER_JAMAAT_MINUTES = 15
  private const val MAX_SILENCE_DURATION_MINUTES = 150

  fun hasDndPolicyAccess(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    return nm?.isNotificationPolicyAccessGranted == true
  }

  fun canScheduleExactAlarmsCompat(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    return am.canScheduleExactAlarms()
  }

  fun isEnabled(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return prefs.getBoolean(KEY_ENABLED, false)
  }

  fun isSilencedByNoorFlow(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return prefs.getBoolean(KEY_SILENCED_BY_US, false)
  }

  fun updateScheduleAndSync(context: Context, timingsJson: String?, enabled: Boolean) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    prefs.edit()
      .putBoolean(KEY_ENABLED, enabled)
      .apply {
        if (!timingsJson.isNullOrBlank()) {
          putString(KEY_TIMINGS_JSON, timingsJson)
        }
      }
      .apply()

    if (!enabled) {
      cancelAllAlarms(context)
      restoreRingerIfOwned(context)
      return
    }

    rescheduleFromStorage(context, applyImmediateWindowCheck = true)
  }

  fun isCurrentlyInsideStoredWindow(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_ENABLED, false)) return false
    val raw = prefs.getString(KEY_TIMINGS_JSON, null) ?: return false
    val root = try {
      JSONObject(raw)
    } catch (_: Exception) {
      return false
    }
    val nowCal = Calendar.getInstance()
    val nowMins = nowCal.get(Calendar.HOUR_OF_DAY) * 60 + nowCal.get(Calendar.MINUTE)
    val slots = extractDayWindows(root, nowCal)
    return slots.any { isMinuteInsideWindow(nowMins, it.startMins, it.restoreMins) }
  }

  fun rescheduleFromStorage(
    context: Context,
    applyImmediateWindowCheck: Boolean,
    endMinLeadMillis: Long = 0L
  ) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_ENABLED, false)) return
    val raw = prefs.getString(KEY_TIMINGS_JSON, null) ?: return

    val root = try {
      JSONObject(raw)
    } catch (e: Exception) {
      Log.w(TAG, "Invalid prayer silence JSON", e)
      return
    }

    val slots = extractDayWindows(root, Calendar.getInstance())
    cancelAllAlarms(context)

    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val nowCal = Calendar.getInstance()
    val nowMins = nowCal.get(Calendar.HOUR_OF_DAY) * 60 + nowCal.get(Calendar.MINUTE)
    var currentlyInsidePrayer = false

    // Schedule next start & end alarms for every prayer (handles Friday Jummah automatically).
    slots.forEachIndexed { idx, slot ->
      // Determine next calendar day for this prayer slot when today's window has passed
      val startCal = nextTriggerCalendar(nowCal, slot.startMins, 0L)
      val endCal = nextTriggerCalendar(nowCal, slot.restoreMins, endMinLeadMillis)

      // Make sure on Friday/Thursday boundaries the dhuhr slot uses the target day's timing
      if (slot.prayer == "dhuhr") {
        val nextDhuhrStart = slotForCalendarDay(root, "dhuhr", startCal)
        val nextDhuhrEnd = slotForCalendarDay(root, "dhuhr", endCal)
        scheduleTrigger(am, context, idx * 2, ACTION_SILENCE_START, slot.prayer, calendarWithMinutes(startCal, nextDhuhrStart.first).timeInMillis)
        scheduleTrigger(am, context, idx * 2 + 1, ACTION_SILENCE_END, slot.prayer, calendarWithMinutes(endCal, nextDhuhrEnd.second).timeInMillis)
      } else {
        scheduleTrigger(am, context, idx * 2, ACTION_SILENCE_START, slot.prayer, startCal.timeInMillis)
        scheduleTrigger(am, context, idx * 2 + 1, ACTION_SILENCE_END, slot.prayer, endCal.timeInMillis)
      }

      if (isMinuteInsideWindow(nowMins, slot.startMins, slot.restoreMins)) {
        currentlyInsidePrayer = true
      }
    }

    if (applyImmediateWindowCheck) {
      if (currentlyInsidePrayer) {
        enterSilentMode(context)
      } else {
        restoreRingerIfOwned(context)
      }
    }
  }

  fun enterSilentMode(context: Context): Boolean {
    if (!hasDndPolicyAccess(context)) {
      Log.w(TAG, "Cannot silence ringer: Notification Policy Access not granted")
      return false
    }
    val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_SILENCED_BY_US, false)) {
      val currentMode = am.ringerMode
      prefs.edit()
        .putInt(KEY_PREV_RINGER, currentMode)
        .putBoolean(KEY_SILENCED_BY_US, true)
        .commit()
    }
    return try {
      am.ringerMode = AudioManager.RINGER_MODE_SILENT
      true
    } catch (se: SecurityException) {
      Log.w(TAG, "SecurityException setting silent mode", se)
      false
    } catch (e: Exception) {
      Log.w(TAG, "Error setting silent mode", e)
      false
    }
  }

  fun restoreRingerIfOwned(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_SILENCED_BY_US, false)) return false
    if (!hasDndPolicyAccess(context)) return false

    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false

    return try {
      // Clear Do Not Disturb filter if OEM mapped RINGER_MODE_SILENT to DND interruption suppression.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
        nm != null &&
        nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALL
      ) {
        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
      }
      // Automatically return phone cleanly back to Ring (Normal) mode after prayer ends.
      if (am.ringerMode != AudioManager.RINGER_MODE_NORMAL) {
        am.ringerMode = AudioManager.RINGER_MODE_NORMAL
      }
      prefs.edit().putBoolean(KEY_SILENCED_BY_US, false).commit()
      true
    } catch (se: SecurityException) {
      Log.w(TAG, "SecurityException restoring ringer mode", se)
      false
    } catch (e: Exception) {
      Log.w(TAG, "Error restoring ringer mode", e)
      false
    }
  }

  private fun cancelAllAlarms(context: Context) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    for (reqCode in 0 until (PRAYER_KEYS.size * 2)) {
      val action = if (reqCode % 2 == 0) ACTION_SILENCE_START else ACTION_SILENCE_END
      val intent = Intent(context, PrayerSilenceReceiver::class.java).apply { this.action = action }
      val pi = PendingIntent.getBroadcast(
        context,
        6100 + reqCode,
        intent,
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
      )
      if (pi != null) {
        am.cancel(pi)
        pi.cancel()
      }
    }
  }

  private fun scheduleTrigger(
    am: AlarmManager,
    context: Context,
    offset: Int,
    action: String,
    prayer: String,
    triggerAtMillis: Long
  ) {
    val intent = Intent(context, PrayerSilenceReceiver::class.java).apply {
      this.action = action
      putExtra(EXTRA_PRAYER, prayer)
    }
    val pi = PendingIntent.getBroadcast(
      context,
      6100 + offset,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        if (am.canScheduleExactAlarms()) {
          am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
        } else {
          am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
        }
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
      } else {
        am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
      }
    } catch (_: SecurityException) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
      } else {
        am.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi)
      }
    }
  }

  private data class PrayerWindow(val prayer: String, val startMins: Int, val restoreMins: Int)

  private fun extractDayWindows(root: JSONObject, dayCal: Calendar): List<PrayerWindow> {
    return PRAYER_KEYS.mapNotNull { prayer ->
      val pair = slotForCalendarDay(root, prayer, dayCal)
      if (pair.first < 0 || pair.second < 0) null
      else PrayerWindow(prayer, pair.first, pair.second)
    }
  }

  private fun slotForCalendarDay(root: JSONObject, prayer: String, dayCal: Calendar): Pair<Int, Int> {
    val isFriday = dayCal.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY
    val obj = if (prayer == "dhuhr" && isFriday && root.has("jummah")) {
      root.optJSONObject("jummah") ?: root.optJSONObject("dhuhr")
    } else {
      root.optJSONObject(prayer)
    } ?: return -1 to -1

    val jamaatStr = obj.optString("jamaat", "")
    val jamaatMins = parseMinutes(jamaatStr)
    if (jamaatMins < 0) return -1 to -1
    val dayMins = 24 * 60
    val startMins = ((jamaatMins - BEFORE_JAMAAT_MINUTES) % dayMins + dayMins) % dayMins
    val restoreMins = (jamaatMins + EXTRA_AFTER_JAMAAT_MINUTES) % dayMins
    return startMins to restoreMins
  }

  private fun parseMinutes(raw: String): Int {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return -1
    val match = Regex("""^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$""", RegexOption.IGNORE_CASE).find(trimmed)
      ?: return -1
    var h = match.groupValues[1].toIntOrNull() ?: return -1
    val m = match.groupValues[2].toIntOrNull() ?: return -1
    val mer = match.groupValues[3].uppercase()
    if (mer == "PM" && h != 12) h += 12
    if (mer == "AM" && h == 12) h = 0
    if (h !in 0..23 || m !in 0..59) return -1
    return h * 60 + m
  }

  private fun nextTriggerCalendar(nowCal: Calendar, targetMins: Int, minLeadMillis: Long = 0L): Calendar {
    val cal = Calendar.getInstance().apply {
      timeInMillis = nowCal.timeInMillis
      set(Calendar.HOUR_OF_DAY, targetMins / 60)
      set(Calendar.MINUTE, targetMins % 60)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    if (cal.timeInMillis <= nowCal.timeInMillis + minLeadMillis) {
      cal.add(Calendar.DAY_OF_YEAR, 1)
    }
    return cal
  }

  private fun calendarWithMinutes(baseCal: Calendar, mins: Int): Calendar {
    return (baseCal.clone() as Calendar).apply {
      set(Calendar.HOUR_OF_DAY, mins / 60)
      set(Calendar.MINUTE, mins % 60)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
  }

  private fun isMinuteInsideWindow(nowMins: Int, startMins: Int, endMins: Int): Boolean {
    val duration = if (endMins >= startMins) endMins - startMins else (24 * 60 - startMins + endMins)
    if (duration <= 0 || duration > MAX_SILENCE_DURATION_MINUTES) return false
    return if (endMins >= startMins) {
      nowMins in startMins until endMins
    } else {
      nowMins >= startMins || nowMins < endMins
    }
  }
}
