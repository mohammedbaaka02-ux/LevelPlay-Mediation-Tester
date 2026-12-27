import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Download,
  FileJson,
  Layers,
  Smartphone,
} from 'lucide-react';
import {
  ADMOB_APP_ID_REGEX,
  DEFAULT_ADMOB_APP_ID,
  DEFAULT_DRIVE_FILE_ID,
  getPatchedProjectFiles,
} from './data/projectData';
import { FileBrowserTab } from './components/FileBrowserTab';
import { SdkMatrixTab } from './components/SdkMatrixTab';
import { ChecklistTab } from './components/ChecklistTab';
import { ConfigTesterTab } from './components/ConfigTesterTab';

type TabId = 'files' | 'sdks' | 'checklist' | 'config';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('files');
  const [admobAppId, setAdmobAppId] = useState(DEFAULT_ADMOB_APP_ID);
  const [driveFileId, setDriveFileId] = useState(DEFAULT_DRIVE_FILE_ID);
  const [downloading, setDownloading] = useState(false);

  const admobTrimmed = admobAppId.trim();
  const admobInvalid = admobTrimmed.length > 0 && !ADMOB_APP_ID_REGEX.test(admobTrimmed);
  const driveTrimmed = driveFileId.trim();

  const files = useMemo(
    () => getPatchedProjectFiles(admobInvalid ? '' : admobTrimmed, driveTrimmed),
    [admobInvalid, admobTrimmed, driveTrimmed]
  );

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('LevelPlayMediationTester');
      if (root) {
        for (const file of files) {
          root.file(file.path, file.content);
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'LevelPlayMediationTester.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const tabs: { id: TabId; label: string; icon: typeof Code2 }[] = [
    { id: 'files', label: 'Project Files', icon: Code2 },
    { id: 'sdks', label: 'SDK Matrix', icon: Layers },
    { id: 'checklist', label: 'Setup & Bidding', icon: ClipboardCheck },
    { id: 'config', label: 'Config Tester', icon: FileJson },
  ];

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-[#1f2328] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#d8dee4]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0f766e] text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-[#1f2328]">
                LevelPlay Mediation Tester
              </h1>
              <p className="text-xs text-[#57606a]">
                Native Android · Kotlin · Gradle Kotlin DSL · Single Activity · XML
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-block text-xs text-[#57606a]">
              Build locally in Android Studio (no Android SDK in web container)
            </span>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Packaging...' : 'Download Project (.zip)'}
            </button>
          </div>
        </div>

        {/* Live ID Patcher Strip */}
        <div className="border-t border-[#eaeef2] bg-[#fcfdfe]">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-2.5 grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#57606a] uppercase tracking-wide">
                  AdMob App ID → AndroidManifest.xml
                </span>
                {admobTrimmed.length === 0 ? (
                  <span className="text-[#b45309] font-medium">Placeholder active</span>
                ) : admobInvalid ? (
                  <span className="inline-flex items-center gap-1 text-[#b91c1c] font-medium">
                    <AlertCircle className="w-3 h-3" />
                    Expected ca-app-pub-16digits~10digits
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#0f766e] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Patched into ZIP
                  </span>
                )}
              </div>
              <input
                type="text"
                value={admobAppId}
                onChange={(e) => setAdmobAppId(e.target.value)}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY"
                className={`px-2.5 py-1.5 text-xs font-mono bg-white border rounded-md outline-none transition-colors ${
                  admobInvalid
                    ? 'border-[#dc2626] focus:border-[#dc2626]'
                    : 'border-[#d8dee4] focus:border-[#0f766e]'
                }`}
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#57606a] uppercase tracking-wide">
                  Google Drive FILE_ID → MainActivity.kt
                </span>
                {driveTrimmed.length === 0 ? (
                  <span className="text-[#b45309] font-medium">Placeholder active</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#0f766e] font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Patched into ZIP
                  </span>
                )}
              </div>
              <input
                type="text"
                value={driveFileId}
                onChange={(e) => setDriveFileId(e.target.value)}
                placeholder="Paste Drive file ID from share link"
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-[#d8dee4] rounded-md outline-none focus:border-[#0f766e] transition-colors"
              />
            </label>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-[1380px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-[#eaeef2]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0f766e] text-[#0f766e]'
                    : 'border-transparent text-[#57606a] hover:text-[#1f2328]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'files' && <FileBrowserTab files={files} />}
        {activeTab === 'sdks' && <SdkMatrixTab />}
        {activeTab === 'checklist' && <ChecklistTab />}
        {activeTab === 'config' && <ConfigTesterTab />}
      </main>
    </div>
  );
}
