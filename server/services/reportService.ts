import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { Response, Router } from 'express';
import PDFDocument from 'pdfkit';
import { formatBirr, formatETB, roundCurrency } from '../currency';
import { localizedError } from '../locale';
import { OrderRecord, SalesReportData, SalesReportFilter } from '../types';
import { AuthenticatedRequest, IAuthService } from './authService';
import { IOrderService } from './orderService';

export interface IReportService {
  router: Router;
  buildReport(filters: SalesReportFilter): Promise<SalesReportData>;
}

type ReportAuthDep = Pick<IAuthService, 'requireAuth' | 'requireAdmin'>;
type ReportOrderDep = Pick<IOrderService, 'listAllOrders'>;

const PAID_STATUSES = new Set(['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']);
type ReportLocale = 'en' | 'am';

function localizedStatus(status: string, locale: ReportLocale): string {
  if (locale === 'en') return status;
  const labels: Record<string, string> = {
    PENDING_PAYMENT: 'ክፍያ በመጠባበቅ ላይ',
    PAYMENT_FAILED: 'ክፍያ አልተሳካም',
    PAID: 'ተረጋግጧል',
    PROCESSING: 'በመዘጋጀት ላይ',
    SHIPPED: 'ተልኳል',
    DELIVERED: 'ደርሷል',
    CANCELLED: 'ተሰርዟል',
  };
  return labels[status] ?? status;
}

function localizedCategory(category: string, locale: ReportLocale): string {
  if (locale === 'en') return category;
  const labels: Record<string, string> = {
    Coffee: 'ቡና',
    Food: 'ምግብ እና ቅመም',
    Clothing: 'ልብስ',
    Household: 'የቤት እቃ',
    Electronics: 'ኤሌክትሮኒክስ',
    Beauty: 'ውበት',
  };
  return labels[category] ?? category;
}

function localizedProvider(provider: string, locale: ReportLocale): string {
  if (locale === 'en') return provider;
  const labels: Record<string, string> = {
    chapa_sandbox: 'ቻፓ (የሙከራ)',
    cbe_sandbox: 'ሲቢኢ ብር (የሙከራ)',
    telebirr_sandbox: 'ቴሌብር (የሙከራ)',
    stripe_test: 'ካርድ (የሙከራ)',
    sandbox_card: 'የሙከራ ካርድ',
  };
  return labels[provider] ?? provider;
}

function reportMoney(value: number, locale: ReportLocale): string {
  return locale === 'am' ? formatBirr(value, 0) : formatETB(value, 0);
}

export class ReportService implements IReportService {
  readonly router: Router;

  constructor(
    private readonly auth: ReportAuthDep,
    private readonly orders: ReportOrderDep,
  ) {
    this.router = Router();
    this.registerRoutes();
  }

