import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  QrCode,
  UserCheck,
  X,
} from 'lucide-react';
import { BankAccount, Branch, Product, UserProfile, formatVND } from '../types/app';
import {
  VIETNAM_BANKS,
  buildVietQrPayload,
  findVietnamBankByBin,
  getPersonalBankAccounts,
  normalizeVietQrText,
} from '../lib/vietnamBanks';

type SelectedBankSnapshot = Pick<
  BankAccount,
  'bankBin' | 'bankCode' | 'bankName' | 'accountNumber' | 'accountHolder'
> & { ownerUid?: string };

interface QrPaymentModalProps {
  product: Product | null;
  branch: Branch;
  bankAccounts: BankAccount[];
  currentUser: UserProfile | null;
  isStaff: boolean;
  onSavePersonalBank: (
    account: Omit<BankAccount, 'id' | 'ownerUid' | 'ownerName' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onClose: () => void;
  onQuickPayOrder: (
    product: Product,
    asPaidStaffPos: boolean,
    selectedBank?: SelectedBankSnapshot
  ) => Promise<void>;
}

export const QrPaymentModal: React.FC<QrPaymentModalProps> = ({
  product,
  branch,
  bankAccounts,
  currentUser,
  isStaff,
  onSavePersonalBank,
  onClose,
  onQuickPayOrder,
}) => {
  const [copiedField, setCopiedField] = useState<'stk' | 'note' | 'qr' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savingBank, setSavingBank] = useState(false);

  const myActiveAccounts = useMemo(() => {
    if (!currentUser) return [];
    return getPersonalBankAccounts(bankAccounts, currentUser.uid, branch.id).filter(
      (b) => b.active && (b.branchId === branch.id || b.branchId === 'all')
    );
  }, [bankAccounts, currentUser, branch.id]);

  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [useCustomInput, setUseCustomInput] = useState<boolean>(false);
  const [customBankBin, setCustomBankBin] = useState<string>(VIETNAM_BANKS[0].bin);
  const [customBankSearch, setCustomBankSearch] = useState<string>('');
  const [customAccNumber, setCustomAccNumber] = useState<string>('');
  const [customAccHolder, setCustomAccHolder] = useState<string>('');

  useEffect(() => {
    if (myActiveAccounts.length === 0) {
      setSelectedBankId('');
      setUseCustomInput(true);
      return;
    }
    if (!useCustomInput && !myActiveAccounts.some((b) => b.id === selectedBankId)) {
      setSelectedBankId(myActiveAccounts[0].id);
    }
  }, [myActiveAccounts, selectedBankId, useCustomInput]);

  useEffect(() => {
    if (currentUser && !customAccHolder) {
      setCustomAccHolder(normalizeVietQrText(currentUser.displayName, 60).toUpperCase());
    }
  }, [currentUser, customAccHolder]);

  const filteredBanks = useMemo(() => {
    const q = normalizeVietQrText(customBankSearch, 40).toLowerCase();
    if (!q) return VIETNAM_BANKS;
    return VIETNAM_BANKS.filter(
      (b) =>
        b.shortName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        normalizeVietQrText(b.fullName, 100).toLowerCase().includes(q) ||
        b.bin.includes(q)
    );
  }, [customBankSearch]);

  const savedSelectedAccount = useMemo(
    () => (!useCustomInput ? myActiveAccounts.find((b) => b.id === selectedBankId) || null : null),
    [myActiveAccounts, selectedBankId, useCustomInput]
  );

