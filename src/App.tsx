import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AppNotification,
  ApprovalStatus,
  BankAccount,
  Branch,
  CartItem,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  Promotion,
  Redemption,
  RequestedRole,
  Reward,
  SUPER_ADMIN_EMAIL,
  StaffAssignableRole,
  StaffInvite,
  UserProfile,
  UserRole,
  calculateTier,
  toJsDate,
} from './types/app';
import {
  OperationType,
  appleProvider,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import { loadLocalCollection, saveLocalCollection } from './lib/localSync';
import { matchSmartDishVisual } from './lib/smartDishImage';
import { getPersonalBankAccounts, normalizeVietQrText } from './lib/vietnamBanks';
import {
  fireSellerBrowserNotification,
  playNewOrderChime,
  unlockSellerAudio,
} from './lib/sellerAlerts';
import {
  DEFAULT_BRANCHES,
  DEFAULT_PRODUCTS,
  DEFAULT_PROMOTIONS,
  DEFAULT_REWARDS,
} from './lib/seedData';
import { AppTab, Navigation } from './components/Navigation';
import { StorefrontView } from './components/StorefrontView';
import { CartDrawer } from './components/CartDrawer';
import { LoyaltyView } from './components/LoyaltyView';
import { OrdersView } from './components/OrdersView';
import { QrPaymentModal } from './components/QrPaymentModal';
import { AuthModal, CustomerRegDraft } from './components/AuthModal';
import { SellerOrderAlertBanner } from './components/SellerOrderAlertBanner';
import type { AdminSection } from './components/AdminDashboard';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('menu');
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [branches, setBranches] = useState<Branch[]>(DEFAULT_BRANCHES);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(DEFAULT_BRANCHES[0].id);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [rewards, setRewards] = useState<Reward[]>(DEFAULT_REWARDS);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>(DEFAULT_PROMOTIONS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Record<string, boolean>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [incomingOrderAlerts, setIncomingOrderAlerts] = useState<Order[]>([]);
  const [adminSectionJump, setAdminSectionJump] = useState<{
    section: AdminSection;
    nonce: number;
  } | null>(null);
  const [sellerSoundEnabled, setSellerSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('beppho_seller_sound_v1') !== '0';
    } catch {
      return true;
    }
  });
  const seededOnceRef = useRef(false);
  const hasCloudProductsRef = useRef(false);
  const pendingRegDraftRef = useRef<CustomerRegDraft | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialOrdersLoadedRef = useRef(false);
  const sellerSoundEnabledRef = useRef(sellerSoundEnabled);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  }, []);

  const isStaffApproved = Boolean(
    userProfile &&
      userProfile.approvalStatus === 'approved' &&
      ['super_admin', 'admin', 'staff', 'cashier', 'accountant'].includes(userProfile.role)
  );

  const canManageStaff = Boolean(
    userProfile &&
      userProfile.approvalStatus === 'approved' &&
      (userProfile.role === 'super_admin' || userProfile.role === 'admin')
  );

  const canListUsers = Boolean(
    userProfile &&
      userProfile.approvalStatus === 'approved' &&
      ['super_admin', 'admin', 'accountant', 'cashier'].includes(userProfile.role)
  );

  useEffect(() => {
    sellerSoundEnabledRef.current = sellerSoundEnabled;
    try {
      window.localStorage.setItem('beppho_seller_sound_v1', sellerSoundEnabled ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [sellerSoundEnabled]);

  useEffect(() => {
    if (!isStaffApproved) return;
    const unlock = () => unlockSellerAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isStaffApproved]);

  const pendingSellerOrdersCount = useMemo(
    () => (isStaffApproved ? orders.filter((o) => o.status === 'pending').length : 0),
    [isStaffApproved, orders]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseTitle = 'Bếp Phố — Ẩm thực Việt, Giao hàng & Tích điểm';
    document.title =
      isStaffApproved && pendingSellerOrdersCount > 0
        ? `(${pendingSellerOrdersCount} đơn mới) ${baseTitle}`
        : baseTitle;
  }, [isStaffApproved, pendingSellerOrdersCount]);

  // Hydrate local IndexedDB cache immediately for instant mobile rendering
  useEffect(() => {
    void (async () => {
      const [lb, lp, lr, lpromo, lnotif] = await Promise.all([
        loadLocalCollection<Branch>('branches'),
        loadLocalCollection<Product>('products'),
        loadLocalCollection<Reward>('rewards'),
        loadLocalCollection<Promotion>('promotions'),
        loadLocalCollection<AppNotification>('notifications'),
      ]);
      if (lb.length > 0) setBranches(lb);
      if (lp.length > 0) setProducts(lp);
      if (lr.length > 0) setRewards(lr);
      if (lpromo.length > 0) setPromotions(lpromo);
      if (lnotif.length > 0) setNotifications(lnotif);
    })();
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auth listener & user profile provisioning
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!fbUser) {
        setUserProfile(null);
        setBankAccounts([]);
        setOrders([]);
        setRedemptions([]);
        setAllUsers([]);
        setStaffInvites([]);
        setReadNotificationIds({});
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', fbUser.uid);
      const regDraft = pendingRegDraftRef.current;
      pendingRegDraftRef.current = null;

      try {
        const isSuper =
          fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL && fbUser.emailVerified;

        let matchedInvite: StaffInvite | null = null;
        if (fbUser.email && fbUser.emailVerified && !isSuper) {
          try {
            const invSnap = await getDocs(
              query(collection(db, 'staffInvites'), where('email', '==', fbUser.email.toLowerCase()))
            );
            if (!invSnap.empty) {
              matchedInvite = invSnap.docs[0].data() as StaffInvite;
            }
          } catch {
            // Proceed without invite if lookup fails
          }
        }

        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const providerId = fbUser.providerData[0]?.providerId || '';
          const provider = providerId.includes('apple') ? 'apple' : 'google';

          const assignedRole: UserRole = isSuper
            ? 'super_admin'
            : matchedInvite
            ? matchedInvite.assignedRole
            : 'customer';
          const requestedRole: RequestedRole = matchedInvite ? matchedInvite.assignedRole : 'customer';

          const rawName =
            regDraft?.displayName ||
            fbUser.displayName ||
            matchedInvite?.displayName ||
            fbUser.email?.split('@')[0] ||
            'Thành viên mới';

          const newUser: Record<string, unknown> = {
            uid: fbUser.uid,
            email: (fbUser.email || '').slice(0, 160),
            displayName: rawName.trim().slice(0, 120) || 'Thành viên mới',
            provider,
            role: assignedRole,
            requestedRole,
            approvalStatus: 'approved',
            isLoyaltyMember: regDraft ? regDraft.isLoyaltyMember : true,
            loyaltyPoints: 0,
            totalSpent: 0,
            tier: 'Thành viên',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };

          const phoneValue = (regDraft?.phone || matchedInvite?.phone || '').trim().slice(0, 20);
          if (phoneValue) newUser.phone = phoneValue;
          const addressValue = (regDraft?.address || '').trim().slice(0, 250);
          if (addressValue) newUser.address = addressValue;
          if (matchedInvite && !isSuper) {
            newUser.branchId = matchedInvite.branchId;
            newUser.inviteId = matchedInvite.id;
          }

          await setDoc(userRef, newUser);

          if (matchedInvite && matchedInvite.status === 'pending_login') {
            await updateDoc(doc(db, 'staffInvites', matchedInvite.id), {
              status: 'activated',
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const existing = snap.data() as UserProfile;
          if (
            !isSuper &&
            matchedInvite &&
            existing.role === 'customer' &&
            matchedInvite.status === 'pending_login'
          ) {
            await updateDoc(userRef, {
              role: matchedInvite.assignedRole,
              approvalStatus: 'approved',
              branchId: matchedInvite.branchId,
              inviteId: matchedInvite.id,
              updatedAt: serverTimestamp(),
            });
            await updateDoc(doc(db, 'staffInvites', matchedInvite.id), {
              status: 'activated',
              updatedAt: serverTimestamp(),
            });
          }
          if (regDraft) {
            await updateDoc(userRef, {
              displayName: regDraft.displayName,
              phone: regDraft.phone,
              address: regDraft.address,
              isLoyaltyMember: regDraft.isLoyaltyMember,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
      }

      unsubProfile = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setUserProfile(docSnap.data() as UserProfile);
          }
          setAuthReady(true);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`)
      );
    });

    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, []);

  // Public Firestore listeners (Branches, Products, Rewards, Promotions, Notifications)
  useEffect(() => {
    const unsubBranches = onSnapshot(
      collection(db, 'branches'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as Branch);
          setBranches(list);
          void saveLocalCollection('branches', list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'branches')
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        if (!snap.empty) {
          hasCloudProductsRef.current = true;
          const list = snap.docs.map((d) => d.data() as Product);
          setProducts(list);
          void saveLocalCollection('products', list);
        } else if (hasCloudProductsRef.current) {
          setProducts([]);
          void saveLocalCollection('products', []);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const unsubRewards = onSnapshot(
      collection(db, 'rewards'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as Reward);
          setRewards(list);
          void saveLocalCollection('rewards', list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'rewards')
    );

    const promoQuery = isStaffApproved
      ? collection(db, 'promotions')
      : query(collection(db, 'promotions'), where('active', '==', true));

    const unsubPromos = onSnapshot(
      promoQuery,
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as Promotion);
          setPromotions(list);
          void saveLocalCollection('promotions', list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'promotions')
    );

    const unsubNotifs = onSnapshot(
      collection(db, 'notifications'),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AppNotification)
          .sort((a, b) => toJsDate(b.createdAt).getTime() - toJsDate(a.createdAt).getTime());
        setNotifications(list);
        void saveLocalCollection('notifications', list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubBranches();
      unsubProducts();
      unsubRewards();
      unsubPromos();
      unsubNotifs();
    };
  }, [isStaffApproved]);

  // Seed initial catalog into Firestore once when Super Admin logs in and collections are empty
  useEffect(() => {
    if (
      !authReady ||
      !userProfile ||
      userProfile.role !== 'super_admin' ||
      seededOnceRef.current ||
      !auth.currentUser?.emailVerified ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return;
    }

    const seedFlagKey = 'beppho_initial_seed_v1';
    try {
      if (window.localStorage.getItem(seedFlagKey) === '1') {
        seededOnceRef.current = true;
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    seededOnceRef.current = true;

    void (async () => {
      try {
        const [branchesSnap, productsSnap, rewardsSnap, promosSnap, notifSnap] = await Promise.all([
          getDocs(query(collection(db, 'branches'), limit(1))),
          getDocs(query(collection(db, 'products'), limit(1))),
          getDocs(query(collection(db, 'rewards'), limit(1))),
          getDocs(query(collection(db, 'promotions'), limit(1))),
          getDoc(doc(db, 'notifications', 'notif_welcome_vip')),
        ]);

        const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

        if (branchesSnap.empty) {
          for (const b of DEFAULT_BRANCHES) {
            ops.push({
              ref: doc(db, 'branches', b.id),
              data: {
                ...b,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            });
          }
        }

        if (productsSnap.empty) {
          for (const p of DEFAULT_PRODUCTS) {
            ops.push({
              ref: doc(db, 'products', p.id),
              data: {
                ...p,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            });
          }
        }

        if (rewardsSnap.empty) {
          for (const r of DEFAULT_REWARDS) {
            ops.push({
              ref: doc(db, 'rewards', r.id),
              data: {
                ...r,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
            });
          }
        }

        if (promosSnap.empty) {
          const defaultPromo = DEFAULT_PROMOTIONS[0];
          ops.push({
            ref: doc(db, 'promotions', defaultPromo.id),
            data: {
              ...defaultPromo,
              createdBy: userProfile.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });

          if (!notifSnap.exists()) {
            ops.push({
              ref: doc(db, 'notifications', 'notif_welcome_vip'),
              data: {
                id: 'notif_welcome_vip',
                promotionId: defaultPromo.id,
                title: defaultPromo.title,
                message: defaultPromo.message,
                discountCode: defaultPromo.discountCode,
                discountPercent: defaultPromo.discountPercent,
                targetAudience: defaultPromo.targetAudience,
                createdBy: userProfile.uid,
                createdAt: serverTimestamp(),
              },
            });
          }
        }

        for (let i = 0; i < ops.length; i += 9) {
          const batch = writeBatch(db);
          for (const op of ops.slice(i, i + 9)) {
            batch.set(op.ref, op.data);
          }
          await batch.commit();
        }

        try {
          window.localStorage.setItem(seedFlagKey, '1');
        } catch {
          // Ignore storage access errors
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'seed_initial_catalog');
      }
    })();
  }, [authReady, userProfile]);

  // Reset real-time order alert tracking only when signed-in user or staff privilege changes
  useEffect(() => {
    knownOrderIdsRef.current.clear();
    initialOrdersLoadedRef.current = false;
    setIncomingOrderAlerts([]);
  }, [userProfile?.uid, isStaffApproved]);

  // Authenticated user-scoped listeners (Orders, Redemptions, ReadNotifications, Admin Users list)
  useEffect(() => {
    if (!authReady || !userProfile) return;

    const ordersQuery = isStaffApproved
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', userProfile.uid));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Order)
          .sort((a, b) => toJsDate(b.createdAt).getTime() - toJsDate(a.createdAt).getTime());
        setOrders(list);
        void saveLocalCollection('orders', list);

        if (isStaffApproved) {
          if (!initialOrdersLoadedRef.current) {
            for (const docSnap of snap.docs) {
              knownOrderIdsRef.current.add(docSnap.id);
            }
            if (!snap.metadata.fromCache) {
              initialOrdersLoadedRef.current = true;
            }
          } else {
            const newlyArrived: Order[] = [];
            const handledOrRemovedIds = new Set<string>();

            for (const change of snap.docChanges()) {
              const ord = change.doc.data() as Order;
              if (change.type === 'added') {
                if (!knownOrderIdsRef.current.has(ord.id)) {
                  knownOrderIdsRef.current.add(ord.id);
                  const createdMs = ord.createdAt
                    ? toJsDate(ord.createdAt).getTime()
                    : Date.now();
                  const isRecent = Date.now() - createdMs < 5 * 60 * 1000;
                  if (ord.status === 'pending' && isRecent) {
                    newlyArrived.push(ord);
                  }
                }
              } else if (change.type === 'modified' && ord.status !== 'pending') {
                handledOrRemovedIds.add(ord.id);
              } else if (change.type === 'removed') {
                handledOrRemovedIds.add(ord.id);
              }
            }

            if (handledOrRemovedIds.size > 0) {
              setIncomingOrderAlerts((prev) =>
                prev.filter((item) => !handledOrRemovedIds.has(item.id))
              );
            }

            if (newlyArrived.length > 0) {
              setIncomingOrderAlerts((prev) => {
                const existingIds = new Set(prev.map((o) => o.id));
                const fresh = newlyArrived.filter((o) => !existingIds.has(o.id));
                return [...fresh, ...prev].slice(0, 10);
              });

              if (sellerSoundEnabledRef.current) {
                playNewOrderChime();
              }

              for (const ord of newlyArrived) {
                void fireSellerBrowserNotification(ord, () => {
                  setIncomingOrderAlerts((prev) => prev.filter((item) => item.id !== ord.id));
                  setActiveTab('admin');
                  setAdminSectionJump((prev) => ({
                    section: 'orders',
                    nonce: (prev?.nonce ?? 0) + 1,
                  }));
                });
              }
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const redempQuery = isStaffApproved
      ? collection(db, 'redemptions')
      : query(collection(db, 'redemptions'), where('userId', '==', userProfile.uid));

    const unsubRedemp = onSnapshot(
      redempQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Redemption)
          .sort((a, b) => toJsDate(b.createdAt).getTime() - toJsDate(a.createdAt).getTime());
        setRedemptions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'redemptions')
    );

    const unsubReadNotifs = onSnapshot(
      collection(db, 'users', userProfile.uid, 'readNotifications'),
      (snap) => {
        const map: Record<string, boolean> = {};
        for (const d of snap.docs) map[d.id] = true;
        setReadNotificationIds(map);
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `users/${userProfile.uid}/readNotifications`
        )
    );

    let unsubUsers: (() => void) | null = null;
    if (canListUsers) {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as UserProfile);
          setAllUsers(list);
          void saveLocalCollection('users', list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      );
    }

    let unsubInvites: (() => void) | null = null;
    if (canManageStaff) {
      unsubInvites = onSnapshot(
        collection(db, 'staffInvites'),
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as StaffInvite)
            .sort((a, b) => toJsDate(b.createdAt).getTime() - toJsDate(a.createdAt).getTime());
          setStaffInvites(list);
          void saveLocalCollection('staffInvites', list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites')
      );
    }

    const unsubMyBanks = onSnapshot(
      query(collection(db, 'bankAccounts'), where('ownerUid', '==', userProfile.uid)),
      (snap) => {
        const myDocs = snap.docs.map((d) => d.data() as BankAccount);
        setBankAccounts(myDocs);
        void saveLocalCollection('bankAccounts', myDocs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bankAccounts')
    );

    return () => {
      unsubOrders();
      unsubRedemp();
      unsubReadNotifs();
      if (unsubUsers) unsubUsers();
      if (unsubInvites) unsubInvites();
      if (unsubMyBanks) unsubMyBanks();
    };
  }, [authReady, userProfile, isStaffApproved, canListUsers, canManageStaff]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0] || DEFAULT_BRANCHES[0],
    [branches, selectedBranchId]
  );

  const unreadNotificationsCount = useMemo(() => {
    if (!userProfile) return notifications.length;
    return notifications.filter((n) => !readNotificationIds[n.id]).length;
  }, [notifications, readNotificationIds, userProfile]);

  const myOrders = useMemo(
    () => (userProfile ? orders.filter((o) => o.userId === userProfile.uid) : []),
    [orders, userProfile]
  );

  const myRedemptions = useMemo(
    () => (userProfile ? redemptions.filter((r) => r.userId === userProfile.uid) : []),
    [redemptions, userProfile]
  );

  const unusedRedemptions = useMemo(
    () => myRedemptions.filter((r) => !r.used),
    [myRedemptions]
  );

  // Cart Handlers
  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Đã thêm "${product.name}" vào giỏ hàng`);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  // Auth Actions
  const handleSignInGoogle = async (draft?: CustomerRegDraft) => {
    pendingRegDraftRef.current = draft || null;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      pendingRegDraftRef.current = null;
      throw err;
    }
  };

  const handleSignInApple = async (draft?: CustomerRegDraft) => {
    pendingRegDraftRef.current = draft || null;
    try {
      await signInWithPopup(auth, appleProvider);
    } catch (err) {
      pendingRegDraftRef.current = null;
      throw err;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAuthOpen(false);
    setActiveTab('menu');
  };

  const handleUpdateCustomerProfile = async (payload: {
    displayName: string;
    phone: string;
    address: string;
    isLoyaltyMember: boolean;
  }) => {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        displayName: payload.displayName,
        phone: payload.phone,
        address: payload.address,
        isLoyaltyMember: payload.isLoyaltyMember,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  const handleRequestStaffRole = async (payload: {
    displayName: string;
    phone: string;
    requestedRole: RequestedRole;
    branchId: string;
  }) => {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        displayName: payload.displayName,
        phone: payload.phone,
        requestedRole: payload.requestedRole,
        approvalStatus: 'pending',
        branchId: payload.branchId,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  // Ensure branch exists in Firestore before creating an order if user hasn't seeded yet
  const ensureBranchExists = async (branch: Branch) => {
    const branchSnap = await getDoc(doc(db, 'branches', branch.id));
    if (!branchSnap.exists()) {
      throw new Error(
        'Dữ liệu cơ sở đang được đồng bộ. Vui lòng thử lại sau giây lát hoặc liên hệ quản trị viên.'
      );
    }
  };

  // Submit Delivery / Pickup Order
  const handleSubmitOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    orderType: OrderType;
    paymentMethod: PaymentMethod;
    note: string;
    discountAmount: number;
    redemptionId?: string;
    bankLabel?: string;
  }) => {
    if (!userProfile) return;
    await ensureBranchExists(selectedBranch);

    const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    const deliveryFee = payload.orderType === 'delivery' && subtotal < 200000 ? 15000 : 0;
    const totalAmount = Math.max(0, subtotal + deliveryFee - payload.discountAmount);
    const pointsEarned = cart.reduce((sum, i) => sum + i.product.pointsReward * i.quantity, 0);
    const orderId = makeId('ord');
    const orderCode = `BP-${Math.floor(100000 + Math.random() * 900000)}`;

    const combinedNote = [payload.note, payload.bankLabel ? `CK VietQR: ${payload.bankLabel}` : '']
      .filter(Boolean)
      .join(' · ')
      .slice(0, 300);

    const batch = writeBatch(db);
    const orderDoc: Record<string, unknown> = {
      id: orderId,
      orderCode,
      userId: userProfile.uid,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      deliveryAddress: payload.deliveryAddress,
      orderType: payload.orderType,
      branchId: selectedBranch.id,
      branchName: selectedBranch.name,
      items: cart.map((c) => ({
        productId: c.product.id,
        sku: c.product.sku,
        name: c.product.name,
        price: c.product.price,
        quantity: c.quantity,
        pointsReward: c.product.pointsReward,
      })),
      subtotal,
      deliveryFee,
      discountAmount: payload.discountAmount,
      totalAmount,
      pointsUsed: 0,
      pointsEarned,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentMethod === 'qr' && payload.bankLabel ? 'paid' : 'pending',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (combinedNote) orderDoc.note = combinedNote;

    batch.set(doc(db, 'orders', orderId), orderDoc);

    if (payload.redemptionId) {
      batch.update(doc(db, 'redemptions', payload.redemptionId), {
        used: true,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setCart([]);
      setAppliedPromoCode('');
      setActiveTab('orders');
      showToast(`Đặt đơn ${orderCode} thành công!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  // Per-Product Instant QR Payment Order
  const handleQuickProductQrOrder = async (
    product: Product,
    asPaidStaffPos: boolean,
    selectedBank?: Pick<
      BankAccount,
      'bankBin' | 'bankCode' | 'bankName' | 'accountNumber' | 'accountHolder'
    > & { ownerUid?: string }
  ) => {
    if (!userProfile) {
      setIsAuthOpen(true);
      return;
    }
    await ensureBranchExists(selectedBranch);

    const orderId = makeId('ord');
    const orderCode = `QR-${Math.floor(100000 + Math.random() * 900000)}`;
    const qrNote = selectedBank
      ? `Thanh toán VietQR ${selectedBank.bankName} (${selectedBank.accountNumber})`.slice(0, 300)
      : 'Thanh toán qua mã QR sản phẩm';

    const orderDoc: Record<string, unknown> = {
      id: orderId,
      orderCode,
      userId: userProfile.uid,
      customerName: userProfile.displayName,
      customerPhone: userProfile.phone || '0900000000',
      deliveryAddress: 'Thanh toán QR nhanh tại quầy',
      orderType: 'pickup',
      branchId: selectedBranch.id,
      branchName: selectedBranch.name,
      items: [
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          price: product.price,
          quantity: 1,
          pointsReward: product.pointsReward,
        },
      ],
      subtotal: product.price,
      deliveryFee: 0,
      discountAmount: 0,
      totalAmount: product.price,
      pointsUsed: 0,
      pointsEarned: product.pointsReward,
      paymentMethod: 'qr',
      paymentStatus: selectedBank ? 'paid' : 'pending',
      status: asPaidStaffPos && isStaffApproved ? 'completed' : 'pending',
      note: qrNote,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (isStaffApproved) {
      orderDoc.handlerUid = userProfile.uid;
      orderDoc.handlerName = userProfile.displayName;
      const myAccounts = getPersonalBankAccounts(bankAccounts, userProfile.uid, selectedBranch.id).filter(
        (b) => b.active
      );
      const handlerBank =
        (selectedBank && (!selectedBank.ownerUid || selectedBank.ownerUid === userProfile.uid)
          ? selectedBank
          : myAccounts[0]) || selectedBank;
      if (handlerBank) {
        orderDoc.handlerBankBin = handlerBank.bankBin;
        orderDoc.handlerBankCode = handlerBank.bankCode;
        orderDoc.handlerBankName = handlerBank.bankName;
        orderDoc.handlerAccountNumber = handlerBank.accountNumber;
        orderDoc.handlerAccountHolder = handlerBank.accountHolder;
      }
    }

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      showToast(`Đã ghi nhận thanh toán QR cho "${product.name}" (${orderCode})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('Đã hủy đơn hàng.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // Loyalty Actions
  const handleJoinLoyalty = async () => {
    if (!userProfile) return;
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        isLoyaltyMember: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  const handleRedeemReward = async (reward: Reward) => {
    if (!userProfile) return;
    if (userProfile.loyaltyPoints < reward.pointsCost) {
      throw new Error('Bạn chưa đủ điểm để đổi quà này.');
    }

    const redemptionId = makeId('rdm');
    const voucherCode = `BP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const batch = writeBatch(db);

    batch.update(doc(db, 'users', userProfile.uid), {
      loyaltyPoints: userProfile.loyaltyPoints - reward.pointsCost,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'redemptions', redemptionId), {
      id: redemptionId,
      userId: userProfile.uid,
      rewardId: reward.id,
      rewardTitle: reward.title,
      pointsSpent: reward.pointsCost,
      discountAmount: reward.discountAmount,
      voucherCode,
      used: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `redemptions/${redemptionId}`);
    }
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    if (!userProfile) return;
    try {
      await setDoc(doc(db, 'users', userProfile.uid, 'readNotifications', notificationId), {
        notificationId,
        readAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${userProfile.uid}/readNotifications/${notificationId}`
      );
    }
  };

  // Staff / Handler Actions
  const handleClaimOrderWithBank = async (order: Order, chosenBank?: BankAccount) => {
    if (!userProfile) return;
    if (order.handlerUid && order.handlerUid !== userProfile.uid) {
      throw new Error('Đơn hàng này đang được nhân sự khác xử lý với tài khoản riêng của họ.');
    }

    const myAccounts = getPersonalBankAccounts(bankAccounts, userProfile.uid, order.branchId).filter(
      (b) => b.active
    );
    const bankToUse = chosenBank || myAccounts[0];
    const updatePayload: Record<string, unknown> = {
      handlerUid: userProfile.uid,
      handlerName: userProfile.displayName,
      updatedAt: serverTimestamp(),
    };
    if (bankToUse) {
      updatePayload.handlerBankBin = bankToUse.bankBin;
      updatePayload.handlerBankCode = bankToUse.bankCode;
      updatePayload.handlerBankName = bankToUse.bankName;
      updatePayload.handlerAccountNumber = bankToUse.accountNumber;
      updatePayload.handlerAccountHolder = bankToUse.accountHolder;
    }

    try {
      await updateDoc(doc(db, 'orders', order.id), updatePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleUpdateOrderStatus = async (
    order: Order,
    nextStatus: OrderStatus,
    markPaid?: boolean
  ) => {
    if (!userProfile) return;
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    };
    if (markPaid) updatePayload.paymentStatus = 'paid';

    // Bind current processor's personal bank account automatically when claiming an unclaimed order
    if (!order.handlerUid) {
      updatePayload.handlerUid = userProfile.uid;
      updatePayload.handlerName = userProfile.displayName;
      const myAccounts = getPersonalBankAccounts(bankAccounts, userProfile.uid, order.branchId).filter(
        (b) => b.active
      );
      if (myAccounts[0]) {
        updatePayload.handlerBankBin = myAccounts[0].bankBin;
        updatePayload.handlerBankCode = myAccounts[0].bankCode;
        updatePayload.handlerBankName = myAccounts[0].bankName;
        updatePayload.handlerAccountNumber = myAccounts[0].accountNumber;
        updatePayload.handlerAccountHolder = myAccounts[0].accountHolder;
      }
    }

    batch.update(doc(db, 'orders', order.id), updatePayload);

    // Award loyalty points & totalSpent when order transitions to completed
    if (nextStatus === 'completed' && order.status !== 'completed') {
      try {
        const custSnap = await getDoc(doc(db, 'users', order.userId));
        if (custSnap.exists()) {
          const cust = custSnap.data() as UserProfile;
          const newTotalSpent = (cust.totalSpent || 0) + order.totalAmount;
          const newPoints = (cust.loyaltyPoints || 0) + order.pointsEarned;
          batch.update(doc(db, 'users', order.userId), {
            loyaltyPoints: newPoints,
            totalSpent: newTotalSpent,
            tier: calculateTier(newTotalSpent),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Proceed updating order status if user lookup unavailable
      }
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleApproveUserRole = async (
    uid: string,
    role: UserRole,
    status: ApprovalStatus,
    branchId: string
  ) => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        role,
        approvalStatus: status,
        branchId,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleAddStaffInvite = async (invite: {
    email: string;
    displayName: string;
    phone: string;
    assignedRole: StaffAssignableRole;
    branchId: string;
  }) => {
    if (!userProfile) return;
    const id = makeId('inv');
    const normalizedEmail = invite.email.trim().toLowerCase();
    const isAdminActor = userProfile.role === 'super_admin' || userProfile.role === 'admin';
    if (!isAdminActor) return;

    const existingUser = allUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
    const canModifyExisting = Boolean(
      existingUser &&
        existingUser.role !== 'super_admin' &&
        (userProfile.role === 'super_admin' || existingUser.role !== 'admin')
    );

    const inviteDoc: Record<string, unknown> = {
      id,
      email: normalizedEmail,
      displayName: invite.displayName.trim(),
      assignedRole: invite.assignedRole,
      branchId: invite.branchId,
      status: 'pending_login',
      invitedBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (invite.phone.trim()) {
      inviteDoc.phone = invite.phone.trim();
    }

    try {
      await setDoc(doc(db, 'staffInvites', id), inviteDoc);
      if (canModifyExisting && existingUser) {
        await updateDoc(doc(db, 'users', existingUser.uid), {
          role: invite.assignedRole,
          approvalStatus: 'approved',
          branchId: invite.branchId,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'staffInvites', id), {
          status: 'activated',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffInvites/${id}`);
    }
  };

  const handleUpdateStaffInvite = async (
    invite: StaffInvite,
    assignedRole: StaffAssignableRole,
    branchId: string
  ) => {
    try {
      await updateDoc(doc(db, 'staffInvites', invite.id), {
        assignedRole,
        branchId,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staffInvites/${invite.id}`);
    }
  };

  const handleDeleteStaffInvite = async (inviteId: string) => {
    try {
      await deleteDoc(doc(db, 'staffInvites', inviteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffInvites/${inviteId}`);
    }
  };

  const handleAddBranch = async (branch: Omit<Branch, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = makeId('branch');
    try {
      await setDoc(doc(db, 'branches', id), {
        ...branch,
        id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `branches/${id}`);
    }
  };

  const handleUpdateBranch = async (
    branch: Branch,
    updates: Pick<Branch, 'name' | 'address' | 'phone' | 'openHours' | 'status'>
  ) => {
    try {
      await updateDoc(doc(db, 'branches', branch.id), {
        name: updates.name,
        address: updates.address,
        phone: updates.phone,
        openHours: updates.openHours,
        status: updates.status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `branches/${branch.id}`);
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    try {
      await deleteDoc(doc(db, 'branches', branchId));
      if (selectedBranchId === branchId) {
        const remaining = branches.filter((b) => b.id !== branchId);
        if (remaining[0]) setSelectedBranchId(remaining[0].id);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `branches/${branchId}`);
    }
  };

  const handleToggleBranchStatus = async (branch: Branch) => {
    try {
      await updateDoc(doc(db, 'branches', branch.id), {
        status: branch.status === 'active' ? 'paused' : 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `branches/${branch.id}`);
    }
  };

  const handleAddProduct = async (
    product: Omit<Product, 'id' | 'qrPayload' | 'createdAt' | 'updatedAt'>
  ) => {
    const id = makeId('prod');
    const resolvedImg = (
      product.imageUrl?.trim() || matchSmartDishVisual(product.name, product.category).imageUrl
    ).slice(0, 500);
    const cleanSku = product.sku.trim().toUpperCase();
    try {
      await setDoc(doc(db, 'products', id), {
        ...product,
        id,
        sku: cleanSku,
        imageUrl: resolvedImg,
        qrPayload: `BEPPHO|PAY|${cleanSku}|${product.price}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
    }
  };

  const handleUpdateProduct = async (
    product: Product,
    updates: Pick<Product, 'name' | 'sku' | 'price' | 'pointsReward' | 'category' | 'description' | 'imageUrl'>
  ) => {
    const cleanSku = updates.sku.trim().toUpperCase();
    const cleanDesc =
      updates.description.trim() || 'Món ngon chế biến tươi mới mỗi ngày tại Bếp Phố.';
    const resolvedImg = (
      updates.imageUrl?.trim() || matchSmartDishVisual(updates.name, updates.category).imageUrl
    ).slice(0, 500);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        name: updates.name.trim(),
        sku: cleanSku,
        price: updates.price,
        category: updates.category,
        description: cleanDesc,
        imageUrl: resolvedImg,
        pointsReward: Math.max(0, Math.min(10000, Math.round(updates.pointsReward))),
        qrPayload: `BEPPHO|PAY|${cleanSku}|${updates.price}`,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      if (qrProduct?.id === productId) setQrProduct(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleToggleProductAvailable = async (product: Product) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        isAvailable: !product.isAvailable,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleAddPromotion = async (promo: {
    title: string;
    message: string;
    discountPercent: number;
    discountCode: string;
    targetAudience: 'all' | 'loyalty' | 'vip';
    autoNotify: boolean;
  }) => {
    if (!userProfile) return;
    const promoId = makeId('promo');
    const batch = writeBatch(db);

    batch.set(doc(db, 'promotions', promoId), {
      id: promoId,
      title: promo.title,
      message: promo.message,
      discountPercent: promo.discountPercent,
      discountCode: promo.discountCode,
      targetAudience: promo.targetAudience,
      autoNotify: promo.autoNotify,
      active: true,
      createdBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (promo.autoNotify) {
      const notifId = makeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        promotionId: promoId,
        title: promo.title,
        message: promo.message,
        discountCode: promo.discountCode,
        discountPercent: promo.discountPercent,
        targetAudience: promo.targetAudience,
        createdBy: userProfile.uid,
        createdAt: serverTimestamp(),
      });

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(promo.title, { body: promo.message });
      }
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `promotions/${promoId}`);
    }
  };

  // Strictly Personal Bank Account CRUD per Order Handler (uncontrollable by other Admins/Super Admin)
  const handleAddBankAccount = async (
    input: Omit<BankAccount, 'id' | 'ownerUid' | 'ownerName' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!userProfile) return;
    const id = makeId('bank');
    const cleanNumber = input.accountNumber.replace(/[^a-zA-Z0-9]/g, '').slice(0, 30);
    const cleanHolder = (
      normalizeVietQrText(input.accountHolder, 120).toUpperCase() || input.accountHolder.trim()
    ).slice(0, 120);

    try {
      const batch = writeBatch(db);
      if (input.isDefault) {
        for (const existingAcc of bankAccounts) {
          if (
            existingAcc.ownerUid === userProfile.uid &&
            existingAcc.isDefault &&
            existingAcc.branchId === input.branchId
          ) {
            batch.update(doc(db, 'bankAccounts', existingAcc.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      batch.set(doc(db, 'bankAccounts', id), {
        id,
        ownerUid: userProfile.uid,
        ownerName: userProfile.displayName,
        bankBin: input.bankBin.replace(/\D/g, '').slice(0, 12),
        bankCode: input.bankCode.trim().slice(0, 20),
        bankName: input.bankName.trim().slice(0, 120),
        accountNumber: cleanNumber,
        accountHolder: cleanHolder,
        branchId: input.branchId || 'all',
        isDefault: input.isDefault,
        active: input.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `bankAccounts/${id}`);
    }
  };

  const handleUpdateBankAccount = async (
    account: BankAccount,
    updates: Pick<
      BankAccount,
      'bankBin' | 'bankCode' | 'bankName' | 'accountNumber' | 'accountHolder' | 'branchId' | 'isDefault' | 'active'
    >
  ) => {
    if (!userProfile || account.ownerUid !== userProfile.uid) return;
    const cleanNumber = updates.accountNumber.replace(/[^a-zA-Z0-9]/g, '').slice(0, 30);
    const cleanHolder = (
      normalizeVietQrText(updates.accountHolder, 120).toUpperCase() || updates.accountHolder.trim()
    ).slice(0, 120);

    try {
      const batch = writeBatch(db);
      if (updates.isDefault) {
        for (const existingAcc of bankAccounts) {
          if (
            existingAcc.id !== account.id &&
            existingAcc.ownerUid === userProfile.uid &&
            existingAcc.isDefault &&
            existingAcc.branchId === updates.branchId
          ) {
            batch.update(doc(db, 'bankAccounts', existingAcc.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      batch.update(doc(db, 'bankAccounts', account.id), {
        ownerName: userProfile.displayName,
        bankBin: updates.bankBin.replace(/\D/g, '').slice(0, 12),
        bankCode: updates.bankCode.trim().slice(0, 20),
        bankName: updates.bankName.trim().slice(0, 120),
        accountNumber: cleanNumber,
        accountHolder: cleanHolder,
        branchId: updates.branchId || 'all',
        isDefault: updates.isDefault,
        active: updates.active,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bankAccounts/${account.id}`);
    }
  };

  const handleDeleteBankAccount = async (accountId: string) => {
    if (!userProfile) return;
    const target = bankAccounts.find((b) => b.id === accountId);
    if (target && target.ownerUid !== userProfile.uid) return;
    try {
      await deleteDoc(doc(db, 'bankAccounts', accountId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bankAccounts/${accountId}`);
    }
  };

  const handleForceCloudLocalSync = async () => {
    await Promise.all([
      saveLocalCollection('branches', branches),
      saveLocalCollection('products', products),
      saveLocalCollection('rewards', rewards),
      saveLocalCollection('bankAccounts', bankAccounts),
      saveLocalCollection('orders', orders),
      saveLocalCollection('users', allUsers),
      saveLocalCollection('staffInvites', staffInvites),
      saveLocalCollection('promotions', promotions),
      saveLocalCollection('notifications', notifications),
    ]);
  };

  const activeBanner = useMemo(() => {
    const p = promotions.find((item) => item.active);
    return p ? { title: p.title, discountCode: p.discountCode } : null;
  }, [promotions]);

  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#141413] flex flex-col">
      <Navigation
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cartCount={totalCartItems}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        userProfile={userProfile}
        unreadNotifications={unreadNotificationsCount}
        isStaffApproved={isStaffApproved}
        pendingSellerOrders={pendingSellerOrdersCount}
      />

      {isStaffApproved && (
        <SellerOrderAlertBanner
          alerts={incomingOrderAlerts}
          onViewOrder={(order) => {
            setIncomingOrderAlerts((prev) => prev.filter((item) => item.id !== order.id));
            setActiveTab('admin');
            setAdminSectionJump((prev) => ({
              section: 'orders',
              nonce: (prev?.nonce ?? 0) + 1,
            }));
          }}
          onDismiss={(orderId) =>
            setIncomingOrderAlerts((prev) => prev.filter((item) => item.id !== orderId))
          }
          onDismissAll={() => setIncomingOrderAlerts([])}
        />
      )}

      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          <span>Chế độ ngoại tuyến — Đang dùng dữ liệu cục bộ</span>
        </div>
      )}

      {/* Non-intrusive Feedback Toast */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-zinc-950 text-white text-xs sm:text-sm px-4 py-3 rounded-xl shadow-lg max-w-sm">
          {toastMsg}
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'menu' && (
          <StorefrontView
            branches={branches}
            selectedBranch={selectedBranch}
            onSelectBranch={setSelectedBranchId}
            products={products}
            onAddToCart={handleAddToCart}
            onOpenProductQr={(p) => setQrProduct(p)}
            activePromoBanner={activeBanner}
            onApplyPromoCode={(code) => {
              setAppliedPromoCode(code);
              setIsCartOpen(true);
            }}
          />
        )}

        {activeTab === 'loyalty' && (
          <LoyaltyView
            userProfile={userProfile}
            rewards={rewards}
            redemptions={myRedemptions}
            onOpenAuth={() => setIsAuthOpen(true)}
            onJoinLoyalty={handleJoinLoyalty}
            onRedeemReward={handleRedeemReward}
            onUseVoucherInCart={() => setIsCartOpen(true)}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            userProfile={userProfile}
            orders={myOrders}
            notifications={notifications}
            readNotificationIds={readNotificationIds}
            onMarkNotificationRead={handleMarkNotificationRead}
            onApplyPromoCode={(code) => {
              setAppliedPromoCode(code);
              setIsCartOpen(true);
            }}
            onCancelOrder={handleCancelOrder}
            onOpenAuth={() => setIsAuthOpen(true)}
          />
        )}

        {activeTab === 'admin' && isStaffApproved && userProfile && (
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-6 py-12 space-y-4">
                <div className="h-8 w-64 bg-zinc-200 rounded animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((k) => (
                    <div key={k} className="h-28 bg-white border border-zinc-200 rounded-xl animate-pulse" />
                  ))}
                </div>
              </div>
            }
          >
            <AdminDashboard
              currentUser={userProfile}
              branches={branches}
              products={products}
              rewards={rewards}
              bankAccounts={bankAccounts}
              orders={orders}
              users={allUsers}
              staffInvites={staffInvites}
              promotions={promotions}
              isOnline={isOnline}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onClaimOrderWithBank={handleClaimOrderWithBank}
              onApproveUserRole={handleApproveUserRole}
              onAddStaffInvite={handleAddStaffInvite}
              onUpdateStaffInvite={handleUpdateStaffInvite}
              onDeleteStaffInvite={handleDeleteStaffInvite}
              onAddBranch={handleAddBranch}
              onUpdateBranch={handleUpdateBranch}
              onDeleteBranch={handleDeleteBranch}
              onToggleBranchStatus={handleToggleBranchStatus}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onToggleProductAvailable={handleToggleProductAvailable}
              onAddBankAccount={handleAddBankAccount}
              onUpdateBankAccount={handleUpdateBankAccount}
              onDeleteBankAccount={handleDeleteBankAccount}
              onAddPromotion={handleAddPromotion}
              onOpenProductQr={(p) => setQrProduct(p)}
              onForceCloudLocalSync={handleForceCloudLocalSync}
              requestedSection={adminSectionJump}
              sellerSoundEnabled={sellerSoundEnabled}
              onToggleSellerSound={() => setSellerSoundEnabled((prev) => !prev)}
            />
          </Suspense>
        )}
      </main>

      <footer className="hidden md:block border-t border-zinc-200 bg-white py-6 px-8 text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <span>Bếp Phố — Hệ thống Ẩm thực, Giao hàng &amp; Khách hàng thân thiết</span>
          <span>Mở rộng đa cơ sở · Đồng bộ dữ liệu Đám mây &amp; Cục bộ</span>
        </div>
      </footer>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        selectedBranch={selectedBranch}
        bankAccounts={bankAccounts}
        userProfile={userProfile}
        promotions={promotions}
        unusedRedemptions={unusedRedemptions}
        initialPromoCode={appliedPromoCode}
        onSavePersonalBank={handleAddBankAccount}
        onRequireLogin={() => {
          setIsCartOpen(false);
          setIsAuthOpen(true);
        }}
        onSubmitOrder={handleSubmitOrder}
      />

      <QrPaymentModal
        product={qrProduct}
        branch={selectedBranch}
        bankAccounts={bankAccounts}
        currentUser={userProfile}
        isStaff={isStaffApproved}
        onSavePersonalBank={handleAddBankAccount}
        onClose={() => setQrProduct(null)}
        onQuickPayOrder={handleQuickProductQrOrder}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        userProfile={userProfile}
        branches={branches}
        onSignInGoogle={handleSignInGoogle}
        onSignInApple={handleSignInApple}
        onSignOut={handleSignOut}
        onUpdateCustomerProfile={handleUpdateCustomerProfile}
        onRequestStaffRole={handleRequestStaffRole}
      />
    </div>
  );
}