  async buildReport(filters: SalesReportFilter): Promise<SalesReportData> {
    const allOrders = await this.orders.listAllOrders();
    const filtered = allOrders.filter((order) => {
      if (filters.startDate) {
        const orderDate = order.createdAt.slice(0, 10);
        if (orderDate < filters.startDate) return false;
      }
      if (filters.endDate) {
        const orderDate = order.createdAt.slice(0, 10);
        if (orderDate > filters.endDate) return false;
      }
      if (filters.status && filters.status !== 'ALL' && order.status !== filters.status) {
        return false;
      }
      if (filters.category && filters.category !== 'ALL') {
        if (!order.items.some((i) => i.category === filters.category)) return false;
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        const match =
          order.orderNumber.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.customerEmail.toLowerCase().includes(q) ||
          order.items.some(
            (i) =>
              i.productName.toLowerCase().includes(q) ||
              i.productNameAm.toLowerCase().includes(q),
          );
        if (!match) return false;
      }
      return true;
    });

    const paidList = filtered.filter((o) => PAID_STATUSES.has(o.status));
    const failedList = filtered.filter((o) => o.status === 'PAYMENT_FAILED');
    const cancelledList = filtered.filter((o) => o.status === 'CANCELLED');

    const totalRevenue = roundCurrency(paidList.reduce((acc, o) => acc + o.total, 0));
    const grossOrderValue = roundCurrency(filtered.reduce((acc, o) => acc + o.total, 0));
    const averageOrderValue = paidList.length > 0 ? roundCurrency(totalRevenue / paidList.length) : 0;
    const attemptedPayments = paidList.length + failedList.length;
    const paymentSuccessRate =
      attemptedPayments > 0 ? roundCurrency((paidList.length / attemptedPayments) * 100) : 100;

    const categoryMap = new Map<string, { revenue: number; units: number }>();
    const statusMap = new Map<string, { count: number; total: number }>();
    const dailyMap = new Map<string, { revenue: number; orders: number }>();
    const productMap = new Map<
      string,
      { productName: string; sku: string; category: string; units: number; revenue: number }
    >();

    let totalUnitsSold = 0;

    for (const order of filtered) {
      const sEntry = statusMap.get(order.status) ?? { count: 0, total: 0 };
      sEntry.count += 1;
      sEntry.total = roundCurrency(sEntry.total + order.total);
      statusMap.set(order.status, sEntry);

      if (PAID_STATUSES.has(order.status)) {
        const dayKey = order.createdAt.slice(0, 10);
        const dEntry = dailyMap.get(dayKey) ?? { revenue: 0, orders: 0 };
        dEntry.revenue = roundCurrency(dEntry.revenue + order.total);
        dEntry.orders += 1;
        dailyMap.set(dayKey, dEntry);

        for (const item of order.items) {
          if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) {
            continue;
          }
          totalUnitsSold += item.quantity;

          const cEntry = categoryMap.get(item.category) ?? { revenue: 0, units: 0 };
          cEntry.revenue = roundCurrency(cEntry.revenue + item.lineTotal);
          cEntry.units += item.quantity;
          categoryMap.set(item.category, cEntry);

          const pEntry = productMap.get(item.sku) ?? {
            productName: item.productName,
            sku: item.sku,
            category: item.category,
            units: 0,
            revenue: 0,
          };
          pEntry.units += item.quantity;
          pEntry.revenue = roundCurrency(pEntry.revenue + item.lineTotal);
          productMap.set(item.sku, pEntry);
        }
      }
    }

    const revenueByCategory = Array.from(categoryMap.entries())
      .map(([category, v]) => ({ category, revenue: v.revenue, units: v.units }))
      .sort((a, b) => b.revenue - a.revenue);

    const ordersByStatus = Array.from(statusMap.entries())
      .map(([status, v]) => ({ status, count: v.count, total: v.total }))
      .sort((a, b) => b.count - a.count);

    const dailySales = Array.from(dailyMap.entries())
      .map(([date, v]) => ({ date, revenue: v.revenue, orders: v.orders }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      generatedAt: new Date().toISOString(),
      filters,
      summary: {
        totalRevenue,
        grossOrderValue,
        totalOrders: filtered.length,
        paidOrders: paidList.length,
        failedOrders: failedList.length,
        cancelledOrders: cancelledList.length,
        averageOrderValue,
        paymentSuccessRate,
        totalUnitsSold,
      },
      revenueByCategory,
      ordersByStatus,
      dailySales,
      topProducts,
      orders: filtered,
    };
  }

  private extractFilters(req: AuthenticatedRequest): SalesReportFilter {
    return {
      startDate: typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined,
      status: typeof req.query.status === 'string' && req.query.status ? req.query.status : 'ALL',
      category: typeof req.query.category === 'string' && req.query.category ? req.query.category : 'ALL',
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    };
  }

  private getLocale(req: AuthenticatedRequest): ReportLocale {
    const header = req.headers['accept-language'];
    return typeof header === 'string' && header.toLowerCase().startsWith('en') ? 'en' : 'am';
  }

