package com.noorflow.app

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes

/** Native Google Sign-In bridge via GoogleSignInClient for clear status reporting & account picking. */
@Suppress("DEPRECATION")
class NoorFlowGoogleAuthModule(private val reactCtx: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactCtx) {

  companion object {
    const val NAME = "NoorFlowGoogleAuth"
    private const val TAG = "NoorFlowGoogleAuth"
    private const val RC_SIGN_IN = 9401
    private const val DEBUG_SHA1 =
      "5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25"
  }

  private var pendingPromise: Promise? = null

  private val activityListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
    ) {
      if (requestCode != RC_SIGN_IN) return
      val promise = pendingPromise
      pendingPromise = null
      if (promise == null) return

      val task = GoogleSignIn.getSignedInAccountFromIntent(data)
      try {
        val account = task.getResult(ApiException::class.java)
        val idToken = account.idToken
        if (idToken.isNullOrBlank()) {
          promise.reject(
            "E_NO_ID_TOKEN",
            "Google account selected (${account.email ?: "unknown"}), but no ID token was issued. Check Web Client ID configuration in Firebase Console."
          )
          return
        }
        val payload = Arguments.createMap().apply {
          putString("idToken", idToken)
          putString("email", account.email ?: "")
          putString("displayName", account.displayName ?: "")
          putString("givenName", account.givenName ?: "")
          putString("familyName", account.familyName ?: "")
          putString("photoUrl", account.photoUrl?.toString() ?: "")
        }
        promise.resolve(payload)
      } catch (e: ApiException) {
        val code = e.statusCode
        Log.w(TAG, "GoogleSignIn ApiException statusCode=$code message=${e.message}")
        when (code) {
          GoogleSignInStatusCodes.SIGN_IN_CANCELLED,
          CommonStatusCodes.CANCELED -> {
            promise.reject("E_CANCELLED", "Google Sign-In was cancelled.")
          }
          CommonStatusCodes.DEVELOPER_ERROR -> {
            promise.reject(
              "E_GOOGLE_CONFIG",
              "Google Sign-In setup incomplete (Code 10). Add debug SHA-1 $DEBUG_SHA1 to Android app com.noorflow.app in Firebase Console (project your-development-project) and retry."
            )
          }
          CommonStatusCodes.NETWORK_ERROR -> {
            promise.reject(
              "E_GOOGLE_NETWORK",
              "Network error contacting Google Play Services (Code 7). Check Wi-Fi/Mobile Data connectivity and retry. Note: Firebase Console (your-development-project) must also have debug SHA-1 $DEBUG_SHA1 registered for com.noorflow.app."
            )
          }
          else -> {
            promise.reject(
              "E_GOOGLE_SIGNIN",
              "Google Sign-In failed (Code $code): ${e.message ?: "Play Services error"}"
            )
          }
        }
      }
    }
  }

  init {
    reactCtx.addActivityEventListener(activityListener)
  }

  override fun getName(): String = NAME

  override fun invalidate() {
    super.invalidate()
    reactCtx.removeActivityEventListener(activityListener)
    pendingPromise?.reject("E_CANCELLED", "Module invalidated.")
    pendingPromise = null
  }

  @ReactMethod
  fun signInWithGoogle(webClientId: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "App window is not active right now. Please try again.")
      return
    }
    if (webClientId.isBlank()) {
      promise.reject("E_NO_CLIENT_ID", "Missing Google Web Client ID configuration.")
      return
    }

    pendingPromise?.reject("E_SUPERSEDED", "Replaced by a newer sign-in attempt.")
    pendingPromise = promise

    activity.runOnUiThread {
      val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
        .requestIdToken(webClientId)
        .requestEmail()
        .build()
      val client = GoogleSignIn.getClient(activity, gso)
      val launchPicker = {
        try {
          activity.startActivityForResult(client.signInIntent, RC_SIGN_IN)
        } catch (ex: Exception) {
          val p = pendingPromise
          pendingPromise = null
          p?.reject("E_LAUNCH_FAILED", ex.message ?: "Could not open Google account picker.")
        }
      }
      if (GoogleSignIn.getLastSignedInAccount(activity) != null) {
        // Clear cached GoogleSignInClient selection so the full account chooser always opens
        client.signOut().addOnCompleteListener(activity) { launchPicker() }
      } else {
        launchPicker()
      }
    }
  }

  @ReactMethod
  fun signOutGoogle(promise: Promise) {
    val ctx = reactApplicationContext.currentActivity ?: reactApplicationContext
    val client = GoogleSignIn.getClient(ctx, GoogleSignInOptions.DEFAULT_SIGN_IN)
    client.signOut().addOnCompleteListener {
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun copyToClipboard(text: String, promise: Promise) {
    try {
      val clipboard =
        reactApplicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newPlainText("NoorFlow", text))
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_CLIPBOARD", e.message ?: "Copy failed")
    }
  }
}
