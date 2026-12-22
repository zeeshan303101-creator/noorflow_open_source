package com.noorflow.app

import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.view.Display
import android.view.FrameMetrics
import android.view.View
import android.view.Window
import android.view.WindowManager
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper

class MainActivity : ReactActivity() {
  private var frameMetricsThread: HandlerThread? = null
  private var frameMetricsListener: Window.OnFrameMetricsAvailableListener? = null
  private var fullyDrawnReported = false

  override fun onCreate(savedInstanceState: Bundle?) {
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    // This is required for expo-splash-screen.
    setTheme(R.style.AppTheme);
    super.onCreate(null)
    volumeControlStream = AudioManager.STREAM_MUSIC
    requestHighestRefreshRate()
    installImeInsetsLockstep()
    installDebugFrameJankMonitor()
  }

  override fun onDestroy() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      frameMetricsListener?.let { listener ->
        try {
          window.removeOnFrameMetricsAvailableListener(listener)
        } catch (_: Throwable) {}
      }
    }
    frameMetricsListener = null
    frameMetricsThread?.quitSafely()
    frameMetricsThread = null
    super.onDestroy()
  }

  fun markFullyDrawnOnce() {
    if (fullyDrawnReported) return
    fullyDrawnReported = true
    try {
      reportFullyDrawn()
    } catch (_: Throwable) {
      // Ignore on unsupported launchers/APIs
    }
  }

  /**
   * Monitors real frame durations in debug builds using Android's Window FrameMetrics API
   * and logs jank frames exceeding the active display refresh budget cleanly to Logcat.
   */
  private fun installDebugFrameJankMonitor() {
    if (!BuildConfig.DEBUG || Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return
    try {
      val thread = HandlerThread("NoorFlowFrameMetrics").apply { start() }
      val handler = Handler(thread.looper)
      val refreshHz = try {
        @Suppress("DEPRECATION")
        val d = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display else windowManager.defaultDisplay
        d?.refreshRate?.takeIf { it > 0f } ?: 60f
      } catch (_: Throwable) {
        60f
      }
      val budgetNs = ((1_000_000_000.0 / refreshHz) * 1.15).toLong()
      val listener = Window.OnFrameMetricsAvailableListener { _, metrics, dropCountSinceLastInvocation ->
        val totalNs = metrics.getMetric(FrameMetrics.TOTAL_DURATION)
        if (totalNs > budgetNs || dropCountSinceLastInvocation > 0) {
          val totalMs = totalNs / 1_000_000.0
          Log.w(
            "NoorFlowJank",
            String.format(
              "Slow frame: %.1fms (budget %.1fms @ %.0fHz), dropped=%d",
              totalMs,
              budgetNs / 1_000_000.0,
              refreshHz,
              dropCountSinceLastInvocation
            )
          )
        }
      }
      window.addOnFrameMetricsAvailableListener(listener, handler)
      frameMetricsThread = thread
      frameMetricsListener = listener
    } catch (_: Throwable) {
      // Ignore if OEM blocks FrameMetrics
    }
  }

  /**
   * Requests the device's highest native display refresh rate (e.g., 90 Hz / 120 Hz LTPO OLED)
   * matching the active display resolution so RN Choreographer and animations run at max FPS.
   */
  private fun requestHighestRefreshRate() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
    try {
      @Suppress("DEPRECATION")
      val currentDisplay: Display? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        display ?: windowManager.defaultDisplay
      } else {
        windowManager.defaultDisplay
      }
      val activeMode = currentDisplay?.mode ?: return
      val bestMode = currentDisplay.supportedModes
        .filter {
          it.physicalWidth == activeMode.physicalWidth &&
            it.physicalHeight == activeMode.physicalHeight
        }
        .maxByOrNull { it.refreshRate }
        ?: return

      if (bestMode.modeId != activeMode.modeId && bestMode.refreshRate > activeMode.refreshRate) {
        window.attributes = window.attributes.apply {
          preferredDisplayModeId = bestMode.modeId
        }
      }
    } catch (_: Throwable) {
      // Ignore OEM display mode restriction
    }
  }

  /**
   * Keeps React Native's root content container synced frame-by-frame with the Android IME
   * (keyboard) on edge-to-edge targetSdk 35/36 devices so adjustResize works smoothly at 120Hz.
   */
  private fun installImeInsetsLockstep() {
    val contentView = findViewById<View>(android.R.id.content) ?: return
    var imeAnimating = false

    ViewCompat.setOnApplyWindowInsetsListener(contentView) { view, insets ->
      if (!imeAnimating) {
        val imeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
        if (view.paddingBottom != imeBottom) {
          view.setPadding(view.paddingLeft, view.paddingTop, view.paddingRight, imeBottom)
        }
      }
      insets
    }

    ViewCompat.setWindowInsetsAnimationCallback(
      contentView,
      object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
        override fun onPrepare(animation: WindowInsetsAnimationCompat) {
          if ((animation.typeMask and WindowInsetsCompat.Type.ime()) != 0) {
            imeAnimating = true
          }
        }

        override fun onProgress(
          insets: WindowInsetsCompat,
          runningAnimations: MutableList<WindowInsetsAnimationCompat>
        ): WindowInsetsCompat {
          val hasIme = runningAnimations.any {
            (it.typeMask and WindowInsetsCompat.Type.ime()) != 0
          }
          if (hasIme) {
            val imeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
            contentView.setPadding(
              contentView.paddingLeft,
              contentView.paddingTop,
              contentView.paddingRight,
              imeBottom
            )
          }
          return insets
        }

        override fun onEnd(animation: WindowInsetsAnimationCompat) {
          if ((animation.typeMask and WindowInsetsCompat.Type.ime()) != 0) {
            imeAnimating = false
            val finalIme =
              ViewCompat.getRootWindowInsets(contentView)
                ?.getInsets(WindowInsetsCompat.Type.ime())?.bottom ?: 0
            if (contentView.paddingBottom != finalIme) {
              contentView.setPadding(
                contentView.paddingLeft,
                contentView.paddingTop,
                contentView.paddingRight,
                finalIme
              )
            }
          }
        }
      }
    )
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