  private async streamPdf(report: SalesReportData, res: Response, locale: ReportLocale): Promise<void> {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="mercato-sales-report.pdf"');

    const doc = new PDFDocument({ margin: 44, size: 'A4' });
    doc.pipe(res);
    if (locale === 'am') {
      const fontPath = path.join(process.cwd(), 'assets/fonts/NotoSansEthiopic-Regular.ttf');
      if (!fs.existsSync(fontPath)) {
        throw new Error(`Amharic PDF font is missing: ${fontPath}`);
      }
      doc.font(fontPath);
    }

    doc.fontSize(20).fillColor('#131921').text(
      locale === 'am' ? 'መርካቶ — የሽያጭ እና ትዕዛዝ ሪፖርት (ብር)' : 'Merkato — Sales & Orders Report (ETB)',
    );
    doc
      .fontSize(10)
      .fillColor('#526071')
      .text(
        locale === 'am'
          ? `የተዘጋጀበት: ${new Date(report.generatedAt).toISOString().slice(0, 10)}   |   ሁኔታ: ${localizedStatus(report.filters.status || 'ALL', locale)}   |   ምድብ: ${localizedCategory(report.filters.category || 'ALL', locale)}`
          : `Generated: ${new Date(report.generatedAt).toUTCString()}   |   Currency: ETB   |   Status: ${report.filters.status || 'ALL'}   |   Category: ${report.filters.category || 'ALL'}`,
      );
    doc.moveDown(1.2);

    // Summary Box
    const boxY = doc.y;
    doc.rect(44, boxY, 507, 68).fillAndStroke('#F3F4F6', '#E2E6EC');
    doc.fillColor('#0F172A').fontSize(9);

    const kpis = [
      { label: locale === 'am' ? 'የተጣራ ገቢ' : 'NET REVENUE', value: reportMoney(report.summary.totalRevenue, locale) },
      { label: locale === 'am' ? 'የተከፈሉ ትዕዛዞች' : 'PAID ORDERS', value: `${report.summary.paidOrders} / ${report.summary.totalOrders}` },
      { label: locale === 'am' ? 'አማካይ የትዕዛዝ ዋጋ' : 'AVG ORDER VALUE', value: reportMoney(report.summary.averageOrderValue, locale) },
      { label: locale === 'am' ? 'የክፍያ ስኬት' : 'PAYMENT SUCCESS', value: `${report.summary.paymentSuccessRate.toFixed(1)}%` },
    ];
    kpis.forEach((k, idx) => {
      const x = 56 + idx * 124;
      doc.fillColor('#526071').fontSize(7.5).text(k.label, x, boxY + 14);
      doc.fillColor('#131921').fontSize(12).text(k.value, x, boxY + 32, { width: 118 });
    });
    doc.y = boxY + 86;

    // Revenue by Category
    doc.fillColor('#131921').fontSize(13).text(
      locale === 'am' ? 'ገቢ በምድብ' : 'Revenue by Category (ETB)',
    );
    doc.moveDown(0.4);
    for (const cat of report.revenueByCategory) {
      doc
        .fontSize(10)
        .fillColor('#0F172A')
        .text(`${localizedCategory(cat.category, locale)}`, 48, doc.y, { continued: true })
        .fillColor('#526071')
        .text(locale === 'am' ? `   ${cat.units} እቃ   ` : `   ${cat.units} units   `, { continued: true })
        .fillColor('#131921')
        .text(reportMoney(cat.revenue, locale), { align: 'right' });
    }
    if (report.revenueByCategory.length === 0) {
      doc.fontSize(10).fillColor('#526071').text(
        locale === 'am' ? 'ከአሁኑ ማጣሪያዎች ጋር የሚዛመድ ሽያጭ የለም።' : 'No paid sales match the active filters.',
      );
    }

    doc.moveDown(1.2);

    // Order Ledger Table
    doc.fillColor('#131921').fontSize(13).text(
      locale === 'am' ? 'የትዕዛዝ መዝገብ (ብር)' : 'Filtered Order Ledger (ETB)',
    );
    doc.moveDown(0.5);

    const drawHeader = (y: number) => {
      doc.rect(44, y, 507, 22).fill('#232F3E');
      doc.fillColor('#FFFFFF').fontSize(8);
      doc.text(locale === 'am' ? 'ትዕዛዝ #' : 'ORDER #', 48, y + 7);
      doc.text(locale === 'am' ? 'ቀን' : 'DATE', 132, y + 7);
      doc.text(locale === 'am' ? 'ደንበኛ' : 'CUSTOMER', 194, y + 7);
      doc.text(locale === 'am' ? 'ሁኔታ' : 'STATUS', 306, y + 7);
      doc.text(locale === 'am' ? 'አቅራቢ' : 'PROVIDER', 382, y + 7);
      doc.text(locale === 'am' ? 'ጠቅላላ (ብር)' : 'TOTAL (ETB)', 468, y + 7, { width: 78, align: 'right' });
    };

    let y = doc.y;
    drawHeader(y);
    y += 24;

    report.orders.forEach((order: OrderRecord, idx: number) => {
      if (y > 760) {
        doc.addPage();
        y = 48;
        drawHeader(y);
        y += 24;
      }
      if (idx % 2 === 1) {
        doc.rect(44, y - 2, 507, 19).fill('#F8FAFC');
      }
      doc.fillColor('#0F172A').fontSize(7.5);
      doc.text(order.orderNumber, 48, y + 2, { width: 82 });
      doc.text(order.createdAt.slice(0, 10), 132, y + 2, { width: 58 });
      doc.text(order.customerName.slice(0, 20), 194, y + 2, { width: 108 });
      doc.text(localizedStatus(order.status, locale), 306, y + 2, { width: 72 });
      doc.text(localizedProvider(order.paymentProvider, locale), 382, y + 2, { width: 82 });
      doc.text(reportMoney(order.total, locale), 468, y + 2, { width: 78, align: 'right' });
      y += 19;
    });

    doc.end();
  }

