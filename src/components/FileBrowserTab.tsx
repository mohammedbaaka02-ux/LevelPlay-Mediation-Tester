import { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, FolderOpen } from 'lucide-react';
import type { ProjectFile } from '../data/projectData';

interface FileBrowserTabProps {
  files: ProjectFile[];
}

export function FileBrowserTab({ files }: FileBrowserTabProps) {
  const defaultPath =
    files.find((f) => f.path.endsWith('MainActivity.kt'))?.path ?? files[0]?.path ?? '';
  const [selectedPath, setSelectedPath] = useState<string>(defaultPath);
  const [copied, setCopied] = useState(false);

  const selectedFile = useMemo(
    () => files.find((f) => f.path === selectedPath) ?? files[0],
    [files, selectedPath]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, ProjectFile[]>();
    for (const file of files) {
      const key = file.folder || 'root';
      const existing = map.get(key) ?? [];
      existing.push(file);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [files]);

  const handleCopy = async () => {
    if (!selectedFile) return;
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const lines = selectedFile ? selectedFile.content.split('\n') : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4 min-h-[600px]">
      <aside className="bg-white border border-[#d8dee4] rounded-lg overflow-hidden flex flex-col">
        <div className="px-3.5 py-2.5 border-b border-[#d8dee4] bg-[#f6f8fa] flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-[#57606a] uppercase">
            Project Tree
          </span>
          <span className="text-[11px] font-mono text-[#57606a]">{files.length} files</span>
        </div>
        <div className="overflow-y-auto p-2 space-y-3 flex-1 max-h-[680px]">
          {grouped.map(([folder, folderFiles]) => (
            <div key={folder}>
              <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono text-[#57606a]">
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#0f766e]" />
                <span className="truncate" title={folder}>
                  {folder === 'root' ? '/' : folder}
                </span>
              </div>
              <div className="mt-0.5 space-y-0.5">
                {folderFiles.map((file) => {
                  const active = file.path === selectedFile?.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center gap-2 pl-5 pr-2.5 py-1.5 text-left text-xs rounded-md transition-colors ${
                        active
                          ? 'bg-[#0f766e]/10 text-[#0f766e] font-semibold'
                          : 'text-[#1f2328] hover:bg-[#f6f8fa]'
                      }`}
                    >
                      <FileCode2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-[#0f766e]' : 'text-[#57606a]'
                        }`}
                      />
                      <span className="truncate font-mono">{file.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="bg-[#0f172a] border border-[#1e293b] rounded-lg overflow-hidden flex flex-col min-w-0">
        {selectedFile ? (
          <>
            <div className="px-4 py-2.5 border-b border-[#1e293b] bg-[#111827] flex items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="font-mono text-xs text-[#e2e8f0] truncate">
                  {selectedFile.path}
                </span>
                <span className="hidden sm:inline text-[11px] font-mono text-[#94a3b8]">
                  {lines.length} lines
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#334155] text-xs text-[#e2e8f0] hover:bg-[#1e293b] transition-colors shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10b981]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy file
                  </>
                )}
              </button>
            </div>
            <div className="overflow-auto flex-1 max-h-[680px]">
              <pre className="py-3 text-[12px] leading-[1.55] font-mono text-[#e2e8f0]">
                <code>
                  {lines.map((line, index) => (
                    <div
                      key={index}
                      className="flex px-4 hover:bg-white/[0.03]"
                    >
                      <span className="w-10 shrink-0 select-none text-right pr-4 text-[#475569]">
                        {index + 1}
                      </span>
                      <span className="whitespace-pre">{line || ' '}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </>
        ) : (
          <div className="p-6 text-sm text-[#94a3b8]">No project files loaded.</div>
        )}
      </section>
    </div>
  );
}
