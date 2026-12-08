'use client';

import {
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Send,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Reveal } from '@/components/ui/Reveal';
import { cn } from '@/lib/cn';
import { site, web3formsConfig } from '@/lib/site';
import { validateContact, type ContactField } from '@/lib/validation';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'success' } | { kind: 'error'; message: string };

const FALLBACK = `Please try again, or email us directly at ${site.emails.sales}.`;

const inputClass =
  'w-full rounded-xl border border-line-strong/80 bg-canvas/70 px-4 py-3 text-base text-fg placeholder:text-faint transition-colors duration-200 hover:border-line-strong focus:border-accent aria-invalid:border-err';

/** An address that, if it has to wrap on a narrow phone, wraps after the @ instead of mid-word. */
function Email({ address }: { address: string }) {
  const [user, domain] = address.split('@');
  return (
    <>
      {user}@<wbr />
      {domain}
    </>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function onCopy() {
    const copied = await copyText(value);
    setState(copied ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  }

  return (
    <div className="absolute top-1/2 right-2 -translate-y-1/2 sm:right-3">
      <button
        type="button"
        onClick={onCopy}
        aria-label={label}
        className={cn(
          'flex size-8 items-center justify-center rounded-lg border bg-panel sm:size-9 sm:rounded-xl transition-colors duration-200',
          state === 'copied' ? 'border-ok/60 text-ok' : 'border-line-strong/70 text-faint hover:border-accent/60 hover:text-accent',
        )}
      >
        {state === 'copied' ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      </button>
      <span
        role="status"
        className={cn(
          'pointer-events-none absolute right-0 bottom-full mb-2 rounded-md border border-line-strong/70 bg-panel px-2 py-1 font-mono text-xs whitespace-nowrap shadow-[0_10px_24px_-12px_var(--color-shadow)] transition-opacity duration-200',
          state === 'idle' ? 'opacity-0' : 'opacity-100',
          state === 'failed' ? 'text-err' : 'text-fg',
        )}
      >
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Couldn’t copy' : ''}
      </span>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  href,
  copy,
  children,
}: {
  icon: LucideIcon;
  label: string;
  href?: string;
  copy?: { value: string; label: string };
  children: ReactNode;
}) {
  const body = (
    <>
      <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-accent min-[360px]:flex sm:size-11">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-mono text-xs tracking-wider text-faint uppercase">{label}</span>
        <span className="block text-[clamp(0.78rem,3.6vw,0.95rem)] leading-snug font-semibold [overflow-wrap:anywhere] text-fg">
          {children}
        </span>
      </span>
      {href && !copy ? (
        <ArrowUpRight className="hidden size-4 shrink-0 text-faint transition-colors group-hover:text-accent sm:block" aria-hidden="true" />
      ) : null}
    </>
  );
  const rowClass = cn(
    'flex items-center gap-3 rounded-2xl border border-line-strong/70 bg-canvas/50 p-3 sm:gap-4 sm:p-3.5',
    copy && 'pr-11 sm:pr-16',
  );

  return (
    <li className={copy ? 'relative' : undefined}>
      {href ? (
        <a href={href} className={cn(rowClass, 'group transition-colors hover:border-accent/60')}>
          {body}
        </a>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
      {copy ? <CopyButton value={copy.value} label={copy.label} /> : null}
    </li>
  );
}

function Field({
  id,
  label,
  required = false,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-fg">
        {label}
        {required ? (
          <span className="text-accent" aria-hidden="true">
            {' '}
            *
          </span>
        ) : (
          <span className="font-normal text-faint"> (optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-2 flex items-center gap-1.5 text-sm text-err">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Contact() {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [fieldError, setFieldError] = useState<{ field: ContactField; message: string } | null>(null);
  const shownAt = useRef(0);
  const lastSentAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const errorFor = (field: ContactField) => (fieldError?.field === field ? fieldError.message : undefined);
  const invalidProps = (field: ContactField, id: string) =>
    fieldError?.field === field ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (name: string) => String(values.get(name) ?? '');

    const result = validateContact({
      name: text('name'),
      email: text('email'),
      subject: text('subject'),
      message: text('message'),
      website: text('company_site'),
      elapsedMs: Date.now() - shownAt.current,
    });

    if (!result.ok) {
      if (result.reason === 'spam') {
        // Never fail silently: a real person caught by a spam check still gets a way through.
        setFieldError(null);
        setStatus({ kind: 'error', message: `We couldn’t send that. ${FALLBACK}` });
        return;
      }
      setStatus({ kind: 'idle' });
      setFieldError({ field: result.field, message: result.message });
      form.querySelector<HTMLElement>(`[name="${result.field}"]`)?.focus();
      return;
    }

    setFieldError(null);
    setStatus({ kind: 'sending' });

    try {
      if (navigator.webdriver) throw new Error('Automated browsers cannot send this form.');
      const now = Date.now();
      if (now - lastSentAt.current < 10_000) throw new Error('Sent too soon after the previous message.');
      const response = await fetch(web3formsConfig.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: web3formsConfig.accessKey,
          subject: `New enquiry from ${result.data.name}: ${result.data.subject}`,
          from_name: `${site.name} website`,
          name: result.data.name,
          email: result.data.email,
          project_type: result.data.subject,
          message: result.data.message,
          botcheck: '',
        }),
      });
      const reply = (await response.json().catch(() => null)) as { success?: boolean; message?: string } | null;
      if (!response.ok || reply?.success !== true) throw new Error(reply?.message || `HTTP ${response.status}`);
      lastSentAt.current = now;
      form.reset();
      shownAt.current = Date.now();
      setStatus({ kind: 'success' });
    } catch (error) {
      console.error('Web3Forms error:', error);
      setStatus({ kind: 'error', message: `Your message didn’t go through. ${FALLBACK}` });
    }
  }

  const sending = status.kind === 'sending';

  return (
    <section id="contact" aria-labelledby="contact-title" className="relative pt-16 pb-10 sm:pt-20 sm:pb-12 lg:pt-24 lg:pb-14">
      <div className="container-page">
        <Reveal>
          <div className="relative isolate overflow-hidden rounded-3xl border border-line-strong/70 bg-linear-to-br from-panel via-raised to-canvas p-4 sm:p-10 lg:p-14">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="bg-dots absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_70%_80%_at_0%_0%,black,transparent_70%)]" />
              <div className="glow -top-48 -left-40 size-[40rem] [--glow-opacity:0.16]" />
              <div className="glow -right-48 -bottom-56 size-[44rem] [--glow-color:var(--color-iris)] [--glow-opacity:0.2]" />
            </div>

            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
              {/* CTA */}
              <div className="px-1 pt-3 sm:p-0 lg:py-4">
                <p className="eyebrow">Get in touch</p>
                <h2 id="contact-title" className="mt-4 text-3xl leading-[1.1] font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  Ready to Build Something <span className="text-gradient">Extraordinary?</span>
                </h2>
                <p className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">
                  Have an idea, a business problem, or an existing system that needs improving? Tell us about it and let’s talk about how
                  technology can help your business grow.
                </p>

                <ul className="mt-8 space-y-3">
                  <ContactRow
                    icon={Mail}
                    label="Sales inquiries"
                    href={`mailto:${site.emails.sales}`}
                    copy={{ value: site.emails.sales, label: 'Copy sales email address' }}
                  >
                    <Email address={site.emails.sales} />
                  </ContactRow>
                  <ContactRow
                    icon={Mail}
                    label="General contact"
                    href={`mailto:${site.emails.general}`}
                    copy={{ value: site.emails.general, label: 'Copy general email address' }}
                  >
                    <Email address={site.emails.general} />
                  </ContactRow>
                  <ContactRow
                    icon={Phone}
                    label="Phone"
                    href={`tel:${site.phone.e164}`}
                    copy={{ value: site.phone.display, label: 'Copy phone number' }}
                  >
                    {site.phone.display}
                  </ContactRow>
                  <ContactRow icon={MapPin} label="Office">
                    {site.address}
                  </ContactRow>
                </ul>
              </div>

              {/* Form */}
              <form
                onSubmit={onSubmit}
                noValidate
                aria-label="Project enquiry"
                className="rounded-2xl border border-line-strong/70 bg-canvas/70 p-4 sm:p-7"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="contact-name" label="Your name" required error={errorFor('name')}>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="e.g. Sarah Jenkins"
                      className={inputClass}
                      {...invalidProps('name', 'contact-name')}
                    />
                  </Field>
                  <Field id="contact-email" label="Email address" required error={errorFor('email')}>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      required
                      placeholder="sarah@company.com"
                      className={inputClass}
                      {...invalidProps('email', 'contact-email')}
                    />
                  </Field>
                </div>

                <div className="mt-5">
                  <Field id="contact-subject" label="Project type">
                    <input
                      id="contact-subject"
                      name="subject"
                      type="text"
                      autoComplete="off"
                      placeholder="e.g. Mobile app, web app"
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="mt-5">
                  <Field id="contact-message" label="Project overview" required error={errorFor('message')}>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={5}
                      required
                      placeholder="Tell us about your idea, business problem, or existing system…"
                      className={cn(inputClass, 'min-h-32 resize-y')}
                      {...invalidProps('message', 'contact-message')}
                    />
                  </Field>
                </div>

                {/* Honeypot: invisible to people and skipped by the keyboard, tempting to bots. */}
                <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
                  <label htmlFor="contact-company-site">Leave this field empty</label>
                  <input id="contact-company-site" name="company_site" type="text" tabIndex={-1} autoComplete="off" />
                </div>

                <button
                  type="submit"
                  disabled={sending}
                  className="btn btn-primary mt-6 h-13 w-full px-7 text-base disabled:cursor-wait disabled:opacity-70"
                >
                  {sending ? (
                    <>
                      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    <>
                      Send Message
                      <Send className="size-4" aria-hidden="true" />
                    </>
                  )}
                </button>

                {/* Result message: right under the button, and announced to screen readers. */}
                <div role="status" aria-live="polite">
                  {status.kind === 'success' ? (
                    <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-ok/30 bg-ok/10 p-3.5 text-sm leading-relaxed text-ok">
                      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      Thank you — your message has been sent. We’ll get back to you shortly.
                    </p>
                  ) : null}
                  {status.kind === 'error' ? (
                    <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-err/30 bg-err/10 p-3.5 text-sm leading-relaxed text-err">
                      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      {status.message}
                    </p>
                  ) : null}
                </div>

                <p className="mt-4 text-sm leading-relaxed text-faint">
                  We use these details only to reply to your enquiry. See our{' '}
                  <a
                    href="/privacy"
                    className="font-medium text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent"
                  >
                    privacy page
                  </a>
                  .
                </p>
              </form>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
