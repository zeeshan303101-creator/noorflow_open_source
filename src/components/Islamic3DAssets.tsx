import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

interface AssetProps {
  size?: number;
}

/**
 * 3D sculpted Champagne Gold & Emerald crescent moon with floating geometric star.
 */
export const EmeraldCrescent3D: React.FC<AssetProps> = React.memo(({ size = 48 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="crescentAura" cx="45%" cy="45%" r="55%">
        <Stop offset="0%" stopColor="#D6B56D" stopOpacity="0.34" />
        <Stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
      </RadialGradient>
      <LinearGradient id="goldBody" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#FFF4D2" />
        <Stop offset="38%" stopColor="#D6B56D" />
        <Stop offset="75%" stopColor="#B99548" />
        <Stop offset="100%" stopColor="#8C6D2E" />
      </LinearGradient>
      <LinearGradient id="emeraldCore" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#CBD5E1" />
        <Stop offset="55%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </LinearGradient>
    </Defs>
    <Circle cx="32" cy="32" r="30" fill="url(#crescentAura)" />
    <Circle cx="30" cy="32" r="20" fill="url(#emeraldCore)" opacity="0.22" />
    <Path
      d="M36 11C23.5 11 13.5 21 13.5 33.5C13.5 46 23.5 56 36 56C43.2 56 49.6 52.6 53.7 47.3C49.6 49.3 44.8 49.8 40 48.2C29.8 44.8 24.3 33.8 27.7 23.6C29.4 18.6 32.9 14.5 37.3 11.9C36.9 11.3 36.4 11 36 11Z"
      fill="url(#goldBody)"
    />
    <Path
      d="M34 13.2C23.8 14.5 16 23.2 16 33.5C16 40.3 19.3 46.3 24.5 50"
      stroke="#FFFBEB"
      strokeWidth="1.5"
      strokeLinecap="round"
      fill="none"
      opacity="0.7"
    />
    <Polygon
      points="46,16 48.2,21.5 54,22 49.6,25.8 51,31.5 46,28.4 41,31.5 42.4,25.8 38,22 43.8,21.5"
      fill="url(#goldBody)"
    />
  </Svg>
));

/**
 * 3D faceted Islamic geometric lantern with warm champagne-gold illumination.
 */
export const GeometricLantern3D: React.FC<AssetProps> = React.memo(({ size = 48 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="lanternGlow" cx="50%" cy="54%" r="48%">
        <Stop offset="0%" stopColor="#FFF3C4" stopOpacity="0.95" />
        <Stop offset="50%" stopColor="#D6B56D" stopOpacity="0.45" />
        <Stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
      </RadialGradient>
      <LinearGradient id="lanternMetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#E8D4A5" />
        <Stop offset="50%" stopColor="#C9A44C" />
        <Stop offset="100%" stopColor="#8A6B29" />
      </LinearGradient>
      <LinearGradient id="lanternGlass" x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0%" stopColor="#64748B" stopOpacity="0.88" />
        <Stop offset="100%" stopColor="#334155" stopOpacity="0.96" />
      </LinearGradient>
    </Defs>
    <Circle cx="32" cy="36" r="24" fill="url(#lanternGlow)" />
    <Circle cx="32" cy="8" r="3" stroke="url(#lanternMetal)" strokeWidth="2" fill="none" />
    <Path d="M24 18 L32 11 L40 18 Z" fill="url(#lanternMetal)" />
    <Rect x="22" y="18" width="20" height="3.5" rx="1.75" fill="url(#lanternMetal)" />
    <Path d="M20 21.5 L44 21.5 L41 47 L23 47 Z" fill="url(#lanternGlass)" stroke="url(#lanternMetal)" strokeWidth="1.5" />
    <Path d="M27 23 L32 21.5 L37 23 L36 45 L28 45 Z" fill="#FFF4D2" opacity="0.24" />
    <Circle cx="32" cy="34" r="5.5" fill="#FFF8DC" opacity="0.9" />
    <Path d="M21 47 L43 47 L38 53 L26 53 Z" fill="url(#lanternMetal)" />
    <Path d="M29 53 L35 53 L32 58 Z" fill="url(#lanternMetal)" />
  </Svg>
));

/**
 * Refined 3D pointed Islamic arch silhouette with champagne-gold bevel.
 */
export const IslamicArch3D: React.FC<AssetProps> = React.memo(({ size = 48 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <LinearGradient id="archFill" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#94A3B8" />
        <Stop offset="60%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </LinearGradient>
      <LinearGradient id="archRim" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#F4E3B8" />
        <Stop offset="50%" stopColor="#D6B56D" />
        <Stop offset="100%" stopColor="#9E7B34" />
      </LinearGradient>
    </Defs>
    <Path
      d="M14 54 V30 C14 19 22 12 32 7 C42 12 50 19 50 30 V54 Z"
      fill="url(#archFill)"
      stroke="url(#archRim)"
      strokeWidth="2.2"
    />
    <Path
      d="M21 54 V32 C21 24 26 19 32 15 C38 19 43 24 43 32 V54 Z"
      fill="none"
      stroke="url(#archRim)"
      strokeWidth="1.2"
      opacity="0.7"
    />
    <Circle cx="32" cy="33" r="4.5" fill="url(#archRim)" opacity="0.9" />
  </Svg>
));

/**
 * Floating translucent emerald crystal sphere with specular glass reflection.
 */
export const EmeraldSphere3D: React.FC<AssetProps> = React.memo(({ size = 44 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="sphereGrad" cx="35%" cy="30%" r="65%">
        <Stop offset="0%" stopColor="#F1F5F9" />
        <Stop offset="35%" stopColor="#94A3B8" />
        <Stop offset="75%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </RadialGradient>
    </Defs>
    <Circle cx="32" cy="32" r="24" fill="url(#sphereGrad)" />
    <Circle cx="24" cy="22" r="7" fill="#FFFFFF" opacity="0.45" />
    <Circle cx="32" cy="32" r="23.5" fill="none" stroke="#D6B56D" strokeWidth="1.2" opacity="0.65" />
  </Svg>
));

/**
 * 3D Khatam 8-point geometric star with chamfered champagne-gold facets.
 */
export const GeometricStar3D: React.FC<AssetProps> = React.memo(({ size = 40 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <LinearGradient id="starGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#FFF5D6" />
        <Stop offset="50%" stopColor="#D6B56D" />
        <Stop offset="100%" stopColor="#9C7A33" />
      </LinearGradient>
      <LinearGradient id="starEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </LinearGradient>
    </Defs>
    <G>
      <Polygon points="32,6 39,25 58,32 39,39 32,58 25,39 6,32 25,25" fill="url(#starGold)" />
      <Polygon points="14,14 32,21 50,14 43,32 50,50 32,43 14,50 21,32" fill="url(#starEmerald)" opacity="0.88" />
      <Circle cx="32" cy="32" r="6" fill="url(#starGold)" />
    </G>
  </Svg>
));

/**
 * Abstract 3D open-book object for learning, Quran reflections, and streaks.
 */
export const OpenBook3D: React.FC<AssetProps> = React.memo(({ size = 44 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <LinearGradient id="pageL" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#FFFFFF" />
        <Stop offset="100%" stopColor="#E4F1EA" />
      </LinearGradient>
      <LinearGradient id="pageR" x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor="#F8F4E9" />
        <Stop offset="100%" stopColor="#E8D4A5" />
      </LinearGradient>
    </Defs>
    <Path d="M10 20 C18 16 26 17 32 22 V49 C26 44 18 43 10 47 Z" fill="url(#pageL)" stroke="#064E3B" strokeWidth="1.4" />
    <Path d="M54 20 C46 16 38 17 32 22 V49 C38 44 46 43 54 47 Z" fill="url(#pageR)" stroke="#B99548" strokeWidth="1.4" />
    <Path d="M32 22 V49" stroke="#C9A44C" strokeWidth="2.2" />
  </Svg>
));

/**
 * 3D Champagne Gold glossy sphere with soft rim highlight (inspired by Light Liquid Glass UI).
 */
export const ChampagneGoldSphere3D: React.FC<AssetProps> = React.memo(({ size = 44 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="goldSphereGrad" cx="34%" cy="28%" r="68%">
        <Stop offset="0%" stopColor="#FFFBEB" />
        <Stop offset="32%" stopColor="#E8D4A5" />
        <Stop offset="72%" stopColor="#C9A44C" />
        <Stop offset="100%" stopColor="#8C6D2E" />
      </RadialGradient>
    </Defs>
    <Circle cx="32" cy="32" r="24" fill="url(#goldSphereGrad)" />
    <Circle cx="23" cy="21" r="6.5" fill="#FFFFFF" opacity="0.55" />
    <Circle cx="32" cy="32" r="23.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
  </Svg>
));

/**
 * Floating cluster of 3D Emerald, Champagne Gold, and Pearl spheres for hero glass cards.
 */
export const FloatingOrbCluster3D: React.FC<AssetProps> = React.memo(({ size = 76 }) => (
  <Svg width={size} height={size} viewBox="0 0 80 80">
    <Defs>
      <RadialGradient id="clusterPearl" cx="35%" cy="30%" r="68%">
        <Stop offset="0%" stopColor="#FFFFFF" />
        <Stop offset="55%" stopColor="#EFF7F1" />
        <Stop offset="100%" stopColor="#C9DDD2" />
      </RadialGradient>
      <RadialGradient id="clusterGold" cx="35%" cy="28%" r="68%">
        <Stop offset="0%" stopColor="#FFFBEB" />
        <Stop offset="45%" stopColor="#D6B56D" />
        <Stop offset="100%" stopColor="#9A7832" />
      </RadialGradient>
      <RadialGradient id="clusterEmerald" cx="35%" cy="28%" r="68%">
        <Stop offset="0%" stopColor="#E2E8F0" />
        <Stop offset="50%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </RadialGradient>
    </Defs>
    <Circle cx="48" cy="30" r="21" fill="url(#clusterPearl)" opacity="0.95" />
    <Circle cx="41" cy="21" r="5" fill="#FFFFFF" opacity="0.65" />
    <Circle cx="25" cy="48" r="14" fill="url(#clusterGold)" />
    <Circle cx="20" cy="42" r="3.5" fill="#FFFFFF" opacity="0.6" />
    <Circle cx="56" cy="54" r="9.5" fill="url(#clusterEmerald)" />
    <Circle cx="53" cy="50" r="2.5" fill="#FFFFFF" opacity="0.5" />
  </Svg>
));

/**
 * 3D Emerald & Champagne Gold Coin/Medallion for confirmations & rewards (Trimzi dialog style).
 */
export const EmeraldMedallion3D: React.FC<AssetProps> = React.memo(({ size = 56 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="medallionRim" cx="35%" cy="30%" r="68%">
        <Stop offset="0%" stopColor="#FFFFFF" />
        <Stop offset="55%" stopColor="#E9E9F7" />
        <Stop offset="100%" stopColor="#C8D5D0" />
      </RadialGradient>
      <RadialGradient id="medallionCore" cx="35%" cy="28%" r="68%">
        <Stop offset="0%" stopColor="#CBD5E1" />
        <Stop offset="55%" stopColor="#64748B" />
        <Stop offset="100%" stopColor="#334155" />
      </RadialGradient>
    </Defs>
    <Circle cx="32" cy="32" r="28" fill="url(#medallionRim)" />
    <Circle cx="32" cy="32" r="22" fill="url(#medallionCore)" />
    <Circle cx="24" cy="22" r="6" fill="#FFFFFF" opacity="0.32" />
    <Path
      d="M23 32.5 L29.2 38.5 L41.5 25.5"
      stroke="#FFFFFF"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
));

/**
 * Tiny 3D Soft Peach Pearl Orb (sits gently at corner of avatar medallions like Trimzi).
 */
export const PeachPearlOrb3D: React.FC<AssetProps> = React.memo(({ size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Defs>
      <RadialGradient id="peachPearl" cx="34%" cy="28%" r="68%">
        <Stop offset="0%" stopColor="#FFFFFF" />
        <Stop offset="40%" stopColor="#FADBC6" />
        <Stop offset="100%" stopColor="#EF985B" />
      </RadialGradient>
    </Defs>
    <Circle cx="12" cy="12" r="10" fill="url(#peachPearl)" />
    <Circle cx="9" cy="8.5" r="2.6" fill="#FFFFFF" opacity="0.7" />
  </Svg>
));
