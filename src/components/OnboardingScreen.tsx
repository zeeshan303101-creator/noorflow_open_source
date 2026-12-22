import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNoorFlow } from '../context/NoorFlowContext';
import { ISLAMIC_AVATARS, resolveAvatar } from '../data/mockData';
import { formatTime12h } from '../utils/prayerTimes';
import { AvatarBadge } from './AvatarBadge';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';

export const OnboardingScreen: React.FC = () => {
  const { masjids, profile, googleUser, isGuest, exitGuestMode, completeOnboarding } = useNoorFlow();

  const [name, setName] = useState(
    profile.name && profile.name !== 'Guest' && profile.name !== 'znshami' ? profile.name : ''
  );
  const [age, setAge] = useState('18');
  const [emblemId, setEmblemId] = useState(ISLAMIC_AVATARS[0].id);
  const [masjidId, setMasjidId] = useState(masjids[0]?.id ?? 'masjid-chandwarah');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!name.trim()) {
      const candidate =
        profile.name && profile.name !== 'Guest' && profile.name !== 'znshami'
          ? profile.name
          : '';
      if (candidate.trim()) setName(candidate.trim());
    }
  }, [profile.name]);

  const selectedAvatar = resolveAvatar(emblemId);

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    const parsedAge = Math.max(5, Math.min(120, parseInt(age, 10) || 18));
    setError('');
    setSubmitting(true);
    try {
      await completeOnboarding({
        name: name.trim(),
        age: parsedAge,
        emblemId,
        masjidId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient colors={['#FFF5F8', '#FFEBF7', '#FFF0F2']} style={styles.container}>
      <AmbientAuraBackdrop isDark={false} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.eyebrow}>Welcome to NoorFlow</Text>
            <Text style={styles.title}>Create your prayer profile</Text>
            <Text style={styles.subtitle}>
              Enter your name and age, pick your Islamic emblem, and choose your Masjid to get started.
            </Text>

            {googleUser?.email ? (
              <View style={styles.googleBadge}>
                <Ionicons name="logo-google" size={14} color="#B83B66" />
                <Text style={styles.googleBadgeText} numberOfLines={1}>
                  Linked to {googleUser.email}
                </Text>
              </View>
            ) : isGuest ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <View style={[styles.googleBadge, { marginBottom: 0, backgroundColor: '#FFD9E3', borderColor: 'rgba(184, 59, 102, 0.22)' }]}>
                  <Ionicons name="person-outline" size={14} color="#8E4B63" />
                  <Text style={[styles.googleBadgeText, { color: '#3A061E' }]}>
                    Guest Mode · Save via Google later in Account
                  </Text>
                </View>
                <TouchableOpacity onPress={() => void exitGuestMode()} hitSlop={8}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#B83B66' }}>Google Sign-In</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Name + Age (Saal) */}
            <View style={styles.row}>
              <View style={{ flex: 2 }}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Abdullah / znshami"
                  placeholderTextColor="#9CA3AF"
                  value={name}
                  onChangeText={setName}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Age (साल)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="18"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={age}
                  onChangeText={setAge}
                />
              </View>
            </View>

            {/* Select Islamic Emblem */}
            <View style={styles.sectionHeader}>
              <Text style={styles.label}>Select an Islamic Emblem</Text>
              <Text style={styles.selectedName}>{selectedAvatar.name}</Text>
            </View>
            <View style={styles.avatarGrid}>
              {ISLAMIC_AVATARS.map((av) => {
                const active = av.id === emblemId;
                return (
                  <TouchableOpacity
                    key={av.id}
                    style={[styles.avatarCell, active && styles.avatarCellActive]}
                    onPress={() => setEmblemId(av.id)}
                    activeOpacity={0.8}
                  >
                    <AvatarBadge emblemId={av.id} size={46} goldRing={active} />
                    <Text style={styles.avatarCellLabel} numberOfLines={1}>
                      {av.name}
                    </Text>
                    {active && (
                      <View style={styles.checkBadge}>
                        <Ionicons name="checkmark" size={10} color="#FFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Choose Your Masjid */}
            <View style={styles.sectionHeader}>
              <Text style={styles.label}>Choose Your Masjid</Text>
              <Text style={styles.selectedName}>{masjids.length} Masjids</Text>
            </View>
            <View style={{ gap: 8 }}>
              {masjids.map((m) => {
                const active = m.id === masjidId;
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.masjidCard, active && styles.masjidCardActive]}
                    onPress={() => setMasjidId(m.id)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.masjidIcon, active && styles.masjidIconActive]}>
                      <Ionicons
                        name="business-outline"
                        size={18}
                        color={active ? '#FFF' : '#6B7280'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.masjidName}>{m.name}</Text>
                      <Text style={styles.masjidTimes}>
                        Fajr {formatTime12h(m.timings.fajr.jamaat)} · Dhuhr{' '}
                        {formatTime12h(m.timings.dhuhr.jamaat)} · Maghrib{' '}
                        {formatTime12h(m.timings.maghrib.jamaat)}
                      </Text>
                    </View>
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active && <Ionicons name="checkmark" size={12} color="#FFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              <Text style={styles.submitText}>
                {submitting ? 'Setting up...' : 'Continue to NoorFlow'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  card: {
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.96)',
    borderLeftColor: 'rgba(255, 255, 255, 0.88)',
    borderRightColor: 'rgba(252, 226, 236, 0.85)',
    borderBottomColor: 'rgba(221, 191, 197, 0.70)',
    padding: 20,
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 0,
  },
  eyebrow: { fontSize: 12, fontWeight: '800', color: '#8E4B63' },
  title: { fontSize: 22, fontWeight: '800', color: '#24191B', marginTop: 2 },
  subtitle: { fontSize: 12.5, fontWeight: '600', color: '#564146', marginTop: 4, lineHeight: 18, marginBottom: 12 },
  googleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#FFECEF',
    borderWidth: 1,
    borderColor: 'rgba(184, 59, 102, 0.22)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 14,
  },
  googleBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#8E4B63',
  },
  row: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '800', color: '#24191B', marginBottom: 6 },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.90)',
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#24191B',
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  selectedName: { fontSize: 11.5, fontWeight: '700', color: '#B83B66', marginBottom: 6 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  avatarCell: {
    width: '31.4%',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    alignItems: 'center',
    gap: 5,
  },
  avatarCellActive: {
    borderColor: 'rgba(184, 59, 102, 0.45)',
    backgroundColor: 'rgba(255, 236, 239, 0.85)',
  },
  avatarCellLabel: { fontSize: 10.5, fontWeight: '700', color: '#24191B', textAlign: 'center' },
  avatarCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  checkBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#B83B66',
    alignItems: 'center',
    justifyContent: 'center',
  },
  masjidCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
  },
  masjidCardActive: {
    borderColor: 'rgba(184, 59, 102, 0.35)',
    backgroundColor: 'rgba(255, 236, 239, 0.85)',
  },
  masjidIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FDEEF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  masjidIconActive: { backgroundColor: '#B83B66' },
  masjidName: { fontSize: 14, fontWeight: '800', color: '#24191B' },
  masjidTimes: { fontSize: 11.5, fontWeight: '600', color: '#564146', marginTop: 1 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#DDBFC5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { backgroundColor: '#B83B66', borderColor: '#B83B66' },
  errorText: { color: '#BA1A1A', fontSize: 12.5, fontWeight: '700', marginTop: 10, textAlign: 'center' },
  submitBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#B83B66',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});
