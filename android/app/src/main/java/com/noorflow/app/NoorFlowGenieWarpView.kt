package com.noorflow.app

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.view.MotionEvent
import android.view.animation.PathInterpolator
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.views.view.ReactViewGroup
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

internal class WarpCompleteEvent(
  surfaceId: Int,
  viewId: Int,
  private val phase: String,
  private val key: Int,
) : Event<WarpCompleteEvent>(surfaceId, viewId) {
  override fun getEventName(): String = EVENT_NAME
  override fun canCoalesce(): Boolean = false
  override fun getEventData(): WritableMap =
    Arguments.createMap().apply {
      putString("phase", phase)
      putInt("warpKey", key)
    }

  companion object {
    const val EVENT_NAME = "topWarpComplete"
  }
}

class NoorFlowGenieWarpView(context: Context) : ReactViewGroup(context) {
  companion object {
    private const val GENIE_MESH_COLS = 28
    private const val GENIE_MESH_ROWS = 36
    private const val VERT_COUNT = (GENIE_MESH_COLS + 1) * (GENIE_MESH_ROWS + 1) * 2
    private const val OPEN_DURATION_MS = 400L
    private const val CLOSE_DURATION_MS = 340L
    private const val MAX_CAPTURE_DIM = 1120f
  }

  private val meshVerts = FloatArray(VERT_COUNT)
  private val meshPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
  private val scrimPaint = Paint()
  private val windowLoc = IntArray(2)

  private var warpPhase: String = "idle"
  private var warpKey: Int = 0
  private var lastHandledKey: Int = -1
  private var lastHandledPhase: String = "idle"

  private var originXdp: Float = -1f
  private var originYdp: Float = -1f
  private var originWdp: Float = 0f
  private var originHdp: Float = 0f

  private var genieBitmap: Bitmap? = null
  private var activeAnimator: ValueAnimator? = null
  private var isCapturing: Boolean = false
  private var isWarping: Boolean = false
  private var isOpeningWarp: Boolean = true
  private var pendingCaptureForOpen: Boolean = false
  private var currentProgress: Float = 1f
  private var pendingRetries: Int = 0

  init {
    setWillNotDraw(false)
  }

  fun setOriginDp(x: Float, y: Float, w: Float, h: Float) {
    originXdp = x
    originYdp = y
    originWdp = w
    originHdp = h
  }

  fun updateWarp(phase: String?, key: Int) {
    val normalizedPhase = phase ?: "idle"
    warpPhase = normalizedPhase
    warpKey = key
    if (normalizedPhase == lastHandledPhase && key == lastHandledKey) {
      return
    }
    lastHandledPhase = normalizedPhase
    lastHandledKey = key

    when (normalizedPhase) {
      "open" -> startOpenWarp(key)
      "close" -> startCloseWarp(key)
      else -> resetToIdle()
    }
  }

  private fun cancelActiveAnimator() {
    activeAnimator?.cancel()
    activeAnimator = null
  }

  private fun recycleBitmap() {
    val old = genieBitmap
    genieBitmap = null
    if (old != null && !old.isRecycled) {
      old.recycle()
    }
  }

  private fun resetToIdle() {
    cancelActiveAnimator()
    pendingCaptureForOpen = false
    isWarping = false
    currentProgress = 1f
    recycleBitmap()
    invalidate()
  }

  private fun startOpenWarp(key: Int) {
    cancelActiveAnimator()
    recycleBitmap()
    isOpeningWarp = true
    pendingCaptureForOpen = true
    isWarping = true
    currentProgress = 0f
    pendingRetries = 0
    invalidate()
    scheduleOpenCapture(key)
  }

  private fun scheduleOpenCapture(expectedKey: Int) {
    postOnAnimation {
      if (!isAttachedToWindow || warpPhase != "open" || warpKey != expectedKey) return@postOnAnimation
      val firstChild = if (childCount > 0) getChildAt(0) else null
      val ready = width > 10 && height > 10 && firstChild != null && firstChild.width > 10 && firstChild.height > 10
      if (!ready) {
        pendingRetries += 1
        if (pendingRetries < 8) {
          scheduleOpenCapture(expectedKey)
        } else {
          pendingCaptureForOpen = false
          isWarping = false
          invalidate()
          emitWarpComplete("open", expectedKey)
        }
        return@postOnAnimation
      }
      // Wait 1 extra choreographed frame if child just attached so inner ScrollViews/SVGs settle cleanly
      if (pendingRetries == 0) {
        pendingRetries = 1
        postOnAnimation {
          if (!isAttachedToWindow || warpPhase != "open" || warpKey != expectedKey) return@postOnAnimation
          beginCapturedOpenAnimation(expectedKey)
        }
      } else {
        beginCapturedOpenAnimation(expectedKey)
      }
    }
  }