  const activeBankSnapshot: SelectedBankSnapshot | null = useMemo(() => {
    if (savedSelectedAccount) return savedSelectedAccount;
    const cleanNum = customAccNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanNum.length < 4) return null;
    const meta = findVietnamBankByBin(customBankBin) || VIETNAM_BANKS[0];
    const cleanHolder = (
      normalizeVietQrText(customAccHolder, 120).toUpperCase() ||
      customAccHolder.trim() ||
      normalizeVietQrText(currentUser?.displayName || 'CHU TAI KHOAN', 120).toUpperCase()
    ).slice(0, 120);
    return {
      bankBin: meta.bin,
      bankCode: meta.code,
      bankName: meta.shortName,
      accountNumber: cleanNum,
      accountHolder: cleanHolder,
      ownerUid: currentUser?.uid,
    };
  }, [savedSelectedAccount, customAccNumber, customBankBin, customAccHolder, currentUser]);

  if (!product) return null;

  const transferNote = normalizeVietQrText(`BEPPHO ${product.sku}`, 40);
  const qrContent = activeBankSnapshot
    ? buildVietQrPayload({
        bankBin: activeBankSnapshot.bankBin,
        accountNumber: activeBankSnapshot.accountNumber,
        amount: product.price,
        description: transferNote,
      })
    : `${product.qrPayload}|BRANCH:${branch.id}|AMOUNT:${product.price}`;

  const bankMeta = activeBankSnapshot ? findVietnamBankByBin(activeBankSnapshot.bankBin) : undefined;

  const handleCopy = (field: 'stk' | 'note' | 'qr', value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSaveCustomToMyList = async () => {
    if (!currentUser || !activeBankSnapshot || savedSelectedAccount) return;
    setSavingBank(true);
    try {
      await onSavePersonalBank({
        bankBin: activeBankSnapshot.bankBin,
        bankCode: activeBankSnapshot.bankCode,
        bankName: activeBankSnapshot.bankName,
        accountNumber: activeBankSnapshot.accountNumber,
        accountHolder: activeBankSnapshot.accountHolder,
        branchId: 'all',
        isDefault: myActiveAccounts.length === 0,
        active: true,
      });
      setUseCustomInput(false);
    } finally {
      setSavingBank(false);
    }
  };

  const handleQuickConfirm = async (asPaidStaffPos: boolean) => {
    setSubmitting(true);
    try {
      await onQuickPayOrder(product, asPaidStaffPos, activeBankSnapshot || undefined);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-zinc-500">
              Thanh toán VietQR nhanh từng sản phẩm
            </p>
            <h3 className="text-lg font-semibold text-zinc-900 mt-0.5">{product.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ QR"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved Personal Accounts Chips + Toggle to Custom Input */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Ngân hàng &amp; STK cá nhân nhận QR</span>
            </span>
            {myActiveAccounts.length > 0 && (
              <button
                type="button"
                onClick={() => setUseCustomInput((v) => !v)}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                {useCustomInput ? 'Chọn từ STK đã lưu' : '+ Nhập STK khác'}
              </button>
            )}
          </div>

          {myActiveAccounts.length > 0 && !useCustomInput && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {myActiveAccounts.map((acc) => {
                const isSelected = savedSelectedAccount?.id === acc.id;
                const meta = findVietnamBankByBin(acc.bankBin);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setUseCustomInput(false);
                      setSelectedBankId(acc.id);
                    }}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-colors min-h-[44px] ${
                      isSelected
                        ? 'border-[#0F766E] bg-emerald-50/70 text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta?.accentColor || '#0F766E' }}
                      />
                      <span className="text-xs font-semibold truncate">{acc.bankName}</span>
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500 truncate mt-0.5">
                      {acc.accountNumber}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {(useCustomInput || myActiveAccounts.length === 0) && (
            <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-3 space-y-2.5">
              <input
                type="search"
                value={customBankSearch}
                onChange={(e) => setCustomBankSearch(e.target.value)}
                placeholder="Tìm ngân hàng VN (VCB, MB, Techcombank, ACB, BIDV...)"
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs min-h-[36px]"
              />
              <select
                aria-label="Chọn ngân hàng Việt Nam"
                value={customBankBin}
                onChange={(e) => setCustomBankBin(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs sm:text-sm min-h-[40px]"
              >
                {filteredBanks.length === 0 ? (
                  <option value={customBankBin}>Không có ngân hàng phù hợp</option>
                ) : (
                  filteredBanks.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.shortName} ({b.code}) — {b.fullName}
                    </option>
                  ))
                )}
              </select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={30}
                  placeholder="Số tài khoản cá nhân"
                  value={customAccNumber}
                  onChange={(e) =>
                    setCustomAccNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ''))
                  }
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs sm:text-sm font-mono min-h-[40px]"
                />
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Tên chủ tài khoản"
                  value={customAccHolder}
                  onChange={(e) => setCustomAccHolder(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs sm:text-sm uppercase min-h-[40px]"
                />
              </div>
              {currentUser && customAccNumber.replace(/[^a-zA-Z0-9]/g, '').length >= 4 && (
                <button
                  type="button"
                  disabled={savingBank}
                  onClick={() => void handleSaveCustomToMyList()}
                  className="w-full py-2 px-3 rounded-lg border border-[#0F766E]/40 bg-emerald-50/70 text-[#0F766E] text-xs font-medium hover:bg-emerald-100/70 flex items-center justify-center gap-1.5 min-h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {savingBank ? 'Đang lưu...' : 'Lưu vào tài khoản cá nhân của tôi'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* QR Display */}
        <div className="bg-[#FAFAFA] border border-zinc-200 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
          {activeBankSnapshot ? (
            <>
              <div className="bg-white p-3 rounded-xl border border-zinc-200">
                <QRCodeSVG value={qrContent} size={184} level="M" includeMargin={false} />
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-bold text-zinc-950">
                  {formatVND(product.price)}
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Mã SKU: <span className="font-mono">{product.sku}</span> · Cơ sở: {branch.name}
                </p>
              </div>
            </>
          ) : (
            <div className="py-6 px-3 space-y-2">
              <div className="w-11 h-11 rounded-xl bg-zinc-200/70 text-zinc-500 flex items-center justify-center mx-auto">
                <QrCode className="w-5 h-5" />
              </div>
              <p className="text-xs font-medium text-zinc-800">
                Chọn ngân hàng &amp; nhập số tài khoản cá nhân (tối thiểu 4 ký tự) ở trên để hiển thị mã VietQR chuẩn NAPAS 247.
              </p>
              <p className="font-mono-tabular text-base font-bold text-[#0F766E]">
                {formatVND(product.price)}
              </p>
            </div>
          )}

          {activeBankSnapshot && (
            <>
              <div className="w-full bg-white border border-zinc-200 rounded-xl p-3 text-left text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Ngân hàng</span>
                  <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: bankMeta?.accentColor || '#0F766E' }}
                    />
                    {activeBankSnapshot.bankName} ({activeBankSnapshot.bankCode})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Số tài khoản</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('stk', activeBankSnapshot.accountNumber)}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-950 hover:text-[#0F766E]"
                  >
                    <span>{activeBankSnapshot.accountNumber}</span>
                    {copiedField === 'stk' ? (
                      <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Chủ tài khoản</span>
                  <span className="font-medium text-zinc-900 truncate max-w-[200px]">
                    {activeBankSnapshot.accountHolder}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">Nội dung CK</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('note', transferNote)}
                    className="inline-flex items-center gap-1.5 font-mono font-medium text-[#0F766E] hover:underline"
                  >
                    <span>{transferNote}</span>
                    {copiedField === 'note' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopy('qr', qrContent)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:underline py-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedField === 'qr'
                    ? 'Đã sao chép chuỗi VietQR'
                    : 'Sao chép chuỗi thanh toán VietQR'}
                </span>
              </button>
            </>
          )}
        </div>

        {isStaff && currentUser && (
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl px-3.5 py-2 text-[11px] text-emerald-900 flex items-center gap-2">
            <UserCheck className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
            <span>
              Tài khoản nhận QR thuộc riêng bạn (<strong>{currentUser.displayName}</strong>) — quản trị viên khác không kiểm soát.
            </span>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleQuickConfirm(false)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            <span>
              {submitting
                ? 'Đang ghi nhận...'
                : activeBankSnapshot
                ? 'Đã chuyển khoản QR — Tạo đơn ngay'
                : 'Tạo đơn thanh toán QR'}
            </span>
          </button>

          {isStaff && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleQuickConfirm(true)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-zinc-900 text-white text-sm font-medium hover:bg-zinc-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Xác nhận thu ngân tại quầy (QR của tôi)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
