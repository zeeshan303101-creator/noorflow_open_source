import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNoorFlow } from '../context/NoorFlowContext';
import { APP_VERSION_NAME, DEFAULT_APK_UPDATE_URL } from '../constants/appVersion';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';
import { getGlassSurfaceStyle, LiquidGlassCard } from './LiquidGlassCard';

export const ForceUpdateScreen: React.FC = React.memo(() => {
  const { theme, appReleasePolicy } = useNoorFlow();
  const targetUrl = appReleasePolicy?.updateUrl?.trim() || DEFAULT_APK_UPDATE_URL;
  const latestLabel = appReleasePolicy?.latestVersionName?.trim() || 'Latest Version';
  const message =
    appReleasePolicy?.updateMessage?.trim() ||
    'New update is available, please update your app.';

  const handleOpenUpdate = () => {
    Linking.openURL(targetUrl).catch(() => {});
  };

  return (
    <LinearGradient colors={theme.bgGradient} style={styles.container}>
      <AmbientAuraBackdrop isDark={theme.isDark} />
      <LiquidGlassCard
        theme={theme}
        variant="floating"
        radius={24}
        style={{ width: '100%', maxWidth: 400 }}
        contentStyle={styles.cardInner}
      >
        <View style={[styles.iconWrap, getGlassSurfaceStyle(theme, 'emeraldTint'), { borderWidth: 1 }]}>
          <Ionicons name="cloud-download-outline" size={34} color={theme.primary} />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>New Update Available</Text>
        <Text style={[styles.versionTag, { color: theme.primaryDark }]}>
          Installed: v{APP_VERSION_NAME} · Latest: {latestLabel}
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>{message}</Text>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.btn, { backgroundColor: theme.primary }]}
          onPress={handleOpenUpdate}
        >
          <Ionicons name="arrow-down-circle-outline" size={20} color={theme.primaryText} />
          <Text style={[styles.btnText, { color: theme.primaryText }]}>Update App Now</Text>
        </TouchableOpacity>
      </LiquidGlassCard>
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  cardInner: {
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  versionTag: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 21,
    textAlign: 'center',
    marginVertical: 6,
  },
  btn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 6,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
