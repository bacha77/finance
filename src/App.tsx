import { ErrorBoundary } from './ErrorBoundary';
import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import { useAuth, useUser, SignIn } from '@clerk/react';
import React, { Suspense } from 'react';

const Dashboard = React.lazy(() => import('./components/Dashboard'));
const FundAccounting = React.lazy(() => import('./components/FundAccounting'));
const MemberPortal = React.lazy(() => import('./components/MemberPortal'));
const Payroll = React.lazy(() => import('./components/Payroll'));
const Reports = React.lazy(() => import('./components/Reports'));
const Departments = React.lazy(() => import('./components/Departments'));
const Expenses = React.lazy(() => import('./components/Expenses'));
const Reimbursements = React.lazy(() => import('./components/Reimbursements'));
const Events = React.lazy(() => import('./components/Events'));
const Budget = React.lazy(() => import('./components/Budget'));
import Onboarding from './components/Onboarding';
import Pricing from './components/Pricing';
import PaymentWall from './components/PaymentWall';
import AdminPanel from './components/AdminPanel';
import TaxCompliance from './components/TaxCompliance';
import Settings from './components/Settings';
import UpdatePassword from './components/UpdatePassword';
import SupportModal from './components/SupportModal';
import CookieConsent from './components/CookieConsent';
import AISmartBoard from './components/AISmartBoard';
import { supabase, setClerkTokenFetcher } from './lib/supabase';
import { getSubscriptionStatus, getMsUntilMidnight } from './lib/subscriptionConfig';
import { runMigrations } from './lib/migrations';
import { applyThemeToDOM } from './lib/theme';
import type { SubscriptionStatus } from './lib/subscriptionConfig';
import StaffSetup from './components/StaffSetup';
import {
  Search, Bell, ChevronDown, CheckCircle2, Command as CmdIcon,
  User, Settings as SettingsIcon, LogOut, BellRing, LayoutDashboard, Shield, Crown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from './contexts/LanguageContext';
const profileMenuBtnStyle: React.CSSProperties = {
  width: '100%', padding: '0.6rem 0.75rem', borderRadius: '8px',
  display: 'flex', alignItems: 'center', gap: '0.75rem',
  background: 'none', border: 'none', color: 'hsl(var(--text-secondary))',
  fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
  textAlign: 'left', transition: 'all 0.2s',
};

function App() {
  const { t } = useLanguage();
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const supabaseId = (user?.unsafeMetadata?.supabase_uuid as string) || '';

  const [profile, setProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = React.useState(true);
  const [showSignupSuccess, setShowSignupSuccess] = React.useState(false);
  const [showCommandCenter, setShowCommandCenter] = React.useState(false);
  const [showAIBoard, setShowAIBoard] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState<any>('grid');
  const [isRecovery, setIsRecovery] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = React.useState(false);

  const [activeTab, setActiveTabState] = React.useState(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get('tab') || params.get('p');
    if (urlTab) return urlTab;
    return localStorage.getItem('sanctuary_active_tab') || 'dashboard';
  });

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    localStorage.setItem('sanctuary_active_tab', tab);

    // Sync to Browser History
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.pushState({ tab }, '', url.toString());
  };
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [viewingAdminPanel, setViewingAdminPanel] = useState(false);
  const [impersonatedChurchId, setImpersonatedChurchId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 1024);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 1024);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 1024;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(true);
    };

    window.addEventListener('resize', handleResize);

    // Initial load sync - clear search if it was a deep link or persistence
    const currentTab = localStorage.getItem('sanctuary_active_tab') || 'dashboard';
    const params = new URLSearchParams(window.location.search);
    if (!params.get('tab')) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', currentTab);
      window.history.replaceState({ tab: currentTab }, '', url.toString());
    }

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Handle Browser Back/Forward buttons
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.tab) {
        setActiveTabState(e.state.tab);
        localStorage.setItem('sanctuary_active_tab', e.state.tab);
      } else {
        // Fallback for direct URL entries
        const params = new URLSearchParams(window.location.search);
        const urlTab = params.get('tab');
        if (urlTab) setActiveTabState(urlTab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('sanctuary_theme') || 'Dark';
    const savedColor = localStorage.getItem('sanctuary_brandColor') || '#6366f1';
    applyThemeToDOM(savedTheme, savedColor);

    runMigrations();
  }, []);

  useEffect(() => {
    setClerkTokenFetcher(() => getToken({ template: 'supabase' }));
  }, [getToken]);

  useEffect(() => {
    const syncUser = async () => {
      if (isLoaded && isSignedIn && user) {
        let supabaseId = user.unsafeMetadata?.supabase_uuid as string | undefined;
        
        if (!supabaseId) {
          supabaseId = crypto.randomUUID();
          try {
            await user.update({
              unsafeMetadata: { ...user.unsafeMetadata, supabase_uuid: supabaseId }
            });
            await user.reload();
            // Force Clerk to fetch and cache a new token with the new UUID claim
            await getToken({ template: 'supabase', skipCache: true });
          } catch (e) {
            console.error('Failed to update Clerk user metadata', e);
            setFetchError('Failed to initialize user session.');
            setProfileLoading(false);
            return;
          }
        }
        
        fetchProfile(supabaseId);
      } else if (isLoaded && !isSignedIn) {
        setProfile(null);
        setProfileLoading(false);
      }
    };

    syncUser();
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    if (window.location.hash.includes('type=signup')) {
      document.dispatchEvent(new Event('storehouse-signup-completed'));
      setShowSignupSuccess(true);
      window.history.replaceState(null, '', window.location.pathname);
      setTimeout(() => setShowSignupSuccess(false), 8000);
    }

    if (window.location.hash.includes('type=recovery')) {
      setIsRecovery(true);
      window.history.replaceState(null, '', window.location.pathname);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [t]);

  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchProfile = async (userId: string) => {
    setProfileLoading(true);
    setFetchError(null);

    // Timeout guard: If profile takes > 8s, show latency warning
    const timeout = setTimeout(() => {
      if (profileLoading) {
        setFetchError('latency');
      }
    }, 8000);

    try {
      const userEmail = user?.primaryEmailAddress?.emailAddress?.toLowerCase() || '';
      const isSuperAdminEmail = userEmail === 'bacha7@gmail.com';

      const { data: adminRow } = await supabase.from('admins').select('user_id').eq('user_id', userId).maybeSingle();
      if (adminRow || isSuperAdminEmail) { 
        setIsAdmin(true); 
        setViewingAdminPanel(true); // Default to admin panel on load for admins
        if (isSuperAdminEmail && !adminRow) {
          try {
            await supabase.from('admins').upsert({ user_id: userId, email: userEmail, role: 'super_admin' });
          } catch {
            // Ignore if already set
          }
        }
      }

      let { data, error } = await supabase
        .from('profiles')
        .select('*, churches(*)')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      if (!data && isSuperAdminEmail) {
        // Auto-provision Super Admin workspace in Firestore
        const adminChurchId = 'storehouse-admin-church';
        let churchRecord: any = null;
        try {
          const { data: existingChurch } = await supabase.from('churches').select('*').eq('id', adminChurchId).maybeSingle();
          churchRecord = existingChurch;
        } catch {
          // Ignore
        }

        if (!churchRecord) {
          churchRecord = {
            id: adminChurchId,
            name: 'Storehouse Main Sanctuary',
            plan: 'enterprise',
            city: 'New York',
            state: 'NY',
            currency: 'USD',
            is_active: true,
            fiscal_year_start: 'January',
            created_at: new Date().toISOString()
          };
          try {
            await supabase.from('churches').insert(churchRecord);
          } catch {
            // Ignore
          }
        }

        const newAdminProfile = {
          id: userId,
          church_id: adminChurchId,
          full_name: user?.fullName || 'Super Administrator',
          email: userEmail,
          role: 'admin',
          working_hours: 'Full-Time',
          is_active: true,
          created_at: new Date().toISOString()
        };

        try {
          await supabase.from('profiles').insert(newAdminProfile);
        } catch {
          // Ignore
        }

        data = { ...newAdminProfile, churches: churchRecord };
      }

      if (data) {
        setProfile(data);
        if (data.churches) {
          const status = getSubscriptionStatus(data.churches);
          setSubStatus(status);
        }
      }
    } catch (e: any) {
      console.error('Profile fetch failed', e);
      setFetchError(e.message || 'unknown');
    } finally {
      clearTimeout(timeout);
      setProfileLoading(false);
    }
  };

  const handleBypass = () => {
    // Force clean state by removing cached mock data
    localStorage.removeItem('sanctuary_funds');
    localStorage.removeItem('sanctuary_ledger');
    localStorage.removeItem('sanctuary_members');
    localStorage.removeItem('sanctuary_departments');
    localStorage.removeItem('sanctuary_payroll_staff');
    localStorage.removeItem('sanctuary_budgets');
    localStorage.removeItem('sanctuary_expense_categories');

    const defaultChurch = {
      id: 'storehouse-admin-church',
      name: 'Storehouse Main Sanctuary',
      plan: 'enterprise' as const,
      city: 'New York',
      state: 'NY',
      currency: 'USD',
      is_active: true
    };

    const defaultProfile = {
      id: user?.id || '00000000-0000-0000-0000-000000000000',
      full_name: user?.fullName || 'Administrator',
      role: 'admin',
      working_hours: 'Full-Time',
      is_active: true,
      churches: defaultChurch
    };

    setProfile(defaultProfile);
    setSubStatus(getSubscriptionStatus(defaultChurch));
    setProfileLoading(false);
  };

  const handleSwitchToUser = () => {
    if (!profile || !profile.churches) {
      handleBypass();
    }
    setViewingAdminPanel(false);
  };

  const handleImpersonate = async (churchId: string) => {
    try {
      setProfileLoading(true);
      const { data: targetChurch, error } = await supabase.from('churches').select('*').eq('id', churchId).single();
      if (error) throw error;
      
      setImpersonatedChurchId(churchId);
      // Create a mock profile attached to this church so the rest of the app functions
      setProfile({
        id: user?.id || '00000000-0000-0000-0000-000000000000',
        full_name: 'Support Admin',
        churches: targetChurch
      });
      setSubStatus(getSubscriptionStatus(targetChurch));
      setViewingAdminPanel(false);
      setActiveTabState('dashboard');
    } catch (e) {
      console.error('Failed to impersonate', e);
      alert('Failed to load church profile for support login.');
    } finally {
      setProfileLoading(false);
    }
  };

  const church = profile?.churches;

  const handleUpdateChurch = async (newData: any) => {
    try {
      if (!church?.id) return;
      const { error } = await supabase
        .from('churches')
        .update({
          name: newData.name,
          address: newData.address,
          website: newData.website,
          tax_id: newData.taxId,
          currency: newData.currency,
          fiscal_year_start: newData.fiscalYearStart,
          logo_url: newData.logo_url,
          cancel_at_period_end: newData.cancel_at_period_end,
          cancellation_reason: newData.cancellation_reason,
          tax_exempt: newData.taxExempt,
          auto_receipts: newData.autoReceipts,
          mfa_enabled: newData.mfaEnabled,
          notifications: newData.notifications
        })
        .eq('id', church.id);

      if (error) throw error;

      if (newData.full_name && newData.full_name !== profile.full_name) {
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ full_name: newData.full_name })
          .eq('id', profile.id);
        if (profileError) throw profileError;
      }

      // Persist and apply theme locally
      if (newData.theme) {
        localStorage.setItem('sanctuary_theme', newData.theme);
      }
      if (newData.brandColor) {
        localStorage.setItem('sanctuary_brandColor', newData.brandColor);
      }
      applyThemeToDOM(
        newData.theme || localStorage.getItem('sanctuary_theme') || 'Dark',
        newData.brandColor || localStorage.getItem('sanctuary_brandColor') || '#6366f1'
      );

      // Update local state without reload
      const updatedChurch = {
        ...church,
        ...newData,
        fiscal_year_start: newData.fiscalYearStart ?? church.fiscal_year_start,
        logo_url: newData.logo_url ?? church.logo_url,
        tax_exempt: newData.taxExempt ?? church.tax_exempt,
        auto_receipts: newData.autoReceipts ?? church.auto_receipts,
        mfa_enabled: newData.mfaEnabled ?? church.mfa_enabled,
        notifications: newData.notifications ?? church.notifications
      };
      setProfile({
        ...profile,
        full_name: newData.full_name || profile.full_name,
        churches: updatedChurch
      });
      setSubStatus(getSubscriptionStatus(updatedChurch));
    } catch (err) {
      console.error('Update failed:', err);
      alert('Failed to save changes to database.');
    }
  };

  // Re-evaluate subscription status at midnight local time
  React.useEffect(() => {
    if (!church) return;
    const timer = setTimeout(() => {
      setSubStatus(getSubscriptionStatus(church));
    }, getMsUntilMidnight());
    return () => clearTimeout(timer);
  }, [church]);

  // ── KEYBOARD SHORTCUTS ──
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommandCenter(prev => !prev);
      }
      if (e.key === 'Escape') setShowCommandCenter(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isRecovery) {
    return <UpdatePassword onComplete={() => setIsRecovery(false)} />;
  }

  if (!isLoaded) return null;
  if (!isSignedIn) return (
    <>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'hsl(var(--bg-main))' }}>
        <SignIn routing="hash" />
      </div>
      <CookieConsent />
    </>
  );

  if (profileLoading || fetchError) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', minHeight: '100vh', padding: '2rem 1rem', width: '100%', background: 'hsl(var(--bg-main))' }}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-center" style={{ flexDirection: 'column', gap: '1.5rem', textAlign: 'center' }}>
          {fetchError === 'latency' ? (
            <>
              <div style={{ padding: '1rem', borderRadius: '12px', background: 'hsla(var(--error)/0.1)', color: 'hsl(var(--error))', border: '1px solid hsla(var(--error)/0.2)', maxWidth: '400px' }}>
                <div style={{ fontWeight: 800, marginBottom: '0.5rem' }}>Connection Latency Detected</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.8 }}>The handshake with the secure shard is taking longer than usual. This may be due to temporary network congestion.</div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => fetchProfile(supabaseId)} className="btn-ghost" style={{ padding: '0.5rem 1.5rem', borderRadius: '8px' }}>Retry Connection</button>
                <button onClick={handleBypass} className="btn-ghost" style={{ padding: '0.5rem 1.5rem', borderRadius: '8px', opacity: 0.5 }}>Bypass (Dev)</button>
              </div>
            </>
          ) : (
            <>
              <div className="spin" style={{ width: '40px', height: '40px', border: '3px solid hsla(var(--p)/0.2)', borderTopColor: 'hsl(var(--p))', borderRadius: '50%' }} />
              <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Synchronizing Shard...</div>
              {fetchError && <div style={{ fontSize: '0.7rem', color: '#ef4444' }}>Error: {fetchError}</div>}
            </>
          )}
        </motion.div>
      </div>
    );
  }

  if (isAdmin && viewingAdminPanel) {
    if (profile && !profile.working_hours && profile.role !== 'admin') {
      return <StaffSetup profile={profile} onComplete={() => fetchProfile(supabaseId)} />;
    }
    return <AdminPanel 
      adminEmail={user?.primaryEmailAddress?.emailAddress!} 
      onLogout={() => signOut()} 
      onSwitchToUser={handleSwitchToUser}
      onImpersonate={handleImpersonate}
    />;
  }

  if (!profile || !profile.churches) {
    return (
      <Onboarding
        userId={supabaseId}
        userEmail={user?.primaryEmailAddress?.emailAddress || ''}
        initialName={user?.fullName || ''}
        userMetadata={user?.publicMetadata}
        onComplete={() => fetchProfile(supabaseId)}
        onLogout={async () => {
          await signOut();
          setProfile(null);
        }}
      />
    );
  }

  // Bypass Payment Wall for Admins
  if (subStatus?.isBlocked && church && !isAdmin) {
    return (
      <>
        <SupportModal isOpen={supportModalOpen} onClose={() => setSupportModalOpen(false)} />
        <PaymentWall
          churchId={church.id}
          churchName={church.name}
          subStatus={subStatus}
          onPaymentSuccess={() => fetchProfile(supabaseId)}
          onLogout={async () => {
            await signOut();
            setProfile(null);
          }}
          onOpenSupport={() => setSupportModalOpen(true)}
        />
      </>
    );
  }

  if (church?.is_active === false || profile?.is_active === false) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'hsl(var(--bg-main))' }}>
        <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center', maxWidth: '400px', border: '1px solid hsla(var(--error)/0.2)' }}>
          <Shield size={48} color="hsl(var(--error))" style={{ margin: '0 auto 1.5rem' }} />
          <h2 style={{ color: 'white', marginBottom: '0.75rem', fontSize: '1.5rem', fontWeight: 800 }}>Account Disabled</h2>
          <p style={{ color: 'hsl(var(--text-muted))', marginBottom: '2rem', fontSize: '0.9rem', lineHeight: 1.6 }}>Your account has been deactivated by the administrator. Please contact support to reactivate your account.</p>
          <button 
            onClick={async () => { await signOut(); setProfile(null); }} 
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.85rem' }}
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'hsl(var(--bg-main))', color: 'hsl(var(--text-main))', overflow: 'hidden' }}>

      {/* ── AMBIENT DECOR ── */}
      <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '-10%', left: '-10%', width: '40%', height: '40%', background: 'hsla(var(--p)/0.05)', filter: 'blur(120px)', borderRadius: '50%' }} />
        <div style={{ position: 'absolute', bottom: '-10%', right: '-10%', width: '40%', height: '40%', background: 'hsla(var(--s)/0.05)', filter: 'blur(120px)', borderRadius: '50%' }} />
      </div>

      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        open={sidebarOpen}
        setOpen={setSidebarOpen}
        isMobile={isMobile}
        church={church}
        role={profile?.role}
        isAdmin={isAdmin}
        onLogout={async () => {
          await signOut();
          setProfile(null);
        }}
        onOpenSupport={() => setSupportModalOpen(true)}
      />

      <SupportModal isOpen={supportModalOpen} onClose={() => setSupportModalOpen(false)} />
      <CookieConsent />

      <main style={{
        flex: 1,
        marginLeft: !isMobile && sidebarOpen ? 'var(--sidebar-width)' : '0',
        transition: 'margin 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        position: 'relative',
        zIndex: 1,
        height: '100vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column'
      }}>

        {subStatus?.isCancelled && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            style={{
              background: 'linear-gradient(90deg, #ef4444 0%, #b91c1c 100%)',
              color: 'white', padding: '0.6rem 2rem', fontSize: '0.8rem', fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem',
              zIndex: 60, position: 'sticky', top: 0
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Bell size={14} fill="white" />
              Subscription Cancellation Pending — Ends on {subStatus.subscriptionEndDate?.toLocaleDateString()}
            </span>
            <button
              onClick={() => {
                setActiveTab('settings');
                setSettingsSection('billing');
              }}
              style={{
                background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white',
                padding: '0.25rem 0.75rem', borderRadius: '4px', cursor: 'pointer',
                fontSize: '0.75rem', fontWeight: 800
              }}
            >
              Manage / Undo
            </button>
          </motion.div>
        )}

        {!subStatus?.isCancelled && (subStatus?.accessStatus === 'trial_warning' || subStatus?.accessStatus === 'paid_expiring') && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            style={{
              background: 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)',
              color: '#0f172a', padding: '0.55rem 2rem', fontSize: '0.8rem', fontWeight: 800,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem',
              zIndex: 60, position: 'sticky', top: 0
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Bell size={14} />
              {subStatus.accessStatus === 'trial_warning'
                ? `Your free trial ends in ${subStatus.daysRemaining} day${subStatus.daysRemaining === 1 ? '' : 's'} (${subStatus.subscriptionEndDate?.toLocaleDateString()}).`
                : `Your subscription expires in ${subStatus.daysRemaining} day${subStatus.daysRemaining === 1 ? '' : 's'} (${subStatus.subscriptionEndDate?.toLocaleDateString()}).`}
            </span>
            <button
              onClick={() => setActiveTab('pricing')}
              style={{
                background: '#0f172a', border: 'none', color: 'white',
                padding: '0.25rem 0.85rem', borderRadius: '6px', cursor: 'pointer',
                fontSize: '0.75rem', fontWeight: 800
              }}
            >
              {subStatus.accessStatus === 'trial_warning' ? 'Upgrade Now' : 'Renew Now'}
            </button>
          </motion.div>
        )}

        {/* ── TOP NAV BAR ── */}
        <header className="glass" style={{
          position: 'sticky', top: 0, zIndex: 50, padding: isMobile ? '0.75rem 1rem' : '0.75rem 2rem',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid hsla(var(--text-main)/0.05)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {isMobile && (
              <button onClick={() => setSidebarOpen(true)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>
                <CmdIcon size={20} />
              </button>
            )}
            <div
              onClick={() => setActiveTab('dashboard')}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
            >
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'hsl(var(--text-muted))' }}>
                {church?.name} {impersonatedChurchId && <span style={{ color: 'hsl(var(--warning))', marginLeft: '4px' }}>(Support Mode)</span>}
              </span>
              <span style={{ color: 'hsla(var(--text-main)/0.1)' }}>/</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'white', textTransform: 'capitalize' }}>{activeTab}</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <div
              onClick={() => setShowCommandCenter(true)}
              className="glass-input"
              style={{
                width: isMobile ? '40px' : '320px',
                height: '36px',
                padding: isMobile ? '0' : '0.5rem 1rem',
                display: 'flex', alignItems: 'center',
                justifyContent: isMobile ? 'center' : 'flex-start',
                gap: '10px', color: 'hsl(var(--text-muted))', fontSize: '0.8rem', cursor: 'pointer',
                borderRadius: '10px', border: '1px solid hsla(var(--text-main)/0.1)'
              }}
            >
              <Search size={14} />
              {!isMobile && <span>Search workspace...</span>}
              {!isMobile && (
                <div style={{ marginLeft: 'auto', padding: '2px 5px', background: 'hsla(var(--text-main)/0.05)', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 900 }}>⌘K</div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {/* Notifications */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => {
                    setNotificationsOpen(!notificationsOpen);
                    setProfileMenuOpen(false);
                  }}
                  className="flex-center"
                  style={{
                    width: '36px', height: '36px', borderRadius: '10px',
                    background: notificationsOpen ? 'hsla(var(--p)/0.2)' : 'hsla(var(--text-main)/0.03)',
                    border: 'none', color: notificationsOpen ? 'hsl(var(--p))' : 'white', cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <Bell size={18} />
                  <span style={{
                    position: 'absolute', top: '8px', right: '8px',
                    width: '8px', height: '8px', background: 'hsl(var(--p))',
                    borderRadius: '50%', border: '2px solid hsl(var(--bg-main))'
                  }}></span>
                </button>

                <AnimatePresence>
                  {notificationsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      style={{
                        position: 'absolute', top: 'calc(100% + 10px)', right: 0,
                        width: '280px', background: 'hsl(var(--bg-card))',
                        border: '1px solid hsla(var(--text-main)/0.1)', borderRadius: '16px',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.3)', zIndex: 100,
                        padding: '1rem', backdropFilter: 'blur(20px)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
                        <BellRing size={16} color="hsl(var(--p))" />
                        <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>{t('header_notifications')}</span>
                      </div>

                      {subStatus?.isCancelled && (
                        <div
                          onClick={() => {
                            setActiveTab('settings');
                            setSettingsSection('billing');
                            setNotificationsOpen(false);
                          }}
                          style={{
                            padding: '1rem', background: 'hsla(var(--error)/0.1)', border: '1px solid hsla(var(--error)/0.2)',
                            borderRadius: '12px', marginBottom: '1rem', cursor: 'pointer', display: 'flex', gap: '12px'
                          }}
                        >
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'hsl(var(--error))', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Shield size={16} color="white" />
                          </div>
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'white' }}>Reactivate Subscription</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>Avoid service interruption on {subStatus.subscriptionEndDate?.toLocaleDateString()}</div>
                          </div>
                        </div>
                      )}
                      <div style={{
                        padding: '2rem 1rem', textAlign: 'center',
                        background: 'hsla(var(--text-main)/0.02)', borderRadius: '12px',
                        border: '1px dashed hsla(var(--text-main)/0.1)'
                      }}>
                        <div style={{ color: 'hsl(var(--text-muted))', fontSize: '0.75rem' }}>{t('header_no_notifications')}</div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div style={{ height: '20px', width: '1px', background: 'hsla(var(--text-main)/0.1)' }} />

              {/* Profile */}
              <div style={{ position: 'relative' }}>
                <div
                  onClick={() => {
                    setProfileMenuOpen(!profileMenuOpen);
                    setNotificationsOpen(false);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
                >
                  <div style={{
                    width: '32px', height: '32px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--primary), var(--primary-light))',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 900, fontSize: '0.75rem', color: 'white'
                  }}>
                    {profile.full_name?.charAt(0) || 'U'}
                  </div>
                  {!isMobile && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{profile.full_name}</span>
                      <ChevronDown size={14} color="hsl(var(--text-muted))" />
                    </div>
                  )}
                </div>

                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      style={{
                        position: 'absolute', top: 'calc(100% + 14px)', right: 0,
                        width: '240px', background: 'hsl(var(--bg-card))',
                        border: '1px solid hsla(var(--text-main)/0.1)', borderRadius: '16px',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.3)', zIndex: 100,
                        padding: '0.75rem', backdropFilter: 'blur(20px)'
                      }}
                    >
                      <div
                        onClick={() => { setActiveTab('dashboard'); setProfileMenuOpen(false); }}
                        style={{ padding: '0.5rem 0.5rem 0.75rem', marginBottom: '0.5rem', borderBottom: '1px solid hsla(var(--text-main)/0.05)', cursor: 'pointer' }}
                      >
                        <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'white' }}>{profile.full_name}</div>
                        <div style={{ fontSize: '0.7rem', color: 'hsl(var(--text-muted))' }}>{user?.primaryEmailAddress?.emailAddress}</div>
                      </div>

                      <button
                        onClick={() => { setActiveTab('dashboard'); setProfileMenuOpen(false); }}
                        style={profileMenuBtnStyle}
                      >
                        <LayoutDashboard size={16} />
                        <span>Homepage / Dashboard</span>
                      </button>

                      <button
                        onClick={() => {
                          setSettingsSection('user_profile');
                          setActiveTab('settings');
                          setProfileMenuOpen(false);
                        }}
                        style={profileMenuBtnStyle}
                      >
                        <User size={16} />
                        <span>{t('header_profile')}</span>
                      </button>

                      <button
                        onClick={() => {
                          setSettingsSection('grid');
                          setActiveTab('settings');
                          setProfileMenuOpen(false);
                        }}
                        style={profileMenuBtnStyle}
                      >
                        <SettingsIcon size={16} />
                        <span>{t('header_preferences')}</span>
                      </button>

                      {/* Admin Toggle */}
                      {isAdmin && (
                        <button
                          onClick={() => setViewingAdminPanel(true)}
                          style={{
                            background: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.3)',
                            color: '#60a5fa', padding: '0.4rem 0.8rem', borderRadius: '8px', cursor: 'pointer',
                            fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', margin: '0.5rem 0'
                          }}
                        >
                          <Crown size={14} /> Admin Portal
                        </button>
                      )}

                      <div style={{ height: '1px', background: 'hsla(var(--text-main)/0.05)', margin: '0.5rem 0' }} />

                      <button
                        onClick={async () => {
                          await signOut();
                          setProfile(null);

                        }}
                        style={{ ...profileMenuBtnStyle, color: '#ef4444' }}
                      >
                        <LogOut size={16} />
                        <span>{t('header_signout')}</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* ── CONTENT AREA ── */}
        <div style={{ flex: 1, position: 'relative' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              style={{ height: '100%' }}
            >
              {(() => {
                const userRole = profile?.role || 'viewer';
                const cid = church?.id || 'storehouse-admin-church';
                const cname = church?.name || 'Storehouse Sanctuary';
                const cplan = church?.plan || 'enterprise';
                return (
                  <ErrorBoundary>
                    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--primary)', borderRadius: '50%', borderTopColor: 'transparent' }} /></div>}>
                      {activeTab === 'dashboard' && <Dashboard setActiveTab={setActiveTab} churchId={cid} userRole={userRole} />}
                      {activeTab === 'accounting' && <FundAccounting churchId={cid} userRole={userRole} />}
                      {activeTab === 'members' && <MemberPortal churchId={cid} userRole={userRole} memberLimit={subStatus?.memberLimit} />}
                      {activeTab === 'payroll' && <Payroll churchId={cid} />}
                      {activeTab === 'reports' && <Reports churchId={cid} userRole={userRole} />}
                      {activeTab === 'departments' && <Departments setActiveTab={setActiveTab} churchId={cid} userRole={userRole} />}
                      {activeTab === 'expenses' && <Expenses setActiveTab={setActiveTab} churchId={cid} userRole={userRole} />}
                      {activeTab === 'reimbursements' && <Reimbursements churchId={cid} userRole={profile?.role} userName={profile?.full_name} />}
                      {activeTab === 'events' && <Events churchId={cid} userRole={profile?.role} userName={profile?.full_name} userEmail={user?.primaryEmailAddress?.emailAddress || ''} />}
                      {activeTab === 'budget' && <Budget setActiveTab={setActiveTab} churchId={cid} userRole={profile?.role} />}
                      {activeTab === 'tax' && <TaxCompliance churchId={cid} churchName={cname} userRole={userRole} />}
                      {activeTab === 'settings' && <Settings churchData={church || { id: cid, name: cname, plan: cplan }} onUpdateChurch={handleUpdateChurch} initialSection={settingsSection} profile={profile} />}
                      {activeTab === 'pricing' && <Pricing currentPlan={cplan} churchId={cid} onUpgradeSuccess={() => fetchProfile(supabaseId)} />}
                    </Suspense>
                  </ErrorBoundary>
                );
              })()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ── SIGNUP SUCCESS TOAST ── */}
        <AnimatePresence>
          {showSignupSuccess && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass"
              style={{
                position: 'fixed', bottom: '2rem', right: '2rem', zIndex: 1000,
                padding: '1.25rem 2rem', borderRadius: '18px', border: '1px solid hsl(var(--success))',
                background: 'hsla(var(--success)/0.1)', display: 'flex', alignItems: 'center', gap: '1rem'
              }}
            >
              <div style={{ padding: '8px', background: 'hsl(var(--success))', borderRadius: '50%', display: 'flex' }}>
                <CheckCircle2 size={18} color="white" />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>Welcome to Storehouse!</div>
                <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))' }}>Your account is verified. Ready to grow?</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── COMMAND CENTER MODAL ── */}
        <AnimatePresence>
          {showCommandCenter && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCommandCenter(false)}
              style={{
                position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)',
                backdropFilter: 'blur(8px)', zIndex: 1000, padding: '20vh 1rem'
              }}
            >
              <motion.div
                initial={{ scale: 0.95, y: -20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: -20 }}
                onClick={e => e.stopPropagation()}
                className="glass-card"
                style={{
                  maxWidth: '640px', margin: '0 auto', padding: '0', borderRadius: '20px',
                  overflow: 'hidden', border: '1px solid hsla(var(--text-main)/0.15)'
                }}
              >
                <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid hsla(var(--text-main)/0.1)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <Search size={22} color="var(--primary)" />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search modules or settings..."
                    style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.1rem', width: '100%', outline: 'none' }}
                  />
                  <div style={{ padding: '4px 8px', background: 'hsla(var(--text-main)/0.05)', borderRadius: '6px', fontSize: '0.6rem', color: 'var(--text-muted)' }}>ESC</div>
                </div>
                <div style={{ padding: '1rem', maxHeight: '70vh', overflowY: 'auto' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem', padding: '0 0.5rem' }}>Jump to Module</div>
                  {[
                    { id: 'dashboard', label: 'Dashboard', icon: CmdIcon },
                    { id: 'accounting', label: 'Accounting', icon: CmdIcon },
                    { id: 'members', label: 'Members', icon: CmdIcon },
                    { id: 'payroll', label: 'Payroll', icon: CmdIcon },
                    { id: 'reports', label: 'Reports', icon: CmdIcon },
                    { id: 'expenses', label: 'Expenses', icon: CmdIcon },
                    { id: 'budget', label: 'Budget', icon: CmdIcon },
                    { id: 'settings', label: 'Settings', icon: CmdIcon }
                  ].filter(m => m.label.toLowerCase().includes(searchQuery.toLowerCase())).map(mod => (
                    <div
                      key={mod.id}
                      className="btn-ghost"
                      onClick={() => { setActiveTab(mod.id); setShowCommandCenter(false); }}
                      style={{
                        width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem',
                        border: 'none', borderRadius: '10px', cursor: 'pointer', gap: '12px',
                        background: 'transparent'
                      }}
                    >
                      <mod.icon size={16} color="var(--primary-light)" /> {mod.label}
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── AI SMART BOARD ── */}
        <AISmartBoard isOpen={showAIBoard} onClose={() => setShowAIBoard(false)} profile={profile} />

        {/* ── AI FLOATING BUTTON ── */}
        {!viewingAdminPanel && profile && (
          <button
            onClick={() => setShowAIBoard(true)}
            style={{
              position: 'fixed',
              bottom: '2rem',
              right: '2rem',
              width: '56px',
              height: '56px',
              borderRadius: '28px',
              background: 'linear-gradient(135deg, #6366f1, #a855f7)',
              border: 'none',
              boxShadow: '0 10px 25px -5px rgba(99, 102, 241, 0.5), 0 8px 10px -6px rgba(99, 102, 241, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              cursor: 'pointer',
              zIndex: 9999,
              transition: 'transform 0.2s'
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            <CmdIcon size={24} />
          </button>
        )}

      </main>
    </div>
  );
}

export default App;
