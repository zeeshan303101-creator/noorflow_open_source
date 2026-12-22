import React, { useState } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { AmbientAuraBackdrop } from './AmbientAuraBackdrop';

interface HonestyPledgeScreenProps {
  onAccept: () => void;
}

export const HonestyPledgeScreen: React.FC<HonestyPledgeScreenProps> = ({ onAccept }) => {
  const [exited, setExited] = useState(false);

  const handleDecline = () => {
    if (Platform.OS === 'android') {
      BackHandler.exitApp();
    }
    setExited(true);
  };

  if (exited) {
    return (
      <LinearGradient colors={['#FFF5F8', '#FFEBF7', '#FFF0F2']} style={styles.container}>
        <AmbientAuraBackdrop isDark={false} />
        <View style={styles.exitCard}>
          <View style={styles.exitIconWrap}>
            <Ionicons name="log-out-outline" size={30} color="#DC2626" />
          </View>
          <Text style={styles.exitTitle}>Exited NoorFlow</Text>
          <Text style={styles.exitDesc}>
            Access to NoorFlow requires agreeing to the honesty pledge. Tap below if you want to return and confirm the pledge.
          </Text>
          <TouchableOpacity style={styles.returnBtn} onPress={() => setExited(false)}>
            <Text style={styles.returnBtnText}>Return to Pledge</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#FFF5F8', '#FFEBF7', '#FFF0F2']} style={styles.container}>
      <AmbientAuraBackdrop isDark={false} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.card}>
          {/* Top Scalloped Arch with Mosque Silhouette, Crescent Moon & Hanging Lanterns */}
          <LinearGradient colors={['#095838', '#0D6E48', '#F6F7EB']} style={styles.archHeader}>
            <Svg width="100%" height={116} viewBox="0 0 360 116">
              {/* Outer Golden Arch Outline & Scalloped Cream Fill */}
              <Path
                d="M 0 116 L 0 54 Q 35 54 62 32 Q 118 28 180 6 Q 242 28 298 32 Q 325 54 360 54 L 360 116 Z"
                fill="#F7F7EB"
                stroke="#C5A049"
                strokeWidth={2}
              />
              {/* Hanging Left Lantern */}
              <Line x1="56" y1="0" x2="56" y2="54" stroke="#365A38" strokeWidth={1.6} />
              <Rect x="47" y="54" width="18" height="24" rx={5} fill="#254A2C" />
              <Rect x="51" y="60" width="10" height="12" rx={3} fill="#FAF0A8" />
              <Path d="M 45 54 L 56 44 L 67 54 Z" fill="#254A2C" />

              {/* Hanging Right Lantern */}
              <Line x1="304" y1="0" x2="304" y2="54" stroke="#365A38" strokeWidth={1.6} />
              <Rect x="295" y="54" width="18" height="24" rx={5} fill="#254A2C" />
              <Rect x="299" y="60" width="10" height="12" rx={3} fill="#FAF0A8" />
              <Path d="M 293 54 L 304 44 L 315 54 Z" fill="#254A2C" />

              {/* Golden Crescent */}
              <Circle cx="180" cy="22" r="8" fill="#E3B94E" />
              <Circle cx="183.5" cy="19.5" r="6.8" fill="#F7F7EB" />

              {/* Top Mosque Silhouette */}
              <Path d="M 164 60 Q 180 40 196 60 Z" fill="#1D5C3B" />
              <Rect x="166" y="60" width="28" height="18" fill="#1D5C3B" />
              <Path d="M 150 64 Q 156 54 162 64 Z" fill="#2B6B48" />
              <Rect x="151" y="64" width="10" height="14" fill="#2B6B48" />
              <Path d="M 198 64 Q 204 54 210 64 Z" fill="#2B6B48" />
              <Rect x="199" y="64" width="10" height="14" fill="#2B6B48" />
              <Rect x="141" y="48" width="4" height="30" fill="#2B6B48" />
              <Rect x="215" y="48" width="4" height="30" fill="#2B6B48" />
              <Path d="M 128 78 L 232 78" stroke="#1D5C3B" strokeWidth={2.5} />
            </Svg>
          </LinearGradient>

          {/* Main Body */}
          <View style={styles.body}>
            {/* Quran 2:148 Pill */}
            <View style={styles.quranPillRow}>
              <View style={styles.ornamentLine} />
              <View style={styles.quranPill}>
                <Ionicons name="book-outline" size={14} color="#1E293B" />
                <Text style={styles.quranPillText}>Quran – 2:148</Text>
              </View>
              <View style={styles.ornamentLine} />
            </View>

            {/* Arabic Ayah */}
            <Text style={styles.ayahArabic}>فَاسْتَبِقُوا الْخَيْرَاتِ</Text>

            {/* English Translation */}
            <View style={styles.engPill}>
              <Text style={styles.engText}>To compete with one another in doing good.</Text>
            </View>

            {/* Urdu Translation */}
            <Text style={styles.urduText}>
              نیک کاموں میں ایک دوسرے سے آگے بڑھنے کی کوشش کرو۔
            </Text>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerStar}>✦</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Promise Shield Card */}
            <View style={styles.shieldCard}>
              <View style={styles.shieldCircle}>
                <Ionicons name="shield-checkmark" size={24} color="#17613B" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.promiseEn}>
                  I promise I will not lie, and Allah is watching over me and is my witness.
                </Text>
                <Text style={styles.promiseUr}>
                  میں وعدہ کرتا ہوں کہ میں جھوٹ نہیں بولوں گا، اور اللہ میرا نگہبان اور گواہ ہے۔
                </Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerStar}>✦</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Question Banner */}
            <View style={styles.questionBox}>
              <Text style={styles.questionText}>Do you remember the promise above?</Text>
            </View>

            {/* No / Yes Buttons */}
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.noBtn} onPress={handleDecline} activeOpacity={0.8}>
                <Ionicons name="close-circle-outline" size={18} color="#374151" />
                <Text style={styles.noBtnText}>No</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.yesBtn} onPress={onAccept} activeOpacity={0.85}>
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                <Text style={styles.yesBtnText}>Yes</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Landscape Mosque Silhouette */}
          <Svg width="100%" height={78} viewBox="0 0 360 78">
            <Circle cx="245" cy="48" r="24" fill="#F8E7A2" opacity={0.85} />
            <Path d="M 0 60 Q 90 42 180 56 Q 270 40 360 54 L 360 78 L 0 78 Z" fill="#6F8C78" opacity={0.45} />
            <Path d="M 148 56 Q 180 20 212 56 Z" fill="#7D9B83" opacity={0.65} />
            <Rect x="130" y="34" width="6" height="36" fill="#7D9B83" opacity={0.65} />
            <Rect x="224" y="34" width="6" height="36" fill="#7D9B83" opacity={0.65} />
            <Path d="M 0 68 Q 110 54 220 66 Q 300 56 360 66 L 360 78 L 0 78 Z" fill="#174D32" />
          </Svg>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 14 },
  card: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: 'rgba(247, 247, 235, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 0,
  },
  archHeader: { width: '100%' },
  body: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, alignItems: 'center' },
  quranPillRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  ornamentLine: { width: 28, height: 1.5, backgroundColor: '#C5A049' },
  quranPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#C5A049',
    backgroundColor: '#F6F7E8',
  },
  quranPillText: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  ayahArabic: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 10,
  },
  engPill: {
    width: '100%',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C5A049',
    backgroundColor: '#F1F5F9',
    marginBottom: 8,
  },
  engText: { fontSize: 13, fontWeight: '700', fontStyle: 'italic', color: '#1E293B', textAlign: 'center' },
  urduText: { fontSize: 14, fontWeight: '600', color: '#1F2937', textAlign: 'center', marginBottom: 6 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 10, width: '72%' },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#C5A049', opacity: 0.55 },
  dividerStar: { fontSize: 13, color: '#B48E38' },
  shieldCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: 'rgba(148, 163, 184, 0.45)',
    backgroundColor: 'rgba(226, 232, 240, 0.72)',
  },
  shieldCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C4D7C0',
  },
  promiseEn: { fontSize: 13, fontWeight: '800', color: '#111827', lineHeight: 18 },
  promiseUr: { fontSize: 12.5, fontWeight: '600', color: '#1F3A28', textAlign: 'right', marginTop: 6, lineHeight: 19 },
  questionBox: {
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8DFC8',
    backgroundColor: '#F3F2E5',
    marginBottom: 14,
  },
  questionText: { fontSize: 13.5, fontWeight: '800', color: '#1F3A28', textAlign: 'center' },
  btnRow: { flexDirection: 'row', gap: 12, width: '100%' },
  noBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: '#C2CAB8',
    backgroundColor: '#FAF9EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  noBtnText: { fontSize: 15, fontWeight: '700', color: '#1F2937' },
  yesBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#17613B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  yesBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  exitCard: {
    margin: 22,
    padding: 24,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    alignItems: 'center',
  },
  exitIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  exitTitle: { fontSize: 20, fontWeight: '800', color: '#1C1712' },
  exitDesc: { fontSize: 13, color: '#4A4035', textAlign: 'center', marginTop: 8, lineHeight: 19 },
  returnBtn: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#FFECEF',
    borderWidth: 1,
    borderColor: 'rgba(184, 59, 102, 0.24)',
  },
  returnBtnText: { fontSize: 13, fontWeight: '800', color: '#B83B66' },
});
