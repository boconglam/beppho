import type { BankAccount } from '../types/app';

export interface VietnamBank {
  bin: string;
  code: string;
  shortName: string;
  fullName: string;
  accentColor: string;
}

export const VIETNAM_BANKS: VietnamBank[] = [
  {
    bin: '970436',
    code: 'VCB',
    shortName: 'Vietcombank',
    fullName: 'Ngân hàng TMCP Ngoại thương Việt Nam',
    accentColor: '#006837',
  },
  {
    bin: '970407',
    code: 'TCB',
    shortName: 'Techcombank',
    fullName: 'Ngân hàng TMCP Kỹ thương Việt Nam',
    accentColor: '#D71920',
  },
  {
    bin: '970422',
    code: 'MB',
    shortName: 'MB Bank',
    fullName: 'Ngân hàng TMCP Quân đội',
    accentColor: '#141ED2',
  },
  {
    bin: '970418',
    code: 'BIDV',
    shortName: 'BIDV',
    fullName: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',
    accentColor: '#00524E',
  },
  {
    bin: '970415',
    code: 'CTG',
    shortName: 'VietinBank',
    fullName: 'Ngân hàng TMCP Công thương Việt Nam',
    accentColor: '#005596',
  },
  {
    bin: '970416',
    code: 'ACB',
    shortName: 'ACB',
    fullName: 'Ngân hàng TMCP Á Châu',
    accentColor: '#135AA5',
  },
  {
    bin: '970432',
    code: 'VPB',
    shortName: 'VPBank',
    fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng',
    accentColor: '#009345',
  },
  {
    bin: '970423',
    code: 'TPB',
    shortName: 'TPBank',
    fullName: 'Ngân hàng TMCP Tiên Phong',
    accentColor: '#662D91',
  },
  {
    bin: '970405',
    code: 'VBA',
    shortName: 'Agribank',
    fullName: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    accentColor: '#9E1B32',
  },
  {
    bin: '970403',
    code: 'STB',
    shortName: 'Sacombank',
    fullName: 'Ngân hàng TMCP Sài Gòn Thương Tín',
    accentColor: '#005BAC',
  },
  {
    bin: '970441',
    code: 'VIB',
    shortName: 'VIB',
    fullName: 'Ngân hàng TMCP Quốc tế Việt Nam',
    accentColor: '#0066B3',
  },
  {
    bin: '970437',
    code: 'HDB',
    shortName: 'HDBank',
    fullName: 'Ngân hàng TMCP Phát triển TP. Hồ Chí Minh',
    accentColor: '#C8102E',
  },
  {
    bin: '970443',
    code: 'SHB',
    shortName: 'SHB',
    fullName: 'Ngân hàng TMCP Sài Gòn - Hà Nội',
    accentColor: '#F37021',
  },
  {
    bin: '970426',
    code: 'MSB',
    shortName: 'MSB',
    fullName: 'Ngân hàng TMCP Hàng Hải Việt Nam',
    accentColor: '#EA5B0C',
  },
  {
    bin: '970448',
    code: 'OCB',
    shortName: 'OCB',
    fullName: 'Ngân hàng TMCP Phương Đông',
    accentColor: '#008C45',
  },
  {
    bin: '970449',
    code: 'LPB',
    shortName: 'LPBank',
    fullName: 'Ngân hàng TMCP Lộc Phát Việt Nam',
    accentColor: '#004A8F',
  },
  {
    bin: '970440',
    code: 'SEAB',
    shortName: 'SeABank',
    fullName: 'Ngân hàng TMCP Đông Nam Á',
    accentColor: '#E30613',
  },
  {
    bin: '970431',
    code: 'EIB',
    shortName: 'Eximbank',
    fullName: 'Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam',
    accentColor: '#0072BC',
  },
  {
    bin: '970428',
    code: 'NAB',
    shortName: 'Nam A Bank',
    fullName: 'Ngân hàng TMCP Nam Á',
    accentColor: '#005B9E',
  },
  {
    bin: '970454',
    code: 'BVB',
    shortName: 'BVBank / Timo',
    fullName: 'Ngân hàng TMCP Bản Việt',
    accentColor: '#5C2D91',
  },
  {
    bin: '970427',
    code: 'VAB',
    shortName: 'VietABank',
    fullName: 'Ngân hàng TMCP Việt Á',
    accentColor: '#004B8D',
  },
  {
    bin: '970433',
    code: 'VIETBANK',
    shortName: 'VietBank',
    fullName: 'Ngân hàng TMCP Việt Nam Thương Tín',
    accentColor: '#B5121B',
  },
];

