import { SDK_MATRIX } from '../data/projectData';
import { ShieldCheck, Package, GitBranch } from 'lucide-react';

export function SdkMatrixTab() {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#d8dee4] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#d8dee4] bg-[#f6f8fa] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#1f2328]">
              Verified LevelPlay 9.x Dependency Matrix
            </h2>
            <p className="text-xs text-[#57606a] mt-0.5">
              Checked against official Unity LevelPlay Android documentation and Maven Central.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#0f766e] bg-[#0f766e]/10 px-2 py-1 rounded">
            minSdk 24 · compileSdk 36 · targetSdk 35 · Java 17
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#d8dee4] text-[11px] uppercase tracking-wide text-[#57606a] bg-[#fcfdfe]">
                <th className="py-2.5 px-4 font-semibold">Component</th>
                <th className="py-2.5 px-4 font-semibold">Maven Coordinate</th>
                <th className="py-2.5 px-4 font-semibold">Version</th>
                <th className="py-2.5 px-4 font-semibold">Network SDK Bundled?</th>
                <th className="py-2.5 px-4 font-semibold">ProGuard / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaeef2] text-xs">
              {SDK_MATRIX.map((row) => (
                <tr key={row.coordinate} className="hover:bg-[#f6f8fa]/70 align-top">
                  <td className="py-3 px-4 font-semibold text-[#1f2328] whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#0f766e] whitespace-nowrap">
                    {row.coordinate}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-[#1f2328] whitespace-nowrap">
                    {row.version}
                  </td>
                  <td className="py-3 px-4 text-[#1f2328] whitespace-nowrap">
                    {row.sdkBundled}
                  </td>
                  <td className="py-3 px-4 text-[#57606a] max-w-[360px]">
                    <div className="text-[#1f2328] font-medium">{row.proguard}</div>
                    <div className="mt-0.5">{row.note}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#d8dee4] rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1f2328]">
            <GitBranch className="w-4 h-4 text-[#0f766e]" />
            Repositories
          </div>
          <p className="text-xs text-[#57606a] mt-2 leading-relaxed">
            All <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">com.unity3d.ads-mediation:*</code> artifacts live on Maven Central. Declared in <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">settings.gradle.kts</code> with <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">google()</code> and <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">mavenCentral()</code>.
          </p>
        </div>

        <div className="bg-white border border-[#d8dee4] rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1f2328]">
            <Package className="w-4 h-4 text-[#0f766e]" />
            No Duplicate SDK Lines
          </div>
          <p className="text-xs text-[#57606a] mt-2 leading-relaxed">
            All four selected adapters (<code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">unityads 5.16.0</code>, <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">admob 5.21.0</code>, <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">facebook 5.8.0</code>, <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">yandex 5.18.0</code>) pull their network SDKs transitively.
          </p>
        </div>

        <div className="bg-white border border-[#d8dee4] rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1f2328]">
            <ShieldCheck className="w-4 h-4 text-[#0f766e]" />
            Permissions &amp; R8 / ProGuard
          </div>
          <p className="text-xs text-[#57606a] mt-2 leading-relaxed">
            Manifest includes <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">INTERNET</code>, <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">ACCESS_NETWORK_STATE</code>, and <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">AD_ID</code>. LevelPlay 9.8.0 bundles consumer R8/ProGuard keep rules automatically, avoiding legacy <code className="text-[#1f2328] bg-[#f6f8fa] px-1 rounded">com.ironsource.**</code> bloat.
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#d8dee4] rounded-lg p-4">
        <h3 className="text-sm font-semibold text-[#1f2328]">
          Modern LevelPlay 9.x APIs Used (Zero Legacy IronSource Calls)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 mt-2.5 text-xs text-[#57606a]">
          <div>
            <code className="font-mono text-[#0f766e]">LevelPlay.init(context, request, listener)</code>
            <span className="ml-1.5">with LevelPlayInitRequest.Builder(appKey)</span>
          </div>
          <div>
            <code className="font-mono text-[#0f766e]">LevelPlayBannerAdView</code>
            <span className="ml-1.5">with Config.Builder + TOP/BOTTOM slot switching</span>
          </div>
          <div>
            <code className="font-mono text-[#0f766e]">LevelPlayInterstitialAd</code>
            <span className="ml-1.5">reusable ad unit instance with isAdReady()</span>
          </div>
          <div>
            <code className="font-mono text-[#0f766e]">LevelPlayRewardedAd</code>
            <span className="ml-1.5">reusable ad unit instance with onAdRewarded</span>
          </div>
          <div>
            <code className="font-mono text-[#0f766e]">ad.setImpressionDataListener(...)</code>
            <span className="ml-1.5">per-instance ILR (replaces deprecated global listener)</span>
          </div>
          <div>
            <code className="font-mono text-[#0f766e]">LevelPlay.launchTestSuite(appContext)</code>
            <span className="ml-1.5">gated strictly behind BuildConfig.DEBUG</span>
          </div>
        </div>
      </div>
    </div>
  );
}
