package com.androidnotesapp.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.webkit.WebView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : TauriActivity() {
  private var googleSignInBridge: GoogleSignInBridge? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    // Run after TauriActivity — it may flip edge-to-edge / inset flags.
    WindowCompat.setDecorFitsSystemWindows(window, true)
    @Suppress("DEPRECATION")
    window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
    window.statusBarColor = Color.BLACK
    window.navigationBarColor = Color.parseColor("#0f1419")

    // Keep the camera/notch cutout out of the WebView even with the status bar hidden.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val attrs = window.attributes
      attrs.layoutInDisplayCutoutMode =
        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_NEVER
      window.attributes = attrs
    }

    hideStatusBar()
  }

  override fun onResume() {
    super.onResume()
    hideStatusBar()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideStatusBar()
  }

  private fun hideStatusBar() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.hide(WindowInsetsCompat.Type.statusBars())
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
  }

  @SuppressLint("JavascriptInterface")
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    googleSignInBridge = GoogleSignInBridge(this, webView)
    webView.addJavascriptInterface(googleSignInBridge!!, GoogleSignInBridge.JS_INTERFACE_NAME)
  }
}
