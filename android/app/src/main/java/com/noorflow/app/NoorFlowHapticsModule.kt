package com.noorflow.app

import android.os.Build
import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

class NoorFlowHapticsModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "NoorFlowHaptics"

  @ReactMethod
  fun perform(kind: String) {
    val constant = resolveConstant(kind)
    UiThreadUtil.runOnUiThread {
      try {
        val decorView = reactApplicationContext.currentActivity?.window?.decorView ?: return@runOnUiThread
        decorView.isHapticFeedbackEnabled = true
        decorView.performHapticFeedback(constant)
      } catch (_: Throwable) {
        // Ignore platform haptic restrictions
      }
    }
  }

  @ReactMethod
  fun markFullyDrawn() {
    UiThreadUtil.runOnUiThread {
      (reactApplicationContext.currentActivity as? MainActivity)?.markFullyDrawnOnce()
    }
  }

  private fun resolveConstant(kind: String): Int {
    return when (kind) {
      "tick", "selection" -> HapticFeedbackConstants.CLOCK_TICK
      "longPress" -> HapticFeedbackConstants.LONG_PRESS
      "toggleOn" ->
        if (Build.VERSION.SDK_INT >= 34) HapticFeedbackConstants.TOGGLE_ON
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) HapticFeedbackConstants.CONTEXT_CLICK
        else HapticFeedbackConstants.VIRTUAL_KEY
      "toggleOff" ->
        if (Build.VERSION.SDK_INT >= 34) HapticFeedbackConstants.TOGGLE_OFF
        else HapticFeedbackConstants.CLOCK_TICK
      "success" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) HapticFeedbackConstants.CONTEXT_CLICK
        else HapticFeedbackConstants.VIRTUAL_KEY
      "error", "warning" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.REJECT
        else HapticFeedbackConstants.LONG_PRESS
      "gestureStart" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.GESTURE_START
        else HapticFeedbackConstants.CLOCK_TICK
      "threshold", "gestureEnd" ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.GESTURE_END
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) HapticFeedbackConstants.CONTEXT_CLICK
        else HapticFeedbackConstants.VIRTUAL_KEY
      else ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) HapticFeedbackConstants.CONTEXT_CLICK
        else HapticFeedbackConstants.VIRTUAL_KEY
    }
  }
}
