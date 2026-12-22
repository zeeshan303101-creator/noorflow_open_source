import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNoorFlow } from '../context/NoorFlowContext';
import {
  ADMIN_WHATSAPP_CONTACTS,
  ADMIN_WHATSAPP_E164,
  ADMIN_WHATSAPP_LOCAL,
  buildAdminWhatsAppAppUri,
  buildAdminWhatsAppUrl,
  formatModerationRemaining,
} from '../utils/moderation';

export const BlockedAccountScreen: React.FC = React.memo(() => {
  const {
    theme,
    profile,
    googleUser,
    myModeration,
    now,
    logoutAccount,
  } = useNoorFlow();
  const [signingOut, setSigningOut] = useState(false);

  const isBanned = myModeration.status === 'banned';
  const remainingLabel = isBanned
    ? 'Permanent Block'
    : formatModerationRemaining(myModeration.until, now.getTime());

  const handleOpenWhatsApp = async (
    targetE164: string = ADMIN_WHATSAPP_E164,
    targetLocal: string = ADMIN_WHATSAPP_LOCAL
  ) => {
    const info = {
      name: profile.name,
      email: googleUser?.email || profile.email,
      uid: profile.id,
      status: myModeration.status,
      reason: myModeration.reason,
    };
    const nativeUri = buildAdminWhatsAppAppUri(info, targetE164);
    const webUrl = buildAdminWhatsAppUrl(info, targetE164);
    try {
      const canOpenNative = await Linking.canOpenURL(nativeUri);
      if (canOpenNative) {
        await Linking.openURL(nativeUri);
        return;
      }
    } catch {
      // fall through to wa.me URL
    }
    try {
      await Linking.openURL(webUrl);
    } catch {
      const fallback = `https://api.whatsapp.com/send?phone=${targetE164}`;
      try {
        await Linking.openURL(fallback);
      } catch {
        Alert.alert(
          'Contact This Number for More Inquiry',
          `WhatsApp Number: +91 ${targetLocal}\n\nPlease open WhatsApp and send a message to this number to ask why your account was blocked.`
        );
      }
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutAccount();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { backgroundColor: theme.isDark ? 'rgba(13, 19, 31, 0.92)' : '#FFF5F8' },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surfaceOpaque,
            borderColor: theme.dangerBorder,
            shadowColor: theme.shadowColor,
            shadowOffset: { width: 0, height: 12 },
            shadowOpacity: 0.16,
            shadowRadius: 24,
            elevation: 0,
          },
        ]}
      >
        <View style={[styles.iconBadge, { backgroundColor: theme.dangerLight }]}>
          <Ionicons
            name={isBanned ? 'ban-outline' : 'pause-circle-outline'}
            size={42}
            color={theme.danger}
          />
        </View>

        <View style={[styles.statusPill, { backgroundColor: theme.dangerLight, borderColor: theme.dangerBorder }]}>
          <Text style={[styles.statusPillText, { color: theme.danger }]}>
            {isBanned ? 'ACCOUNT PERMANENTLY BLOCKED' : `ACCOUNT SUSPENDED · ${remainingLabel.toUpperCase()}`}
          </Text>
        </View>

        <Text style={[styles.title, { color: theme.text }]}>
          {isBanned
            ? 'Your Account Has Been Permanently Blocked'
            : 'Your Account Is Suspended'}
        </Text>

        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {isBanned
            ? 'Access to your NoorFlow account has been permanently suspended due to a violation of our community standards. For more inquiry, please contact the support numbers below.'
            : `Your NoorFlow account is temporarily suspended (${remainingLabel}). For more inquiry or to request an account review, please contact the support numbers below.`}
        </Text>

        <View
          style={[
            styles.reasonBox,
            { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.reasonLabel, { color: theme.textMuted }]}>ADMIN REASON</Text>
          <Text style={[styles.reasonText, { color: theme.text }]}>
            {myModeration.reason || 'Violation of NoorFlow community conduct guidelines.'}
          </Text>
          {(googleUser?.email || profile.email) ? (
            <Text style={[styles.accountMeta, { color: theme.textMuted }]}>
              Account: {googleUser?.email || profile.email}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.supportCard,
            { backgroundColor: theme.primaryLight, borderColor: theme.borderStrong },
          ]}
        >
          <Text style={[styles.supportTitle, { color: theme.primaryDark }]}>
            For more inquiry, contact on WhatsApp
          </Text>

          <TouchableOpacity
            style={[styles.whatsappBtn, { backgroundColor: theme.isDark ? '#475569' : theme.primary }]}
            disabled={ADMIN_WHATSAPP_CONTACTS.length === 0}
            onPress={() => { const contact = ADMIN_WHATSAPP_CONTACTS[0]; if (contact) void handleOpenWhatsApp(contact.e164, contact.local); }}
            activeOpacity={0.84}
          >
            <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
            <Text style={styles.whatsappBtnText}>
              {ADMIN_WHATSAPP_CONTACTS.length ? `Message Support · +91 ${ADMIN_WHATSAPP_LOCAL}` : 'Support not configured'}
            </Text>
          </TouchableOpacity>

          {ADMIN_WHATSAPP_CONTACTS.map((contact, idx) => (
            <TouchableOpacity
              key={contact.e164}
              style={[
                styles.numberBox,
                { backgroundColor: theme.surfaceOpaque, borderColor: theme.borderStrong },
              ]}
              onPress={() => void handleOpenWhatsApp(contact.e164, contact.local)}
              activeOpacity={0.8}
            >
              <Ionicons name="logo-whatsapp" size={18} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.numberBoxText, { color: theme.text }]}>
                  +91 {contact.local}
                </Text>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                  {idx === 0 ? 'Primary Appeal Number' : 'Alternate Support Number'}
                </Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>
                WhatsApp →
              </Text>
            </TouchableOpacity>
          ))}

          <Text style={[styles.supportDesc, { color: theme.textSecondary }]}>
            Tap either WhatsApp number above to send a direct message asking why your account was {isBanned ? 'blocked' : 'suspended'}.
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.signOutBtn,
            { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
          ]}
          onPress={handleSignOut}
          disabled={signingOut}
          activeOpacity={0.78}
        >
          {signingOut ? (
            <ActivityIndicator size="small" color={theme.textSecondary} />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={17} color={theme.textSecondary} />
              <Text style={[styles.signOutText, { color: theme.textSecondary }]}>
                Sign Out / Switch Account
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1.2,
    padding: 22,
    alignItems: 'center',
    gap: 14,
  },
  iconBadge: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 20,
    textAlign: 'center',
  },
  reasonBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 4,
  },
  reasonLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  reasonText: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  accountMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
  },
  supportCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  supportTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  numberBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  numberBoxText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  supportDesc: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  whatsappBtn: {
    marginTop: 4,
    backgroundColor: '#B83B66',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  whatsappBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  signOutBtn: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
