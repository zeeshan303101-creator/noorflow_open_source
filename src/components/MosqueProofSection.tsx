import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useNoorFlow } from '../context/NoorFlowContext';
import { NoorTheme } from '../theme/theme';
import { AvatarBadge } from './AvatarBadge';
import { FloatingGlassModal } from './FloatingGlassModal';
import { InTreeGlassPortal } from '../utils/glassOverlayPortal';
import { getGlassSurfaceStyle, LiquidGlassCard } from './LiquidGlassCard';
import { LeaderboardEntry, MasjidProofPhoto } from '../types/noorflow';
import {
  filterProofsForPeriod,
  getRequiredProofCount,
  ProofPeriod,
} from '../utils/masjidProofs';
import { compressImageDataUrl } from '../utils/soundEffects';

interface MosqueProofSectionProps {
  topThree: LeaderboardEntry[];
  period: ProofPeriod;
}

function formatPhotoTimestamp(ts: number): string {
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getModalGlassStyle(theme: NoorTheme, variant: 'white' | 'mint' | 'danger' = 'white') {
  if (variant === 'mint') {
    return {
      backgroundColor: theme.emeraldTint,
      borderColor: theme.isDark ? 'rgba(226, 232, 240, 0.48)' : '#FFFFFF',
      shadowColor: theme.isDark ? '#64748B' : '#7E0E3E',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.24 : 0.14,
      shadowRadius: 14,
    };
  }
  if (variant === 'danger') {
    return {
      backgroundColor: theme.isDark ? theme.dangerLight : 'rgba(255, 218, 214, 0.72)',
      borderColor: theme.isDark ? theme.dangerBorder : '#FFFFFF',
    };
  }
  return {
    backgroundColor: theme.isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(255, 255, 255, 0.62)',
    borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.22)' : '#FFFFFF',
    shadowColor: theme.shadowColor,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: theme.isDark ? 0.22 : 0.08,
    shadowRadius: 14,
  };
}

