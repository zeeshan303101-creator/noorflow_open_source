package com.noorflow.app

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class NoorFlowSoundPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(
      NoorFlowSoundModule(reactContext),
      NoorFlowGoogleAuthModule(reactContext),
      NoorFlowPrayerSilenceModule(reactContext),
      NoorFlowHapticsModule(reactContext),
    )

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    listOf(
      NoorFlowGenieWarpViewManager(),
    )
}
