import * as XLSX from 'xlsx';
import { Branch, Order, Product, UserProfile, getRoleLabel, getStatusLabel, toJsDate } from '../types/app';

export interface ExcelExportInput {
  orders: Order[];
  branches: Branch[];
  products: Product[];
  users: UserProfile[];
  periodLabel: string;
}

export function exportBusinessReportExcel({
  orders,
  branches,
  products,
  users,
  periodLabel,
}: ExcelExportInput): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Tổng quan doanh thu theo cơ sở
  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const branchSummaryRows = branches.map((b) => {
    const branchOrders = validOrders.filter((o) => o.branchId === b.id);
    const revenue = branchOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const qrRevenue = branchOrders
      .filter((o) => o.paymentMethod === 'qr')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const codRevenue = branchOrders
      .filter((o) => o.paymentMethod === 'cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      'Mã cơ sở': b.id,
      'Tên cơ sở': b.name,
      'Trạng thái': b.status === 'active' ? 'Đang hoạt động' : 'Tạm nghỉ',
      'Số đơn hàng': branchOrders.length,
      'Doanh thu QR (VNĐ)': qrRevenue,
      'Doanh thu Tiền mặt/COD (VNĐ)': codRevenue,
      'Tổng doanh thu (VNĐ)': revenue,
      'Kỳ báo cáo': periodLabel,
    };
  });

  const wsSummary = XLSX.utils.json_to_sheet(
    branchSummaryRows.length > 0
      ? branchSummaryRows
      : [{ 'Thông báo': 'Chưa có dữ liệu cơ sở' }]
  );
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Tong_Quan_Doanh_Thu');

  // Sheet 2: Chi tiết đơn hàng
  const orderRows = orders.map((o) => ({
    'Mã đơn': o.orderCode,
    'Thời gian tạo': toJsDate(o.createdAt).toLocaleString('vi-VN'),
    'Cơ sở': o.branchName,
    'Khách hàng': o.customerName,
    'Số điện thoại': o.customerPhone,
    'Hình thức': o.orderType === 'delivery' ? 'Giao tận nơi' : 'Tại quầy',
    'Chi tiết món': o.items.map((i) => `${i.name} x${i.quantity}`).join(', '),
    'Tạm tính (VNĐ)': o.subtotal,
    'Phí giao (VNĐ)': o.deliveryFee,
    'Giảm giá (VNĐ)': o.discountAmount,
    'Tổng thanh toán (VNĐ)': o.totalAmount,
    'Phương thức': o.paymentMethod === 'qr' ? 'QR Thanh toán' : 'Tiền mặt / COD',
    'Thanh toán': o.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán',
    'Trạng thái đơn': getStatusLabel(o.status),
    'Điểm cộng': o.pointsEarned,
  }));
  const wsOrders = XLSX.utils.json_to_sheet(
    orderRows.length > 0 ? orderRows : [{ 'Thông báo': 'Chưa có đơn hàng' }]
  );
  XLSX.utils.book_append_sheet(wb, wsOrders, 'Chi_Tiet_Don_Hang');

  // Sheet 3: Khách hàng thân thiết & Nhân sự
  const userRows = users.map((u) => ({
    'Họ tên': u.displayName,
    'Email': u.email,
    'Số điện thoại': u.phone || '',
    'Vai trò': getRoleLabel(u.role),
    'Trạng thái duyệt': u.approvalStatus,
    'Khách hàng thân thiết': u.isLoyaltyMember ? 'Có' : 'Không',
    'Hạng': u.tier,
    'Điểm tích lũy': u.loyaltyPoints,
    'Tổng chi tiêu (VNĐ)': u.totalSpent,
  }));
  const wsUsers = XLSX.utils.json_to_sheet(
    userRows.length > 0 ? userRows : [{ 'Thông báo': 'Chưa có dữ liệu người dùng' }]
  );
  XLSX.utils.book_append_sheet(wb, wsUsers, 'Khach_Hang_Va_Nhan_Su');

  // Sheet 4: Danh mục món ăn & Mã QR
  const productRows = products.map((p) => ({
    'Mã SKU': p.sku,
    'Tên món': p.name,
    'Danh mục': p.category,
    'Đơn giá (VNĐ)': p.price,
    'Điểm thưởng': p.pointsReward,
    'Trạng thái': p.isAvailable ? 'Đang bán' : 'Tạm hết',
    'Mã QR Thanh toán': p.qrPayload,
  }));
  const wsProducts = XLSX.utils.json_to_sheet(productRows);
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Danh_Muc_San_Pham');

  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `BaoCao_BepPho_${dateStr}.xlsx`);
}
