export interface ProjectFile {
  path: string;
  name: string;
  folder: string;
  content: string;
  language: string;
}

const rawModules = import.meta.glob('../../android-project/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function detectLanguage(path: string): string {
  if (path.endsWith('.kt')) return 'kotlin';
  if (path.endsWith('.kts')) return 'gradle';
  if (path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.toml')) return 'toml';
  if (path.endsWith('.properties') || path.endsWith('.pro')) return 'properties';
  if (path.endsWith('.md')) return 'markdown';
  return 'text';
}

export const BASE_PROJECT_FILES: ProjectFile[] = Object.entries(rawModules)
  .map(([rawKey, content]) => {
    const path = rawKey.replace(/^\.\.\/\.\.\/android-project\//, '');
    const parts = path.split('/');
    const name = parts[parts.length - 1];
    const folder = parts.slice(0, -1).join('/');
    return {
      path,
      name,
      folder,
      content,
      language: detectLanguage(path),
    };
  })
  .sort((a, b) => a.path.localeCompare(b.path));

export const DEFAULT_ADMOB_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const DEFAULT_DRIVE_FILE_ID = '1e5iMwzFzUzFzur-4_yu7MJ6Ba-_V7834';

export function getPatchedProjectFiles(admobAppId: string, driveFileId: string): ProjectFile[] {
  const cleanAdmob = admobAppId.trim();
  const cleanDrive = driveFileId.trim();

  return BASE_PROJECT_FILES.map((file) => {
    let content = file.content;
    if (file.path === 'app/src/main/AndroidManifest.xml' && cleanAdmob.length > 0) {
      content = content.replace(DEFAULT_ADMOB_APP_ID, cleanAdmob);
    }
    if (
      file.path === 'app/src/main/java/com/example/mediationtester/MainActivity.kt' &&
      cleanDrive.length > 0
    ) {
      content = content.replace(DEFAULT_DRIVE_FILE_ID, cleanDrive);
    }
    return { ...file, content };
  });
}

export const ADMOB_APP_ID_REGEX = /^ca-app-pub-\d{16}~\d{10}$/;

export interface SdkEntry {
  name: string;
  coordinate: string;
  version: string;
  repo: string;
  sdkBundled: string;
  proguard: string;
  note: string;
}

export const SDK_MATRIX: SdkEntry[] = [
  {
    name: 'Unity LevelPlay Core SDK',
    coordinate: 'com.unity3d.ads-mediation:mediation-sdk',
    version: '9.8.0',
    repo: 'mavenCentral()',
    sdkBundled: 'Core Mediation + Ad Quality',
    proguard: 'Bundled automatically since 9.8.0',
    note: 'Uses LevelPlay 9.x ad unit APIs and per-instance setImpressionDataListener.',
  },
  {
    name: 'Unity Ads Adapter',
    coordinate: 'com.unity3d.ads-mediation:unityads-adapter',
    version: '5.16.0',
    repo: 'mavenCentral()',
    sdkBundled: 'Yes (since 5.15.0)',
    proguard: 'Bundled in SDK/adapter',
    note: 'Do not add com.unity3d.ads:unity-ads separately.',
  },
  {
    name: 'Google AdMob Adapter',
    coordinate: 'com.unity3d.ads-mediation:admob-adapter',
    version: '5.21.0',
    repo: 'google() + mavenCentral()',
    sdkBundled: 'Yes (since 5.18.0)',
    proguard: 'Bundled in SDK/adapter',
    note: 'Do not add play-services-ads separately. Requires AdMob APPLICATION_ID in AndroidManifest.xml.',
  },
  {
    name: 'Meta Audience Network Adapter',
    coordinate: 'com.unity3d.ads-mediation:facebook-adapter',
    version: '5.8.0',
    repo: 'mavenCentral()',
    sdkBundled: 'Yes (since 5.6.0)',
    proguard: 'Bundled in SDK/adapter',
    note: 'Do not add audience-network-sdk separately.',
  },
  {
    name: 'Yandex Ads Adapter',
    coordinate: 'com.unity3d.ads-mediation:yandex-adapter',
    version: '5.18.0',
    repo: 'mavenCentral()',
    sdkBundled: 'Yes (since 5.17.0)',
    proguard: 'Bundled (R8 fixes in 5.18.0)',
    note: 'Requires mediation-sdk >= 9.6.1. Do not add com.yandex.android:mobileads separately.',
  },
  {
    name: 'Google Play Services Ads Identifier',
    coordinate: 'com.google.android.gms:play-services-ads-identifier',
    version: '18.0.1',
    repo: 'google()',
    sdkBundled: 'Standalone',
    proguard: 'Bundled automatically',
    note: 'Ensures reliable GAID retrieval alongside the AD_ID manifest permission.',
  },
];

export interface ChecklistGroup {
  id: string;
  title: string;
  items: { id: string; label: string; detail: string }[];
}

export const CHECKLIST_GROUPS: ChecklistGroup[] = [
  {
    id: 'levelplay',
    title: 'Unity LevelPlay Core Setup',
    items: [
      {
        id: 'lp-app',
        label: 'Create Android app in LevelPlay dashboard',
        detail: 'Match package name com.example.mediationtester (or update applicationId in app/build.gradle.kts).',
      },
      {
        id: 'lp-units',
        label: 'Create Banner, Interstitial, and Rewarded ad units',
        detail: 'Copy the App Key into IRONSOURCE_ID and the three ad unit IDs into your Drive JSON.',
      },
      {
        id: 'lp-drive',
        label: 'Upload config JSON to Google Drive',
        detail: 'Share as "Anyone with the link (Viewer)" and set DRIVE_FILE_ID in MainActivity.kt.',
      },
    ],
  },
  {
    id: 'unity-ads',
    title: 'Unity Ads Bidding',
    items: [
      {
        id: 'ua-creds',
        label: 'Connect Unity Ads in LevelPlay SDK Networks',
        detail: 'Provide Unity Organization ID, Game ID (Android), and Monetization API key.',
      },
      {
        id: 'ua-bid',
        label: 'Enable bidding instances for all 3 formats',
        detail: 'Map Banner, Interstitial, and Rewarded placements to Unity Ads bidding placements.',
      },
    ],
  },
  {
    id: 'admob',
    title: 'Google AdMob Bidding',
    items: [
      {
        id: 'am-manifest',
        label: 'Add your real AdMob App ID to AndroidManifest.xml',
        detail: 'Replace YOUR_ADMOB_APP_ID_HERE with ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY.',
      },
      {
        id: 'am-units',
        label: 'Create matching AdMob bidding ad units',
        detail: 'Create Banner, Interstitial, and Rewarded units in AdMob and enable partner bidding where eligible.',
      },
      {
        id: 'am-connect',
        label: 'Link AdMob credentials in LevelPlay',
        detail: 'Enter AdMob App ID, Ad Unit IDs, and Reporting API credentials for revenue reporting.',
      },
    ],
  },
  {
    id: 'meta',
    title: 'Meta Audience Network Bidding',
    items: [
      {
        id: 'fb-app',
        label: 'Register app and placements in Meta Monetization Manager',
        detail: 'Set up bidding placements for Banner, Interstitial, and Rewarded.',
      },
      {
        id: 'fb-token',
        label: 'Add System User Access Token & Placement IDs in LevelPlay',
        detail: 'Verify the placement statuses turn active inside LevelPlay Mediation Management.',
      },
      {
        id: 'fb-device',
        label: 'Configure test device for Meta fill',
        detail: 'Install the Facebook app on your test phone or register its hashed GAID in Meta Testing.',
      },
    ],
  },
  {
    id: 'yandex',
    title: 'Yandex Ads Bidding',
    items: [
      {
        id: 'yx-units',
        label: 'Create app and ad units in Yandex Advertising Network',
        detail: 'Create Banner, Interstitial, and Rewarded ad units in the Yandex Partner Interface.',
      },
      {
        id: 'yx-connect',
        label: 'Connect Yandex credentials & enable bidding in LevelPlay',
        detail: 'Paste your Yandex App/Block IDs and enable bidding instances for each ad unit.',
      },
    ],
  },
  {
    id: 'verify',
    title: 'Debug Test Suite Verification',
    items: [
      {
        id: 'ts-clean',
        label: 'Open Test Suite on a clean debug launch',
        detail: 'Launch the debug APK, wait for SDK: initialized, and tap Open Test Suite before loading any ads.',
      },
      {
        id: 'ts-adapters',
        label: 'Confirm all 4 adapters show green / loaded',
        detail: 'Verify Unity Ads, AdMob, Meta, and Yandex appear with expected versions and bidding load test passes.',
      },
    ],
  },
];

export const SAMPLE_CONFIG_JSON = `{
  "PROVIDER_ADS": "IRONSOURCE",
  "ADS_VIDEO": "YES",
  "IRONSOURCE_ID": "1a2b3c4d5",
  "BANNER_IRONSOURCE": "banner_unit_01",
  "INTERSTITIAL_IRONSOURCE": "inter_unit_01",
  "REWARDED_IRONSOURCE": "reward_unit_01",
  "BANNER_ENABLED": "YES",
  "INTERSTITIAL_ENABLED": "YES",
  "BANNER_POSITION": "BOTTOM",
  "BANNER_PLACEMENT": "",
  "INTERSTITIAL_PLACEMENT": "",
  "REWARDED_PLACEMENT": ""
}`;

export interface ParsedRemoteConfig {
  providerAds: string;
  appKey: string;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  rewardedAdUnitId: string;
  bannerEnabled: boolean;
  interstitialEnabled: boolean;
  rewardedEnabled: boolean;
  bannerPosition: 'TOP' | 'BOTTOM';
  bannerPlacement: string;
  interstitialPlacement: string;
  rewardedPlacement: string;
}

export interface ConfigValidationOutput {
  valid: boolean;
  config?: ParsedRemoteConfig;
  error?: string;
  warnings: string[];
  restartRequired: boolean;
}

function parseYesNo(val: unknown): boolean {
  const s = String(val ?? '').trim().toUpperCase();
  return s === 'YES' || s === 'TRUE' || s === '1';
}

function isPlaceholderUnit(id: string): boolean {
  return id.length === 0 || id.toLowerCase() === 'ad_unit_id';
}

export function validateRemoteConfig(
  rawText: string,
  baselineIds: ParsedRemoteConfig | null
): ConfigValidationOutput {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { valid: false, error: 'Empty response body', warnings: [], restartRequired: false };
  }
  if (trimmed.startsWith('<')) {
    return {
      valid: false,
      error: "HTML response detected instead of JSON (check Drive sharing = 'Anyone with the link')",
      warnings: [],
      restartRequired: false,
    };
  }

  let json: Record<string, unknown>;
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, error: 'JSON root must be an object', warnings: [], restartRequired: false };
    }
    json = parsed as Record<string, unknown>;
  } catch (err) {
    return {
      valid: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}`,
      warnings: [],
      restartRequired: false,
    };
  }

  const warnings: string[] = [];
  const providerAds = String(json.PROVIDER_ADS ?? '').trim();
  if (!providerAds) warnings.push('PROVIDER_ADS is empty (expected IRONSOURCE)');
  else if (providerAds.toUpperCase() !== 'IRONSOURCE') {
    warnings.push(`PROVIDER_ADS='${providerAds}' (expected IRONSOURCE)`);
  }

  const appKey = String(json.IRONSOURCE_ID ?? '').trim();
  if (!appKey || appKey.toLowerCase() === 'app_key') {
    return {
      valid: false,
      error: 'IRONSOURCE_ID (LevelPlay app key) is empty or still placeholder',
      warnings,
      restartRequired: false,
    };
  }

  const bannerEnabled = parseYesNo(json.BANNER_ENABLED ?? 'NO');
  const interstitialEnabled = parseYesNo(json.INTERSTITIAL_ENABLED ?? 'NO');
  const rewardedEnabled = parseYesNo(json.ADS_VIDEO ?? 'NO');

  const bannerAdUnitId = String(json.BANNER_IRONSOURCE ?? '').trim();
  const interstitialAdUnitId = String(json.INTERSTITIAL_IRONSOURCE ?? '').trim();
  const rewardedAdUnitId = String(json.REWARDED_IRONSOURCE ?? '').trim();

  if (bannerEnabled && isPlaceholderUnit(bannerAdUnitId)) {
    warnings.push('BANNER_ENABLED=YES but BANNER_IRONSOURCE is empty/placeholder');
  }
  if (interstitialEnabled && isPlaceholderUnit(interstitialAdUnitId)) {
    warnings.push('INTERSTITIAL_ENABLED=YES but INTERSTITIAL_IRONSOURCE is empty/placeholder');
  }
  if (rewardedEnabled && isPlaceholderUnit(rewardedAdUnitId)) {
    warnings.push('ADS_VIDEO=YES but REWARDED_IRONSOURCE is empty/placeholder');
  }

  const posRaw = String(json.BANNER_POSITION ?? 'BOTTOM').trim().toUpperCase();
  let bannerPosition: 'TOP' | 'BOTTOM' = 'BOTTOM';
  if (posRaw === 'TOP') bannerPosition = 'TOP';
  else if (posRaw && posRaw !== 'BOTTOM') {
    warnings.push(`Unknown BANNER_POSITION='${posRaw}', defaulting to BOTTOM`);
  }

  const config: ParsedRemoteConfig = {
    providerAds,
    appKey,
    bannerAdUnitId,
    interstitialAdUnitId,
    rewardedAdUnitId,
    bannerEnabled,
    interstitialEnabled,
    rewardedEnabled,
    bannerPosition,
    bannerPlacement: String(json.BANNER_PLACEMENT ?? '').trim(),
    interstitialPlacement: String(json.INTERSTITIAL_PLACEMENT ?? '').trim(),
    rewardedPlacement: String(json.REWARDED_PLACEMENT ?? '').trim(),
  };

  const restartRequired =
    baselineIds !== null &&
    (config.appKey !== baselineIds.appKey ||
      config.bannerAdUnitId !== baselineIds.bannerAdUnitId ||
      config.interstitialAdUnitId !== baselineIds.interstitialAdUnitId ||
      config.rewardedAdUnitId !== baselineIds.rewardedAdUnitId);

  return { valid: true, config, warnings, restartRequired };
}
