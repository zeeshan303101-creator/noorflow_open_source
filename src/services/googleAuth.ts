import { NativeModules, Platform } from 'react-native';

export interface NativeGoogleSignInResult {
  idToken: string;
  email: string;
  displayName: string;
  givenName?: string;
  familyName?: string;
  photoUrl?: string;
}

interface NoorFlowGoogleAuthNative {
  signInWithGoogle: (webClientId: string) => Promise<NativeGoogleSignInResult>;
  signOutGoogle: () => Promise<boolean>;
  copyToClipboard?: (text: string) => Promise<boolean>;
}

const nativeModule = NativeModules.NoorFlowGoogleAuth as NoorFlowGoogleAuthNative | undefined;

export async function promptNativeGoogleSignIn(
  webClientId: string
): Promise<NativeGoogleSignInResult> {
  if (Platform.OS !== 'android' || !nativeModule?.signInWithGoogle) {
    throw new Error('Native Google Sign-In is only available in the Android app build.');
  }
  const result = await nativeModule.signInWithGoogle(webClientId);
  if (!result?.idToken) {
    throw new Error('Google account selection did not return a valid ID token.');
  }
  return result;
}

export async function clearNativeGoogleSignIn(): Promise<void> {
  if (Platform.OS === 'android' && nativeModule?.signOutGoogle) {
    await nativeModule.signOutGoogle().catch(() => {});
  }
}

export async function copyNativeText(text: string): Promise<boolean> {
  if (Platform.OS === 'android' && nativeModule?.copyToClipboard) {
    return nativeModule.copyToClipboard(text).catch(() => false);
  }
  return false;
}
