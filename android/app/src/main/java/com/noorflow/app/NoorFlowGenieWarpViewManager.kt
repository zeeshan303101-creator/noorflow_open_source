package com.noorflow.app

import com.facebook.react.common.MapBuilder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

class NoorFlowGenieWarpViewManager : ReactViewManager() {
  companion object {
    const val REACT_CLASS = "NoorFlowGenieWarpView"
  }

  private var pendingPhaseMap = mutableMapOf<Int, Pair<String?, Int>>()
  private var pendingOriginMap = mutableMapOf<Int, FloatArray>()

  override fun getName(): String = REACT_CLASS

  override fun createViewInstance(reactContext: ThemedReactContext): ReactViewGroup {
    return NoorFlowGenieWarpView(reactContext)
  }

  override fun onDropViewInstance(view: ReactViewGroup) {
    pendingPhaseMap.remove(view.id)
    pendingOriginMap.remove(view.id)
    super.onDropViewInstance(view)
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants()?.toMutableMap() ?: mutableMapOf()
    base[WarpCompleteEvent.EVENT_NAME] = MapBuilder.of("registrationName", "onWarpComplete")
    return base
  }

  private fun ensureOriginState(view: ReactViewGroup): FloatArray {
    return pendingOriginMap.getOrPut(view.id) { floatArrayOf(-1f, -1f, 0f, 0f) }
  }

  private fun applyOrigin(view: ReactViewGroup) {
    val gView = view as? NoorFlowGenieWarpView ?: return
    val arr = pendingOriginMap[view.id] ?: return
    gView.setOriginDp(arr[0], arr[1], arr[2], arr[3])
  }

  @ReactProp(name = "originX", defaultFloat = -1f)
  fun setOriginX(view: ReactViewGroup, value: Float) {
    ensureOriginState(view)[0] = value
  }

  @ReactProp(name = "originY", defaultFloat = -1f)
  fun setOriginY(view: ReactViewGroup, value: Float) {
    ensureOriginState(view)[1] = value
  }

  @ReactProp(name = "originW", defaultFloat = 0f)
  fun setOriginW(view: ReactViewGroup, value: Float) {
    ensureOriginState(view)[2] = value
  }

  @ReactProp(name = "originH", defaultFloat = 0f)
  fun setOriginH(view: ReactViewGroup, value: Float) {
    ensureOriginState(view)[3] = value
  }

  @ReactProp(name = "warpPhase")
  fun setWarpPhase(view: ReactViewGroup, phase: String?) {
    val prev = pendingPhaseMap[view.id]
    val nextKey = prev?.second ?: 0
    pendingPhaseMap[view.id] = phase to nextKey
  }

  @ReactProp(name = "warpKey", defaultInt = 0)
  fun setWarpKey(view: ReactViewGroup, key: Int) {
    val prev = pendingPhaseMap[view.id]
    val phase = prev?.first
    pendingPhaseMap[view.id] = phase to key
  }

  override fun onAfterUpdateTransaction(view: ReactViewGroup) {
    super.onAfterUpdateTransaction(view)
    applyOrigin(view)
    val state = pendingPhaseMap[view.id] ?: return
    (view as? NoorFlowGenieWarpView)?.updateWarp(state.first, state.second)
  }
}
