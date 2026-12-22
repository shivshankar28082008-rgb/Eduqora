import React, { useState, useEffect, useRef } from 'react';
import { X, CheckCircle2, ArrowLeft, AlertCircle, UserCheck } from 'lucide-react';
import type { EnrollmentFormPayload, WebDevEnrollment } from '../../services/webdevService';

interface WebDevEnrollmentModalProps {
  open: boolean;
  mode: 'enroll' | 'edit';
  initialValues: {
    fullName: string;
    email: string;
    phone?: string | null;
    country?: string;
    state?: string;
    city?: string;
    collegeName?: string | null;
  };
  onClose: () => void;
  onSubmitted: (enrollment: WebDevEnrollment, mode: 'enroll' | 'edit') => void;
  onSave: (payload: EnrollmentFormPayload) => Promise<WebDevEnrollment>;
}

export const WebDevEnrollmentModal: React.FC<WebDevEnrollmentModalProps> = ({
  open,
  mode,
  initialValues,
  onClose,
  onSubmitted,
  onSave,
}) => {
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('India');
  const [stateVal, setStateVal] = useState('');
  const [city, setCity] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStep('form');
      setError('');
      setFullName(initialValues.fullName || '');
      setEmail(initialValues.email || '');
      setPhone(initialValues.phone || '');
      setCountry(initialValues.country || 'India');
      setStateVal(initialValues.state || '');
      setCity(initialValues.city || '');
      setCollegeName(initialValues.collegeName || '');
    }
    wasOpenRef.current = open;
  }, [open, initialValues]);

  if (!open) return null;

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name (exactly as you want it printed on your certificate).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (country.trim().length < 2 || stateVal.trim().length < 2 || city.trim().length < 2) {
      setError('Please fill in your Country, State, and City.');
      return;
    }
    setStep('review');
  };

  const handleConfirm = async () => {
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const saved = await onSave({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        country: country.trim(),
        state: stateVal.trim(),
        city: city.trim(),
        collegeName: collegeName.trim(),
      });
      onSubmitted(saved, mode);
    } catch (err: any) {
      setError(err?.message || 'Unable to save enrollment details.');
      setStep('form');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="webdev-enroll-title"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="webdev-enroll-title" className="text-base font-extrabold text-slate-900 dark:text-white">
                {mode === 'edit' ? 'Edit Enrollment Details' : 'Course Enrollment Form'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {step === 'form' ? 'Step 1 of 2: Student Details' : 'Step 2 of 2: Review & Confirm'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            aria-label="Close enrollment dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'form' ? (
            <form id="webdev-enroll-form" onSubmit={validateAndReview} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/70 text-[11px] text-indigo-800 dark:text-indigo-200">
                <strong>One-Time Enrollment:</strong> Enter your <strong>Full Name</strong> carefully — it will appear directly on your official completion certificate. Once saved, this form will not appear again. Contact admin if you ever need a spelling correction.
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Country <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    State <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                    placeholder="Your state"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Your city"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Student / College Name <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="Enter your school or college name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Please double-check your details carefully before confirming. Your certificate will use the exact name shown below.
              </p>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {[
                  { label: 'Full Name (on Certificate)', value: fullName },
                  { label: 'Email Address', value: email },
                  { label: 'Phone Number', value: phone || '—' },
                  { label: 'Location', value: `${city}, ${stateVal}, ${country}` },
                  { label: 'Student / College Name', value: collegeName || '—' },
                ].map((row) => (
                  <div key={row.label} className="px-4 py-2.5 flex justify-between gap-4">
                    <span className="text-xs text-slate-500">{row.label}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white text-right">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                Privacy notice: Your email, phone, location, and college name are kept private and are never shown on public certificate verification pages.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          {step === 'review' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('form')}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving
                  ? 'Saving...'
                  : mode === 'edit'
                  ? 'Save Changes'
                  : 'Confirm Enrollment & Start Learning'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="webdev-enroll-form"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Review Details →
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