  private async streamExcel(report: SalesReportData, res: Response, locale: ReportLocale): Promise<void> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Mercato Report Service';
    workbook.created = new Date(report.generatedAt);

    // Sheet 1: Summary
    const summarySheet = workbook.addWorksheet(locale === 'am' ? 'ማጠቃለያ' : 'Summary');
    summarySheet.columns = [
      { header: locale === 'am' ? 'መለኪያ' : 'Metric', key: 'metric', width: 30 },
      { header: locale === 'am' ? 'ዋጋ' : 'Value', key: 'value', width: 22 },
    ];
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    summarySheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF131921' },
    };
    summarySheet.addRows([
      { metric: locale === 'am' ? 'የተዘጋጀበት' : 'Generated At', value: report.generatedAt },
      { metric: locale === 'am' ? 'ገንዘብ' : 'Currency', value: locale === 'am' ? 'ብር' : 'ETB' },
      { metric: locale === 'am' ? 'የሁኔታ ማጣሪያ' : 'Filter Status', value: localizedStatus(report.filters.status || 'ALL', locale) },
      { metric: locale === 'am' ? 'የምድብ ማጣሪያ' : 'Filter Category', value: localizedCategory(report.filters.category || 'ALL', locale) },
      { metric: locale === 'am' ? 'የተጣራ ገቢ (ብር)' : 'Net Paid Revenue (ETB)', value: report.summary.totalRevenue },
      { metric: locale === 'am' ? 'ጠቅላላ የትዕዛዝ ዋጋ (ብር)' : 'Gross Order Value (ETB)', value: report.summary.grossOrderValue },
      { metric: locale === 'am' ? 'ጠቅላላ ትዕዛዞች' : 'Total Orders', value: report.summary.totalOrders },
      { metric: locale === 'am' ? 'የተከፈሉ ትዕዛዞች' : 'Paid Orders', value: report.summary.paidOrders },
      { metric: locale === 'am' ? 'ያልተሳኩ ክፍያዎች' : 'Payment Failed Orders', value: report.summary.failedOrders },
      { metric: locale === 'am' ? 'አማካይ የትዕዛዝ ዋጋ (ብር)' : 'Average Order Value (ETB)', value: report.summary.averageOrderValue },
      { metric: locale === 'am' ? 'የክፍያ ስኬት (%)' : 'Payment Success Rate (%)', value: report.summary.paymentSuccessRate },
      { metric: locale === 'am' ? 'የተሸጡ እቃዎች ብዛት' : 'Total Units Sold', value: report.summary.totalUnitsSold },
    ]);

    // Sheet 2: Orders
    const ordersSheet = workbook.addWorksheet(locale === 'am' ? 'ትዕዛዞች' : 'Orders');
    ordersSheet.columns = [
      { header: locale === 'am' ? 'የትዕዛዝ ቁጥር' : 'Order Number', key: 'orderNumber', width: 18 },
      { header: locale === 'am' ? 'ቀን' : 'Date', key: 'date', width: 14 },
      { header: locale === 'am' ? 'የደንበኛ ስም' : 'Customer Name', key: 'customerName', width: 22 },
      { header: locale === 'am' ? 'ኢሜይል' : 'Email', key: 'customerEmail', width: 28 },
      { header: locale === 'am' ? 'ከተማ' : 'City', key: 'city', width: 16 },
      { header: locale === 'am' ? 'ሁኔታ' : 'Status', key: 'status', width: 16 },
      { header: locale === 'am' ? 'የክፍያ አቅራቢ' : 'Payment Provider', key: 'provider', width: 18 },
      { header: locale === 'am' ? 'ንዑስ ድምር (ብር)' : 'Subtotal (ETB)', key: 'subtotal', width: 15 },
      { header: locale === 'am' ? 'ማድረስ (ብር)' : 'Shipping (ETB)', key: 'shipping', width: 15 },
      { header: locale === 'am' ? 'ተ.እ.ታ (ብር)' : 'Tax (ETB)', key: 'tax', width: 14 },
      { header: locale === 'am' ? 'ጠቅላላ (ብር)' : 'Total (ETB)', key: 'total', width: 15 },
    ];
    ordersSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ordersSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF232F3E' },
    };
    report.orders.forEach((o) => {
      ordersSheet.addRow({
        orderNumber: o.orderNumber,
        date: o.createdAt.slice(0, 10),
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        city: o.shippingCity,
        status: localizedStatus(o.status, locale),
        provider: localizedProvider(o.paymentProvider, locale),
        subtotal: o.subtotal,
        shipping: o.shippingFee,
        tax: o.tax,
        total: o.total,
      });
    });

    // Sheet 3: Category Revenue
    const catSheet = workbook.addWorksheet(locale === 'am' ? 'ገቢ በምድብ' : 'Category Revenue');
    catSheet.columns = [
      { header: locale === 'am' ? 'ምድብ' : 'Category', key: 'category', width: 20 },
      { header: locale === 'am' ? 'የተሸጡ እቃዎች' : 'Units Sold', key: 'units', width: 14 },
      { header: locale === 'am' ? 'ገቢ (ብር)' : 'Revenue (ETB)', key: 'revenue', width: 16 },
    ];
    catSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    catSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF232F3E' },
    };
    report.revenueByCategory.forEach((c) =>
      catSheet.addRow({ ...c, category: localizedCategory(c.category, locale) }),
    );

    // Sheet 4: Top Products
    const prodSheet = workbook.addWorksheet(locale === 'am' ? 'ተመራጭ እቃዎች' : 'Top Products');
    prodSheet.columns = [
      { header: 'SKU', key: 'sku', width: 16 },
      { header: locale === 'am' ? 'የእቃ ስም' : 'Product Name', key: 'productName', width: 34 },
      { header: locale === 'am' ? 'ምድብ' : 'Category', key: 'category', width: 16 },
      { header: locale === 'am' ? 'የተሸጡ እቃዎች' : 'Units Sold', key: 'units', width: 14 },
      { header: locale === 'am' ? 'ገቢ (ብር)' : 'Revenue (ETB)', key: 'revenue', width: 16 },
    ];
    prodSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    prodSheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF232F3E' },
    };
    const amharicProductNames = new Map(
      report.orders.flatMap((order) => order.items.map((item) => [item.sku, item.productNameAm] as const)),
    );
    report.topProducts.forEach((p) =>
      prodSheet.addRow({
        ...p,
        productName: locale === 'am' ? amharicProductNames.get(p.sku) || p.productName : p.productName,
        category: localizedCategory(p.category, locale),
      }),
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="mercato-sales-report.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  }

  private handleReportError(err: unknown, req: AuthenticatedRequest, res: Response, actionEn: string, actionAm: string): void {
    console.error(`Report service error (${actionEn}):`, err);
    if (!res.headersSent) {
      res.status(503).json({
        error: localizedError(
          req,
          `Report service could not reach the order service to ${actionEn}. Please try again shortly.`,
          `የሪፖርት አገልግሎት ${actionAm} የትዕዛዝ አገልግሎቱን ማግኘት አልቻለም። ትንሽ ቆይተው እንደገና ይሞክሩ።`,
        ),
      });
    }
  }

  private registerRoutes(): void {
    this.router.get(
      '/sales',
      this.auth.requireAdmin,
      async (req: AuthenticatedRequest, res: Response) => {
        try {
          const report = await this.buildReport(this.extractFilters(req));
          res.json(report);
        } catch (err) {
          this.handleReportError(err, req, res, 'load sales report', 'የሽያጭ ሪፖርት ለመጫን');
        }
      },
    );

    this.router.get(
      '/export/pdf',
      this.auth.requireAdmin,
      async (req: AuthenticatedRequest, res: Response) => {
        try {
          const report = await this.buildReport(this.extractFilters(req));
          await this.streamPdf(report, res, this.getLocale(req));
        } catch (err) {
          this.handleReportError(err, req, res, 'generate PDF report', 'የፒዲኤፍ ሪፖርት ለማዘጋጀት');
        }
      },
    );

    this.router.get(
      '/export/xlsx',
      this.auth.requireAdmin,
      async (req: AuthenticatedRequest, res: Response) => {
        try {
          const report = await this.buildReport(this.extractFilters(req));
          await this.streamExcel(report, res, this.getLocale(req));
        } catch (err) {
          this.handleReportError(err, req, res, 'generate Excel report', 'የኤክሴል ሪፖርት ለማዘጋጀት');
        }
      },
    );
  }
}
