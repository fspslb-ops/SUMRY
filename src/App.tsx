/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  signInAnonymously,
  User 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  getDoc, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  serverTimestamp, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './firebase';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Product, 
  UserProfile, 
  Quotation, 
  QuotationItem, 
  QuotationStatus,
  UserRole, 
  OperationType 
} from './types';
import { handleFirestoreError } from './utils';
import { 
  LayoutGrid, 
  Plus, 
  RefreshCw,
  LogOut, 
  ShoppingCart, 
  CheckCircle, 
  XCircle, 
  Clock, 
  MapPin, 
  ChevronLeft, 
  ChevronRight, 
  FileText, 
  Settings, 
  Users, 
  Package, 
  List,
  Trash2, 
  Edit, 
  ExternalLink,
  Search,
  Filter,
  X,
  Info,
  Camera,
  Loader2,
  ShieldCheck,
  HelpCircle,
  AlertTriangle,
  Bell,
  Eye,
  EyeOff,
  Download,
  Boxes,
  Layout,
  Star,
  ArrowRight,
  Menu,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Components ---

const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'error' | 'info', onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const colors = {
    success: 'bg-emerald-500',
    error: 'bg-rose-500',
    info: 'bg-brand-green'
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 50 }}
      className={`fixed bottom-8 right-8 ${colors[type]} text-white px-6 py-4 rounded-2xl shadow-2xl z-[100] flex items-center gap-3 font-bold`}
    >
      {type === 'error' ? <AlertTriangle size={20} /> : <Bell size={20} />}
      {message}
      <button onClick={onClose} className="ml-4 hover:opacity-70">
        <XCircle size={18} />
      </button>
    </motion.div>
  );
};