export const MosqueProofSection: React.FC<MosqueProofSectionProps> = ({
  topThree,
  period,
}) => {
  const {
    theme,
    now,
    profile,
    uploadMasjidProofPhoto,
    deleteMasjidProofPhoto,
  } = useNoorFlow();

  const [uploading, setUploading] = useState(false);
  const [sourceSheetOpen, setSourceSheetOpen] = useState(false);
  const [viewingMemberId, setViewingMemberId] = useState<string | null>(null);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!sourceSheetOpen && !viewingMemberId) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (zoomPhotoUrl) {
        setZoomPhotoUrl(null);
        return true;
      }
      if (sourceSheetOpen) {
        setSourceSheetOpen(false);
        return true;
      }
      if (viewingMemberId) {
        setViewingMemberId(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [sourceSheetOpen, viewingMemberId, zoomPhotoUrl]);

  const requiredCount = getRequiredProofCount(period);
  const amITopThree = topThree.some((m) => m.id === profile.id);

  const memberPhotosMap = useMemo(() => {
    const map = new Map<string, MasjidProofPhoto[]>();
    for (const m of topThree) {
      map.set(m.id, filterProofsForPeriod(m.masjidProofs, period, now));
    }
    return map;
  }, [topThree, period, now]);

  const viewingMember = useMemo(
    () => topThree.find((m) => m.id === viewingMemberId) || null,
    [topThree, viewingMemberId]
  );
  const viewingPhotos = viewingMember ? memberPhotosMap.get(viewingMember.id) || [] : [];
  const isViewingSelf = Boolean(viewingMember && viewingMember.id === profile.id);
  const mintFg = theme.isDark ? '#E2E8F0' : theme.emeraldDeep;

  const processPickedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setUploading(true);
    try {
      const compressed = await compressImageDataUrl(asset.uri, asset.base64);
      if (!compressed) {
        Alert.alert('Upload Failed', 'Could not read the selected photo.');
        return;
      }
      await uploadMasjidProofPhoto(compressed);
    } catch {
      Alert.alert('Upload Error', 'Could not upload your Masjid proof photo. Try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleCameraUpload = async () => {
    setSourceSheetOpen(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Permission', 'Allow camera access to snap your Masjid timing board.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await processPickedAsset(res.assets[0]);
    }
  };

  const handleGalleryUpload = async () => {
    setSourceSheetOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Gallery Permission', 'Allow photo library access to pick your Masjid board photo.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.6,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await processPickedAsset(res.assets[0]);
    }
  };

  const confirmDeletePhoto = (photo: MasjidProofPhoto) => {
    Alert.alert(
      'Delete Proof Photo?',
      `Remove this timing-board photo from ${photo.masjidName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteMasjidProofPhoto(photo.id);
          },
        },
      ]
    );
  };

  return (
    <>
      <LiquidGlassCard
        theme={theme}
        variant="warmPearl"
        radius={24}
        contentStyle={styles.proofCardInner}
      >
        <Text style={[styles.eyebrow, { color: theme.isDark ? mintFg : theme.goldText }]}>
          {period === 'weekly'
            ? 'MOSQUE PROOF · TOP 3 VERIFICATION (3 PHOTOS)'
            : 'MOSQUE PROOF · TOP 3 VERIFICATION (MIN 7 PHOTOS)'}
        </Text>

        <Text style={[styles.title, { color: theme.inkPrimary, fontWeight: '700' }]}>
          Masjid Timing-Board Attendance Photos
        </Text>

        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {period === 'weekly'
            ? "Top 3 weekly members upload 3 photos of their mosque's hanging timing board — visible to all community members for transparent attendance proof."
            : "Top 3 monthly members upload at least 7 daily photos of their mosque's hanging timing board — visible to all community members for transparent attendance proof."}
        </Text>

        {amITopThree && (
          <TouchableOpacity
            style={[
              styles.uploadBtn,
              {
                overflow: 'hidden',
                backgroundColor: theme.isDark ? 'transparent' : 'rgba(255, 236, 239, 0.88)',
                borderColor: theme.isDark ? 'rgba(255, 255, 255, 0.58)' : 'rgba(184, 59, 102, 0.22)',
                borderWidth: 1,
                shadowColor: theme.shadowColor,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: theme.isDark ? 0.24 : 0.08,
                shadowRadius: 16,
                opacity: uploading ? 0.65 : 1,
              },
            ]}
            disabled={uploading}
            onPress={() => setSourceSheetOpen(true)}
            activeOpacity={0.82}
          >
            {theme.isDark && (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={theme.emeraldGlassGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255, 255, 255, 0.28)', 'rgba(255, 255, 255, 0)']}
                  locations={[0, 0.4]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              </>
            )}
            {uploading ? (
              <ActivityIndicator size="small" color={theme.isDark ? '#FFFFFF' : theme.primary} />
            ) : (
              <Ionicons name="camera-outline" size={16} color={theme.isDark ? '#FFFFFF' : theme.primary} />
            )}
            <Text style={[styles.uploadBtnText, { color: theme.isDark ? '#FFFFFF' : theme.primary, fontWeight: '700' }]}>
              {uploading ? 'Uploading Proof...' : 'Upload Timing Board Photo'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.rowsList}>
          {topThree.map((m, idx) => {
            const photos = memberPhotosMap.get(m.id) || [];
            const metTarget = photos.length >= requiredCount;
            const unitLabel = period === 'weekly' ? 'photos' : 'day photos';
            return (
              <TouchableOpacity
                key={m.id}
                style={[
                  styles.leaderProofRow,
                  getGlassSurfaceStyle(theme, theme.isDark ? 'crystal' : 'clear'),
                  { borderRadius: 16 },
                ]}
                onPress={() => setViewingMemberId(m.id)}
                activeOpacity={0.8}
              >
                <AvatarBadge
                  emblemId={m.emblemId}
                  size={38}
                  goldRing={m.goldCrescentUnlocked}
                  seasonTierIndex={m.seasonalRank.tierIndex}
                  trialStartedAt={m.avatarTrialStartedAt}
                  nowMs={now.getTime()}
                  allowAdminUnlock={Boolean(m.isAdmin)}
                />

                <View style={{ flex: 1 }}>
                  <Text style={[styles.memberName, { color: theme.inkPrimary, fontWeight: '700' }]} numberOfLines={1}>
                    #{idx + 1} {m.name}
                    {m.isCurrentUser ? (
                      <Text style={{ color: theme.isDark ? theme.goldText : theme.primary, fontSize: 11.5 }}> · You</Text>
                    ) : null}
                  </Text>
                  <Text style={[styles.countText, { color: metTarget ? theme.success : theme.textSecondary }]}>
                    {photos.length}/{requiredCount} {unitLabel}
                    {metTarget ? ' ✓' : ''}
                  </Text>
                </View>

                <Text style={[styles.viewLink, { color: theme.isDark ? theme.inkPrimary : theme.primary }]}>View →</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </LiquidGlassCard>
      <InTreeGlassPortal visible={sourceSheetOpen}>
        <FloatingGlassModal
          visible={sourceSheetOpen}
          onClose={() => setSourceSheetOpen(false)}
          theme={theme}
          title="Upload Masjid Timing Board"
          subtitle="Capture a clear photo of the hanging prayer timing board at your Masjid."
        >
          <View style={{ gap: 10 }}>
            <TouchableOpacity
              style={[styles.sourceOption, getModalGlassStyle(theme, 'mint')]}
              onPress={handleCameraUpload}
            >
              <Ionicons name="camera" size={20} color={mintFg} />
              <Text style={[styles.sourceOptionText, { color: mintFg }]}>
                Take Photo with Camera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sourceOption, getModalGlassStyle(theme, 'white')]}
              onPress={handleGalleryUpload}
            >
              <Ionicons name="images-outline" size={20} color={theme.text} />
              <Text style={[styles.sourceOptionText, { color: theme.text }]}>
                Choose from Photo Gallery
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelRow}
              onPress={() => setSourceSheetOpen(false)}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.textMuted }}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </FloatingGlassModal>
      </InTreeGlassPortal>

      {/* Proof Photos Gallery Modal (Rendered in Root Portal for Full-Screen Blur) */}
      <InTreeGlassPortal visible={Boolean(viewingMember) && !sourceSheetOpen}>
        <FloatingGlassModal
          visible={Boolean(viewingMember) && !sourceSheetOpen}
          onClose={() => setViewingMemberId(null)}
          theme={theme}
          overline={period === 'weekly' ? 'WEEKLY PROOF BOARD' : 'MONTHLY PROOF BOARD'}
          title={`${viewingMember?.name || ''}'s Timing-Board Photos (${viewingPhotos.length}/${requiredCount})`}
        >
          <View style={{ gap: 12 }}>
            {isViewingSelf && amITopThree && (
              <TouchableOpacity
                style={[
                  styles.uploadBtn,
                  getModalGlassStyle(theme, 'mint'),
                  { opacity: uploading ? 0.65 : 1 },
                ]}
                disabled={uploading}
                onPress={() => setSourceSheetOpen(true)}
              >
                <Ionicons name="camera-outline" size={16} color={mintFg} />
                <Text style={[styles.uploadBtnText, { color: mintFg }]}>
                  {uploading ? 'Uploading...' : '+ Add Another Timing Board Photo'}
                </Text>
              </TouchableOpacity>
            )}

            {viewingPhotos.length === 0 ? (
              <View style={[styles.emptyBox, getModalGlassStyle(theme, 'white')]}>
                <Ionicons name="images-outline" size={32} color={theme.textMuted} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  No Timing-Board Photos Yet
                </Text>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  {viewingMember?.name} has uploaded 0 of {requiredCount} required{' '}
                  {period === 'weekly' ? 'weekly' : 'monthly'} proof photos.
                </Text>
              </View>
            ) : (
              viewingPhotos.map((photo, index) => (
                <View
                  key={photo.id}
                  style={[styles.photoItemCard, getModalGlassStyle(theme, 'white')]}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setZoomPhotoUrl(photo.imageDataUrl)}
                  >
                    <Image
                      source={{ uri: photo.imageDataUrl }}
                      style={styles.photoPreview}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                  <View style={styles.photoMetaRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.photoTitle, { color: theme.text }]} numberOfLines={1}>
                        #{index + 1} · {photo.masjidName}
                      </Text>
                      <Text style={[styles.photoDate, { color: theme.textMuted }]}>
                        {formatPhotoTimestamp(photo.createdAt)} · {photo.dateKey}
                      </Text>
                    </View>
                    {isViewingSelf && (
                      <TouchableOpacity
                        style={[styles.delPhotoBtn, getModalGlassStyle(theme, 'danger')]}
                        onPress={() => confirmDeletePhoto(photo)}
                        hitSlop={8}
                      >
                        <Ionicons name="trash-outline" size={16} color={theme.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        </FloatingGlassModal>
      </InTreeGlassPortal>

      {/* Fullscreen Zoom Photo Modal */}
      <Modal
        visible={Boolean(zoomPhotoUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomPhotoUrl(null)}
      >
        <View style={styles.zoomBackdrop}>
          <TouchableOpacity
            style={styles.zoomCloseBtn}
            onPress={() => setZoomPhotoUrl(null)}
          >
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          {zoomPhotoUrl ? (
            <Image
              source={{ uri: zoomPhotoUrl }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  proofCardInner: {
    padding: 16,
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.45,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: -2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  uploadBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 2,
  },
  uploadBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  rowsList: {
    gap: 9,
    marginTop: 2,
  },
  leaderProofRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 15,
    borderWidth: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '800',
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  viewLink: {
    fontSize: 13,
    fontWeight: '800',
    paddingLeft: 8,
  },
  sourceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  sourceOptionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelRow: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },
  photoItemCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: 210,
    backgroundColor: '#0F172A',
  },
  photoMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  photoTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  photoDate: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  delPhotoBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomCloseBtn: {
    position: 'absolute',
    top: 46,
    right: 18,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImage: {
    width: '96%',
    height: '82%',
  },
});
