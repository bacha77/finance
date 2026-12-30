import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

const CONSENT_KEY = 'storehouse_analytics_consent';

const CookieConsent: React.FC = () => {
    const { t } = useLanguage();
    const [isVisible, setIsVisible] = useState(false);
    const [hasChoice, setHasChoice] = useState(false);

    useEffect(() => {
        const refreshChoice = (event?: Event) => {
            let choice: string | null = null;
            if (event && 'detail' in event) {
                const eventChoice = (event as CustomEvent<{ choice?: string }>).detail?.choice;
                if (eventChoice === 'granted' || eventChoice === 'denied') choice = eventChoice;
            }
            if (!choice) {
                try { choice = window.localStorage.getItem(CONSENT_KEY); } catch { /* Storage may be blocked. */ }
                if (!choice) {
                    try { choice = window.sessionStorage.getItem(CONSENT_KEY); } catch { /* Use event detail when available. */ }
                }
            }
            const decided = choice === 'granted' || choice === 'denied';
            setHasChoice(decided);
            setIsVisible(!decided);
        };

        const timer = window.setTimeout(refreshChoice, 1500);
        document.addEventListener('storehouse-analytics-consent-changed', refreshChoice);
        window.addEventListener('storage', refreshChoice);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('storehouse-analytics-consent-changed', refreshChoice);
            window.removeEventListener('storage', refreshChoice);
        };
    }, []);

    const choose = (choice: 'granted' | 'denied') => {
        document.dispatchEvent(new CustomEvent('storehouse-analytics-consent-choice', { detail: { choice } }));
    };

    return (
        <AnimatePresence>
            {isVisible ? (
                <motion.div
                    role="region"
                    aria-label={t('analyticsConsentTitle')}
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 100, opacity: 0 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                    style={{
                        position: 'fixed', bottom: '1rem', left: '1rem', right: '1rem',
                        maxWidth: '900px', margin: '0 auto', zIndex: 99999,
                        background: 'rgba(15,23,42,0.96)', backdropFilter: 'blur(16px)',
                        border: '1px solid rgba(255,255,255,0.14)', borderRadius: '16px',
                        padding: '1rem 1.25rem', boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
                        color: '#e2e8f0'
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.8rem' }}>
                        <ShieldCheck size={20} style={{ flexShrink: 0, color: '#60a5fa', marginTop: '2px' }} />
                        <p style={{ margin: 0, lineHeight: 1.5, fontSize: '0.9rem' }}>{t('analyticsConsentBody')}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '0.9rem' }}>
                        <button type="button" onClick={() => choose('granted')} style={{ border: '0', borderRadius: '8px', padding: '0.65rem 1rem', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                            {t('allowAnalytics')}
                        </button>
                        <button type="button" onClick={() => choose('denied')} style={{ border: '1px solid rgba(255,255,255,0.25)', borderRadius: '8px', padding: '0.65rem 1rem', background: 'transparent', color: '#e2e8f0', fontWeight: 700, cursor: 'pointer' }}>
                            {t('essentialOnly')}
                        </button>
                    </div>
                </motion.div>
            ) : hasChoice ? (
                <motion.button
                    type="button"
                    onClick={() => setIsVisible(true)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.85 }}
                    exit={{ opacity: 0 }}
                    style={{ position: 'fixed', bottom: '0.5rem', left: '0.5rem', zIndex: 9998, border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', padding: '0.4rem 0.65rem', background: 'rgba(15,23,42,0.85)', color: '#cbd5e1', fontSize: '0.7rem', cursor: 'pointer' }}
                >
                    {t('cookieSettings')}
                </motion.button>
            ) : null}
        </AnimatePresence>
    );
};

export default CookieConsent;
