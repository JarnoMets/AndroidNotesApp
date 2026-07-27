package com.androidnotesapp.app

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject

class GoogleSignInBridge(private val activity: Activity, private val webView: WebView) {

    companion object {
        const val JS_INTERFACE_NAME = "AndroidGoogleSignIn"
    }

    @JavascriptInterface
    fun signIn(webClientId: String, callbackId: String) {
        activity.runOnUiThread {
            performGoogleSignIn(webClientId, callbackId)
        }
    }

    private fun performGoogleSignIn(webClientId: String, callbackId: String) {
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val credentialManager = CredentialManager.create(activity)

                val googleIdOption = GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(webClientId)
                    .setAutoSelectEnabled(false)
                    .build()

                val request = GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build()

                val response = credentialManager.getCredential(
                    context = activity,
                    request = request,
                )

                val idToken = handleSignInResult(response)
                sendSuccessToJs(callbackId, idToken)

            } catch (e: GetCredentialCancellationException) {
                sendErrorToJs(callbackId, "cancelled", "Sign-in was cancelled")
            } catch (e: NoCredentialException) {
                sendErrorToJs(callbackId, "no_credential", "No Google account found. Please add a Google account in device settings.")
            } catch (e: GetCredentialException) {
                val errorMsg = parseCredentialError(e)
                sendErrorToJs(callbackId, "credential_error", errorMsg)
            } catch (e: Exception) {
                sendErrorToJs(callbackId, "unknown", e.message ?: "Unknown error occurred")
            }
        }
    }

    private fun handleSignInResult(response: GetCredentialResponse): String {
        val credential = response.credential

        if (credential is CustomCredential && 
            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            try {
                val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                return googleIdTokenCredential.idToken
            } catch (e: GoogleIdTokenParsingException) {
                throw Exception("Failed to parse Google ID token")
            }
        }

        throw Exception("Unexpected credential type received")
    }

    private fun parseCredentialError(e: GetCredentialException): String {
        val message = e.message ?: return "Google Sign-In failed"
        // Always include the underlying message so misconfigured Web client IDs
        // (wrong GCP project / Android client used as serverClientId) are diagnosable.
        return when {
            message.contains("Developer console", ignoreCase = true) ||
            message.contains("not set up", ignoreCase = true) ->
                "Google Sign-In is not configured. Use the Web OAuth client ID from the same GCP project as the Android client. Details: $message"
            message.contains("No credentials", ignoreCase = true) ->
                "No Google account found on this device. Details: $message"
            message.contains("network", ignoreCase = true) ->
                "Network error. Please check your connection. Details: $message"
            message.contains("timeout", ignoreCase = true) ->
                "Request timed out. Please try again. Details: $message"
            else -> "Google Sign-In failed: $message"
        }
    }

    private fun sendSuccessToJs(callbackId: String, idToken: String) {
        val result = JSONObject().apply {
            put("success", true)
            put("idToken", idToken)
            put("callbackId", callbackId)
        }
        executeJsCallback(result.toString())
    }

    private fun sendErrorToJs(callbackId: String, errorCode: String, errorMessage: String) {
        val result = JSONObject().apply {
            put("success", false)
            put("errorCode", errorCode)
            put("errorMessage", errorMessage)
            put("callbackId", callbackId)
        }
        executeJsCallback(result.toString())
    }

    private fun executeJsCallback(jsonResult: String) {
        val escapedJson = jsonResult.replace("\\", "\\\\").replace("'", "\\'")
        val js = "window.handleGoogleSignInResult && window.handleGoogleSignInResult('$escapedJson');"
        
        activity.runOnUiThread {
            webView.evaluateJavascript(js, null)
        }
    }
}

