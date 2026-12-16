import React, { useState } from 'react';
import {
  Mail,
  MessageSquare,
  Send,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { storageService } from '../services/storageService';
import {
  getCachedCmsBootstrap,
  subscribeCmsBootstrap,
  syncContactMessageToServer,
} from '../services/cmsService';
import { isOfflineError, useOnlineStatus } from '../utils/asyncHelpers';

interface ContactPageProps {
  onNavigate: (route: string) => void;
}

const WEB3FORMS_ACCESS_KEY = 'f4dcee11-387c-461e-97d3-015f20901733';

export const ContactPage: React.FC<ContactPageProps> = ({ onNavigate }) => {
  const { toast } = useToast();
  const [cmsData, setCmsData] = useState(() => getCachedCmsBootstrap());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Feedback');
  const [message, setMessage] = useState('');
  const [botcheck, setBotcheck] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const isOnline = useOnlineStatus();

  React.useEffect(() => {
    return subscribeCmsBootstrap((data) => setCmsData(data));
  }, []);

  const siteName = cmsData?.settings?.site_name?.trim() || 'Codevaible';
  const supportEmail =
    cmsData?.settings?.support_email?.trim() ||
    cmsData?.footer?.supportEmail?.trim() ||
    'unigrova6@gmail.com';

  const submitMessage = async () => {
    if (isSubmitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanEmail || !cleanMessage) {
      toast('Please fill out all fields', undefined, 'error');
      return;
    }

    if (!isOnline) {
      const offlineMsg = 'You are currently offline. Reconnect to the internet and try sending again.';
      setSubmitError(offlineMsg);
      toast(offlineMsg, undefined, 'error');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          from_name: 'Codevaible Contact Form',
          subject: `Codevaible Contact (${topic}) — ${cleanName}`,
          name: cleanName,
          email: cleanEmail,
          topic,
          message: cleanMessage,
          botcheck,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.message || 'Could not deliver message. Please try again.');
      }

      storageService.addActivity({
        type: 'streak_maintained',
        title: `Sent ${topic} message`,
        detail: `Your message: "${cleanMessage.slice(0, 45)}..." was sent via Web3Forms.`,
        xpGained: 10,
      });

      syncContactMessageToServer({
        name: cleanName,
        email: cleanEmail,
        topic,
        message: cleanMessage,
      });

      setSubmitted(true);
      toast('Thank you! Your message has been sent successfully.', undefined, 'success');
    } catch (err: any) {
      const isAborted = err?.name === 'AbortError';
      const errMsg = isAborted
        ? 'Request timed out. Please check your connection and retry.'
        : isOfflineError(err)
        ? 'You appear to be offline. Reconnect and retry sending your message.'
        : err?.message || 'Failed to send message. Please check your connection and retry.';
      setSubmitError(errMsg);
      toast(errMsg, undefined, 'error');
    } finally {
      window.clearTimeout(timeoutId);
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMessage();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-3">
          <Mail className="w-3.5 h-3.5" /> Support &amp; Community
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          Get in Touch with {siteName}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
          Have a question about a coding track, need help with Code Lab, or want to suggest new lessons? We&apos;d love to hear from you.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Info Column */}
        <div className="md:col-span-5 space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              Direct Channels
            </h3>

            <div className="flex items-start gap-3 text-xs">
              <Mail className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Email Support</p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline break-all"
                >
                  {supportEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 text-xs">
              <MessageSquare className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Platform Website</p>
                <p className="text-slate-500">https://codevaible.in</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-xs">
              <HelpCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">Support Response Hours</p>
                <p className="text-slate-500">Monday - Friday · Replies typically within 24–48 hours</p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-3xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/60 text-xs">
            <h4 className="font-bold text-indigo-900 dark:text-indigo-200 mb-1">Quick Tip</h4>
            <p className="text-indigo-800/80 dark:text-indigo-300/80 leading-relaxed">
              If you run into an issue inside the Code Lab sandbox, you can export your project via the Download button in the editor toolbar.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              <button
                type="button"
                onClick={() => onNavigate('#/privacy-policy')}
                className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 underline hover:text-indigo-600"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/terms-and-conditions')}
                className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 underline hover:text-indigo-600"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>

        {/* Contact Form (Web3Forms) */}
        <div className="md:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs">
          {submitted ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Message Received!
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Thank you for your feedback! Your message has been delivered to our team, and you earned +10 XP.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setMessage('');
                  setSubmitError(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="checkbox"
                name="botcheck"
                checked={botcheck}
                onChange={(e) => setBotcheck(e.target.checked)}
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />

              {submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={submitMessage}
                    disabled={isSubmitting}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Topic
                </label>
                <select
                  id="contact-topic"
                  name="topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition disabled:opacity-60"
                >
                  <option value="Feedback">General Feedback &amp; Suggestion</option>
                  <option value="Curriculum">New Lesson / Language Request</option>
                  <option value="Bug">Report a Bug in Code Lab</option>
                  <option value="Partnership">Educational Partnership</option>
                  <option value="Privacy & Legal">Privacy, Ads &amp; Legal Inquiry</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows={5}
                  placeholder="Tell us what you think or what feature you'd like to see..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 focus:border-indigo-500 outline-none transition resize-none disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Sending Message...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    Submit Message (+10 XP)
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
