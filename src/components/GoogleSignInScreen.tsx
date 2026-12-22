import React, { useState } from 'react';
import { isRunningInExpoGo } from 'expo';
import { isFirebaseConfigured } from '../services/firebase';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { HapticManager } from '../utils/haptics';
import { useNoorFlow } from '../context/NoorFlowContext';
import { copyNativeText } from '../services/googleAuth';
import { GoogleLogoIcon } from './GoogleLogoIcon';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';

// Only allow local guest previews when there is no configured cloud backend.
export const canUseOfflinePreview = __DEV__ && isRunningInExpoGo() && !isFirebaseConfigured;

const DEBUG_SHA1 = '5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25';

export const GoogleSignInScreen: React.FC = () => {
  const { signInWithGoogleAccount, continueAsGuest } = useNoorFlow();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelledHint, setCancelledHint] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setError(null);
    setCancelledHint(false);
    setCopiedSha(false);
    setLoading(true);
    try {
      if (canUseOfflinePreview) {
        await continueAsGuest();
      } else {
        await signInWithGoogleAccount();
      }
      HapticManager.success();
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      const message =
        e instanceof Error ? e.message : 'Unable to sign in with Google right now.';
      if (code === 'E_CANCELLED' || /was cancelled/i.test(message)) {
        setCancelledHint(true);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopySha = async () => {
    const ok = await copyNativeText(DEBUG_SHA1);
    if (ok) {
      setCopiedSha(true);
    }
  };

  const showShaCopy = Boolean(error && error.includes(DEBUG_SHA1));

  return (
    <LinearGradient colors={['#FFF5F8', '#FFEBF7', '#FFF0F2']} style={styles.container}>
      <AmbientAuraBackdrop isDark={false} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.card}>
          <View style={styles.crestWrap}>
            <Ionicons name="shield-checkmark" size={28} color="#B83B66" />
          </View>

          <Text style={styles.eyebrow}>{canUseOfflinePreview ? 'Offline development preview' : 'Cloud Sync & Account Recovery'}</Text>
          <Text style={styles.title}>{canUseOfflinePreview ? 'Preview NoorFlow' : 'Continue with Google'}</Text>
          <Text style={styles.subtitle}>
            {canUseOfflinePreview
              ? 'Explore the app locally as a guest. Google sign-in, cloud sync and Android notifications require a native development build.'
              : 'Choose a Google account on your phone to sync your NoorFlow journey. Signing in with the same account later restores your saved profile and prayer progress automatically.'}
          </Text>

          {cancelledHint ? (
            <View style={styles.hintBanner}>
              <Ionicons name="information-circle-outline" size={18} color="#92400E" />
              <Text style={styles.hintText}>
                Sign-in was cancelled. Tap below to pick a Google account.
              </Text>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBanner}>
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={18} color="#B91C1C" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
              {showShaCopy ? (
                <TouchableOpacity style={styles.copyShaBtn} onPress={handleCopySha} activeOpacity={0.8}>
                  <Ionicons name={copiedSha ? 'checkmark-circle' : 'copy-outline'} size={15} color="#7F1D1D" />
                  <Text style={styles.copyShaText}>
                    {copiedSha ? 'SHA-1 Copied!' : 'Copy SHA-1 Fingerprint'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.googleBtn, loading && styles.googleBtnDisabled]}
            onPress={handleGoogleSignIn}
            activeOpacity={0.86}
            disabled={loading}
          >
            {loading ? (
              <>
                <ActivityIndicator size="small" color="#B83B66" />
                <Text style={styles.googleBtnText}>{canUseOfflinePreview ? 'Opening offline preview...' : 'Checking NoorFlow cloud profile...'}</Text>
              </>
            ) : (
              <>
                {canUseOfflinePreview ? <Ionicons name="person-outline" size={21} color="#B83B66" /> : <GoogleLogoIcon size={21} />}
                <Text style={styles.googleBtnText}>{canUseOfflinePreview ? 'Continue as guest (preview)' : 'Sign in with Google'}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingVertical: 36,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderRadius: 26,
    padding: 24,
    borderWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.96)',
    borderLeftColor: 'rgba(255, 255, 255, 0.88)',
    borderRightColor: 'rgba(252, 226, 236, 0.85)',
    borderBottomColor: 'rgba(221, 191, 197, 0.70)',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 0,
  },
  crestWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FDEEF4',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: '#8E4B63',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    color: '#24191B',
    textAlign: 'center',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#564146',
    textAlign: 'center',
    marginTop: 8,
  },
  hintBanner: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    fontWeight: '600',
  },
  errorBanner: {
    marginTop: 16,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#991B1B',
    fontWeight: '600',
  },
  copyShaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  copyShaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#7F1D1D',
  },
  googleBtn: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.98)',
    borderColor: 'rgba(252, 226, 236, 0.90)',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 0,
  },
  googleBtnDisabled: {
    opacity: 0.7,
  },
  googleBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#24191B',
  },
});
