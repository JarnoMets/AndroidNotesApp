// Google Sign-In for Android via JavaScript interface

declare global {
  interface Window {
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: any) => Promise<any>
    }
    AndroidGoogleSignIn?: {
      signIn: (webClientId: string, callbackId: string) => void
    }
    handleGoogleSignInResult?: (jsonResult: string) => void
  }
}

const pendingSignIns = new Map<string, {
  resolve: (token: string) => void
  reject: (error: Error) => void
}>()

let callbackCounter = 0

if (typeof window !== 'undefined') {
  window.handleGoogleSignInResult = (jsonResult: string) => {
    try {
      const result = JSON.parse(jsonResult)
      const pending = pendingSignIns.get(result.callbackId)
      if (!pending) return
      
      pendingSignIns.delete(result.callbackId)
      
      if (result.success && result.idToken) {
        pending.resolve(result.idToken)
      } else {
        pending.reject(new Error(result.errorMessage || 'Google Sign-In failed'))
      }
    } catch {
      // Ignore parse errors
    }
  }
}

export async function nativeGoogleSignIn(webClientId: string): Promise<string> {
  if (!window.AndroidGoogleSignIn) {
    throw new Error('Google Sign-In is not available on this platform')
  }
  
  const callbackId = `gsign_${++callbackCounter}_${Date.now()}`
  
  return new Promise<string>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      if (pendingSignIns.has(callbackId)) {
        pendingSignIns.delete(callbackId)
        reject(new Error('Google Sign-In timed out'))
      }
    }, 120000)
    
    pendingSignIns.set(callbackId, {
      resolve: (token: string) => {
        clearTimeout(timeoutId)
        resolve(token)
      },
      reject: (error: Error) => {
        clearTimeout(timeoutId)
        reject(error)
      }
    })
    
    try {
      window.AndroidGoogleSignIn!.signIn(webClientId, callbackId)
    } catch {
      pendingSignIns.delete(callbackId)
      clearTimeout(timeoutId)
      reject(new Error('Failed to initiate Google Sign-In'))
    }
  })
}

export function isAndroid(): boolean {
  return !!window.AndroidGoogleSignIn
}

export function isTauri(): boolean {
  return !!window.__TAURI_INTERNALS__
}