  private fun beginCapturedOpenAnimation(expectedKey: Int) {
    val captured = captureChildrenBitmap()
    if (captured == null) {
      pendingCaptureForOpen = false
      isWarping = false
      invalidate()
      emitWarpComplete("open", expectedKey)
      return
    }
    genieBitmap = captured
    pendingCaptureForOpen = false
    isWarping = true
    currentProgress = 0f
    invalidate()

    val anim = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = OPEN_DURATION_MS
      interpolator = PathInterpolator(0.22f, 1f, 0.36f, 1f)
      addUpdateListener { va ->
        currentProgress = va.animatedValue as Float
        invalidate()
      }
      addListener(object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) {
          if (activeAnimator !== animation) return
          activeAnimator = null
          isWarping = false
          recycleBitmap()
          invalidate()
          emitWarpComplete("open", expectedKey)
        }

        override fun onAnimationCancel(animation: Animator) {
          if (activeAnimator === animation) {
            activeAnimator = null
          }
        }
      })
    }
    activeAnimator = anim
    anim.start()
  }

  private fun startCloseWarp(key: Int) {
    cancelActiveAnimator()
    recycleBitmap()
    if (width <= 10 || height <= 10 || childCount == 0) {
      emitWarpComplete("close", key)
      return
    }
    val captured = captureChildrenBitmap()
    if (captured == null) {
      emitWarpComplete("close", key)
      return
    }
    genieBitmap = captured
    isOpeningWarp = false
    pendingCaptureForOpen = false
    isWarping = true
    currentProgress = 0f
    invalidate()

    val anim = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = CLOSE_DURATION_MS
      interpolator = PathInterpolator(0.32f, 0f, 0.67f, 0.96f)
      addUpdateListener { va ->
        currentProgress = va.animatedValue as Float
        invalidate()
      }
      addListener(object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) {
          if (activeAnimator !== animation) return
          activeAnimator = null
          // Keep isWarping=true with progress=1 so React unmount does not flash full screen on finish
          currentProgress = 1f
          invalidate()
          emitWarpComplete("close", key)
        }

        override fun onAnimationCancel(animation: Animator) {
          if (activeAnimator === animation) {
            activeAnimator = null
          }
        }
      })
    }
    activeAnimator = anim
    anim.start()
  }

  private fun captureChildrenBitmap(): Bitmap? {
    val w = width
    val h = height
    if (w <= 0 || h <= 0) return null
    val maxDim = max(w, h).toFloat()
    val scale = min(1f, MAX_CAPTURE_DIM / maxDim)
    val bw = max(1, (w * scale).toInt())
    val bh = max(1, (h * scale).toInt())
    return try {
      val bmp = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
      val c = Canvas(bmp)
      if (scale != 1f) {
        c.scale(scale, scale)
      }
      isCapturing = true
      try {
        super.dispatchDraw(c)
      } finally {
        isCapturing = false
      }
      bmp
    } catch (_: Throwable) {
      isCapturing = false
      null
    }
  }

  private fun resolveAnchorRect(width: Float, height: Float): FloatArray {
    if (originXdp < 0f || originYdp < 0f || originWdp <= 0f || originHdp <= 0f) {
      val defW = width * 0.24f
      val defH = height * 0.06f
      val cx = width * 0.5f
      val top = height * 0.16f
      return floatArrayOf(cx - defW * 0.5f, top, cx + defW * 0.5f, top + defH)
    }
    getLocationInWindow(windowLoc)
    val density = resources.displayMetrics.density
    val xPx = originXdp * density - windowLoc[0].toFloat()
    val yPx = originYdp * density - windowLoc[1].toFloat()
    val wPx = max(16f, originWdp * density)
    val hPx = max(16f, originHdp * density)
    return floatArrayOf(xPx, yPx, xPx + wPx, yPx + hPx)
  }

  private fun smoothstep(edge0: Float, edge1: Float, x: Float): Float {
    val t = ((x - edge0) / max(0.0001f, edge1 - edge0)).coerceIn(0f, 1f)
    return t * t * (3f - 2f * t)
  }

  private fun lerp(a: Float, b: Float, t: Float): Float = a + (b - a) * t

  private fun buildGenieMeshVerts(
    width: Float,
    height: Float,
    closeProgress: Float,
    outVerts: FloatArray,
  ) {
    val anchor = resolveAnchorRect(width, height)
    val aLeft = anchor[0]
    val aTop = anchor[1]
    val aRight = anchor[2]
    val aBottom = anchor[3]
    val ay = (aTop + aBottom) * 0.5f
    val anchorInTopHalf = ay <= height * 0.52f

    val funnelStage = smoothstep(0f, 0.56f, closeProgress)
    val nearEdgeT = smoothstep(0f, 0.78f, closeProgress)
    val farEdgeT = smoothstep(0.16f, 1f, closeProgress)

    val topEdgeY: Float
    val bottomEdgeY: Float
    if (anchorInTopHalf) {
      topEdgeY = lerp(0f, aTop, nearEdgeT)
      bottomEdgeY = lerp(height, aBottom, farEdgeT)
    } else {
      topEdgeY = lerp(0f, aTop, farEdgeT)
      bottomEdgeY = lerp(height, aBottom, nearEdgeT)
    }

    val maxSpan = if (anchorInTopHalf) max(1f, height - ay) else max(1f, ay)
    val finalPinch = smoothstep(0.55f, 1f, closeProgress)

    var idx = 0
    for (row in 0..GENIE_MESH_ROWS) {
      val v = row.toFloat() / GENIE_MESH_ROWS.toFloat()
      val y = lerp(topEdgeY, bottomEdgeY, v)

      // Distance fraction from the anchor along the vertical Genie funnel (1 = at anchor, 0 = far edge)
      val distFromAnchor = if (anchorInTopHalf) {
        ((y - ay) / maxSpan).coerceIn(0f, 1f)
      } else {
        ((ay - y) / maxSpan).coerceIn(0f, 1f)
      }
      // S-curve: rows near the anchor bottleneck smoothly to [aLeft, aRight]
      val neckPull = 1f - (distFromAnchor * distFromAnchor * (3f - 2f * distFromAnchor))
      val rowFunnel = max(
        finalPinch,
        (funnelStage * (0.28f + 0.72f * neckPull) + finalPinch * 0.6f).coerceIn(0f, 1f),
      )

      val rowLeft = lerp(0f, aLeft, rowFunnel)
      val rowRight = lerp(width, aRight, rowFunnel)

      for (col in 0..GENIE_MESH_COLS) {
        val u = col.toFloat() / GENIE_MESH_COLS.toFloat()
        outVerts[idx++] = lerp(rowLeft, rowRight, u)
        outVerts[idx++] = y
      }
    }
  }

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    if (isWarping) return true
    return super.onInterceptTouchEvent(event)
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (isCapturing) {
      super.dispatchDraw(canvas)
      return
    }
    if (isWarping) {
      if (pendingCaptureForOpen) {
        return
      }
      val bmp = genieBitmap
      if (bmp != null && !bmp.isRecycled) {
        val closeP = if (isOpeningWarp) (1f - currentProgress) else currentProgress
        buildGenieMeshVerts(
          width = width.toFloat(),
          height = height.toFloat(),
          closeProgress = closeP.coerceIn(0f, 1f),
          outVerts = meshVerts,
        )
        val dimAlpha = ((1f - closeP).coerceIn(0f, 1f) * 32f).toInt()
        if (dimAlpha > 0) {
          scrimPaint.setARGB(dimAlpha, 20, 10, 16)
          canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), scrimPaint)
        }
        meshPaint.alpha = (255f * (1f - smoothstep(0.84f, 1f, closeP))).toInt().coerceIn(0, 255)
        canvas.drawBitmapMesh(
          bmp,
          GENIE_MESH_COLS,
          GENIE_MESH_ROWS,
          meshVerts,
          0,
          null,
          0,
          meshPaint,
        )
      }
      return
    }
    super.dispatchDraw(canvas)
  }

  private fun emitWarpComplete(phase: String, key: Int) {
    try {
      val reactCtx = context as? ReactContext ?: return
      val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactCtx, id) ?: return
      val surfaceId = UIManagerHelper.getSurfaceId(this)
      dispatcher.dispatchEvent(WarpCompleteEvent(surfaceId, id, phase, key))
    } catch (_: Throwable) {
      // Ignore if view already detached
    }
  }

  override fun onDetachedFromWindow() {
    cancelActiveAnimator()
    recycleBitmap()
    super.onDetachedFromWindow()
  }
}
