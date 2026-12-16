import { AlertTriangle, CheckCircle2, Info, Send } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { CLINICIAN_CONFIG } from '@/config/clinician';

/**
 * Spam korumalı iletişim formu.
 * - Açık e-posta adresi gösterilmez.
 * - Bal tuzağı (honeypot) alanı: gözden ve ekran okuyucudan gizli `website` alanı; dolarsa bot sayılır.
 * - Zaman kapısı: form açıldıktan 2 sn içinde gönderilirse bot sayılır.
 * Bot sayılan gönderimler sessizce yutulur (ağa çıkmaz, bot "gönderildi" görür).
 */

const TOPICS = ['İş / Klinik işbirliği', 'Ebeveyn sorusu', 'Geri bildirim / öneri'] as const;
const MIN_FILL_MS = 2000;

type Status = 'idle' | 'sending' | 'sent' | 'error' | 'not-configured';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function contactKind(value: string): 'email' | 'phone' | null {
  const v = value.trim();
  if (EMAIL_RE.test(v)) return 'email';
  const digits = v.replace(/[^\d]/g, '');
  if (/^[+\d\s().-]+$/.test(v) && digits.length >= 10 && digits.length <= 15) return 'phone';
  return null;
}

export function ContactForm(props: { className?: string }) {
  const endpoint = CLINICIAN_CONFIG.author.contactFormEndpoint?.trim() ?? '';
  const recipient = CLINICIAN_CONFIG.author.fullName;
  const uid = useId();
  const startedAt = useRef(Date.now());

  const [name, setName] = useState('');
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [contactError, setContactError] = useState('');
  const [status, setStatus] = useState<Status>('idle');

  const ids = {
    name: `${uid}-name`,
    topic: `${uid}-topic`,
    contact: `${uid}-contact`,
    contactHint: `${uid}-contact-hint`,
    message: `${uid}-message`,
    hp: `${uid}-website`,
  };

  function resetForm() {
    setName('');
    setTopic(TOPICS[0]);
    setContact('');
    setMessage('');
    setHoneypot('');
    setContactError('');
    startedAt.current = Date.now();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === 'sending') return;

    // Bot kapıları: sessizce yut, ağa çıkma.
    const tooFast = Date.now() - startedAt.current < MIN_FILL_MS;
    if (honeypot.trim() !== '' || tooFast) {
      resetForm();
      setStatus('sent');
      return;
    }

    const kind = contactKind(contact);
    if (!kind) {
      setContactError('Geçerli bir e-posta adresi ya da en az 10 haneli telefon numarası yazın.');
      document.getElementById(ids.contact)?.focus();
      return;
    }
    setContactError('');

    if (!endpoint) {
      setStatus('not-configured');
      return;
    }

    setStatus('sending');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          topic,
          contact: contact.trim(),
          ...(kind === 'email' ? { email: contact.trim() } : { phone: contact.trim() }),
          message: message.trim(),
          _subject: `[${CLINICIAN_CONFIG.appName}] ${topic} — ${name.trim()}`,
          page: typeof window !== 'undefined' ? window.location.href : '',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      resetForm();
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  }

  const sending = status === 'sending';

  return (
    <div className={`contact${props.className ? ` ${props.className}` : ''}`}>
      <div className="contact__card">
      <div className="contact__intro">
        <h3 className="contact__title">Mesaj bırakın</h3>
        <p className="contact__lead">
          Klinik işbirliği, ev programı soruları ya da uygulamayla ilgili önerileriniz için formu doldurun; mesajınız
          doğrudan {recipient}’ya iletilir.
        </p>
        <ul className="contact__points">
          <li>Dönüş için yalnız bıraktığınız e-posta ya da telefon kullanılır.</li>
          <li>Çocuğunuzun adı, tanısı gibi sağlık bilgilerini buraya yazmanıza gerek yok.</li>
        </ul>
      </div>

      {status === 'sent' ? (
        <div className="contact__done" role="status">
          <CheckCircle2 size={36} aria-hidden />
          <p className="contact__done-title">Teşekkürler, mesajınız alındı.</p>
          <p className="muted small">En kısa sürede bıraktığınız iletişim bilgisinden dönüş yapılacaktır.</p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStatus('idle')}>
            Yeni mesaj yaz
          </button>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit} aria-busy={sending}>
          <div className="contact-form__row">
            <div className="field">
              <label className="field__label" htmlFor={ids.name}>
                Adınız
              </label>
              <input
                id={ids.name}
                className="input"
                type="text"
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={ids.topic}>
                Konu
              </label>
              <select
                id={ids.topic}
                className="input contact-form__select"
                name="topic"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor={ids.contact}>
              İletişim (e-posta veya telefon)
            </label>
            <input
              id={ids.contact}
              className="input"
              type="text"
              name="contact"
              autoComplete="email"
              required
              maxLength={120}
              value={contact}
              aria-invalid={contactError ? true : undefined}
              aria-describedby={ids.contactHint}
              onChange={(e) => {
                setContact(e.target.value);
                if (contactError) setContactError('');
              }}
            />
            <p id={ids.contactHint} className={`field__hint${contactError ? ' is-warn' : ''}`}>
              {contactError || 'Size nereden dönüş yapalım? Örn. ad@ornek.com ya da 05xx xxx xx xx'}
            </p>
          </div>

          <div className="field">
            <label className="field__label" htmlFor={ids.message}>
              Mesajınız
            </label>
            <textarea
              id={ids.message}
              className="input contact-form__message"
              name="message"
              required
              minLength={10}
              maxLength={3000}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          {/* Bal tuzağı: insanlar görmez, ekran okuyucu okumaz, Tab ile gelinmez. */}
          <div className="contact-form__hp" aria-hidden="true">
            <label htmlFor={ids.hp}>Web siteniz</label>
            <input
              id={ids.hp}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {status === 'not-configured' ? (
            <p className="callout callout--info" role="status">
              <Info size={18} aria-hidden />
              <span>Form bağlantısı eklendiğinde mesajınız doğrudan {recipient}’ya iletilecektir.</span>
            </p>
          ) : null}
          {status === 'error' ? (
            <p className="callout callout--warn" role="alert">
              <AlertTriangle size={18} aria-hidden />
              <span>Mesaj şu anda gönderilemedi. Bağlantınızı kontrol edip biraz sonra yeniden deneyin.</span>
            </p>
          ) : null}

          <div className="contact-form__actions">
            <button type="submit" className="btn btn--primary" disabled={sending}>
              <Send size={18} aria-hidden /> {sending ? 'Gönderiliyor…' : 'Mesajı gönder'}
            </button>
          </div>
        </form>
      )}
      </div>
    </div>
  );
}