const ConfirmModal = ({ 
  isOpen, 
  title, 
  message, 
  onConfirm, 
  onCancel 
}: { 
  isOpen: boolean, 
  title: string, 
  message: string, 
  onConfirm: () => void, 
  onCancel: () => void 
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl border border-stone-100"
      >
        <div className="w-16 h-16 bg-brand-orange/10 rounded-2xl flex items-center justify-center text-brand-orange mb-6">
          <AlertTriangle size={32} />
        </div>
        <h3 className="text-2xl font-bold text-brand-green mb-2 tracking-tight">{title}</h3>
        <p className="text-stone-500 mb-8 leading-relaxed">{message}</p>
        <div className="flex gap-4">
          <button 
            onClick={onCancel}
            className="flex-1 py-4 rounded-2xl font-bold text-stone-400 hover:bg-stone-50 transition-all"
          >
            Cancel
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 bg-brand-orange text-white py-4 rounded-2xl font-bold shadow-xl shadow-brand-orange/20 hover:bg-brand-orange/90 transition-all"
          >
            Confirm
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const ErrorBoundary = ({ children }: { children: React.ReactNode }) => {
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      setHasError(true);
      try {
        setError(JSON.parse(event.error.message));
      } catch {
        setError(event.error);
      }
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (hasError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-lg w-full border border-red-100">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Something went wrong</h2>
          <p className="text-gray-600 mb-6 font-medium">
            The application encountered an error. Please try refreshing the page.
          </p>
          {error && (
            <div className="bg-gray-900 text-gray-300 p-4 rounded-lg overflow-auto max-h-64 text-xs font-mono">
              <pre>{JSON.stringify(error, null, 2)}</pre>
            </div>
          )}
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 w-full bg-red-600 text-white py-3 rounded-xl font-semibold hover:bg-red-700 transition-colors"
          >
            Refresh App
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const LoadingScreen = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50">
    <motion.div 
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      className="w-12 h-12 border-4 border-stone-200 border-t-brand-green rounded-full mb-4"
    />
    <p className="text-stone-500 font-medium tracking-tight">Initializing SalesPro...</p>
  </div>
);

const LoginScreen = ({ onGuestLogin }: { onGuestLogin: () => void }) => {
  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-green p-4">
      <div className="max-w-md w-full p-6 md:p-8 bg-white rounded-3xl shadow-2xl border border-white/10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 md:w-20 md:h-20 bg-brand-green text-white rounded-[1.5rem] md:rounded-[2rem] mb-6 shadow-xl relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent"></div>
            <div className="relative flex items-center justify-center">
              <div className="w-10 h-10 md:w-12 md:h-12 border-4 border-white rotate-45 flex items-center justify-center">
                <span className="text-2xl md:text-3xl font-black -rotate-45 text-brand-orange">S</span>
              </div>
            </div>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-brand-green tracking-tight">SalesPro Gallery</h1>
          <p className="text-sm md:text-base text-stone-500 mt-2 italic font-serif">Precision tools for the modern salesperson</p>
        </div>
        
        <div className="space-y-4">
          <button 
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-brand-green text-white py-4 rounded-2xl font-semibold hover:bg-brand-green/90 transition-all active:scale-95 shadow-lg shadow-brand-green/20"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" />
            Sign in with Google
          </button>

          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-stone-100"></div>
            <span className="flex-shrink mx-4 text-[10px] font-bold text-stone-300 uppercase tracking-widest">OR</span>
            <div className="flex-grow border-t border-stone-100"></div>
          </div>

          <button 
            onClick={onGuestLogin}
            className="w-full flex items-center justify-center gap-3 bg-stone-100 text-stone-600 py-4 rounded-2xl font-semibold hover:bg-stone-200 transition-all active:scale-95"
          >
            Sign in as Guest
          </button>
        </div>
        
        <p className="mt-8 text-center text-[10px] text-stone-400 uppercase tracking-widest font-mono">
          Authorized Personnel Only
        </p>
      </div>
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState('gallery');
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        if (firebaseUser.isAnonymous) {
          setProfile({
            uid: firebaseUser.uid,
            email: 'guest@salespro.internal',
            role: 'guest',
            name: 'Guest User'
          });
        } else {
          // Check if profile exists, if not create as salesperson (default)
          const profileRef = doc(db, 'users', firebaseUser.uid);
          const profileSnap = await getDoc(profileRef);
          
          if (profileSnap.exists()) {
            setProfile(profileSnap.data() as UserProfile);
          } else {
            // Default admin for the first user (fspslb@gmail.com)
            const isAdmin = firebaseUser.email === 'fspslb@gmail.com';
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              role: isAdmin ? 'admin' : 'sales',
              name: firebaseUser.displayName || 'New User'
            };
            await setDoc(profileRef, newProfile);
            setProfile(newProfile);
          }
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!profile) return;

    // Products
    const productsUnsub = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'products'));

    // Quotations (Only for non-guests)
    let quotationsUnsub = () => {};
    if (profile.role !== 'guest') {
      let q;
      if (profile.role === 'admin') {
        q = query(collection(db, 'quotations'), orderBy('createdAt', 'desc'));
      } else {
        q = query(collection(db, 'quotations'), where('salespersonEmail', '==', profile.email), orderBy('createdAt', 'desc'));
      }
      quotationsUnsub = onSnapshot(q, (snapshot) => {
        setQuotations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Quotation)));
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'quotations'));
    }

    // Users (Admin only)
    let usersUnsub = () => {};
    if (profile.role === 'admin') {
      usersUnsub = onSnapshot(collection(db, 'users'), (snapshot) => {
        setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'users'));
    }

    return () => {
      productsUnsub();
      quotationsUnsub();
      usersUnsub();
    };
  }, [profile]);

  // Seed Products (Disabled)
  useEffect(() => {
    // Seeding disabled to allow for an empty catalog
  }, []);

  const handleGuestLogin = async () => {
    try {
      await signInAnonymously(auth);
    } catch (error) {
      showToast('Failed to sign in as guest', 'error');
      console.error(error);
    }
  };

  if (loading) return <LoadingScreen />;
  if (!profile && !user) return <LoginScreen onGuestLogin={handleGuestLogin} />;
  if (!profile) return <LoadingScreen />; // Waiting for profile to load after auth

  return (
    <ErrorBoundary>
      {toast && (
        <AnimatePresence>
          <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
          />
        </AnimatePresence>
      )}
      <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
        {/* Sidebar / Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 md:top-0 md:bottom-auto md:w-24 md:h-screen bg-brand-green text-stone-400 flex md:flex-col items-center justify-between p-3 md:p-6 z-50 shadow-[0_-10px_40px_rgba(0,0,0,0.2)] md:shadow-2xl border-t md:border-t-0 md:border-r border-white/5">
          <div className="hidden md:flex flex-col items-center gap-10 mb-10">
            <div className="w-14 h-14 bg-white text-brand-green rounded-2xl flex items-center justify-center shadow-2xl relative overflow-hidden group cursor-pointer">
              <div className="absolute inset-0 bg-brand-orange/5 group-hover:bg-brand-orange/10 transition-colors"></div>
              <div className="relative w-9 h-9 border-2 border-brand-green rotate-45 flex items-center justify-center group-hover:scale-110 transition-transform">
                <span className="text-xl font-black -rotate-45 text-brand-orange">S</span>
              </div>
            </div>
          </div>
          
          <div className="flex md:flex-col items-center gap-2 md:gap-10 flex-1 justify-around md:justify-center w-full">
            <NavIcon 
              icon={<Package size={24} />} 
              active={activeTab === 'gallery'} 
              onClick={() => setActiveTab('gallery')} 
              label="Gallery"
            />
            {profile.role !== 'guest' && (
              <NavIcon 
                icon={<ShieldCheck size={24} />} 
                active={activeTab === 'warranty'} 
                onClick={() => setActiveTab('warranty')} 
                label="Warranty"
              />
            )}
            {profile.role !== 'guest' && (profile.role === 'admin' || quotations.length > 0) && (
              <NavIcon 
                icon={<FileText size={24} />} 
                active={activeTab === 'quotations'} 
                onClick={() => setActiveTab('quotations')} 
                label="Quotes"
              />
            )}
            <NavIcon 
              icon={<HelpCircle size={24} />} 
              active={activeTab === 'faq'} 
              onClick={() => setActiveTab('faq')} 
              label="Reference"
            />
            {profile.role === 'admin' && (
              <>
                <NavIcon 
                  icon={<Users size={24} />} 
                  active={activeTab === 'users'} 
                  onClick={() => setActiveTab('users')} 
                  label="Users"
                />
                <NavIcon 
                  icon={<Layout size={24} />} 
                  active={activeTab === 'admin-slideshow'} 
                  onClick={() => setActiveTab('admin-slideshow')} 
                  label="Slideshow"
                />
                <NavIcon 
                  icon={<Package size={24} />} 
                  active={activeTab === 'admin-bundles'} 
                  onClick={() => setActiveTab('admin-bundles')} 
                  label="Bundles"
                />
                <NavIcon 
                  icon={<Settings size={24} />} 
                  active={activeTab === 'admin-products'} 
                  onClick={() => setActiveTab('admin-products')} 
                  label="Manage"
                />
              </>
            )}
          </div>

          <button 
            onClick={() => signOut(auth)}
            className="p-3 rounded-xl hover:bg-stone-800 hover:text-white transition-all"
            title="Sign Out"
          >
            <LogOut size={24} />
          </button>
        </nav>

        {/* Main Content */}
        <main className="md:ml-24 pb-32 md:pb-0 min-h-screen relative">
          <AnimatePresence mode="wait">
            {activeTab === 'gallery' && (
              <motion.div 
                key="gallery"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="relative"
              >
                <ProductGallery products={products} profile={profile} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'bundles' && (
              <motion.div 
                key="bundles"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <BundleGallery products={products} profile={profile} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'warranty' && (
              <motion.div 
                key="warranty"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <WarrantyChecker showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'quotations' && (
              <motion.div 
                key="quotations"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <QuotationList quotations={quotations} profile={profile} products={products} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'faq' && (
              <motion.div 
                key="faq"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <FAQSection />
              </motion.div>
            )}
            {activeTab === 'users' && profile.role === 'admin' && (
              <motion.div 
                key="users"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <UserManagement users={users} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'admin-products' && profile.role === 'admin' && (
              <motion.div 
                key="admin-products"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <ProductManagement products={products} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'admin-bundles' && profile.role === 'admin' && (
              <motion.div 
                key="admin-bundles"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <BundleManagement products={products} showToast={showToast} />
              </motion.div>
            )}
            {activeTab === 'admin-slideshow' && profile.role === 'admin' && (
              <motion.div 
                key="admin-slideshow"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <SlideshowManagement products={products} showToast={showToast} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </ErrorBoundary>
  );
}

function WarrantyChecker({ showToast }: { showToast: (m: string, t?: any) => void }) {
  const [serial, setSerial] = useState('');
  const [activeSerial, setActiveSerial] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const checkWarranty = async () => {
    if (!serial) return;
    
    setLoading(true);
    setActiveSerial(null);
    
    // Simulate a small delay for the "Check" effect
    setTimeout(() => {
      setActiveSerial(serial);
      setLoading(false);
    }, 800);
  };

  const certificateUrl = activeSerial 
    ? `https://sumrylebanon.com/certificate.php?serial_number=${activeSerial}`
    : null;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="text-center mb-12">
        <h2 className="text-4xl font-bold text-brand-green tracking-tight mb-4">Warranty & Certificate</h2>
        <p className="text-stone-500 font-serif italic">Enter your product serial number to verify coverage and view certificate</p>
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-stone-200">
        <div className="flex gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" size={20} />
            <input 
              type="text" 
              value={serial}
              onChange={e => setSerial(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && checkWarranty()}
              placeholder="Enter Serial Number (e.g. 1656003240700586)"
              className="w-full pl-12 pr-4 py-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-brand-green outline-none transition-all font-mono"
            />
          </div>
          <button 
            onClick={checkWarranty}
            disabled={loading}
            className="px-8 bg-brand-green text-white rounded-2xl font-bold hover:bg-brand-green/90 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <ShieldCheck size={20} />}
            <span className="hidden sm:inline">Verify Certificate</span>
            <span className="sm:hidden">Verify</span>
          </button>
        </div>

        <AnimatePresence mode="wait">
          {certificateUrl && (
            <motion.div 
              key={activeSerial}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="flex justify-between items-center px-4">
                <h4 className="text-sm font-bold text-stone-400 uppercase tracking-widest">Certificate Result</h4>
                <a 
                  href={certificateUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-brand-green hover:underline flex items-center gap-1"
                >
                  Open in New Tab <ExternalLink size={12} />
                </a>
              </div>
              
              <div className="relative w-full aspect-[3/4] sm:aspect-video bg-stone-100 rounded-3xl border border-stone-200 overflow-hidden shadow-inner">
                <iframe 
                  src={certificateUrl || undefined}
                  className="w-full h-full border-none"
                  title="Product Certificate"
                  onLoad={() => setLoading(false)}
                />
              </div>
              
              <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-start gap-3">
                <Info size={18} className="text-amber-600 mt-0.5" />
                <p className="text-xs text-amber-800 leading-relaxed">
                  If the certificate does not appear above, it may be due to security restrictions on the provider's website. 
                  Please use the <strong>"Open in New Tab"</strong> link to view it directly.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function FAQSection() {
  const faqs = [
    {
      q: "What is an inverter and how does it work?",
      a: "An inverter converts DC power (from batteries or solar panels) into AC power (used by home appliances)."
    },
    {
      q: "How do I choose the right inverter for my needs?",
      a: "Calculate your total peak load and choose an inverter with a continuous power rating that exceeds it by at least 20%."
    },
    {
      q: "What warranty is offered on Sumry inverters?",
      a: "Standard warranty is 1-2 years depending on the model, extendable up to 5 years."
    },
    {
      q: "Can Sumry inverters be used for commercial purposes?",
      a: "Yes, our high-capacity hybrid models are designed for both residential and commercial applications."
    }
  ];

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-brand-green tracking-tight mb-4">Knowledge Base</h2>
        <p className="text-stone-500 font-serif italic">Quick answers to common questions about Sumry solutions</p>
      </div>

      <div className="space-y-4">
        {faqs.map((faq, i) => (
          <details key={i} className="group bg-white rounded-3xl border border-stone-200 overflow-hidden transition-all hover:border-brand-green/30">
            <summary className="p-6 cursor-pointer flex items-center justify-between list-none">
              <span className="text-lg font-bold text-brand-green">{faq.q}</span>
              <Plus className="text-stone-400 group-open:rotate-45 transition-transform" size={20} />
            </summary>
            <div className="px-6 pb-6 text-stone-600 leading-relaxed">
              {faq.a}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function NavIcon({ icon, active, onClick, label }: { icon: React.ReactNode, active: boolean, onClick: () => void, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`relative p-2.5 md:p-4 rounded-xl md:rounded-2xl transition-all group flex flex-col items-center gap-1 ${active ? 'bg-brand-orange text-white shadow-xl shadow-brand-orange/20 scale-110' : 'text-stone-400 hover:bg-white/10 hover:text-stone-200'}`}
    >
      <div className="relative">
        {icon}
        {active && (
          <motion.div 
            layoutId="nav-active"
            className="absolute -inset-2 bg-white/10 rounded-xl -z-10"
            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
          />
        )}
      </div>
      <span className="text-[8px] md:hidden font-bold uppercase tracking-widest">{label}</span>
      <span className="absolute left-full ml-6 px-3 py-1.5 bg-brand-green border border-white/10 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-all translate-x-[-10px] group-hover:translate-x-0 whitespace-nowrap hidden md:block shadow-2xl">
        {label}
      </span>
    </button>
  );
}

// --- Dashboard Components ---

function HeroSlider({ products, allProducts, onSelect }: { products: Product[], allProducts: Product[], onSelect: (p: Product) => void }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (products.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % products.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [products.length]);

  if (products.length === 0) return null;

  const currentProduct = products[current];

  return (
    <div className="relative h-[400px] md:h-[500px] lg:h-[600px] w-full overflow-hidden bg-stone-900 rounded-[2.5rem] mb-12 group">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentProduct.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
          className="absolute inset-0"
        >
          {/* Background Image */}
          <div className="absolute inset-0">
            <motion.img
              initial={{ scale: 1.1, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.5, ease: "easeOut" }}
              src={currentProduct.imageUrl || "https://picsum.photos/seed/hero/1920/1080"}
              alt={currentProduct.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
          </div>

          <div className="relative h-full flex items-center p-8 md:p-16 z-10">
            <div className="w-full max-w-7xl mx-auto">
              <div className="max-w-2xl space-y-6 text-left">
                {currentProduct.category !== 'Slideshow' && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4, duration: 0.6 }}
                  >
                    <h2 className="text-2xl md:text-5xl font-bold text-white tracking-tighter leading-[1.1] mb-6 drop-shadow-sm flex flex-wrap items-center gap-4">
                      {currentProduct.name}
                      {currentProduct.availability === 'Out of Stock' && (
                        <span className="bg-red-600 text-white px-3 py-1.5 md:px-6 md:py-3 rounded-xl font-black text-xs md:text-xl uppercase tracking-[0.2em] shadow-2xl transform -rotate-6 border-2 md:border-4 border-white inline-block">
                          Out of Stock
                        </span>
                      )}
                      {currentProduct.availability === 'Limited Stock' && (
                        <span className="bg-orange-500 text-white px-2 py-1 md:px-4 md:py-2 rounded-xl font-bold text-[10px] md:text-sm uppercase tracking-[0.1em] shadow-xl border-2 border-white inline-block">
                          Limited Stock
                        </span>
                      )}
                    </h2>
                    <p className="text-stone-200 text-sm md:text-base font-serif italic line-clamp-2 mb-8 max-w-xl drop-shadow-sm">
                      {currentProduct.description}
                    </p>

                    {currentProduct.isBundle && currentProduct.bundleItems && (
                      <div className="mb-8 space-y-3">
                        <p className="text-[10px] font-bold text-stone-300 uppercase tracking-widest">Included in Bundle:</p>
                        <div className="flex flex-wrap gap-2">
                          {currentProduct.bundleItems.map(id => {
                            const p = allProducts.find(prod => prod.id === id);
                            return p ? (
                              <span key={id} className="px-3 py-1.5 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-[10px] text-white font-medium">
                                {p.name}
                              </span>
                            ) : null;
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-4">
                      <button 
                        onClick={() => onSelect(currentProduct)}
                        className="bg-white text-brand-green px-10 py-5 rounded-2xl font-bold hover:bg-brand-orange hover:text-white transition-all shadow-2xl shadow-black/20 flex items-center gap-3 group/btn"
                      >
                        View Details
                        <ChevronRight size={20} className="group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {products.length > 1 && (
        <>
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-3 z-20">
            {products.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrent(idx)}
                className={`h-1.5 rounded-full transition-all ${idx === current ? 'w-8 bg-brand-green' : 'w-2 bg-stone-300 hover:bg-stone-400'}`}
              />
            ))}
          </div>
          <button 
            onClick={() => setCurrent(prev => (prev - 1 + products.length) % products.length)}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/80 backdrop-blur rounded-2xl text-brand-green opacity-0 group-hover:opacity-100 transition-all hover:bg-white shadow-lg"
          >
            <ChevronLeft size={24} />
          </button>
          <button 
            onClick={() => setCurrent(prev => (prev + 1) % products.length)}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/80 backdrop-blur rounded-2xl text-brand-green opacity-0 group-hover:opacity-100 transition-all hover:bg-white shadow-lg"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}
    </div>
  );
}

function ProductGallery({ products, profile, showToast }: { products: Product[], profile: UserProfile, showToast: (m: string, t?: any) => void }) {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const savedScrollPos = useRef(0);
  const [viewMode, setViewMode] = useState<'list' | 'slideshow'>('slideshow');
  const [cart, setCart] = useState<{ product: Product, quantity: number }[]>([]);
  const [isQuoting, setIsQuoting] = useState(false);
  const [customerInfo, setCustomerInfo] = useState({ name: '', company: '', phone: '', address: '', lat: 0, lng: 0 });
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState('All');
  const [selectedSeries, setSelectedSeries] = useState('All');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const categories = useMemo(() => {
    const cats = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.category).filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(cats))];
  }, [products]);

  const subcategories = useMemo(() => {
    const subs = products
      .filter(p => !p.isBundle && p.category !== 'Slideshow')
      .filter(p => selectedCategory === 'All' || p.category === selectedCategory)
      .map(p => p.subcategory)
      .filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(subs))];
  }, [products, selectedCategory]);

  const seriesOptions = useMemo(() => {
    const series = products
      .filter(p => !p.isBundle && p.category !== 'Slideshow' && (selectedCategory === 'All' || p.category === selectedCategory) && 
                   (selectedSubcategory === 'All' || p.subcategory === selectedSubcategory))
      .map(p => p.series)
      .filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(series))];
  }, [products, selectedCategory, selectedSubcategory]);

  const filteredProducts = useMemo(() => {
    return products
      .filter(p => {
        if (p.category === 'Slideshow') return false;
        // Non-admins only see non-hidden products, unless it's a featured item for the slideshow
        if (profile?.role !== 'admin' && p.hidden && !p.isFeatured) return false;

        const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                              p.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              (p.series && p.series.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
        const matchesSubcategory = selectedSubcategory === 'All' || p.subcategory === selectedSubcategory;
        const matchesSeries = selectedSeries === 'All' || p.series === selectedSeries;
        return matchesSearch && matchesCategory && matchesSubcategory && matchesSeries;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, searchQuery, selectedCategory, selectedSubcategory, selectedSeries, profile]);

  const handleQuickUpdate = async (id: string, updates: Partial<Product>) => {
    try {
      await updateDoc(doc(db, 'products', id), updates);
      showToast("Product updated.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const bundles = useMemo(() => filteredProducts.filter(p => p.isBundle), [filteredProducts]);
  const individualProducts = useMemo(() => {
    return filteredProducts.filter(p => !p.isBundle && p.category !== 'Slideshow');
  }, [filteredProducts]);

  const allFeaturedCandidates = useMemo(() => {
    return products.filter(p => {
      if (profile?.role !== 'admin' && p.hidden && !p.isFeatured) return false;
      return !p.isBundle;
    });
  }, [products, profile]);

  const featuredProducts = useMemo(() => {
    const featured = allFeaturedCandidates.filter(p => p.isFeatured);
    return featured.length > 0 ? featured : allFeaturedCandidates.slice(0, 5);
  }, [allFeaturedCandidates]);

  useEffect(() => {
    setSelectedProduct(null);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [selectedCategory, searchQuery]);

  const handleSelectProduct = (product: Product | null) => {
    if (product) {
      savedScrollPos.current = window.scrollY;
    }
    setSelectedProduct(product);
  };

  // Handle scroll restoration when leaving product details
  useEffect(() => {
    if (selectedProduct) {
      // Opening product: scroll to top
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      // Closing product: restore scroll
      if (savedScrollPos.current > 0) {
        const targetPos = savedScrollPos.current;
        let attempts = 0;
        const maxAttempts = 50;

        const restore = () => {
          window.scrollTo({ top: targetPos, behavior: 'instant' });
          
          const currentPos = window.scrollY;
          
          // If we haven't reached the target, keep trying
          if (Math.abs(currentPos - targetPos) > 2 && attempts < maxAttempts) {
            attempts++;
            setTimeout(() => requestAnimationFrame(restore), 20);
          } else {
            if (Math.abs(currentPos - targetPos) <= 2 || attempts >= maxAttempts) {
              savedScrollPos.current = 0;
            }
          }
        };

        const timer = setTimeout(() => {
          requestAnimationFrame(restore);
        }, 50);
        return () => clearTimeout(timer);
      }
    }
  }, [selectedProduct]);

  const addToCart = (product: Product, quantity: number) => {
    if (quantity <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + quantity } : item);
      }
      return [...prev, { product, quantity }];
    });
    setSelectedQuantity(1);
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const total = cart.reduce((acc, item) => {
    const priceAfterDiscount = item.product.price * (1 - item.product.discount / 100);
    return acc + (priceAfterDiscount * item.quantity);
  }, 0);

  const originalTotal = cart.reduce((acc, item) => {
    return acc + (item.product.price * item.quantity);
  }, 0);
  const totalSavings = originalTotal - total;

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setCustomerInfo(prev => ({ ...prev, lat: pos.coords.latitude, lng: pos.coords.longitude }));
      }, (err) => {
        console.error("Location error", err);
        alert("Could not get location. Please allow permissions.");
      });
    }
  };

  const submitQuotation = async () => {
    if (!customerInfo.name || cart.length === 0) {
      showToast("Please provide customer name and add products.", "error");
      return;
    }

    try {
      const quotationData = {
        salespersonId: profile.uid,
        salespersonEmail: profile.email,
        salespersonName: profile.name,
        customerName: customerInfo.name,
        companyName: customerInfo.company || "",
        phoneNumber: customerInfo.phone || "",
        address: customerInfo.address || "",
        ...(customerInfo.lat ? { location: { lat: customerInfo.lat, lng: customerInfo.lng } } : {}),
        items: cart.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
          priceAtTime: item.product.price,
          discountAtTime: item.product.discount
        })),
        totalBeforeExtra: total,
        status: 'pending',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'quotations'), quotationData);
      setCart([]);
      setCustomerInfo({ name: '', company: '', phone: '', address: '', lat: 0, lng: 0 });
      setIsQuoting(false);
      showToast("Quotation submitted for approval!", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quotations');
    }
  };

  return (
    <div className="flex flex-col bg-stone-50 relative">
      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-40"
            />
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-[85vw] max-w-xs bg-white shadow-2xl z-50 flex flex-col"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50">
                <div>
                  <h3 className="text-xl font-bold text-brand-green">Filters</h3>
                  <p className="text-xs text-stone-400 font-serif italic">Refine your search</p>
                </div>
                <button 
                  onClick={() => setIsSidebarOpen(false)}
                  className="p-2 hover:bg-stone-100 rounded-xl text-stone-400 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Categories */}
                <div>
                  <h4 className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-4">Categories</h4>
                  <div className="flex flex-col gap-2">
                    {categories.map(cat => (
                      <button
                        key={cat}
                        onClick={() => { setSelectedCategory(cat); setSelectedSubcategory('All'); setSelectedSeries('All'); }}
                        className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all ${
                          selectedCategory === cat 
                            ? 'bg-brand-green text-white shadow-lg shadow-brand-green/20' 
                            : 'bg-stone-50 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {cat}
                        {selectedCategory === cat && <CheckCircle size={16} />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subcategories */}
                {subcategories.length > 1 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-4">Subcategories</h4>
                    <div className="flex flex-col gap-2">
                      {subcategories.map(sub => (
                        <button
                          key={sub}
                          onClick={() => { setSelectedSubcategory(sub); setSelectedSeries('All'); }}
                          className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all ${
                            selectedSubcategory === sub 
                              ? 'bg-brand-orange text-white shadow-lg shadow-brand-orange/20' 
                              : 'bg-stone-50 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {sub}
                          {selectedSubcategory === sub && <CheckCircle size={16} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Series */}
                {seriesOptions.length > 1 && (
                  <div>
                    <h4 className="text-[10px] font-bold text-stone-400 uppercase tracking-[0.2em] mb-4">Series</h4>
                    <div className="flex flex-col gap-2">
                      {seriesOptions.map(ser => (
                        <button
                          key={ser}
                          onClick={() => setSelectedSeries(ser)}
                          className={`flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all ${
                            selectedSeries === ser 
                              ? 'bg-stone-800 text-white shadow-lg' 
                              : 'bg-stone-50 text-stone-600 hover:bg-stone-100'
                          }`}
                        >
                          {ser}
                          {selectedSeries === ser && <CheckCircle size={16} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-stone-100 bg-stone-50">
                <button 
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedSubcategory('All');
                    setSelectedSeries('All');
                    setIsSidebarOpen(false);
                  }}
                  className="w-full py-4 rounded-2xl font-bold text-stone-400 hover:text-brand-green hover:bg-white transition-all border border-transparent hover:border-stone-200"
                >
                  Reset All Filters
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1">
        {/* Header with Search & Filters */}
        <div className="sticky top-0 md:top-4 z-30 px-0 md:px-8 pointer-events-none mb-4">
          <div className="max-w-7xl mx-auto bg-white/90 backdrop-blur-md border-b md:border border-stone-200 p-3 md:p-6 rounded-none md:rounded-[2.5rem] shadow-xl flex flex-col md:flex-row gap-3 md:gap-6 items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2 md:gap-4 flex-1 w-full">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2.5 md:p-3 bg-stone-100 text-stone-600 rounded-xl md:rounded-2xl hover:bg-brand-green hover:text-white transition-all flex items-center gap-2 font-bold text-xs md:text-sm shrink-0 shadow-sm"
              >
                <Filter size={18} className="md:w-5 md:h-5" />
                <span className="hidden sm:inline">Filters</span>
              </button>
              <div className="flex-1 relative">
                <Search className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4 md:w-5 md:h-5" />
                <input 
                  type="text" 
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-10 md:pl-12 pr-4 py-2.5 md:py-3 bg-stone-50 border border-stone-200 rounded-xl md:rounded-2xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm md:text-base"
                />
              </div>
            </div>
            <div className="flex flex-col gap-2 w-full md:w-auto">
              <div className="flex items-center gap-2 md:gap-4 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                {profile.role !== 'guest' && (
                  <button 
                    onClick={() => setIsQuoting(true)}
                    className="relative p-2.5 md:p-3 bg-brand-orange text-white rounded-xl md:rounded-2xl shadow-lg shadow-brand-orange/20 hover:bg-brand-orange/90 transition-all flex items-center gap-2 font-bold text-xs md:text-sm shrink-0"
                  >
                    <ShoppingCart size={18} className="md:w-5 md:h-5" />
                    <span>Quotation</span>
                    {cart.length > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 md:w-6 md:h-6 bg-brand-green text-white rounded-full flex items-center justify-center text-[9px] md:text-[10px] border-2 border-white">
                        {cart.reduce((acc, item) => acc + item.quantity, 0)}
                      </span>
                    )}
                  </button>
                )}
                {profile.role !== 'guest' && <div className="h-6 md:h-8 w-px bg-stone-200 shrink-0" />}
                <div className="flex bg-stone-100 p-1 rounded-lg md:rounded-xl border border-stone-200 shrink-0">
                  <button 
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 md:p-2 rounded-md md:rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-brand-green shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                    title="List View"
                  >
                    <List size={18} className="md:w-5 md:h-5" />
                  </button>
                  <button 
                    onClick={() => setViewMode('slideshow')}
                    className={`p-1.5 md:p-2 rounded-md md:rounded-lg transition-all ${viewMode === 'slideshow' ? 'bg-white text-brand-green shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}
                    title="Gallery Slideshow"
                  >
                    <LayoutGrid size={18} className="md:w-5 md:h-5" />
                  </button>
                </div>
                <div className="h-6 md:h-8 w-px bg-stone-200 shrink-0" />
                <div className="flex gap-2 overflow-x-auto no-scrollbar shrink-0">
                  {selectedCategory !== 'All' && (
                    <span className="px-3 py-1.5 bg-brand-green/10 text-brand-green rounded-full text-[10px] md:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap">
                      {selectedCategory}
                      <button onClick={() => { setSelectedCategory('All'); setSelectedSubcategory('All'); setSelectedSeries('All'); }}><X size={12} /></button>
                    </span>
                  )}
                  {selectedSubcategory !== 'All' && (
                    <span className="px-3 py-1.5 bg-brand-orange/10 text-brand-orange rounded-full text-[10px] md:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap">
                      {selectedSubcategory}
                      <button onClick={() => { setSelectedSubcategory('All'); setSelectedSeries('All'); }}><X size={12} /></button>
                    </span>
                  )}
                  {selectedSeries !== 'All' && (
                    <span className="px-3 py-1.5 bg-stone-800/10 text-stone-800 rounded-full text-[10px] md:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap">
                      {selectedSeries}
                      <button onClick={() => setSelectedSeries('All')}><X size={12} /></button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row">
          {/* Main Product View */}
          <div className="flex-1 relative bg-white">
          <AnimatePresence mode="popLayout">
            {selectedProduct ? (
              <motion.div 
                key={selectedProduct.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="h-full w-full p-4 md:p-8 bg-white"
              >
                <div className="max-w-6xl mx-auto">
                  <button 
                    onClick={() => handleSelectProduct(null)}
                    className="flex items-center gap-2 text-stone-400 hover:text-brand-green transition-colors mb-8 group"
                  >
                    <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                    Back to Gallery
                  </button>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-16 items-start">
                    <div className="md:sticky md:top-4">
                      <div className="relative group bg-stone-50 rounded-3xl md:rounded-[3rem] p-6 md:p-12">
                        <div className="absolute -inset-4 bg-brand-green/5 rounded-[4rem] blur-3xl group-hover:bg-brand-green/10 transition-all hidden md:block" />
                        <img 
                          src={selectedProduct.imageUrl || "https://picsum.photos/seed/inverter/800/800"} 
                          alt={selectedProduct.name}
                          className="relative w-full aspect-square object-contain drop-shadow-xl md:drop-shadow-2xl"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>

                    <div className="space-y-6 md:space-y-10">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-4 md:mb-6">
                          <span className="px-3 py-1 md:px-4 md:py-1.5 bg-brand-orange/10 text-brand-orange text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em] rounded-full">
                            {selectedProduct.category || "General"}
                          </span>
                          <span className={`px-3 py-1 md:px-4 md:py-1.5 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em] rounded-full ${
                            selectedProduct.availability === 'Out of Stock' ? 'bg-rose-100 text-rose-600' :
                            selectedProduct.availability === 'Coming Soon' ? 'bg-amber-100 text-amber-600' :
                            'bg-emerald-100 text-emerald-600'
                          }`}>
                            {selectedProduct.availability || 'In Stock'}
                          </span>
                          {selectedProduct.isBundle && (
                            <span className="px-3 py-1 md:px-4 md:py-1.5 bg-brand-green/10 text-brand-green text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em] rounded-full">
                              Bundle Offer
                            </span>
                          )}
                        </div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-brand-green tracking-tighter leading-tight md:leading-none mb-2 md:mb-4">
                          {selectedProduct.name}
                        </h1>
                        <p className="text-sm md:text-lg font-serif italic text-stone-400">{selectedProduct.model}</p>
                      </div>

                      <div className="p-6 md:p-8 bg-stone-50 rounded-2xl md:rounded-[2rem] border border-stone-100">
                        <h3 className="text-xs md:text-sm font-bold text-brand-green uppercase tracking-widest mb-3 md:mb-4">Description</h3>
                        <p className="text-stone-600 leading-relaxed text-xs md:text-sm mb-4 md:mb-6">
                          {selectedProduct.description}
                        </p>

                        {selectedProduct.isBundle && selectedProduct.bundleItems && (
                          <div className="space-y-3 md:space-y-4 pt-4 md:pt-6 border-t border-stone-200">
                            <h4 className="text-[10px] md:text-xs font-bold text-brand-green uppercase tracking-widest">Included Products</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3">
                              {selectedProduct.bundleItems.map(id => {
                                const p = products.find(prod => prod.id === id);
                                return p ? (
                                  <div key={id} className="flex items-center gap-2 md:gap-3 p-2 md:p-3 bg-white rounded-xl border border-stone-100">
                                    <div className="w-8 h-8 md:w-10 md:h-10 bg-stone-50 rounded-lg p-1 shrink-0">
                                      <img src={p.imageUrl} alt={p.name} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs md:text-sm font-bold text-brand-green truncate">{p.name}</p>
                                      <p className="text-[9px] md:text-[10px] text-stone-400 font-serif italic truncate">{p.model}</p>
                                    </div>
                                  </div>
                                ) : null;
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col mb-6 md:mb-8">
                        {profile.role !== 'guest' ? (
                          <>
                            <div className="flex items-baseline gap-4 md:gap-6">
                              <span className="text-3xl md:text-5xl font-bold text-brand-green">
                                ${(selectedProduct.price * (1 - selectedProduct.discount / 100)).toLocaleString()}
                              </span>
                              {selectedProduct.discount > 0 && (
                                <span className="text-xl md:text-2xl text-stone-300 line-through">
                                  ${selectedProduct.price.toLocaleString()}
                                </span>
                              )}
                            </div>
                            {selectedProduct.discount > 0 && (
                              <div className="mt-1 md:mt-2">
                                <span className="px-2 py-0.5 md:px-3 md:py-1 bg-brand-orange text-white text-[10px] md:text-xs font-bold rounded-lg shadow-lg shadow-brand-orange/20">
                                  Save ${(selectedProduct.price * (selectedProduct.discount / 100)).toLocaleString()}
                                </span>
                              </div>
                            )}
                          </>
                        ) : (
                          <button 
                            onClick={() => signOut(auth)}
                            className="py-4 px-6 bg-stone-100 rounded-2xl border border-stone-200 w-full text-left group/signin"
                          >
                            <p className="text-stone-400 font-serif italic text-lg group-hover/signin:text-brand-orange transition-colors">Sign in for pricing</p>
                          </button>
                        )}
                      </div>

                      {profile.role !== 'guest' && (
                        <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
                          <div className="flex items-center bg-stone-100 rounded-xl md:rounded-2xl p-1 border border-stone-200 w-full sm:w-auto justify-between sm:justify-start">
                            <button 
                              onClick={() => setSelectedQuantity(Math.max(1, selectedQuantity - 1))}
                              className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors text-lg md:text-xl"
                            >
                              -
                            </button>
                            <span className="w-10 md:w-14 text-center font-bold text-brand-green text-lg md:text-xl">{selectedQuantity}</span>
                            <button 
                              onClick={() => setSelectedQuantity(selectedQuantity + 1)}
                              className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors text-lg md:text-xl"
                            >
                              +
                            </button>
                          </div>
                          <button 
                            onClick={() => {
                              addToCart(selectedProduct, selectedQuantity);
                              showToast(`${selectedProduct.name} added to quotation`, "success");
                            }}
                            className="flex-1 bg-brand-green text-white py-4 md:py-5 px-6 md:px-10 rounded-xl md:rounded-2xl font-bold text-lg md:text-xl shadow-2xl shadow-brand-green/20 hover:bg-brand-green/90 transition-all flex items-center justify-center gap-3 md:gap-4"
                          >
                            <ShoppingCart size={24} className="md:w-7 md:h-7" />
                            Add to Quotation
                          </button>
                        </div>
                      )}

                      {selectedProduct.datasheetUrl && (
                        <a 
                          href={selectedProduct.datasheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-3 w-full py-4 border-2 border-stone-100 rounded-2xl text-stone-500 font-bold hover:border-brand-green/30 hover:text-brand-green transition-all"
                        >
                          <FileText size={20} />
                          Download Datasheet
                        </a>
                      )}

                      {selectedProduct.manualUrl && (
                        <a 
                          href={selectedProduct.manualUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-3 w-full py-4 border-2 border-stone-100 rounded-2xl text-stone-500 font-bold hover:border-brand-green/30 hover:text-brand-green transition-all"
                        >
                          <FileText size={20} />
                          Download User Manual
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : viewMode === 'list' ? (
              <motion.div 
                key="list-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="p-4 md:p-8"
              >
                <div className="max-w-5xl mx-auto space-y-3 md:space-y-4">
                  {filteredProducts.map((product) => (
                    <div 
                      key={product.id}
                      onClick={() => handleSelectProduct(product)}
                      className="group flex flex-col sm:flex-row items-start sm:items-center gap-4 md:gap-6 p-4 bg-white border border-stone-100 rounded-2xl md:rounded-3xl hover:border-brand-green/30 hover:shadow-xl hover:shadow-brand-green/5 transition-all cursor-pointer"
                    >
                      <div className="w-20 h-20 md:w-24 md:h-24 bg-stone-50 rounded-xl md:rounded-2xl p-2 flex-shrink-0 mx-auto sm:mx-0 relative overflow-hidden">
                        <img 
                          src={product.imageUrl || "https://picsum.photos/seed/inverter/100/100"} 
                          alt={product.name}
                          className="w-full h-full object-contain group-hover:scale-110 transition-transform"
                          referrerPolicy="no-referrer"
                        />
                        {product.availability === 'Out of Stock' && (
                          <div className="absolute inset-0 bg-white/40 backdrop-blur-[1px] flex items-center justify-center">
                            <span className="bg-red-600 text-white px-1 py-0.5 rounded text-[8px] font-bold uppercase tracking-tighter whitespace-nowrap shadow-lg border border-white">
                              Out of Stock
                            </span>
                          </div>
                        )}
                        {product.availability === 'Limited Stock' && (
                          <div className="absolute top-0 left-0 right-0 flex justify-center pt-1">
                            <span className="bg-orange-500 text-white px-1.5 py-0.5 rounded-b text-[7px] font-bold uppercase tracking-tighter whitespace-nowrap shadow-md border-x border-b border-white">
                              Limited Stock
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 w-full">
                        <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-1">
                          <h3 className="text-lg md:text-xl font-bold text-brand-green truncate">{product.name}</h3>
                          <span className="px-2 py-0.5 bg-stone-100 text-stone-400 text-[9px] md:text-[10px] font-bold uppercase tracking-widest rounded-full">
                            {product.category || "General"}
                          </span>
                        </div>
                        <p className="text-stone-400 font-serif italic text-xs md:text-sm mb-1 md:mb-2">{product.model}</p>
                        <p className="text-stone-500 text-xs md:text-sm line-clamp-1 mb-2 md:mb-3">{product.description}</p>
                        {product.isBundle && product.bundleItems && (
                          <div className="flex flex-wrap gap-1.5">
                            {product.bundleItems.map(id => {
                              const p = products.find(prod => prod.id === id);
                              return p ? (
                                <span key={id} className="text-[8px] md:text-[9px] bg-stone-50 text-stone-500 px-2 py-0.5 rounded-full border border-stone-100">
                                  {p.name}
                                </span>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center w-full sm:w-auto gap-4 flex-shrink-0 border-t sm:border-t-0 border-stone-50 pt-3 sm:pt-0">
                        <div className="flex flex-col items-start sm:items-end">
                          {profile.role !== 'guest' ? (
                            <>
                              <div className="text-xl md:text-2xl font-bold text-brand-green">
                                ${(product.price * (1 - product.discount / 100)).toLocaleString()}
                              </div>
                              {product.discount > 0 && (
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] md:text-xs text-stone-400 line-through">
                                    ${product.price.toLocaleString()}
                                  </span>
                                  <span className="text-[9px] md:text-[10px] font-bold text-brand-orange bg-brand-orange/10 px-1.5 py-0.5 rounded">
                                    -{product.discount}%
                                  </span>
                                </div>
                              )}
                            </>
                          ) : (
                            <button 
                              onClick={(e) => { e.stopPropagation(); signOut(auth); }}
                              className="text-stone-400 font-serif italic text-xs hover:text-brand-orange transition-colors"
                            >
                              Sign in for pricing
                            </button>
                          )}
                        </div>
                        {profile.role !== 'guest' && (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200" onClick={(e) => e.stopPropagation()}>
                              <button 
                                onClick={() => {
                                  const current = cart.find(i => i.product.id === product.id)?.quantity || 0;
                                  if (current > 0) updateCartQuantity(product.id, -1);
                                }}
                                className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors"
                              >
                                -
                              </button>
                              <span className="w-6 md:w-8 text-center text-xs font-bold text-brand-green">
                                {cart.find(i => i.product.id === product.id)?.quantity || 0}
                              </span>
                              <button 
                                onClick={() => addToCart(product, 1)}
                                className="w-7 h-7 md:w-8 md:h-8 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors"
                              >
                                +
                              </button>
                            </div>
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                addToCart(product, 1);
                              }}
                              className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl bg-stone-50 text-stone-300 hover:bg-brand-green hover:text-white transition-all shadow-sm"
                            >
                              <ShoppingCart size={18} className="md:w-5 md:h-5" />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {filteredProducts.length === 0 && (
                    <div className="text-center py-20">
                      <Package className="mx-auto text-stone-200 mb-4" size={64} />
                      <p className="text-stone-400 font-serif italic">No products found matching your criteria</p>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="slideshow-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="p-4 md:p-8"
              >
                <div className="max-w-7xl mx-auto space-y-16">
                  {/* Hero Slideshow */}
                  <HeroSlider products={featuredProducts} allProducts={products} onSelect={handleSelectProduct} />

                  {/* Bundle Offers Section */}
                  {bundles.length > 0 && (
                    <section>
                      <div className="flex flex-col sm:flex-row items-start sm:items-baseline justify-between mb-6 md:mb-8 gap-2">
                        <h3 className="text-xl md:text-2xl font-bold text-brand-green tracking-tight">Bundle Offers</h3>
                        <span className="text-stone-400 font-serif italic text-sm md:text-base">Special savings on packages</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
                        {bundles.map((product) => (
                          <div 
                            key={product.id}
                            onClick={() => handleSelectProduct(product)}
                            className="group bg-white border border-stone-100 rounded-2xl md:rounded-[2.5rem] overflow-hidden hover:border-brand-orange/30 hover:shadow-2xl hover:shadow-brand-orange/10 transition-all cursor-pointer flex flex-col"
                          >
                            <div className="aspect-video bg-stone-50 p-4 md:p-8 relative overflow-hidden shrink-0">
                              <img 
                                src={product.imageUrl || "https://picsum.photos/seed/bundle/400/225"} 
                                alt={product.name}
                                className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-700 ease-out"
                                referrerPolicy="no-referrer"
                              />
                              <div className="absolute top-3 right-3 md:top-6 md:right-6 bg-brand-orange text-white px-2.5 py-1 md:px-4 md:py-1.5 rounded-full text-[8px] md:text-[10px] font-bold uppercase tracking-[0.2em] shadow-xl shadow-brand-orange/20">
                                Save {product.discount}%
                              </div>
                              {product.availability === 'Out of Stock' && (
                                <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center z-10">
                                  <span className="bg-red-600 text-white px-4 py-2 rounded-xl font-black text-xs md:text-lg uppercase tracking-[0.2em] shadow-2xl transform -rotate-6 border-2 md:border-4 border-white">
                                    Out of Stock
                                  </span>
                                </div>
                              )}
                              {product.availability === 'Limited Stock' && (
                                <div className="absolute top-0 left-0 right-0 flex justify-center z-10">
                                  <span className="bg-orange-500 text-white px-3 py-1 md:px-5 md:py-2 rounded-b-2xl font-bold text-[8px] md:text-xs uppercase tracking-[0.1em] shadow-xl border-x-2 border-b-2 border-white">
                                    Limited Stock
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="p-5 md:p-10 flex-1 flex flex-col">
                              <div className="mb-4 md:mb-6">
                                <h4 className="text-base md:text-xl font-bold text-brand-green mb-1 md:mb-2 tracking-tight group-hover:text-brand-orange transition-colors">{product.name}</h4>
                                <p className="text-stone-400 font-serif italic text-[10px] md:text-sm">{product.model}</p>
                              </div>
                              
                              {product.bundleItems && (
                                <div className="mb-6 md:mb-10 space-y-2 md:space-y-4">
                                  <p className="text-[7px] md:text-[9px] font-bold text-stone-300 uppercase tracking-[0.3em]">Package Includes</p>
                                  <div className="flex flex-wrap gap-1.5 md:gap-2.5">
                                    {product.bundleItems.map(id => {
                                      const p = products.find(prod => prod.id === id);
                                      return p ? (
                                        <span key={id} className="text-[8px] md:text-[10px] bg-stone-50 text-stone-500 px-2 py-1 md:px-3 md:py-1.5 rounded-lg md:rounded-xl border border-stone-100 font-medium">
                                          {p.name}
                                        </span>
                                      ) : null;
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="mt-auto flex justify-between items-end">
                                <div className="flex flex-col">
                                  {profile.role !== 'guest' ? (
                                    <>
                                      <div className="text-xl md:text-3xl font-bold text-brand-green leading-none mb-1">
                                        ${(product.price * (1 - product.discount / 100)).toLocaleString()}
                                      </div>
                                      {product.discount > 0 && (
                                        <span className="text-[9px] md:text-xs text-stone-300 line-through font-medium">
                                          ${product.price.toLocaleString()}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); signOut(auth); }}
                                      className="text-stone-400 font-serif italic text-xs hover:text-brand-orange transition-colors"
                                    >
                                      Sign in for pricing
                                    </button>
                                  )}
                                </div>
                                {profile.role !== 'guest' && (
                                  <div className="flex items-center gap-2 md:gap-4">
                                    <div className="flex items-center bg-stone-50 rounded-xl p-1 border border-stone-100" onClick={(e) => e.stopPropagation()}>
                                      <button 
                                        onClick={() => {
                                          const current = cart.find(i => i.product.id === product.id)?.quantity || 0;
                                          if (current > 0) updateCartQuantity(product.id, -1);
                                        }}
                                        className="w-7 h-7 md:w-10 md:h-10 flex items-center justify-center text-stone-400 hover:text-brand-green transition-all rounded-lg hover:bg-white hover:shadow-sm"
                                      >
                                        -
                                      </button>
                                      <span className="w-6 md:w-10 text-center text-[10px] md:text-sm font-bold text-brand-green">
                                        {cart.find(i => i.product.id === product.id)?.quantity || 0}
                                      </span>
                                      <button 
                                        onClick={() => addToCart(product, 1)}
                                        className="w-7 h-7 md:w-10 md:h-10 flex items-center justify-center text-stone-400 hover:text-brand-green transition-all rounded-lg hover:bg-white hover:shadow-sm"
                                      >
                                        +
                                      </button>
                                    </div>
                                    <div 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        addToCart(product, 1);
                                      }}
                                      className="w-10 h-10 md:w-14 md:h-14 flex items-center justify-center rounded-xl md:rounded-2xl bg-brand-orange text-white hover:bg-brand-orange/90 transition-all shadow-lg shadow-brand-orange/20"
                                    >
                                      <ShoppingCart size={20} className="md:w-6 md:h-6" />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Product Offers Section */}
                  <section>
                    <div className="flex flex-col sm:flex-row items-start sm:items-baseline justify-between mb-6 md:mb-8 gap-2">
                      <h3 className="text-xl md:text-2xl font-bold text-brand-green tracking-tight">Product Offers</h3>
                      <span className="text-stone-400 font-serif italic text-sm md:text-base">Premium selection</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8">
                      {individualProducts.map((product) => (
                        <div 
                          key={product.id}
                          onClick={() => handleSelectProduct(product)}
                          className="group bg-white border border-stone-100 rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-6 hover:border-brand-green/30 hover:shadow-2xl hover:shadow-brand-green/5 transition-all cursor-pointer flex flex-col"
                        >
                          <div className="aspect-square bg-stone-50 rounded-[1.5rem] md:rounded-[2rem] p-6 md:p-8 mb-4 md:mb-6 relative overflow-hidden shrink-0">
                            <img 
                              src={product.imageUrl || undefined} 
                              alt={product.name}
                              className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-700 ease-out"
                              referrerPolicy="no-referrer"
                            />
                            {product.discount > 0 && (
                              <div className="absolute top-3 right-3 md:top-4 md:right-4 bg-brand-green text-white px-3 py-1 md:px-3 md:py-1 rounded-lg md:rounded-xl text-[10px] md:text-[10px] font-bold uppercase tracking-widest">
                                -{product.discount}%
                              </div>
                            )}
                            {product.availability === 'Out of Stock' && (
                              <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center z-10">
                                <span className="bg-red-600 text-white px-4 py-2 md:px-6 md:py-3 rounded-xl font-black text-xs md:text-xl uppercase tracking-[0.2em] shadow-2xl transform -rotate-12 border-2 md:border-4 border-white">
                                  Out of Stock
                                </span>
                              </div>
                            )}
                            {product.availability === 'Limited Stock' && (
                              <div className="absolute top-0 left-0 right-0 flex justify-center z-10">
                                <span className="bg-orange-500 text-white px-3 py-1.5 md:px-4 md:py-1.5 rounded-b-xl font-bold text-[9px] md:text-[10px] uppercase tracking-[0.1em] shadow-xl border-x-2 border-b-2 border-white">
                                  Limited Stock
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex-1 flex flex-col">
                            <h4 className="font-bold text-brand-green truncate mb-1 md:mb-1 text-base md:text-base tracking-tight group-hover:text-brand-orange transition-colors">{product.name}</h4>
                            <p className="text-stone-300 text-[9px] md:text-[10px] font-mono uppercase tracking-[0.2em] mb-4 md:mb-6 truncate">{product.model}</p>
                            
                            <div className="mt-auto flex flex-row justify-between items-end gap-3">
                              <div className="flex flex-col">
                                {profile.role !== 'guest' ? (
                                  <>
                                    <span className="font-bold text-brand-green text-xl md:text-xl leading-none">
                                      ${(product.price * (1 - product.discount / 100)).toLocaleString()}
                                    </span>
                                    {product.discount > 0 && (
                                      <span className="text-[10px] md:text-[10px] text-brand-orange font-bold mt-1">
                                        Save ${(product.price * (product.discount / 100)).toLocaleString()}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <button 
                                    onClick={() => signOut(auth)}
                                    className="text-stone-400 font-serif italic text-sm hover:text-brand-orange transition-colors"
                                  >
                                    Sign in for pricing
                                  </button>
                                )}
                              </div>
                              {profile.role !== 'guest' && (
                                <div className="flex items-center gap-2 md:gap-3 justify-end">
                                  <div className="flex items-center bg-stone-50 rounded-xl md:rounded-xl p-1 md:p-1 border border-stone-100" onClick={(e) => e.stopPropagation()}>
                                    <button 
                                      onClick={() => {
                                        const current = cart.find(i => i.product.id === product.id)?.quantity || 0;
                                        if (current > 0) updateCartQuantity(product.id, -1);
                                      }}
                                      className="w-8 h-8 md:w-8 md:h-8 flex items-center justify-center text-stone-400 hover:text-brand-green transition-all rounded-lg hover:bg-white"
                                    >
                                      -
                                    </button>
                                    <span className="w-8 md:w-8 text-center text-xs md:text-xs font-bold text-brand-green">
                                      {cart.find(i => i.product.id === product.id)?.quantity || 0}
                                    </span>
                                    <button 
                                      onClick={() => addToCart(product, 1)}
                                      className="w-8 h-8 md:w-8 md:h-8 flex items-center justify-center text-stone-400 hover:text-brand-green transition-all rounded-lg hover:bg-white"
                                    >
                                      +
                                    </button>
                                  </div>
                                  <div 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      addToCart(product, 1);
                                    }}
                                    className="w-10 h-10 md:w-11 md:h-11 flex items-center justify-center rounded-xl md:rounded-xl bg-stone-50 text-stone-300 group-hover:bg-brand-green group-hover:text-white transition-all shadow-sm"
                                  >
                                    <ShoppingCart size={18} className="md:w-5 md:h-5" />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {individualProducts.length === 0 && (
                      <div className="text-center py-20 bg-stone-50 rounded-[2.5rem] border border-dashed border-stone-200">
                        <Package className="mx-auto text-stone-200 mb-4" size={64} />
                        <p className="text-stone-400 font-serif italic">No products found matching your criteria</p>
                      </div>
                    )}
                  </section>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Cart Sidebar */}
        <div className="hidden md:flex w-full xl:w-96 bg-stone-50 border-t xl:border-t-0 xl:border-l border-stone-200 flex-col h-fit xl:sticky xl:top-32 shrink-0 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] xl:shadow-none z-20 xl:mr-4 xl:my-6 rounded-[2rem] xl:rounded-[3rem] border border-stone-200 overflow-hidden mt-12 xl:mt-0 mb-20 xl:mb-0">
          <div className="p-6 md:p-8 border-b border-stone-200 bg-white">
            <h2 className="text-xl md:text-2xl font-bold text-brand-green flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-brand-orange/10 flex items-center justify-center">
                <FileText className="text-brand-orange" size={22} />
              </div>
              Quotation
            </h2>
          </div>

          <div className="max-h-[500px] xl:max-h-[calc(100vh-350px)] overflow-y-auto p-6 md:p-8 space-y-6 custom-scrollbar">
            {cart.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center opacity-30 grayscale">
                <Package size={64} className="mb-6 text-stone-300" />
                <p className="text-sm font-serif italic text-stone-400">Your quotation is empty</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.product.id} className="bg-white p-5 rounded-[2rem] border border-stone-100 shadow-sm hover:shadow-md transition-all group">
                  <div className="flex gap-5">
                    <div className="w-20 h-20 bg-stone-50 rounded-2xl p-2 shrink-0 overflow-hidden">
                      <img 
                        src={item.product.imageUrl || undefined} 
                        className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-brand-green truncate text-sm md:text-base">{item.product.name}</h4>
                        <p className="text-[10px] md:text-xs text-stone-400 font-mono uppercase tracking-widest">{item.product.model}</p>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center bg-stone-50 rounded-lg p-0.5 border border-stone-100">
                          <button 
                            onClick={() => updateCartQuantity(item.product.id, -1)}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-stone-400 hover:text-brand-green hover:bg-white transition-all"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-brand-green">{item.quantity}</span>
                          <button 
                            onClick={() => updateCartQuantity(item.product.id, 1)}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-stone-400 hover:text-brand-green hover:bg-white transition-all"
                          >
                            +
                          </button>
                        </div>
                        <button 
                          onClick={() => removeFromCart(item.product.id)}
                          className="w-8 h-8 flex items-center justify-center text-stone-200 hover:text-red-500 hover:bg-red-50 transition-all rounded-lg"
                        >
                          <XCircle size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {cart.length > 0 && (
            <div className="p-8 bg-white border-t border-stone-200 space-y-6">
              <div className="flex justify-between items-end">
                <div className="flex flex-col">
                  <span className="text-stone-300 font-bold uppercase tracking-[0.2em] text-[10px] mb-1">Total Estimate</span>
                  <span className="text-3xl font-bold text-brand-green leading-none">${total.toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-stone-400 font-serif italic">Incl. VAT</div>
              </div>
              <button 
                onClick={() => setIsQuoting(true)}
                className="w-full bg-brand-orange text-white py-5 rounded-2xl font-bold shadow-xl shadow-brand-orange/20 hover:bg-brand-orange/90 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 group"
              >
                Proceed to Details
                <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quotation Modal */}
      <AnimatePresence>
        {isQuoting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsQuoting(false)}
              className="absolute inset-0 bg-brand-green/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-2xl h-full md:h-auto md:max-h-[90vh] md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 md:p-8 border-b border-stone-100 flex items-center justify-between shrink-0">
                <h2 className="text-xl md:text-3xl font-bold text-brand-green">Finalize Quotation</h2>
                <button onClick={() => setIsQuoting(false)} className="text-stone-300 hover:text-stone-500">
                  <XCircle size={28} className="w-7 h-7 md:w-8 md:h-8" />
                </button>
              </div>

              <div className="p-6 md:p-8 space-y-6 md:space-y-8 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-stone-400 flex items-center gap-1">
                      Customer Name <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="text"
                      required
                      placeholder="Full Name"
                      value={customerInfo.name}
                      onChange={e => setCustomerInfo(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-stone-400">Your Email (Locked)</label>
                    <input 
                      type="email"
                      readOnly
                      value={profile?.email || ''}
                      className="w-full px-4 py-3 bg-stone-100 border border-stone-200 rounded-xl outline-none text-sm text-stone-500 cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-stone-400">Company Name</label>
                    <input 
                      type="text"
                      placeholder="Optional"
                      value={customerInfo.company}
                      onChange={e => setCustomerInfo(prev => ({ ...prev, company: e.target.value }))}
                      className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-stone-400">Phone Number & Format</label>
                    <textarea 
                      placeholder="e.g. +123456789&#10;Add lines or points as needed"
                      value={customerInfo.phone}
                      onChange={e => setCustomerInfo(prev => ({ ...prev, phone: e.target.value }))}
                      rows={3}
                      className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none text-sm resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-stone-400">Address</label>
                    <input 
                      type="text"
                      placeholder="Street, City, Country"
                      value={customerInfo.address}
                      onChange={e => setCustomerInfo(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-stone-50 p-4 rounded-2xl border border-stone-200">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${customerInfo.lat ? 'bg-emerald-100 text-emerald-600' : 'bg-stone-200 text-stone-500'}`}>
                        <MapPin size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-brand-green">Live Location</p>
                        <p className="text-[10px] text-stone-400">
                          {customerInfo.lat ? `${customerInfo.lat.toFixed(4)}, ${customerInfo.lng.toFixed(4)}` : 'Not captured yet'}
                        </p>
                      </div>
                    </div>
                    <button 
                      onClick={handleGetLocation}
                      className="px-3 md:px-4 py-2 bg-white border border-stone-200 rounded-xl text-[10px] md:text-xs font-bold text-brand-green hover:bg-stone-50 transition-colors shadow-sm"
                    >
                      {customerInfo.lat ? 'Update' : 'Get Location'}
                    </button>
                  </div>
                </div>

                <div className="bg-stone-50 p-4 md:p-6 rounded-3xl border border-stone-200">
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-bold text-brand-green text-sm md:text-base">Summary</span>
                    <span className="text-stone-400 text-[10px] md:text-sm">{cart.length} Items</span>
                  </div>
                  <div className="space-y-3 mb-6">
                    {cart.map(item => (
                      <div key={item.product.id} className="border-b border-stone-100 pb-3 last:border-0">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1 min-w-0 pr-2">
                            <span className="text-stone-600 font-medium block mb-1 text-xs md:text-sm truncate">{item.product.name}</span>
                            <div className="flex items-center gap-2 md:gap-3">
                              <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200">
                                <button 
                                  onClick={() => updateCartQuantity(item.product.id, -1)}
                                  className="w-5 h-5 md:w-6 md:h-6 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors text-xs"
                                >
                                  -
                                </button>
                                <span className="w-6 md:w-8 text-center text-[10px] md:text-xs font-bold text-brand-green">{item.quantity}</span>
                                <button 
                                  onClick={() => updateCartQuantity(item.product.id, 1)}
                                  className="w-5 h-5 md:w-6 md:h-6 flex items-center justify-center text-stone-500 hover:text-brand-green transition-colors text-xs"
                                >
                                  +
                                </button>
                              </div>
                              <button 
                                onClick={() => removeFromCart(item.product.id)}
                                className="text-[9px] md:text-[10px] text-red-500 hover:underline font-bold uppercase tracking-widest"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          <span className="font-bold text-brand-green text-xs md:text-sm">
                            ${(item.product.price * (1 - item.product.discount / 100) * item.quantity).toLocaleString()}
                          </span>
                        </div>
                        {item.product.bundleItems && item.product.bundleItems.length > 0 && (
                          <div className="pl-4 space-y-0.5">
                            <p className="text-[8px] md:text-[9px] font-bold text-stone-400 uppercase tracking-wider mb-1">Includes:</p>
                            {item.product.bundleItems.map((id, idx) => {
                              const p = products.find(prod => prod.id === id);
                              return p ? (
                                <div key={idx} className="flex items-center gap-2 text-[9px] md:text-[10px] text-stone-500">
                                  <span className="w-1 h-1 bg-stone-300 rounded-full" />
                                  <span className="truncate">{p.name} ({p.model})</span>
                                </div>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-stone-200 pt-4 space-y-2">
                    <div className="flex justify-between items-center text-xs md:text-sm">
                      <span className="text-stone-400">Original Total</span>
                      <span className="text-stone-400 line-through">${originalTotal.toLocaleString()}</span>
                    </div>
                    {totalSavings > 0 && (
                      <div className="flex justify-between items-center text-xs md:text-sm">
                        <span className="text-brand-green font-bold">Total Savings</span>
                        <span className="text-brand-green font-bold">-${totalSavings.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2">
                      <span className="text-base md:text-lg font-bold text-brand-green">Final Amount</span>
                      <span className="text-xl md:text-2xl font-bold text-brand-orange">${total.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <button 
                  onClick={submitQuotation}
                  disabled={!customerInfo.name || cart.length === 0}
                  className="w-full bg-brand-green text-white py-4 md:py-5 rounded-2xl font-bold text-base md:text-lg shadow-xl shadow-brand-green/20 hover:bg-brand-green/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <FileText size={20} />
                  Submit Official Quotation
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Cart Button */}
      <motion.button
        initial={{ opacity: 0, scale: 0.5, y: 50 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsQuoting(true)}
        className="fixed bottom-20 right-6 md:bottom-8 md:right-8 w-14 h-14 md:w-16 md:h-16 bg-brand-orange text-white rounded-full shadow-2xl z-40 flex items-center justify-center group"
      >
        <div className="relative">
          <ShoppingCart size={24} className="md:w-7 md:h-7" />
          {cart.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 md:-top-2 md:-right-2 bg-white text-brand-orange text-[9px] md:text-[10px] font-bold w-4 h-4 md:w-5 md:h-5 rounded-full flex items-center justify-center shadow-lg border-2 border-brand-orange">
              {cart.reduce((acc, item) => acc + item.quantity, 0)}
            </span>
          )}
        </div>
        
        {/* Tooltip */}
        <div className="absolute right-full mr-4 px-3 py-1.5 bg-stone-900 text-white text-[9px] md:text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl hidden sm:block">
          View Quotation Cart
        </div>
      </motion.button>
    </div>
    </div>
  );
}

function QuotationList({ quotations, profile, products, showToast }: { quotations: Quotation[], profile: UserProfile, products: Product[], showToast: (m: string, t?: any) => void }) {
  const [selectedQuote, setSelectedQuote] = useState<Quotation | null>(null);
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    if (selectedQuote) {
      setExtraDiscount(selectedQuote.extraDiscount || 0);
      setAdminNotes(selectedQuote.adminNotes || '');
    }
  }, [selectedQuote]);

  const generatePDF = (quote: Quotation) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(27, 67, 50); // Brand Green
    doc.text('QUOTATION', 105, 20, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Quote ID: ${quote.id}`, 20, 30);
    doc.text(`Date: ${quote.createdAt?.toDate().toLocaleDateString()}`, 20, 35);
    doc.text(`Salesperson: ${quote.salespersonName} (${quote.salespersonEmail})`, 20, 40);
    doc.text(`Status: ${quote.status.toUpperCase()}`, 20, 45);

    // Customer Info
    doc.setFontSize(12);
    doc.setTextColor(27, 67, 50); // Brand Green
    doc.text('CUSTOMER DETAILS', 20, 55);
    doc.setDrawColor(27, 67, 50); // Brand Green
    doc.line(20, 57, 190, 57);

    doc.setFontSize(10);
    doc.setTextColor(20, 20, 20);
    let currentY = 65;
    doc.text(`Name: ${quote.customerName}`, 20, currentY);
    currentY += 5;
    doc.text(`Company: ${quote.companyName || 'N/A'}`, 20, currentY);
    currentY += 5;
    
    const phoneLines = doc.splitTextToSize(`Phone: ${quote.phoneNumber || 'N/A'}`, 170);
    doc.text(phoneLines, 20, currentY);
    currentY += (phoneLines.length * 5);

    // Items Table
    const tableData = [];
    quote.items.forEach(item => {
      const product = products.find(p => p.id === item.productId);
      const unitPrice = item.priceAtTime * (1 - item.discountAtTime / 100);
      const total = unitPrice * item.quantity;
      
      tableData.push([
        product?.name || item.productId,
        item.quantity.toString(),
        `$${item.priceAtTime.toLocaleString()}`,
        `${item.discountAtTime}%`,
        `$${unitPrice.toLocaleString()}`,
        `$${total.toLocaleString()}`
      ]);

      // Add bundle items if applicable
      if (product?.isBundle && product.bundleItems) {
        product.bundleItems.forEach(id => {
          const bp = products.find(p => p.id === id);
          if (bp) {
            tableData.push([
              `   - ${bp.name} (${bp.model})`,
              '',
              '',
              '',
              '',
              ''
            ]);
          }
        });
      }
    });

    autoTable(doc, {
      startY: currentY + 5,
      head: [['Product', 'Qty', 'Base Price', 'Disc.', 'Unit Price', 'Total']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [27, 67, 50], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 245, 240] }
    });

    // Totals
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    const subtotal = quote.totalBeforeExtra;
    const extraDisc = quote.extraDiscount || 0;
    const finalTotal = subtotal * (1 - extraDisc / 100);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Subtotal:`, 140, finalY);
    doc.text(`$${subtotal.toLocaleString()}`, 190, finalY, { align: 'right' });
    
    if (extraDisc > 0) {
      doc.setTextColor(255, 127, 80); // Brand Orange
      doc.text(`Extra Discount (${extraDisc}%):`, 140, finalY + 7);
      doc.text(`-$${(subtotal * extraDisc / 100).toLocaleString()}`, 190, finalY + 7, { align: 'right' });
    }
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(27, 67, 50); // Brand Green
    doc.text(`TOTAL:`, 140, finalY + 15);
    doc.text(`$${finalTotal.toLocaleString()}`, 190, finalY + 15, { align: 'right' });

    // Footer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(150, 150, 150);
    doc.text('This is a computer generated quotation.', 105, 280, { align: 'center' });
    doc.text('Thank you for your business!', 105, 285, { align: 'center' });

    doc.save(`Quotation_${quote.customerName.replace(/\s+/g, '_')}_${quote.id.substring(0, 5)}.pdf`);
  };

  const updateStatus = async (newStatus: QuotationStatus) => {
    if (!selectedQuote) return;
    try {
      await updateDoc(doc(db, 'quotations', selectedQuote.id), {
        status: newStatus,
        extraDiscount: newStatus === 'accepted' || newStatus === 'reviewed' ? extraDiscount : selectedQuote.extraDiscount || 0,
        adminNotes
      });
      setSelectedQuote(null);
      showToast(`Quotation marked as ${newStatus}`, "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'quotations');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-4xl font-bold text-brand-green tracking-tight">Quotations</h2>
          <p className="text-stone-500 font-serif italic">Manage and track all sales requests</p>
        </div>
      </div>

      <div className="grid gap-6">
        {quotations.map(quote => (
          <motion.div 
            layout
            key={quote.id}
            onClick={() => setSelectedQuote(quote)}
            className="bg-white p-6 rounded-3xl shadow-sm hover:shadow-xl transition-all border border-stone-200 cursor-pointer group flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="flex items-center gap-6">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                quote.status === 'accepted' ? 'bg-brand-orange/10 text-brand-orange' :
                quote.status === 'rejected' ? 'bg-red-100 text-red-600' :
                quote.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                quote.status === 'received' ? 'bg-emerald-100 text-emerald-600' :
                quote.status === 'reviewed' ? 'bg-stone-100 text-stone-600' :
                'bg-amber-100 text-amber-600'
              }`}>
                {quote.status === 'accepted' ? <CheckCircle size={28} /> :
                 quote.status === 'rejected' ? <XCircle size={28} /> :
                 quote.status === 'in-progress' ? <Clock size={28} /> :
                 quote.status === 'received' ? <Package size={28} /> :
                 quote.status === 'reviewed' ? <Eye size={28} /> :
                 <Clock size={28} />}
              </div>
              <div>
                <h3 className="text-xl font-bold text-brand-green">{quote.customerName}</h3>
                <div className="flex items-center gap-2 text-stone-400 text-sm font-medium">
                  <span>{quote.companyName || 'Individual'}</span>
                  {profile.role === 'admin' && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-stone-300" />
                      <span className="text-brand-orange">{quote.salespersonEmail}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-8">
              <div className="text-right">
                <p className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-1">Total Value</p>
                <p className="text-xl font-bold text-brand-green">
                  ${(quote.totalBeforeExtra * (1 - (quote.extraDiscount || 0) / 100)).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-1">Status</p>
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                  quote.status === 'accepted' ? 'bg-brand-orange/10 text-brand-orange' :
                  quote.status === 'rejected' ? 'bg-red-100 text-red-600' :
                  quote.status === 'in-progress' ? 'bg-blue-100 text-blue-600' :
                  quote.status === 'received' ? 'bg-emerald-100 text-emerald-600' :
                  quote.status === 'reviewed' ? 'bg-stone-100 text-stone-600' :
                  'bg-amber-100 text-amber-600'
                }`}>
                  {quote.status.replace('-', ' ')}
                </span>
              </div>
              <div className="text-right hidden md:block">
                <p className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-1">Date</p>
                <p className="text-sm font-medium text-stone-600">
                  {quote.createdAt?.toDate().toLocaleDateString()}
                </p>
              </div>
              <ChevronRight className="text-stone-300 group-hover:text-brand-green transition-colors" />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quote Detail Modal */}
      <AnimatePresence>
        {selectedQuote && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white md:rounded-[2.5rem] shadow-2xl max-w-2xl w-full h-full md:h-auto overflow-hidden flex flex-col md:max-h-[90vh]"
            >
              <div className="p-6 md:p-8 border-b border-stone-100 flex justify-between items-center bg-stone-50">
                <div>
                  <h3 className="text-xl md:text-2xl font-bold tracking-tight text-brand-green">Quotation Details</h3>
                  <p className="text-stone-400 text-[10px] md:text-sm font-mono">ID: {selectedQuote.id}</p>
                </div>
                <button onClick={() => setSelectedQuote(null)} className="text-stone-400 hover:text-brand-green transition-colors">
                  <XCircle size={24} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 md:space-y-8">
                {/* Customer Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                  <div>
                    <h4 className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest mb-2 md:mb-4">Customer</h4>
                    <p className="text-base md:text-lg font-bold text-stone-900">{selectedQuote.customerName}</p>
                    <p className="text-sm text-stone-600">{selectedQuote.companyName}</p>
                    <p className="text-sm text-stone-600 whitespace-pre-wrap">{selectedQuote.phoneNumber}</p>
                  </div>
                  {selectedQuote.location && (
                    <div>
                      <h4 className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest mb-2 md:mb-4">Location</h4>
                      <div className="flex items-center gap-2 text-sm text-stone-600">
                        <MapPin size={18} />
                        <a 
                          href={`https://www.google.com/maps?q=${selectedQuote.location.lat},${selectedQuote.location.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          View on Maps
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Items Section */}
                <div>
                  <h4 className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest mb-2 md:mb-4">Items</h4>
                  <div className="space-y-3">
                    {selectedQuote.items.map((item, i) => (
                      <div key={i} className="flex justify-between items-center p-4 bg-stone-50 rounded-2xl border border-stone-100">
                        <div className="min-w-0 pr-2">
                          <p className="font-bold text-stone-900 text-sm md:text-base truncate">Product ID: {item.productId}</p>
                          <p className="text-[10px] md:text-xs text-stone-400">Qty: {item.quantity} × ${item.priceAtTime.toLocaleString()} (-{item.discountAtTime}%)</p>
                        </div>
                        <p className="font-bold text-stone-900 text-sm md:text-base shrink-0">
                          ${(item.priceAtTime * (1 - item.discountAtTime / 100) * item.quantity).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin Actions */}
                {profile.role === 'admin' && (
                  <div className="p-6 bg-stone-900 text-white rounded-3xl space-y-6">
                    <h4 className="text-xs font-bold text-stone-400 uppercase tracking-widest">Admin Review & Actions</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-stone-400 uppercase tracking-widest">Discount (%)</label>
                        <input 
                          type="number" 
                          value={extraDiscount}
                          onChange={e => setExtraDiscount(Number(e.target.value))}
                          className="w-full p-3 bg-white/10 border border-white/20 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-stone-400 uppercase tracking-widest">Discount ($)</label>
                        <input 
                          type="number" 
                          value={selectedQuote ? (selectedQuote.totalBeforeExtra * (extraDiscount / 100)).toFixed(2) : 0}
                          onChange={e => {
                            if (selectedQuote) {
                              const amount = Number(e.target.value);
                              const percentage = (amount / selectedQuote.totalBeforeExtra) * 100;
                              setExtraDiscount(Number(percentage.toFixed(2)));
                            }
                          }}
                          className="w-full p-3 bg-white/10 border border-white/20 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-stone-400 uppercase tracking-widest">Admin Notes</label>
                        <textarea 
                          value={adminNotes}
                          onChange={e => setAdminNotes(e.target.value)}
                          className="w-full p-3 bg-white/10 border border-white/20 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-white h-12"
                          placeholder="Internal notes..."
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Set Status</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <button 
                          onClick={() => updateStatus('reviewed')}
                          className="py-2 px-3 rounded-xl text-[10px] font-bold bg-white/10 hover:bg-white/20 border border-white/10 transition-all uppercase tracking-wider"
                        >
                          Reviewed
                        </button>
                        <button 
                          onClick={() => updateStatus('accepted')}
                          className="py-2 px-3 rounded-xl text-[10px] font-bold bg-brand-orange text-white hover:bg-brand-orange/90 transition-all uppercase tracking-wider"
                        >
                          Accepted
                        </button>
                        <button 
                          onClick={() => updateStatus('in-progress')}
                          className="py-2 px-3 rounded-xl text-[10px] font-bold bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/20 transition-all uppercase tracking-wider"
                        >
                          In Progress
                        </button>
                        <button 
                          onClick={() => updateStatus('received')}
                          className="py-2 px-3 rounded-xl text-[10px] font-bold bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/20 transition-all uppercase tracking-wider"
                        >
                          Received
                        </button>
                        <button 
                          onClick={() => updateStatus('rejected')}
                          className="py-2 px-3 rounded-xl text-[10px] font-bold bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/20 transition-all uppercase tracking-wider"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {selectedQuote.adminNotes && (
                  <div className="p-6 bg-stone-50 rounded-2xl border border-stone-200">
                    <h4 className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-2">Admin Notes</h4>
                    <p className="text-stone-600 italic font-serif">{selectedQuote.adminNotes}</p>
                  </div>
                )}
              </div>
              
              <div className="p-8 bg-stone-50 border-t border-stone-100">
                <div className="flex justify-between items-center gap-6">
                  <div className="flex-1">
                    <span className="text-stone-400 font-bold uppercase tracking-widest text-xs">Final Total</span>
                    <div className="text-left mt-1">
                      <p className="text-3xl font-bold text-brand-green">
                        ${(selectedQuote.totalBeforeExtra * (1 - (selectedQuote.extraDiscount || extraDiscount) / 100)).toLocaleString()}
                      </p>
                      {selectedQuote.extraDiscount && (
                        <p className="text-xs text-brand-orange font-bold uppercase tracking-widest">Includes {selectedQuote.extraDiscount}% extra discount</p>
                      )}
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => generatePDF(selectedQuote)}
                    className="flex items-center gap-2 bg-brand-green text-white px-6 py-4 rounded-2xl font-bold hover:bg-brand-green/90 transition-all shadow-xl shadow-brand-green/10"
                  >
                    <FileText size={20} />
                    Download PDF
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserManagement({ users, showToast }: { users: UserProfile[], showToast: (m: string, t?: any) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', name: '', role: 'sales' as UserRole });

  const handleAddUser = async () => {
    if (!newUser.email || !newUser.name) return;
    try {
      showToast("In this demo, users are added when they first sign in with Google. You can manage their roles here.", "info");
      setIsAdding(false);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleRole = async (user: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: user.role === 'admin' ? 'sales' : 'admin'
      });
      showToast("User role updated.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-4xl font-bold text-brand-green tracking-tight">User Management</h2>
          <p className="text-stone-500 font-serif italic">Control access and permissions</p>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-xl border border-stone-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-100">
              <th className="p-6 text-xs font-bold text-stone-400 uppercase tracking-widest">Name</th>
              <th className="p-6 text-xs font-bold text-stone-400 uppercase tracking-widest">Email</th>
              <th className="p-6 text-xs font-bold text-stone-400 uppercase tracking-widest">Role</th>
              <th className="p-6 text-xs font-bold text-stone-400 uppercase tracking-widest">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.uid} className="border-b border-stone-50 hover:bg-stone-50/50 transition-colors">
                <td className="p-6 font-bold text-brand-green">{user.name}</td>
                <td className="p-6 text-stone-600 font-mono text-sm">{user.email}</td>
                <td className="p-6">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest ${
                    user.role === 'admin' ? 'bg-brand-green text-white' : 'bg-stone-100 text-stone-600'
                  }`}>
                    {user.role}
                  </span>
                </td>
                <td className="p-6">
                  <button 
                    onClick={() => toggleRole(user)}
                    className="text-sm font-bold text-brand-green hover:underline"
                  >
                    Switch to {user.role === 'admin' ? 'Sales' : 'Admin'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BundleGallery({ products, profile, showToast }: { products: Product[], profile: UserProfile, showToast: (m: string, t?: any) => void }) {
  const bundles = products.filter(p => p.isBundle);
  
  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-12">
        <h2 className="text-4xl font-bold text-brand-green tracking-tight">Product Bundles</h2>
        <p className="text-stone-500 font-serif italic">Special curated packages for complete solutions</p>
      </div>

      {bundles.length === 0 ? (
        <div className="text-center py-20 bg-stone-50 rounded-[3rem] border-2 border-dashed border-stone-200">
          <Package size={48} className="mx-auto text-stone-300 mb-4" />
          <h3 className="text-xl font-bold text-stone-400">No bundles created yet</h3>
          <p className="text-stone-400">Admins can create bundles in the Manage section</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {bundles.map(bundle => (
            <div key={bundle.id} className="bg-white rounded-[2.5rem] border border-stone-100 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col md:flex-row">
              <div className="md:w-1/2 aspect-square md:aspect-auto bg-stone-50 relative">
                <img src={bundle.imageUrl || undefined} className="w-full h-full object-contain p-8" referrerPolicy="no-referrer" />
                <div className="absolute top-6 left-6">
                  <span className="bg-brand-orange text-white px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg">Special Bundle</span>
                </div>
              </div>
              <div className="md:w-1/2 p-8 flex flex-col justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-brand-green mb-2">{bundle.name}</h3>
                  <p className="text-stone-400 text-xs font-mono uppercase tracking-widest mb-4">{bundle.model}</p>
                  <p className="text-stone-600 text-sm mb-6 line-clamp-3 font-serif italic">{bundle.description}</p>
                  
                  <div className="space-y-3 mb-8">
                    <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Included in this bundle:</p>
                    {bundle.bundleItems?.map(itemId => {
                      const item = products.find(p => p.id === itemId);
                      return item ? (
                        <div key={itemId} className="flex items-center gap-3 p-2 bg-stone-50 rounded-xl border border-stone-100">
                          <div className="w-10 h-10 bg-white rounded-lg flex-shrink-0">
                            <img src={item.imageUrl || undefined} className="w-full h-full object-contain p-1" referrerPolicy="no-referrer" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-brand-green truncate">{item.name}</p>
                            <p className="text-[10px] text-stone-400 font-mono">{item.model}</p>
                          </div>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
                
                <div className="flex items-center justify-between pt-6 border-t border-stone-100">
                  <div className="flex flex-col">
                    {profile.role !== 'guest' ? (
                      <>
                        <span className="text-stone-400 text-xs line-through font-bold">${bundle.price + 150}</span>
                        <span className="text-3xl font-bold text-brand-green">${bundle.price}</span>
                      </>
                    ) : (
                      <button 
                        onClick={() => signOut(auth)}
                        className="text-stone-400 font-serif italic text-sm hover:text-brand-orange transition-colors"
                      >
                        Sign in for pricing
                      </button>
                    )}
                  </div>
                  {profile.role !== 'guest' && (
                    <button className="bg-brand-green text-white px-6 py-3 rounded-xl font-bold hover:bg-brand-green/90 transition-all shadow-lg shadow-brand-green/20">
                      Get Quote
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BundleManagement({ products, showToast }: { products: Product[], showToast: (m: string, t?: any) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mgmtSearch, setMgmtSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [bundleDiscount, setBundleDiscount] = useState(0);

  const [currentProduct, setCurrentProduct] = useState<Partial<Product>>({
    name: '', model: '', series: '', price: 0, discount: 0, description: '', isBundle: true, datasheetUrl: '', imageUrl: '', category: 'Bundle', subcategory: '', hidden: false, availability: 'In Stock', bundleItems: []
  });

  // Auto-merge prices for bundles
  useEffect(() => {
    if (isEditing && currentProduct.isBundle) {
      const itemsPrice = (currentProduct.bundleItems || []).reduce((sum, id) => {
        const p = products.find(prod => prod.id === id);
        return sum + (p?.price || 0);
      }, 0);
      setCurrentProduct(prev => ({ ...prev, price: itemsPrice }));
    }
  }, [currentProduct.bundleItems, isEditing, products]);

  const filteredBundles = useMemo(() => {
    return products.filter(p => p.isBundle).filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(mgmtSearch.toLowerCase()) || 
                            p.model.toLowerCase().includes(mgmtSearch.toLowerCase());
      return matchesSearch;
    });
  }, [products, mgmtSearch]);

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      for (const id of selectedIds) {
        await deleteDoc(doc(db, 'products', id));
      }
      setSelectedIds([]);
      showToast(`Deleted ${selectedIds.length} bundles.`, "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setCurrentProduct(prev => ({ ...prev, imageUrl: url }));
    } catch (err) {
      console.error("Upload failed", err);
      showToast("Image upload failed.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!currentProduct.name || !currentProduct.model) {
      showToast("Name and Model are required.", "error");
      return;
    }
    try {
      const dataToSave: any = {
        name: currentProduct.name || '',
        model: currentProduct.model || '',
        series: currentProduct.series || '',
        price: Number(currentProduct.price) || 0,
        discount: Number(currentProduct.discount) || 0,
        description: currentProduct.description || '',
        isBundle: true,
        datasheetUrl: currentProduct.datasheetUrl || '',
        imageUrl: currentProduct.imageUrl || '',
        category: 'Bundle',
        subcategory: currentProduct.subcategory || '',
        hidden: !!currentProduct.hidden,
        availability: currentProduct.availability || 'In Stock',
        bundleItems: currentProduct.bundleItems || []
      };

      if (currentProduct.id) {
        await updateDoc(doc(db, 'products', currentProduct.id), dataToSave);
      } else {
        await addDoc(collection(db, 'products'), dataToSave);
      }
      setIsEditing(false);
      showToast("Bundle saved successfully!", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  };

  const applyBundleDiscount = async () => {
    try {
      const bundles = products.filter(p => p.isBundle);
      for (const b of bundles) {
        await updateDoc(doc(db, 'products', b.id), { discount: bundleDiscount });
      }
      showToast(`Applied ${bundleDiscount}% discount to all bundles.`, "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <ConfirmModal 
        isOpen={!!confirmDelete}
        title="Delete Bundle"
        message="Are you sure you want to delete this bundle?"
        onConfirm={() => confirmDelete && deleteDoc(doc(db, 'products', confirmDelete)).then(() => { setConfirmDelete(null); showToast("Bundle deleted.", "success"); })}
        onCancel={() => setConfirmDelete(null)}
      />

      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-4xl font-bold text-brand-orange tracking-tight">Bundle Management</h2>
          <p className="text-stone-500 font-serif italic">Create and manage your product bundles</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => {
              setCurrentProduct({
                name: '', model: '', series: '', price: 0, discount: 0, description: '', 
                isBundle: true, datasheetUrl: '', imageUrl: '', category: 'Bundle', subcategory: '', 
                hidden: false, availability: 'In Stock', bundleItems: []
              });
              setProductSearch('');
              setIsEditing(true);
            }}
            className="bg-brand-orange text-white px-8 py-4 rounded-2xl font-bold hover:bg-brand-orange/90 transition-all flex items-center gap-2 shadow-xl shadow-brand-orange/10"
          >
            <Package size={20} />
            Create New Bundle
          </button>
          {selectedIds.length > 0 && (
            <button 
              onClick={handleDeleteSelected}
              className="bg-rose-500 text-white px-6 py-4 rounded-2xl font-bold hover:bg-rose-600 transition-all flex items-center gap-2 shadow-lg shadow-rose-500/20"
            >
              <Trash2 size={20} />
              Delete Selected ({selectedIds.length})
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <div className="p-6 bg-stone-50 rounded-3xl border border-stone-100 space-y-4">
          <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Search Bundles</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} />
            <input 
              type="text" 
              placeholder="Search by name or model..."
              value={mgmtSearch}
              onChange={e => setMgmtSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-sm"
            />
          </div>
        </div>

        <div className="p-6 bg-brand-orange/5 rounded-3xl border border-brand-orange/10 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-brand-orange uppercase tracking-widest">Global Bundle Discount</label>
            <p className="text-[10px] text-stone-400">Apply a standard discount to all active bundles</p>
          </div>
          <div className="flex items-end gap-4">
            <div className="space-y-2 flex-1">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Discount %</label>
              <input 
                type="number" 
                value={bundleDiscount}
                onChange={(e) => setBundleDiscount(Number(e.target.value))}
                className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-sm"
                min="0"
                max="100"
              />
            </div>
            <button 
              onClick={applyBundleDiscount}
              className="bg-brand-orange text-white px-6 py-3 rounded-xl font-bold hover:bg-brand-orange/90 transition-all text-sm whitespace-nowrap"
            >
              Apply to All
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredBundles.map(bundle => (
          <div key={bundle.id} className={`bg-white rounded-3xl shadow-sm border border-stone-200 overflow-hidden group hover:shadow-2xl transition-all relative ${selectedIds.includes(bundle.id) ? 'ring-2 ring-brand-orange' : ''}`}>
            <div className="absolute top-4 left-4 z-20">
              <input 
                type="checkbox" 
                checked={selectedIds.includes(bundle.id)}
                onChange={() => toggleSelection(bundle.id)}
                className="w-5 h-5 rounded-lg border-stone-300 text-brand-orange focus:ring-brand-orange cursor-pointer"
              />
            </div>
            <div className="aspect-video bg-stone-100 relative">
              <img src={bundle.imageUrl || `https://picsum.photos/seed/${bundle.id}/400/225`} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              <div className="absolute top-4 right-4 flex gap-2">
                <button 
                  onClick={() => { setCurrentProduct(bundle); setProductSearch(''); setIsEditing(true); }}
                  className="p-2 bg-white/90 backdrop-blur rounded-lg text-stone-600 hover:text-stone-900 shadow-sm"
                >
                  <Edit size={18} />
                </button>
                <button 
                  onClick={() => setConfirmDelete(bundle.id)}
                  className="p-2 bg-white/90 backdrop-blur rounded-lg text-stone-600 hover:text-red-600 shadow-sm"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            <div className="p-6">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-xl text-brand-orange">{bundle.name}</h3>
                <div className="text-right">
                  <div className="text-brand-orange font-bold text-xl">${(bundle.price * (1 - bundle.discount / 100)).toLocaleString()}</div>
                  {bundle.discount > 0 && (
                    <div className="text-[10px] text-stone-400 line-through">${bundle.price.toLocaleString()}</div>
                  )}
                </div>
              </div>
              <p className="text-stone-400 text-xs font-mono uppercase tracking-widest mb-4">{bundle.model}</p>
              <div className="space-y-2 mb-4">
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Includes:</p>
                <div className="flex flex-wrap gap-1">
                  {(bundle.bundleItems || []).map(id => {
                    const p = products.find(prod => prod.id === id);
                    return p ? (
                      <span key={id} className="text-[9px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full border border-stone-200">
                        {p.name}
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
              <div className="flex justify-between items-center pt-4 border-t border-stone-100">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-brand-orange bg-brand-orange/10 px-2 py-1 rounded uppercase tracking-widest w-fit mb-1">
                    Bundle
                  </span>
                  {bundle.discount > 0 && (
                    <span className="text-[10px] font-bold text-brand-green">
                      Save ${(bundle.price * (bundle.discount / 100)).toLocaleString()}
                    </span>
                  )}
                </div>
                {bundle.discount > 0 && (
                  <span className="text-brand-orange font-bold text-xs">-{bundle.discount}% Discount</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditing && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-white md:rounded-[2.5rem] shadow-2xl max-w-2xl w-full h-full md:h-auto overflow-hidden flex flex-col md:max-h-[90vh]"
            >
              <div className="p-6 md:p-8 border-b border-stone-100 flex justify-between items-center">
                <h3 className="text-xl md:text-2xl font-bold tracking-tight text-brand-orange">{currentProduct.id ? 'Edit Bundle' : 'New Bundle'}</h3>
                <button onClick={() => setIsEditing(false)} className="text-stone-400 hover:text-brand-orange transition-colors">
                  <XCircle size={24} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Bundle Photo</label>
                  <div className="relative group aspect-video bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200 flex flex-col items-center justify-center overflow-hidden hover:border-stone-400 transition-all">
                    {currentProduct.imageUrl ? (
                      <img src={currentProduct.imageUrl || undefined} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="text-center p-6">
                        {isUploading ? <Loader2 size={32} className="mx-auto text-stone-400 animate-spin" /> : <Camera size={32} className="mx-auto text-stone-400" />}
                        <p className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest mt-2">{isUploading ? 'Uploading...' : 'Upload Image'}</p>
                      </div>
                    )}
                    <input type="file" accept="image/*" onChange={handleImageUpload} disabled={isUploading} className="absolute inset-0 opacity-0 cursor-pointer" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Bundle Name</label>
                    <input type="text" value={currentProduct.name} onChange={e => setCurrentProduct(prev => ({ ...prev, name: e.target.value }))} className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Model Number</label>
                    <input type="text" value={currentProduct.model} onChange={e => setCurrentProduct(prev => ({ ...prev, model: e.target.value }))} className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-sm" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Original Price ($)</label>
                    <input type="number" value={currentProduct.price} readOnly className="w-full p-3 bg-stone-100 border border-stone-200 rounded-xl outline-none cursor-not-allowed text-stone-500 text-sm" />
                    <p className="text-[10px] text-stone-400 italic">Auto-calculated from selected items</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Bundle Discount (%)</label>
                    <input type="number" value={currentProduct.discount} onChange={e => setCurrentProduct(prev => ({ ...prev, discount: Number(e.target.value) }))} className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-sm" />
                  </div>
                </div>

                {currentProduct.discount > 0 && (
                  <div className="grid grid-cols-2 gap-4 md:gap-6 p-4 bg-brand-green/5 rounded-2xl border border-brand-green/10">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Discounted Price</p>
                      <p className="text-base md:text-lg font-bold text-brand-green">
                        ${((currentProduct.price || 0) * (1 - (currentProduct.discount || 0) / 100)).toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1 text-right">
                      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Total Savings</p>
                      <p className="text-base md:text-lg font-bold text-brand-orange">
                        ${((currentProduct.price || 0) * ((currentProduct.discount || 0) / 100)).toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-4 p-4 md:p-6 bg-brand-orange/5 rounded-3xl border border-brand-orange/10">
                  <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                    <div className="flex-1">
                      <label className="text-[10px] md:text-xs font-bold text-brand-orange uppercase tracking-widest block mb-2">Select Products</label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={14} />
                        <input 
                          type="text" 
                          placeholder="Search products..."
                          value={productSearch}
                          onChange={e => setProductSearch(e.target.value)}
                          className="w-full pl-9 pr-4 py-2 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-orange outline-none transition-all text-xs"
                        />
                      </div>
                    </div>
                    <div className="text-left md:text-right shrink-0">
                      <p className="text-[10px] text-stone-400 uppercase font-bold tracking-tighter">Individual Total</p>
                      <p className="text-sm font-bold text-brand-orange">
                        ${(currentProduct.bundleItems || []).reduce((sum, id) => {
                          const p = products.find(prod => prod.id === id);
                          return sum + (p?.price || 0);
                        }, 0).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                    {products
                      .filter(p => !p.isBundle && p.category !== 'Slideshow')
                      .filter(p => 
                        p.name.toLowerCase().includes(productSearch.toLowerCase()) || 
                        p.model.toLowerCase().includes(productSearch.toLowerCase())
                      )
                      .map(p => (
                      <label key={p.id} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-stone-100 hover:border-brand-orange/30 transition-all cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={currentProduct.bundleItems?.includes(p.id)}
                          onChange={(e) => {
                            const items = currentProduct.bundleItems || [];
                            setCurrentProduct(prev => ({ ...prev, bundleItems: e.target.checked ? [...items, p.id] : items.filter(id => id !== p.id) }));
                          }}
                          className="w-4 h-4 rounded border-stone-300 text-brand-orange focus:ring-brand-orange"
                        />
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <img src={p.imageUrl || undefined} className="w-8 h-8 object-contain bg-stone-50 rounded p-1" referrerPolicy="no-referrer" />
                          <div className="truncate">
                            <p className="text-xs font-bold text-stone-700 truncate">{p.name}</p>
                            <p className="text-[10px] text-stone-400 font-mono">${p.price}</p>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="p-6 md:p-8 bg-stone-50 flex flex-col md:flex-row gap-3 md:gap-4">
                <button onClick={() => setIsEditing(false)} className="flex-1 py-4 rounded-xl font-bold text-stone-500 hover:bg-stone-200 transition-all order-2 md:order-1">Cancel</button>
                <button onClick={handleSave} className="flex-1 bg-brand-orange text-white py-4 rounded-xl font-bold hover:bg-brand-orange/90 transition-all shadow-lg shadow-brand-orange/10 order-1 md:order-2">Save Bundle</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SlideshowManagement({ products, showToast }: { products: Product[], showToast: (m: string, t?: any) => void }) {
  const [isUploading, setIsUploading] = useState(false);
  const [quickAddFeatured, setQuickAddFeatured] = useState({ name: '', imageUrl: '' });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<Partial<Product>>({});

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `slideshow/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setQuickAddFeatured(prev => ({ ...prev, imageUrl: url }));
      showToast("Image uploaded successfully!", "success");
    } catch (err) {
      console.error("Upload failed", err);
      showToast("Upload failed.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveQuickFeatured = async () => {
    if (!quickAddFeatured.imageUrl) return;
    try {
      await addDoc(collection(db, 'products'), {
        name: quickAddFeatured.name || 'Slideshow Item',
        model: 'Slideshow Item',
        price: 0,
        discount: 0,
        description: 'Featured slideshow item',
        imageUrl: quickAddFeatured.imageUrl,
        isBundle: false,
        isFeatured: true,
        hidden: true,
        category: 'Slideshow',
        availability: 'In Stock',
        createdAt: serverTimestamp()
      });
      setQuickAddFeatured({ name: '', imageUrl: '' });
      showToast("Added to slideshow!", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  };

  const handleQuickUpdate = async (id: string, updates: Partial<Product>) => {
    try {
      await updateDoc(doc(db, 'products', id), updates);
      showToast("Updated.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      showToast("Removed from slideshow.", "success");
      setConfirmDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  };

  const handleSaveEdit = async () => {
    if (!currentProduct.id) return;
    try {
      await updateDoc(doc(db, 'products', currentProduct.id), currentProduct);
      setIsEditing(false);
      showToast("Slideshow item updated.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setCurrentProduct(prev => ({ ...prev, imageUrl: url }));
      showToast("Photo uploaded!", "success");
    } catch (err) {
      console.error("Upload failed", err);
      showToast("Upload failed.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-brand-green tracking-tight">Slideshow Management</h2>
          <p className="text-stone-400 font-serif italic">Organize your homepage hero images</p>
        </div>
      </div>

      {/* Quick Add Section */}
      <div className="mb-8 p-6 bg-white rounded-3xl border border-stone-100 shadow-sm">
        <h4 className="text-xs font-bold text-brand-green uppercase tracking-widest mb-4">Add New Slideshow Image</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Image Title (Optional)</label>
            <input 
              type="text" 
              value={quickAddFeatured.name}
              onChange={e => setQuickAddFeatured(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Summer Sale"
              className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Image URL or Upload</label>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={quickAddFeatured.imageUrl}
                onChange={e => setQuickAddFeatured(prev => ({ ...prev, imageUrl: e.target.value }))}
                placeholder="https://..."
                className="flex-1 p-3 bg-stone-50 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-sm"
              />
              <label className="p-3 bg-stone-50 border border-stone-200 rounded-xl cursor-pointer hover:bg-stone-100 transition-all">
                <Camera size={20} className="text-stone-400" />
                <input type="file" className="hidden" onChange={handleQuickUpload} />
              </label>
            </div>
          </div>
          <button 
            onClick={handleSaveQuickFeatured}
            disabled={!quickAddFeatured.imageUrl || isUploading}
            className="bg-brand-orange text-white p-3 rounded-xl font-bold hover:bg-brand-orange/90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 h-[46px] text-sm"
          >
            {isUploading ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
            Add to Slideshow
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map(product => {
          // Show all featured products OR products in Slideshow category
          const isSlideshowItem = product.category === 'Slideshow';
          if (!product.isFeatured && !isSlideshowItem) return null;

          return (
            <div 
              key={product.id}
              className={`relative p-4 rounded-3xl border-2 transition-all group ${
                product.isFeatured 
                  ? 'border-brand-orange bg-brand-orange/5 shadow-lg shadow-brand-orange/10' 
                  : 'border-stone-100 bg-white hover:border-stone-200'
              }`}
            >
              <div className="aspect-video bg-stone-50 rounded-2xl mb-4 overflow-hidden relative">
                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <button 
                    onClick={() => {
                      setCurrentProduct(product);
                      setIsEditing(true);
                    }}
                    className="p-3 bg-white text-brand-green rounded-xl hover:bg-brand-green hover:text-white transition-all shadow-lg"
                  >
                    <Edit size={18} />
                  </button>
                  <button 
                    onClick={() => setConfirmDelete(product.id)}
                    className="p-3 bg-white text-rose-500 rounded-xl hover:bg-rose-500 hover:text-white transition-all shadow-lg"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                {product.isFeatured && (
                  <div className="absolute top-3 right-3 bg-brand-orange text-white p-2 rounded-xl shadow-lg">
                    <Star size={16} fill="currentColor" />
                  </div>
                )}
              </div>
              
              <div 
                onClick={() => handleQuickUpdate(product.id, { isFeatured: !product.isFeatured })}
                className="cursor-pointer"
              >
                <div className="flex justify-between items-start mb-1">
                  <h4 className="font-bold text-brand-green truncate pr-2">{product.name}</h4>
                  {isSlideshowItem && (
                    <span className="text-[8px] bg-stone-100 text-stone-500 px-2 py-0.5 rounded-full uppercase font-bold">Slideshow Only</span>
                  )}
                </div>
                <p className="text-xs text-stone-400 font-mono uppercase tracking-widest truncate">{product.model}</p>
                
                <div className={`mt-4 flex items-center justify-center py-3 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all ${
                  product.isFeatured 
                    ? 'bg-brand-orange text-white' 
                    : 'bg-stone-100 text-stone-400 group-hover:bg-stone-200'
                }`}>
                  {product.isFeatured ? 'Featured in Slideshow' : 'Click to Feature'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-stone-100 flex justify-between items-center">
                <h3 className="text-2xl font-bold tracking-tight text-brand-green">Edit Slideshow Item</h3>
                <button onClick={() => setIsEditing(false)} className="text-stone-400 hover:text-brand-green transition-colors">
                  <XCircle size={24} />
                </button>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Image</label>
                  <div className="relative group aspect-video bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200 flex flex-col items-center justify-center overflow-hidden hover:border-stone-400 transition-all">
                    {currentProduct.imageUrl ? (
                      <img src={currentProduct.imageUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <Camera size={32} className="text-stone-400" />
                    )}
                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={handleImageUpload} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Title</label>
                  <input 
                    type="text" 
                    value={currentProduct.name || ''}
                    onChange={e => setCurrentProduct(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full p-4 bg-stone-50 border border-stone-200 rounded-2xl outline-none focus:ring-2 focus:ring-brand-orange"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button onClick={() => setIsEditing(false)} className="flex-1 py-4 rounded-2xl font-bold text-stone-500 hover:bg-stone-100 transition-all">Cancel</button>
                  <button onClick={handleSaveEdit} className="flex-1 bg-brand-green text-white py-4 rounded-2xl font-bold hover:bg-brand-green/90 transition-all shadow-lg shadow-brand-green/10">Save Changes</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal 
        isOpen={confirmDelete !== null}
        title="Remove Item?"
        message="This will permanently delete this slideshow item."
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

function ProductManagement({ products, showToast }: { products: Product[], showToast: (m: string, t?: any) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [categoryDiscount, setCategoryDiscount] = useState({ category: '', discount: 0 });
  const [mgmtSearch, setMgmtSearch] = useState('');
  const [mgmtCategory, setMgmtCategory] = useState('All');
  const [mgmtSubcategory, setMgmtSubcategory] = useState('All');
  const [mgmtSeries, setMgmtSeries] = useState('All');
  const [seriesAction, setSeriesAction] = useState({ series: '', newName: '' });
  const [bundleDiscount, setBundleDiscount] = useState(0);

  const [currentProduct, setCurrentProduct] = useState<Partial<Product>>({
    name: '', model: '', series: '', price: 0, discount: 0, description: '', isBundle: false, datasheetUrl: '', manualUrl: '', imageUrl: '', category: '', subcategory: '', hidden: false, availability: 'In Stock'
  });

  const categories = useMemo(() => {
    const cats = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.category).filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(cats))];
  }, [products]);

  const subcategories = useMemo(() => {
    const subs = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.subcategory).filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(subs))];
  }, [products]);

  const seriesOptions = useMemo(() => {
    const series = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.series).filter(Boolean) as string[];
    return ['All', ...Array.from(new Set(series))];
  }, [products]);

  const editCategories = useMemo(() => {
    const cats = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.category).filter(Boolean) as string[];
    const defaults = ["Inverter", "Battery LifePo4", "Solar Charge Controllers", "Solar Panels", "Accessories"];
    return Array.from(new Set([...defaults, ...cats])).sort();
  }, [products]);

  const editSubcategories = useMemo(() => {
    const subs = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.subcategory).filter(Boolean) as string[];
    const defaults = ["12V", "24V", "48V"];
    return Array.from(new Set([...defaults, ...subs])).sort();
  }, [products]);

  const editSeries = useMemo(() => {
    const series = products.filter(p => !p.isBundle && p.category !== 'Slideshow').map(p => p.series).filter(Boolean) as string[];
    return Array.from(new Set(series)).sort();
  }, [products]);

  const filteredMgmtProducts = useMemo(() => {
    return products.filter(p => !p.isBundle && p.category !== 'Slideshow').filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(mgmtSearch.toLowerCase()) || 
                            p.model.toLowerCase().includes(mgmtSearch.toLowerCase()) ||
                            (p.series && p.series.toLowerCase().includes(mgmtSearch.toLowerCase()));
      const matchesCategory = mgmtCategory === 'All' || p.category === mgmtCategory;
      const matchesSubcategory = mgmtSubcategory === 'All' || p.subcategory === mgmtSubcategory;
      const matchesSeries = mgmtSeries === 'All' || p.series === mgmtSeries;
      return matchesSearch && matchesCategory && matchesSubcategory && matchesSeries;
    });
  }, [products, mgmtSearch, mgmtCategory, mgmtSubcategory, mgmtSeries]);

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      for (const id of selectedIds) {
        await deleteDoc(doc(db, 'products', id));
      }
      setSelectedIds([]);
      showToast(`Deleted ${selectedIds.length} products.`, "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  };

  const applyCategoryDiscount = async () => {
    if (!categoryDiscount.category) return;
    try {
      const categoryProducts = products.filter(p => p.category === categoryDiscount.category);
      for (const p of categoryProducts) {
        await updateDoc(doc(db, 'products', p.id), { discount: categoryDiscount.discount });
      }
      showToast(`Applied ${categoryDiscount.discount}% discount to ${categoryDiscount.category}.`, "success");
      setCategoryDiscount({ category: '', discount: 0 });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setCurrentProduct(prev => ({ ...prev, imageUrl: url }));
    } catch (err) {
      console.error("Upload failed", err);
      showToast("Image upload failed. Please try again.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!currentProduct.name || !currentProduct.model) {
      showToast("Name and Model are required.", "error");
      return;
    }

    // Check for duplicate names
    const isDuplicate = products.some(p => 
      p.name.toLowerCase() === currentProduct.name?.toLowerCase() && 
      p.id !== currentProduct.id
    );

    if (isDuplicate) {
      showToast("A product with this name already exists. Please use a unique name.", "error");
      return;
    }

    try {
      // Create a clean data object for Firestore (remove undefined values)
      const dataToSave: any = {
        name: currentProduct.name || '',
        model: currentProduct.model || '',
        series: currentProduct.series || '',
        price: Number(currentProduct.price) || 0,
        discount: Number(currentProduct.discount) || 0,
        description: currentProduct.description || '',
        isBundle: false,
        datasheetUrl: currentProduct.datasheetUrl || '',
        manualUrl: currentProduct.manualUrl || '',
        imageUrl: currentProduct.imageUrl || '',
        category: currentProduct.category || '',
        subcategory: currentProduct.subcategory || '',
        hidden: !!currentProduct.hidden,
        isFeatured: !!currentProduct.isFeatured,
        availability: currentProduct.availability || 'In Stock',
        bundleItems: []
      };

      if (currentProduct.id) {
        await updateDoc(doc(db, 'products', currentProduct.id), dataToSave);
      } else {
        await addDoc(collection(db, 'products'), dataToSave);
      }
      setIsEditing(false);
      setCurrentProduct({ 
        name: '', model: '', series: '', price: 0, discount: 0, description: '', 
        isBundle: false, datasheetUrl: '', manualUrl: '', imageUrl: '', category: '', subcategory: '', 
        hidden: false, availability: 'In Stock', bundleItems: [] 
      });
      showToast("Product saved successfully!", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  };

  const handleQuickUpdate = async (id: string, updates: Partial<Product>) => {
    try {
      await updateDoc(doc(db, 'products', id), updates);
      showToast("Product updated.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const handleGlobalSeriesAction = async () => {
    if (!seriesAction.series) return;
    try {
      const affectedProducts = products.filter(p => p.series === seriesAction.series);
      for (const p of affectedProducts) {
        await updateDoc(doc(db, 'products', p.id), { series: seriesAction.newName });
      }
      showToast(
        seriesAction.newName 
          ? `Renamed series "${seriesAction.series}" to "${seriesAction.newName}" for ${affectedProducts.length} products.` 
          : `Removed series "${seriesAction.series}" from ${affectedProducts.length} products.`, 
        "success"
      );
      setSeriesAction({ series: '', newName: '' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const applyBundleDiscount = async () => {
    try {
      const bundles = products.filter(p => p.isBundle);
      for (const b of bundles) {
        await updateDoc(doc(db, 'products', b.id), { discount: bundleDiscount });
      }
      showToast(`Applied ${bundleDiscount}% discount to all ${bundles.length} bundles.`, "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'products');
    }
  };

  const handleBackup = () => {
    const data = JSON.stringify(products, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `products_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Backup created successfully!", "success");
  };

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (!Array.isArray(data)) throw new Error("Invalid format");

        let restoredCount = 0;
        for (const item of data) {
          // Remove ID to avoid conflicts and let Firestore generate new ones
          const { id, ...rest } = item;
          await addDoc(collection(db, 'products'), rest);
          restoredCount++;
        }
        showToast(`Successfully restored ${restoredCount} products!`, "success");
      } catch (err) {
        console.error("Restore failed", err);
        showToast("Restore failed. Please check the JSON file format.", "error");
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      setConfirmDelete(null);
      showToast("Product deleted.", "success");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <ConfirmModal 
        isOpen={!!confirmDelete}
        title="Delete Product"
        message="Are you sure you want to delete this product? This action cannot be undone."
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />

      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-4xl font-bold text-brand-green tracking-tight">Product Catalog</h2>
          <p className="text-stone-500 font-serif italic">Manage your inventory and bundles</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <button 
            onClick={() => {
              setCurrentProduct({
                name: '', model: '', series: '', price: 0, discount: 0, description: '', 
                isBundle: false, datasheetUrl: '', manualUrl: '', imageUrl: '', category: '', subcategory: '', 
                hidden: false, availability: 'In Stock', bundleItems: []
              });
              setIsEditing(true);
            }}
            className="bg-brand-green text-white px-8 py-4 rounded-2xl font-bold hover:bg-brand-green/90 transition-all flex items-center gap-2 shadow-xl shadow-brand-green/10"
          >
            <Plus size={20} />
            Add Product
          </button>
          <button 
            onClick={handleBackup}
            className="bg-stone-100 text-stone-600 px-6 py-4 rounded-2xl font-bold hover:bg-stone-200 transition-all flex items-center gap-2"
          >
            <Download size={20} />
            Backup JSON
          </button>
          <div className="relative">
            <button 
              className="bg-brand-orange text-white px-6 py-4 rounded-2xl font-bold hover:bg-brand-orange/90 transition-all flex items-center gap-2 shadow-xl shadow-brand-orange/10"
            >
              <RefreshCw size={20} />
              Restore JSON
            </button>
            <input 
              type="file" 
              accept=".json" 
              onChange={handleRestore}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </div>
          {selectedIds.length > 0 && (
            <button 
              onClick={handleDeleteSelected}
              className="bg-rose-500 text-white px-6 py-4 rounded-2xl font-bold hover:bg-rose-600 transition-all flex items-center gap-2 shadow-lg shadow-rose-500/20"
            >
              <Trash2 size={20} />
              Delete Selected ({selectedIds.length})
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6 items-end justify-between mb-8 bg-stone-50 p-6 rounded-[2.5rem] border border-stone-100">
        <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} />
              <input 
                type="text" 
                placeholder="Name, model, series..."
                value={mgmtSearch}
                onChange={e => setMgmtSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Category</label>
            <select 
              value={mgmtCategory}
              onChange={e => { setMgmtCategory(e.target.value); setMgmtSubcategory('All'); setMgmtSeries('All'); }}
              className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
            >
              {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Subcategory</label>
            <select 
              value={mgmtSubcategory}
              onChange={e => { setMgmtSubcategory(e.target.value); setMgmtSeries('All'); }}
              className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
            >
              {subcategories.map(sub => <option key={sub} value={sub}>{sub}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Series</label>
            <select 
              value={mgmtSeries}
              onChange={e => setMgmtSeries(e.target.value)}
              className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
            >
              {seriesOptions.map(ser => <option key={ser} value={ser}>{ser}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Category Discount Tool */}
        <div className="p-6 bg-stone-50 rounded-3xl border border-stone-100 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Apply Discount by Category</label>
            <select 
              value={categoryDiscount.category}
              onChange={(e) => setCategoryDiscount(prev => ({ ...prev, category: e.target.value }))}
              className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
            >
              <option value="">Select Category</option>
              {categories.filter(c => c !== 'All').map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-4">
            <div className="space-y-2 flex-1">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Discount %</label>
              <input 
                type="number" 
                value={categoryDiscount.discount}
                onChange={(e) => setCategoryDiscount(prev => ({ ...prev, discount: Number(e.target.value) }))}
                className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                min="0"
                max="100"
              />
            </div>
            <button 
              onClick={applyCategoryDiscount}
              disabled={!categoryDiscount.category}
              className="bg-brand-orange text-white px-6 py-3 rounded-xl font-bold hover:bg-brand-orange/90 transition-all disabled:opacity-50 text-sm whitespace-nowrap"
            >
              Apply
            </button>
          </div>
        </div>

        {/* Series Management Tool */}
        <div className="p-6 bg-stone-50 rounded-3xl border border-stone-100 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Global Series Action</label>
            <select 
              value={seriesAction.series}
              onChange={(e) => setSeriesAction(prev => ({ ...prev, series: e.target.value }))}
              className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
            >
              <option value="">Select Series</option>
              {editSeries.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-4">
            <div className="space-y-2 flex-1">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">New Name</label>
              <input 
                type="text" 
                value={seriesAction.newName}
                onChange={(e) => setSeriesAction(prev => ({ ...prev, newName: e.target.value }))}
                className="w-full p-3 bg-white border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                placeholder="Empty to remove..."
              />
            </div>
            <button 
              onClick={handleGlobalSeriesAction}
              disabled={!seriesAction.series}
              className="bg-stone-800 text-white px-6 py-3 rounded-xl font-bold hover:bg-stone-900 transition-all disabled:opacity-50 text-sm whitespace-nowrap"
            >
              {seriesAction.newName ? 'Rename' : 'Remove'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredMgmtProducts.map(product => (
          <div key={product.id} className={`bg-white rounded-3xl shadow-sm border border-stone-200 overflow-hidden group hover:shadow-2xl transition-all relative ${selectedIds.includes(product.id) ? 'ring-2 ring-brand-green' : ''}`}>
            {/* Selection Checkbox */}
            <div className="absolute top-4 left-4 z-20">
              <input 
                type="checkbox" 
                checked={selectedIds.includes(product.id)}
                onChange={() => toggleSelection(product.id)}
                className="w-5 h-5 rounded-lg border-stone-300 text-brand-green focus:ring-brand-green cursor-pointer"
              />
            </div>
            <div className="aspect-video bg-stone-100 relative">
              <img src={product.imageUrl || `https://picsum.photos/seed/${product.id}/400/225`} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              <div className="absolute top-4 right-4 flex gap-2">
                <button 
                  onClick={() => { 
                    setCurrentProduct({
                      ...product,
                      series: product.series || '',
                      category: product.category || '',
                      subcategory: product.subcategory || '',
                      description: product.description || '',
                      datasheetUrl: product.datasheetUrl || '',
                      manualUrl: product.manualUrl || '',
                      imageUrl: product.imageUrl || '',
                      bundleItems: product.bundleItems || []
                    }); 
                    setIsEditing(true); 
                  }}
                  className="p-2 bg-white/90 backdrop-blur rounded-lg text-stone-600 hover:text-stone-900 shadow-sm"
                >
                  <Edit size={18} />
                </button>
                <button 
                  onClick={() => setConfirmDelete(product.id)}
                  className="p-2 bg-white/90 backdrop-blur rounded-lg text-stone-600 hover:text-red-600 shadow-sm"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            <div className="p-6">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-xl text-brand-green">{product.name}</h3>
                <div className="flex flex-col items-end">
                  <span className="text-brand-green font-bold">${product.price.toLocaleString()}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${
                    product.availability === 'Out of Stock' ? 'text-rose-500' :
                    product.availability === 'Coming Soon' ? 'text-amber-500' :
                    'text-emerald-500'
                  }`}>
                    {product.availability || 'In Stock'}
                  </span>
                </div>
              </div>
              <div className="flex justify-between items-center mb-4">
                <p className="text-stone-400 text-xs font-mono uppercase tracking-widest">{product.model}</p>
                {product.series && (
                  <span className="text-[10px] font-bold text-brand-orange bg-brand-orange/10 px-2 py-0.5 rounded-full uppercase tracking-widest">
                    {product.series}
                  </span>
                )}
              </div>
              
              <div className="flex flex-col gap-2 mb-4">
                <div className="flex gap-2">
                  <select 
                    value={product.category || ''}
                    onChange={(e) => handleQuickUpdate(product.id, { category: e.target.value })}
                    className="flex-1 text-[10px] p-2 bg-stone-50 border border-stone-100 rounded-lg outline-none focus:ring-1 focus:ring-brand-green"
                  >
                    <option value="">Category</option>
                    <option value="Inverter">Inverter</option>
                    <option value="Battery LifePo4">Battery LifePo4</option>
                    <option value="Solar Charge Controllers">Solar Charge Controllers</option>
                    <option value="Solar Panels">Solar Panels</option>
                  </select>
                  <select 
                    value={product.subcategory || ''}
                    onChange={(e) => handleQuickUpdate(product.id, { subcategory: e.target.value })}
                    className="flex-1 text-[10px] p-2 bg-stone-50 border border-stone-100 rounded-lg outline-none focus:ring-1 focus:ring-brand-green"
                  >
                    <option value="">Subcategory</option>
                    <option value="12V">12V</option>
                    <option value="24V">24V</option>
                    <option value="48V">48V</option>
                  </select>
                  <button 
                    onClick={() => handleQuickUpdate(product.id, { hidden: !product.hidden })}
                    className={`p-2 rounded-lg transition-all ${product.hidden ? 'bg-rose-50 text-rose-500' : 'bg-stone-50 text-stone-400 hover:text-brand-green'}`}
                    title={product.hidden ? "Show in Gallery" : "Hide from Gallery"}
                  >
                    {product.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button 
                    onClick={() => handleQuickUpdate(product.id, { isFeatured: !product.isFeatured })}
                    className={`p-2 rounded-lg transition-all ${product.isFeatured ? 'bg-brand-orange/10 text-brand-orange' : 'bg-stone-50 text-stone-400 hover:text-brand-orange'}`}
                    title={product.isFeatured ? "Remove from Slideshow" : "Add to Slideshow"}
                  >
                    <Layout size={16} />
                  </button>
                </div>
                <div className="flex gap-2">
                  <select 
                    value={product.availability || 'In Stock'}
                    onChange={(e) => handleQuickUpdate(product.id, { availability: e.target.value as any })}
                    className="flex-1 text-[10px] p-2 bg-stone-50 border border-stone-100 rounded-lg outline-none focus:ring-1 focus:ring-brand-green"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                    <option value="Coming Soon">Coming Soon</option>
                    <option value="Limited Stock">Limited Stock</option>
                  </select>
                  <div className="flex-1 flex items-center gap-2 bg-stone-50 border border-stone-100 rounded-lg px-2">
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Disc%</span>
                    <input 
                      type="number" 
                      value={product.discount || 0}
                      onChange={(e) => handleQuickUpdate(product.id, { discount: Number(e.target.value) })}
                      className="w-full text-[10px] bg-transparent outline-none focus:text-brand-green font-bold"
                      min="0"
                      max="100"
                    />
                  </div>
                  <div className="flex-1 flex items-center gap-2 bg-stone-50 border border-stone-100 rounded-lg px-2">
                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Disc$</span>
                    <input 
                      type="number" 
                      value={Number(((product.price || 0) * ((product.discount || 0) / 100)).toFixed(2))}
                      onChange={(e) => {
                        const amount = Number(e.target.value);
                        const percentage = (product.price || 0) > 0 ? (amount / (product.price || 0)) * 100 : 0;
                        handleQuickUpdate(product.id, { discount: Number(percentage.toFixed(2)) });
                      }}
                      className="w-full text-[10px] bg-transparent outline-none focus:text-brand-orange font-bold"
                      min="0"
                    />
                  </div>
                </div>
              </div>

              <p className="text-stone-600 text-sm line-clamp-2 mb-4 font-serif italic">{product.description}</p>
              <div className="flex justify-between items-center">
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${product.isBundle ? 'bg-brand-green text-white' : 'bg-stone-100 text-stone-500'}`}>
                  {product.isBundle ? 'Bundle' : 'Single'}
                </span>
                {product.discount > 0 && (
                  <span className="text-brand-orange font-bold text-xs">-{product.discount}% Discount</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Slideshow Management Modal */}


      {/* Edit Modal */}
      <AnimatePresence>
        {isEditing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white md:rounded-[2.5rem] shadow-2xl max-w-2xl w-full h-full md:h-auto overflow-hidden flex flex-col md:max-h-[90vh]"
            >
              <div className="p-6 md:p-8 border-b border-stone-100 flex justify-between items-center">
                <h3 className="text-xl md:text-2xl font-bold tracking-tight text-brand-green">{currentProduct.id ? 'Edit Product' : 'New Product'}</h3>
                <button onClick={() => setIsEditing(false)} className="text-stone-400 hover:text-brand-green transition-colors">
                  <XCircle size={24} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
                {/* Image Upload */}
                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Product Photo</label>
                  <div className="relative group aspect-video bg-stone-50 rounded-2xl border-2 border-dashed border-stone-200 flex flex-col items-center justify-center overflow-hidden hover:border-stone-400 transition-all">
                    {currentProduct.imageUrl ? (
                      <>
                        <img src={currentProduct.imageUrl || undefined} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <p className="text-white text-[10px] md:text-xs font-bold uppercase tracking-widest">Change Photo</p>
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-6">
                        {isUploading ? (
                          <Loader2 size={32} className="mx-auto text-stone-400 animate-spin mb-2" />
                        ) : (
                          <Camera size={32} className="mx-auto text-stone-400 mb-2" />
                        )}
                        <p className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">
                          {isUploading ? 'Uploading...' : 'Upload Product Image'}
                        </p>
                      </div>
                    )}
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                      className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>
                  
                  <div className="relative flex items-center py-2">
                    <div className="flex-grow border-t border-stone-200"></div>
                    <span className="flex-shrink mx-4 text-[10px] md:text-xs font-bold text-stone-300 uppercase tracking-widest">OR</span>
                    <div className="flex-grow border-t border-stone-200"></div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Image URL</label>
                    <input 
                      type="url" 
                      value={currentProduct.imageUrl || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, imageUrl: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                      placeholder="https://example.com/image.jpg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Product Name</label>
                    <input 
                      type="text" 
                      value={currentProduct.name || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Model Number</label>
                    <input 
                      type="text" 
                      value={currentProduct.model || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, model: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Series</label>
                    <input 
                      type="text" 
                      list="series-list"
                      value={currentProduct.series || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, series: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                      placeholder="e.g. EP Series"
                    />
                    <datalist id="series-list">
                      {editSeries.map(s => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Category</label>
                    <input 
                      type="text" 
                      list="category-list"
                      value={currentProduct.category || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, category: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                      placeholder="Select or type category"
                    />
                    <datalist id="category-list">
                      {editCategories.map(c => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Subcategory</label>
                    <input 
                      type="text" 
                      list="subcategory-list"
                      value={currentProduct.subcategory || ''}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, subcategory: e.target.value }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                      placeholder="Select or type subcategory"
                    />
                    <datalist id="subcategory-list">
                      {editSubcategories.map(s => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Availability</label>
                    <select 
                      value={currentProduct.availability || 'In Stock'}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, availability: e.target.value as any }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-brand-green outline-none transition-all text-sm"
                    >
                      <option value="In Stock">In Stock</option>
                      <option value="Out of Stock">Out of Stock</option>
                      <option value="Coming Soon">Coming Soon</option>
                      <option value="Limited Stock">Limited Stock</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Visibility</label>
                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-stone-50 rounded-xl border border-stone-200">
                      <input 
                        type="checkbox" 
                        checked={!!currentProduct.hidden}
                        onChange={e => setCurrentProduct(prev => ({ ...prev, hidden: e.target.checked }))}
                        className="w-5 h-5 rounded border-stone-300 text-brand-green focus:ring-brand-green"
                      />
                      <span className="text-xs md:text-sm font-bold text-stone-600 uppercase tracking-widest">Hide from Gallery</span>
                    </label>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Slideshow</label>
                    <label className="flex items-center gap-3 cursor-pointer p-3 bg-stone-50 rounded-xl border border-stone-200">
                      <input 
                        type="checkbox" 
                        checked={!!currentProduct.isFeatured}
                        onChange={e => setCurrentProduct(prev => ({ ...prev, isFeatured: e.target.checked }))}
                        className="w-5 h-5 rounded border-stone-300 text-brand-orange focus:ring-brand-orange"
                      />
                      <span className="text-xs md:text-sm font-bold text-stone-600 uppercase tracking-widest">Show in Slideshow</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">
                      {currentProduct.isBundle ? 'Bundle Price ($)' : 'Base Price ($)'}
                    </label>
                    <input 
                      type="number" 
                      value={currentProduct.price || 0}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, price: Number(e.target.value) }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">
                      Discount (%)
                    </label>
                    <input 
                      type="number" 
                      value={currentProduct.discount || 0}
                      onChange={e => setCurrentProduct(prev => ({ ...prev, discount: Number(e.target.value) }))}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all text-sm font-bold text-brand-green"
                      min="0"
                      max="100"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">
                      Discount Amount ($)
                    </label>
                    <input 
                      type="number" 
                      value={Number(((currentProduct.price || 0) * ((currentProduct.discount || 0) / 100)).toFixed(2))}
                      onChange={e => {
                        const amount = Number(e.target.value);
                        const price = currentProduct.price || 0;
                        const percentage = price > 0 ? (amount / price) * 100 : 0;
                        setCurrentProduct(prev => ({ ...prev, discount: Number(percentage.toFixed(2)) }));
                      }}
                      className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all text-sm font-bold text-brand-orange"
                      min="0"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Description</label>
                  <textarea 
                    value={currentProduct.description || ''}
                    onChange={e => setCurrentProduct(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all h-32 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">Datasheet URL</label>
                  <input 
                    type="url" 
                    value={currentProduct.datasheetUrl || ''}
                    onChange={e => setCurrentProduct(prev => ({ ...prev, datasheetUrl: e.target.value }))}
                    className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all text-sm"
                    placeholder="https://example.com/datasheet.pdf"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">User Manual URL</label>
                  <input 
                    type="url" 
                    value={currentProduct.manualUrl || ''}
                    onChange={e => setCurrentProduct(prev => ({ ...prev, manualUrl: e.target.value }))}
                    className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl focus:ring-2 focus:ring-stone-900 outline-none transition-all text-sm"
                    placeholder="https://example.com/manual.pdf"
                  />
                </div>
              </div>
              
              <div className="p-6 md:p-8 bg-stone-50 flex flex-col md:flex-row gap-3 md:gap-4">
                <button 
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-4 rounded-xl font-bold text-stone-500 hover:bg-stone-200 transition-all order-2 md:order-1"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSave}
                  className="flex-1 bg-brand-green text-white py-4 rounded-xl font-bold hover:bg-brand-green/90 transition-all shadow-lg shadow-brand-green/10 order-1 md:order-2"
                >
                  Save Product
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

