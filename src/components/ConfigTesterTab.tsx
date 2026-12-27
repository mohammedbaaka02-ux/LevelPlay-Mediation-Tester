import { useState } from 'react';
import {
  SAMPLE_CONFIG_JSON,
  validateRemoteConfig,
  type ParsedRemoteConfig,
} from '../data/projectData';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';

export function ConfigTesterTab() {
  const [rawJson, setRawJson] = useState(SAMPLE_CONFIG_JSON);
  const [baseline, setBaseline] = useState<ParsedRemoteConfig | null>(() => {
    const initial = validateRemoteConfig(SAMPLE_CONFIG_JSON, null);
    return initial.config ?? null;
  });
  const [active, setActive] = useState<ParsedRemoteConfig | null>(baseline);
  const [statusMessage, setStatusMessage] = useState(
    'Initialized from sample valid config'
  );
  const [restartNotice, setRestartNotice] = useState(false);

  const liveResult = validateRemoteConfig(rawJson, baseline);

  const handleSimulateReload = () => {
    const result = validateRemoteConfig(rawJson, baseline);
    if (!result.valid || !result.config) {
      setStatusMessage(`Reload rejected (${result.error}) — keeping previous valid config`);
      return;
    }
    setActive(result.config);
    setRestartNotice(result.restartRequired);
    if (!baseline) {
      setBaseline(result.config);
      setStatusMessage('Loaded valid config — SDK would initialize now');
    } else if (result.restartRequired) {
      setStatusMessage('Reload applied flags/position/placements — restart app to apply ID changes');
    } else {
      setStatusMessage('Reload applied flags, position, and placements immediately');
    }
  };

  const applyPreset = (preset: 'valid' | 'top-no-video' | 'html' | 'invalid-json' | 'changed-id') => {
    if (preset === 'valid') {
      setRawJson(SAMPLE_CONFIG_JSON);
    } else if (preset === 'top-no-video') {
      setRawJson(
        SAMPLE_CONFIG_JSON.replace('"ADS_VIDEO": "YES"', '"ADS_VIDEO": "NO"').replace(
          '"BANNER_POSITION": "BOTTOM"',
          '"BANNER_POSITION": "TOP"'
        )
      );
    } else if (preset === 'html') {
      setRawJson(
        '<!DOCTYPE html><html><head><title>Google Drive - Virus scan warning</title></head><body>Sign in or confirm download.</body></html>'
      );
    } else if (preset === 'invalid-json') {
      setRawJson('{ "PROVIDER_ADS": "IRONSOURCE", "IRONSOURCE_ID": ');
    } else if (preset === 'changed-id') {
      setRawJson(SAMPLE_CONFIG_JSON.replace('"1a2b3c4d5"', '"9z8y7x6w5"'));
    }
  };

  const yesNo = (v: boolean) => (v ? 'YES' : 'NO');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
      <div className="bg-white border border-[#d8dee4] rounded-lg overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-[#d8dee4] bg-[#f6f8fa] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#1f2328]">
              Remote Config Validator
            </h2>
            <p className="text-xs text-[#57606a] mt-0.5">
              Mirrors the exact parsing rules inside <code className="font-mono">MainActivity.kt</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSimulateReload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f766e] text-white text-xs font-medium hover:bg-[#115e59] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Simulate Reload Config
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#eaeef2] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#57606a] font-medium">Test cases:</span>
          <button
            type="button"
            onClick={() => applyPreset('valid')}
            className="px-2 py-1 rounded border border-[#d8dee4] hover:bg-[#f6f8fa]"
          >
            Valid default
          </button>
          <button
            type="button"
            onClick={() => applyPreset('top-no-video')}
            className="px-2 py-1 rounded border border-[#d8dee4] hover:bg-[#f6f8fa]"
          >
            TOP + ADS_VIDEO=NO
          </button>
          <button
            type="button"
            onClick={() => applyPreset('changed-id')}
            className="px-2 py-1 rounded border border-[#d8dee4] hover:bg-[#f6f8fa]"
          >
            Changed App Key
          </button>
          <button
            type="button"
            onClick={() => applyPreset('html')}
            className="px-2 py-1 rounded border border-[#d8dee4] hover:bg-[#f6f8fa]"
          >
            Drive HTML response
          </button>
          <button
            type="button"
            onClick={() => applyPreset('invalid-json')}
            className="px-2 py-1 rounded border border-[#d8dee4] hover:bg-[#f6f8fa]"
          >
            Invalid JSON
          </button>
        </div>

        <textarea
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          spellCheck={false}
          className="w-full flex-1 min-h-[280px] p-4 bg-[#0f172a] text-[#e2e8f0] font-mono text-xs leading-relaxed outline-none resize-y"
        />

        <div className="p-4 border-t border-[#d8dee4] space-y-2 text-xs">
          {liveResult.valid ? (
            <div className="flex items-start gap-2 text-[#0f766e]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Valid JSON config.</span>{' '}
                {liveResult.restartRequired && (
                  <span className="text-[#b45309] font-semibold">
                    App key or ad unit ID differs from initialized session → "restart app to apply".
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-[#b91c1c]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Rejected safely (no crash):</span>{' '}
                {liveResult.error}
              </div>
            </div>
          )}

          {liveResult.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-2 text-[#b45309]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Warning: {w}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Clean Portrait Android Layout Preview */}
      <div className="bg-white border border-[#d8dee4] rounded-lg p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#57606a]">
            Screen Layout Preview
          </span>
          <span className="font-mono text-[11px] text-[#57606a]">Portrait XML</span>
        </div>

        <div className="border-2 border-[#1f2328] rounded-[20px] overflow-hidden bg-[#f6f8fa] flex flex-col min-h-[500px]">
          {active?.bannerPosition === 'TOP' && active.bannerEnabled && (
            <div className="bg-[#dbeafe] border-b border-[#93c5fd] py-2 text-center font-mono text-[10px] text-[#1e3a8a]">
              BANNER SLOT (TOP · 320×50)
            </div>
          )}

          <div className="p-3 flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1f2328]">LevelPlay Mediation Tester</span>
              <span className="text-[9px] font-bold bg-[#d8dee4] px-1.5 py-0.5 rounded text-[#1f2328]">
                DEBUG
              </span>
            </div>

            <div className="bg-white border border-[#d8dee4] rounded-md p-2 font-mono text-[10px] leading-snug text-[#1f2328]">
              <div>
                Config: {active ? `B:${yesNo(active.bannerEnabled)}(${active.bannerPosition}) I:${yesNo(active.interstitialEnabled)} R:${yesNo(active.rewardedEnabled)}` : 'none'}
              </div>
              <div>SDK: {active ? 'initialized' : 'not initialized'}</div>
              {restartNotice && (
                <div className="text-[#b45309] font-semibold">
                  Notice: restart app to apply
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-medium">
              <div className={`rounded py-2 text-center ${active?.bannerEnabled ? 'bg-[#0f766e] text-white' : 'bg-[#d8dee4] text-[#8c959f]'}`}>
                Load / Show Banner
              </div>
              <div className="rounded py-2 text-center border border-[#d8dee4] text-[#8c959f] bg-white">
                Hide Banner
              </div>
              <div className={`rounded py-2 text-center ${active?.interstitialEnabled ? 'bg-[#0f766e] text-white' : 'bg-[#d8dee4] text-[#8c959f]'}`}>
                Load Interstitial
              </div>
              <div className="rounded py-2 text-center border border-[#d8dee4] text-[#8c959f] bg-white">
                Show Interstitial
              </div>
              <div className={`rounded py-2 text-center ${active?.rewardedEnabled ? 'bg-[#0f766e] text-white' : 'bg-[#d8dee4] text-[#8c959f]'}`}>
                Load Rewarded
              </div>
              <div className="rounded py-2 text-center border border-[#d8dee4] text-[#8c959f] bg-white">
                Show Rewarded
              </div>
              <div className="rounded py-2 text-center border border-[#d8dee4] text-[#1f2328] bg-white">
                Reload Config
              </div>
              <div className="rounded py-2 text-center border border-[#d8dee4] text-[#1f2328] bg-white">
                Open Test Suite
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#57606a] mt-1 font-semibold">
              <span>Callback &amp; Revenue Log</span>
              <span>Copy · Clear</span>
            </div>
            <div className="flex-1 bg-[#0f172a] rounded-md p-2 font-mono text-[9px] text-[#cbd5e1] leading-relaxed">
              <div>[11:20:01.102] [APP] Started (debug=true)</div>
              <div>[11:20:01.418] [CONFIG] {statusMessage}</div>
              <div>[11:20:01.425] [SDK] Test Suite metadata enabled</div>
              <div>[11:20:02.088] [SDK] onInitSuccess</div>
            </div>
          </div>

          {(!active || active.bannerPosition === 'BOTTOM') && active?.bannerEnabled && (
            <div className="bg-[#dbeafe] border-t border-[#93c5fd] py-2 text-center font-mono text-[10px] text-[#1e3a8a]">
              BANNER SLOT (BOTTOM · 320×50)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
