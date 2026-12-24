import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldX,
  Search,
  Award,
  Calendar,
  BookOpen,
  User,
  Hash,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { webdevService, type PublicVerificationData } from '../services/webdevService';

interface VerifyCertificatePageProps {
  certificateId?: string;
  onNavigate: (route: string) => void;
}

export const VerifyCertificatePage: React.FC<VerifyCertificatePageProps> = ({
  certificateId: initialCertId = '',
  onNavigate,
}) => {
  const [queryId, setQueryId] = useState(initialCertId);
  const [loading, setLoading] = useState(Boolean(initialCertId));
  const [error, setError] = useState('');
  const [result, setResult] = useState<PublicVerificationData | null>(null);

  const runLookup = async (id: string) => {
    const trimmed = id.trim().toUpperCase();
    if (!trimmed) {
      setResult(null);
      setError('Please enter a certificate ID (e.g., CV-WD-XXXXXXXX or CV-JD-XXXXXXXX).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await webdevService.verifyPublic(trimmed);
      setResult(data);
    } catch (err: any) {
      setResult(null);
      setError(err?.message || 'Unable to verify certificate right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCertId) {
      setQueryId(initialCertId);
      void runLookup(initialCertId);
    }
  }, [initialCertId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryId.trim().toUpperCase();
    if (!trimmed) return;
    onNavigate(`#/verify/${encodeURIComponent(trimmed)}`);
    void runLookup(trimmed);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="flex items-center justify-between gap-4 mb-8">
        <button
          type="button"
          onClick={() => onNavigate('#/courses')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Courses
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 sm:px-8 pt-8 pb-6 border-b border-slate-100 dark:border-slate-800 text-center space-y-3">
          <div className="flex justify-center">
            <Logo size={36} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Certificate Verification
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            Verify the authenticity of any official Codevaible course certificate using its unique Certificate ID.
          </p>

          <form onSubmit={handleSubmit} className="max-w-md mx-auto pt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
                placeholder="CV-WD-XXXXXXXX or CV-JD-XXXXXXXX"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono uppercase text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition shrink-0"
            >
              Verify
            </button>
          </form>
        </div>

        <div className="p-6 sm:p-8">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">Checking official certificate registry...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 text-center">
              {error}
            </div>
          ) : !result ? (
            <div className="py-10 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Award className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm">Enter a Certificate ID above or scan the QR code on a certificate.</p>
            </div>
          ) : result.valid && result.status === 'valid' ? (
            <div className="space-y-6">
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-base sm:text-lg font-extrabold text-emerald-800 dark:text-emerald-300">
                    VERIFIED – Valid Certificate
                  </p>
                  <p className="text-xs sm:text-sm text-emerald-700/90 dark:text-emerald-400/90">
                    This credential matches an active official record issued by Codevaible.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    <Hash className="w-3.5 h-3.5" /> Certificate ID
                  </span>
                  <p className="text-sm sm:text-base font-mono font-bold text-slate-900 dark:text-white break-all">
                    {result.certificateId}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    <User className="w-3.5 h-3.5" /> Student Name
                  </span>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {result.studentName}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 sm:col-span-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    <BookOpen className="w-3.5 h-3.5" /> Course Name
                  </span>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {result.courseTitle}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    <Calendar className="w-3.5 h-3.5" /> Completion Date
                  </span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {result.completionDate}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    <Award className="w-3.5 h-3.5" /> Issue Date
                  </span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {result.issuedAt}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <strong className="text-slate-800 dark:text-slate-200">Authenticity Note:</strong>{' '}
                {result.authenticityNote}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <ShieldX className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-base sm:text-lg font-extrabold text-rose-800 dark:text-rose-300">
                    INVALID CERTIFICATE
                  </p>
                  <p className="text-xs sm:text-sm text-rose-700/90 dark:text-rose-400/90">
                    {result.status === 'revoked'
                      ? `Certificate ${result.certificateId} was revoked${result.revokedAt ? ` on ${result.revokedAt}` : ''} and is no longer valid.`
                      : `No official certificate matching "${result.certificateId}" was found in our registry.`}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Please double-check the Certificate ID printed above the footer bar of the PDF certificate.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
