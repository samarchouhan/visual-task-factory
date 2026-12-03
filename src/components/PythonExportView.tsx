import { useState } from 'react';
import JSZip from 'jszip';
import { PYTHON_BUNDLE_FILES } from '../data/pythonBundle.ts';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Loader2,
  Terminal,
} from 'lucide-react';

export function PythonExportView() {
  const [activeFilename, setActiveFilename] = useState(PYTHON_BUNDLE_FILES[0].filename);
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [isZippingPython, setIsZippingPython] = useState(false);
  const [isZippingApp, setIsZippingApp] = useState(false);
  const [appExportError, setAppExportError] = useState<string | null>(null);

  const activeFile =
    PYTHON_BUNDLE_FILES.find((f) => f.filename === activeFilename) ?? PYTHON_BUNDLE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(activeFile.filename);
      setTimeout(() => setCopiedFile(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPythonZip = async () => {
    setIsZippingPython(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder('visual_task_factory_python');
      if (folder) {
        for (const file of PYTHON_BUNDLE_FILES) {
          folder.file(file.filename, file.content);
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'visual_task_factory_python.zip';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsZippingPython(false);
    }
  };

  const handleDownloadFullAppZip = async () => {
    setIsZippingApp(true);
    setAppExportError(null);
    try {
      const res = await fetch('/api/export/app-zip');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to package full application archive.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'visual-task-factory-fullstack.zip';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setAppExportError(
        err instanceof Error ? err.message : 'Unable to download application archive.',
      );
    } finally {
      setIsZippingApp(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-5">
      {/* Full-Stack Local App Export Card (Frontend + Backend) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              Download Full App Source (Frontend + Backend)
            </h2>
            <p className="text-sm text-slate-600">
              Exports the complete React UI, Express server (<span className="font-mono">/api/pipeline/*</span>),
              D3 heatmap, PPTX generator, <span className="font-mono">.env.example</span>, and a
              local setup <span className="font-mono">README.md</span> so you can run everything on
              your machine with your own API keys.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadFullAppZip}
            disabled={isZippingApp}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            {isZippingApp ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isZippingApp ? 'Packaging Full App...' : 'Download Full App (.zip)'}</span>
          </button>
        </div>

        {appExportError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{appExportError}</span>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>1. Unzip &amp; Install</span>
            </p>
            <p className="font-mono text-[11px] text-slate-600">npm install</p>
          </div>
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900">2. Create .env File</p>
            <p className="font-mono text-[11px] text-slate-600">cp .env.example .env</p>
          </div>
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900">3. Add Your API Key(s)</p>
            <p className="font-mono text-[11px] text-slate-600">
              GEMINI_API_KEY / OPENAI_API_KEY
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900">4. Start Local Server</p>
            <p className="font-mono text-[11px] text-slate-600">
              npm run dev → localhost:3000
            </p>
          </div>
        </div>
      </div>

      {/* Python SDK Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Exportable Python Pipeline SDK
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Standalone Python 3.10+ implementation mirroring Pipeline A, Pipeline B (same vision
            model), and the separate Comparative Judge via <span className="font-mono">google-genai</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPythonZip}
          disabled={isZippingPython}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <FolderArchive className="w-4 h-4" aria-hidden="true" />
          <span>{isZippingPython ? 'Packaging Zip...' : 'Download Python Bundle (.zip)'}</span>
        </button>
      </div>

      {/* File Switcher + Code Viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <aside className="bg-white border border-slate-200 rounded-xl p-3 space-y-1">
          {PYTHON_BUNDLE_FILES.map((file) => {
            const selected = file.filename === activeFile.filename;
            return (
              <button
                key={file.filename}
                type="button"
                onClick={() => setActiveFilename(file.filename)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <FileCode2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs truncate">{file.filename}</span>
              </button>
            );
          })}
        </aside>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold font-mono text-slate-900">{activeFile.filename}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{activeFile.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {copiedFile === activeFile.filename ? (
                  <Check className="w-3.5 h-3.5 text-green-600" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedFile === activeFile.filename ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download File</span>
              </button>
            </div>
          </div>

          <pre className="p-5 bg-slate-900 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[620px]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