export function findVietnamBankByBin(bin: string): VietnamBank | undefined {
  return VIETNAM_BANKS.find((b) => b.bin === bin);
}

/**
 * Normalize Vietnamese text to ASCII uppercase-safe transfer note for banking compatibility.
 */
export function normalizeVietQrText(input: string, maxLen = 50): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9 \-_./]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Standard EMVCo CRC-16/CCITT-FALSE checksum (polynomial 0x1021, initial value 0xFFFF).
 */
export function crc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Build an authentic EMVCo / NAPAS 247 VietQR string scannable by Vietnamese banking apps.
 */
export function buildVietQrPayload(params: {
  bankBin: string;
  accountNumber: string;
  amount?: number;
  description?: string;
}): string {
  const cleanBin = params.bankBin.replace(/\D/g, '');
  const cleanAcc = params.accountNumber.replace(/[^a-zA-Z0-9]/g, '');
  const intAmount = params.amount && params.amount > 0 ? Math.round(params.amount) : 0;
  const cleanDesc = params.description ? normalizeVietQrText(params.description, 50) : '';

  const beneficiaryInfo = formatTlv('00', cleanBin) + formatTlv('01', cleanAcc);
  const merchantAccountInfo =
    formatTlv('00', 'A000000727') +
    formatTlv('01', beneficiaryInfo) +
    formatTlv('02', 'QRIBFTTA');

  let body = '';
  body += formatTlv('00', '01');
  body += formatTlv('01', intAmount > 0 ? '12' : '11');
  body += formatTlv('38', merchantAccountInfo);
  body += formatTlv('53', '704');
  if (intAmount > 0) {
    body += formatTlv('54', String(intAmount));
  }
  body += formatTlv('58', 'VN');
  if (cleanDesc) {
    body += formatTlv('62', formatTlv('08', cleanDesc));
  }

  const payloadWithCrcPrefix = `${body}6304`;
  return `${payloadWithCrcPrefix}${crc16CcittFalse(payloadWithCrcPrefix)}`;
}

/**
 * Return active bank accounts applicable to the selected branch, prioritizing the handler's own accounts if provided.
 */
export function getBranchBankAccounts(
  bankAccounts: BankAccount[],
  branchId: string,
  preferredOwnerUid?: string
): BankAccount[] {
  const active = bankAccounts.filter(
    (acc) => acc.active && (acc.branchId === branchId || acc.branchId === 'all')
  );
  return [...active].sort((a, b) => {
    if (preferredOwnerUid) {
      const aOwned = a.ownerUid === preferredOwnerUid ? 1 : 0;
      const bOwned = b.ownerUid === preferredOwnerUid ? 1 : 0;
      if (aOwned !== bOwned) return bOwned - aOwned;
    }
    const aBranchSpecific = a.branchId === branchId ? 1 : 0;
    const bBranchSpecific = b.branchId === branchId ? 1 : 0;
    if (aBranchSpecific !== bBranchSpecific) return bBranchSpecific - aBranchSpecific;
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return a.bankName.localeCompare(b.bankName, 'vi');
  });
}

/**
 * Return all bank accounts personally owned by a specific order handler (both active and inactive).
 */
export function getPersonalBankAccounts(
  bankAccounts: BankAccount[],
  ownerUid: string,
  branchId?: string
): BankAccount[] {
  return bankAccounts
    .filter((acc) => acc.ownerUid === ownerUid)
    .sort((a, b) => {
      if (branchId) {
        const aMatch = a.branchId === branchId ? 1 : 0;
        const bMatch = b.branchId === branchId ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      if (a.active !== b.active) return a.active ? -1 : 1;
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return a.bankName.localeCompare(b.bankName, 'vi');
    });
}

