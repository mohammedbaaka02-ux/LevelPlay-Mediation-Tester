import { useEffect, useState } from 'react';
import { CheckSquare, Square, Terminal, RotateCcw } from 'lucide-react';
import { CHECKLIST_GROUPS } from '../data/projectData';

const STORAGE_KEY = 'levelplay_bidding_checklist_v1';

export function ChecklistTab() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // Ignore storage quota errors
    }
  }, [checked]);

  const totalItems = CHECKLIST_GROUPS.reduce((sum, g) => sum + g.items.length, 0);
  const doneItems = Object.values(checked).filter(Boolean).length;

  const toggle = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4">
      <div className="space-y-4">
        <div className="bg-white border border-[#d8dee4] rounded-lg px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#1f2328]">
              LevelPlay Dashboard Bidding Checklist
            </h2>
            <p className="text-xs text-[#57606a] mt-0.5">
              Track setup progress for Unity Ads, AdMob, Meta Audience Network, and Yandex. Saved locally.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs font-semibold text-[#0f766e]">
              {doneItems}/{totalItems}
            </span>
            {doneItems > 0 && (
              <button
                type="button"
                onClick={() => setChecked({})}
                className="inline-flex items-center gap-1 text-xs text-[#57606a] hover:text-[#1f2328]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CHECKLIST_GROUPS.map((group) => (
            <div
              key={group.id}
              className="bg-white border border-[#d8dee4] rounded-lg overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-[#f6f8fa] border-b border-[#d8dee4]">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#1f2328]">
                  {group.title}
                </h3>
              </div>
              <div className="divide-y divide-[#eaeef2]">
                {group.items.map((item) => {
                  const isDone = Boolean(checked[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggle(item.id)}
                      className="w-full text-left px-4 py-3 flex items-start gap-2.5 hover:bg-[#f6f8fa]/70 transition-colors"
                    >
                      {isDone ? (
                        <CheckSquare className="w-4 h-4 text-[#0f766e] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8c959f] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div
                          className={`text-xs font-medium ${
                            isDone ? 'line-through text-[#57606a]' : 'text-[#1f2328]'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#57606a] mt-0.5 leading-relaxed">
                          {item.detail}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="bg-white border border-[#d8dee4] rounded-lg p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1f2328]">
            <Terminal className="w-4 h-4 text-[#0f766e]" />
            Build &amp; Install the APK
          </div>
          <p className="text-xs text-[#57606a] mt-1.5 leading-relaxed">
            This web container has no JDK, Gradle, or Android SDK installed, so compile the APK locally after downloading the ZIP.
          </p>

          <div className="mt-3 space-y-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#57606a] mb-1">
                1. Android Studio (GUI)
              </div>
              <ol className="list-decimal list-inside text-xs text-[#1f2328] space-y-1 leading-relaxed">
                <li>Extract the downloaded ZIP archive.</li>
                <li>Open the folder in Android Studio (JDK 17).</li>
                <li>Confirm Gradle sync succeeds.</li>
                <li>
                  Run <span className="font-mono text-[11px]">Build → Build APK(s)</span> for debug, or <span className="font-mono text-[11px]">Generate Signed App Bundle / APK</span> for release.
                </li>
              </ol>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#57606a] mb-1">
                2. Command Line (Gradle)
              </div>
              <pre className="bg-[#0f172a] text-[#e2e8f0] rounded-md p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
{`# Generate wrapper jar once (if not present)
gradle wrapper --gradle-version 8.11.1

# Build Debug APK (Test Suite enabled)
./gradlew assembleDebug

# Install on connected Android device
adb install -r app/build/outputs/apk/debug/app-debug.apk

# Build Release APK (Test Suite disabled, R8 on)
./gradlew assembleRelease`}
              </pre>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
