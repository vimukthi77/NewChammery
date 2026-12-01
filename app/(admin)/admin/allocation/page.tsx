'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import {
  TrendingUp,
  Calculator,
  Lock,
  Calendar,
  Sparkles,
  DollarSign,
  PieChart,
  CheckCircle2,
  Download,
  AlertTriangle,
  History,
  FileSpreadsheet,
  Users,
  Coins,
  ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/utils';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function AdminAllocationPage() {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)).toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0)).toISOString().split('T')[0];
  });
  const [totalBudget, setTotalBudget] = useState('300000');
  const [preview, setPreview] = useState<any>(null);
  const [calculating, setCalculating] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAllocations = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/allocation');
      const data = await res.json();
      if (data.success) {
        setAllocations(data.allocations || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllocations();
  }, []);

  // Quick month selector helpers
  const handleSelectCurrentMonth = () => {
    const d = new Date();
    setDateFrom(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)).toISOString().split('T')[0]);
    setDateTo(new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 0)).toISOString().split('T')[0]);
    setPreview(null);
  };

  const handleSelectPreviousMonth = () => {
    const d = new Date();
    setDateFrom(new Date(Date.UTC(d.getFullYear(), d.getMonth() - 1, 1)).toISOString().split('T')[0]);
    setDateTo(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 0)).toISOString().split('T')[0]);
    setPreview(null);
  };

  // Step 1: Calculate Settlement Preview
  const handleCalculatePreview = async () => {
    if (!dateFrom || !dateTo || !totalBudget) {
      toast.error('Please specify dates and total allocation budget.');
      return;
    }

    try {
      setCalculating(true);
      const res = await fetch('/api/allocation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateFrom,
          dateTo,
          totalBudget: Number(totalBudget),
          isPreview: true,
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setPreview(data.preview);
      toast.success('Settlement preview calculated successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Error calculating preview');
    } finally {
      setCalculating(false);
    }
  };

  // Step 2: Finalize & Deduct Balances
  const handleFinalizeSettlement = async () => {
    if (!preview) {
      toast.error('Please calculate settlement preview first.');
      return;
    }

    try {
      setFinalizing(true);
      const res = await fetch('/api/allocation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateFrom,
          dateTo,
          totalBudget: Number(totalBudget),
          finalize: true,
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      toast.success('Month settlement finalized! Balances updated.');
      setShowConfirmModal(false);
      fetchAllocations();
      // Auto-trigger PDF download for the freshly finalized settlement
      handleDownloadPDF(data.allocation || preview);
    } catch (err: any) {
      toast.error(err.message || 'Error finalizing settlement');
    } finally {
      setFinalizing(false);
    }
  };

  // Safe UTC date formatter so YYYY-MM-DD / ISO dates never shift due to local timezone
  const formatPeriodDate = (dateInput: string | Date, pattern = 'MMM d, yyyy') => {
    if (!dateInput) return '-';
    const iso = typeof dateInput === 'string' ? dateInput : dateInput.toISOString();
    const datePart = iso.slice(0, 10);
    const [y, m, d] = datePart.split('-').map(Number);
    if (!y || !m || !d) return format(new Date(dateInput), pattern);
    return format(new Date(y, m - 1, d), pattern);
  };

  // Step 3: Generate & Download Official Settlement PDF
  const handleDownloadPDF = (data: any) => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const budget = Number(data.totalBudget || 0);
      const points = Number(data.totalPointsUsed || 0);
      const pointPrice = Number(data.pointPrice || 0);
      const breakdown = data.userBreakdown || [];

      const fromStr = formatPeriodDate(data.dateFrom || dateFrom, 'MMM d, yyyy');
      const toStr = formatPeriodDate(data.dateTo || dateTo, 'MMM d, yyyy');
      const isFinalized = data.status === 'closed' || Boolean(data.settledAt);

      // 1. Vibrant Header Banner
      doc.setFillColor(26, 26, 46); // Deep Navy #1A1A2E
      doc.rect(0, 0, 210, 44, 'F');

      // Warm Orange Bottom Accent Strip on Header
      doc.setFillColor(230, 126, 34); // #E67E22
      doc.rect(0, 42, 210, 2.5, 'F');

      // Left Orange Vertical Accent Bar
      doc.setFillColor(230, 126, 34);
      doc.rect(14, 10, 2.5, 16, 'F');

      // Brand Title & Subtitle
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(17);
      doc.setFont('helvetica', 'bold');
      doc.text('CHAMMERY MEAL MANAGEMENT', 19.5, 16.5);

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(255, 218, 185); // Warm Peach #FFDAB9
      doc.text('Monthly Mess Allocation & Expense Settlement Report', 19.5, 23);

      // Status Pill (Top Right)
      if (isFinalized) {
        doc.setFillColor(39, 174, 96); // Emerald #27AE60
      } else {
        doc.setFillColor(230, 126, 34); // Amber #E67E22
      }
      doc.roundedRect(166, 10, 30, 7, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(isFinalized ? 'FINALIZED' : 'ESTIMATE', 181, 14.8, { align: 'center' });

      // Generated timestamp (Top Right below pill)
      doc.setTextColor(200, 205, 220);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `Generated: ${format(new Date(), 'MMM d, yyyy hh:mm a')}`,
        196,
        23,
        { align: 'right' }
      );

      // Prominent Settlement Period Pill inside Header
      doc.setFillColor(44, 44, 78); // Lighter Navy #2C2C4E
      doc.roundedRect(14, 28.5, 182, 9.5, 2, 2, 'F');
      doc.setDrawColor(230, 126, 34);
      doc.setLineWidth(0.4);
      doc.roundedRect(14, 28.5, 182, 9.5, 2, 2, 'S');

      doc.setTextColor(255, 210, 140);
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`SETTLEMENT PERIOD: ${fromStr}  -  ${toStr}`, 105, 34.6, { align: 'center' });

      // 2. Colorful KPI Summary Cards (4 Boxes)
      const cardY = 51;
      const cardH = 20;
      const cardW = 43.5;
      const gap = 2.66;

      const kpiCards = [
        {
          label: 'CHAMMEREY BUDGET',
          value: `LKR ${budget.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
          bg: [235, 245, 251] as [number, number, number],
          border: [41, 128, 185] as [number, number, number],
          text: [21, 67, 96] as [number, number, number],
        },
        {
          label: 'TOTAL POINTS USED',
          value: `${points} pts`,
          bg: [254, 245, 231] as [number, number, number],
          border: [230, 126, 34] as [number, number, number],
          text: [186, 74, 0] as [number, number, number],
        },
        {
          label: '1 POINT PRICE',
          value: `LKR ${pointPrice.toFixed(2)}`,
          bg: [245, 238, 248] as [number, number, number],
          border: [142, 68, 173] as [number, number, number],
          text: [91, 44, 111] as [number, number, number],
        },
        {
          label: 'STAFF SETTLED',
          value: `${breakdown.length} Members`,
          bg: [234, 250, 241] as [number, number, number],
          border: [39, 174, 96] as [number, number, number],
          text: [25, 111, 61] as [number, number, number],
        },
      ];

      kpiCards[0].label = 'CHAMMERY BUDGET';

      kpiCards.forEach((card, i) => {
        const x = 14 + i * (cardW + gap);
        doc.setFillColor(...card.bg);
        doc.setDrawColor(...card.border);
        doc.setLineWidth(0.5);
        doc.roundedRect(x, cardY, cardW, cardH, 2.5, 2.5, 'FD');

        // Top colored bar inside card
        doc.setFillColor(...card.border);
        doc.rect(x, cardY, cardW, 2.2, 'F');

        doc.setTextColor(100, 105, 115);
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.text(card.label, x + cardW / 2, cardY + 7.5, { align: 'center' });

        doc.setTextColor(...card.text);
        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'bold');
        doc.text(card.value, x + cardW / 2, cardY + 15, { align: 'center' });
      });

      // 3. Individual Master Roster Table (NO Email Column)
      const tableStartY = 79;
      doc.setFillColor(230, 126, 34);
      doc.rect(14, tableStartY - 3.5, 3, 4.5, 'F');
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(26, 26, 46);
      doc.text('STAFF MEAL DEDUCTIONS & BALANCE STATEMENT', 19, tableStartY);

      let totalDeductionSum = 0;
      const tableData: any[] = breakdown.map((u: any, idx: number) => {
        const isDeficit = (u.newBalance ?? 0) <= 0;
        const deduction = Number(u.deductionAmount || 0);
        totalDeductionSum += deduction;
        return [
          idx + 1,
          u.name || 'Staff Member',
          `${u.pointsUsed || 0} pts`,
          `LKR ${deduction.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          `LKR ${(u.previousBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          `LKR ${(u.newBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          isDeficit ? 'DEFICIT' : 'ACTIVE',
        ];
      });

      if (tableData.length > 0) {
        tableData.push([
          '',
          'TOTAL SUMMARY',
          `${points} pts`,
          `LKR ${totalDeductionSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          '-',
          '-',
          `${breakdown.length} Staff`,
        ]);
      }

      autoTable(doc, {
        startY: tableStartY + 4,
        head: [['#', 'Staff Member', 'Points', 'Meal Cost', 'Prev Balance', 'New Balance', 'Status']],
        body: tableData.length > 0 ? tableData : [['-', 'No active staff records found', '-', '-', '-', '-', '-']],
        theme: 'grid',
        headStyles: {
          fillColor: [26, 26, 46],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
          halign: 'center',
          cellPadding: 3.5,
        },
        styles: {
          fontSize: 8.8,
          cellPadding: 3.2,
          lineColor: [235, 225, 215],
          lineWidth: 0.2,
          valign: 'middle',
        },
        alternateRowStyles: {
          fillColor: [255, 249, 243],
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'left', fontStyle: 'bold', textColor: [26, 26, 46] },
          2: { halign: 'center', cellWidth: 20, fontStyle: 'bold', textColor: [211, 84, 0] },
          3: { halign: 'right', cellWidth: 32, fontStyle: 'bold', textColor: [26, 26, 46] },
          4: { halign: 'right', cellWidth: 32, textColor: [90, 95, 105] },
          5: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
          6: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
        },
        didParseCell: (hookData) => {
          if (hookData.section !== 'body') return;
          const isTotalRow = tableData.length > 1 && hookData.row.index === tableData.length - 1;

          if (isTotalRow) {
            hookData.cell.styles.fillColor = [230, 126, 34];
            hookData.cell.styles.textColor = [255, 255, 255];
            hookData.cell.styles.fontStyle = 'bold';
            return;
          }

          const rowRaw = hookData.row.raw as any[];
          const statusVal = rowRaw?.[6];
          const isDeficitRow = statusVal === 'DEFICIT';

          // Color-code New Balance column
          if (hookData.column.index === 5) {
            hookData.cell.styles.textColor = isDeficitRow ? [192, 57, 43] : [39, 174, 96];
          }

          // Color-code Status column badge
          if (hookData.column.index === 6) {
            if (isDeficitRow) {
              hookData.cell.styles.fillColor = [250, 219, 216];
              hookData.cell.styles.textColor = [169, 50, 38];
            } else if (statusVal === 'ACTIVE') {
              hookData.cell.styles.fillColor = [212, 239, 223];
              hookData.cell.styles.textColor = [25, 111, 61];
            }
          }
        },
      });

      // 4. Sign-off & Page Footer
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(140, 140, 150);
        doc.text(
          `Chammery Meal Management  |  Settlement Period: ${fromStr} - ${toStr}`,
          14,
          288
        );
        doc.text(`Page ${p} of ${totalPages}`, 196, 288, { align: 'right' });
      }

      doc.setPage(totalPages);
      const endY = (doc as any).lastAutoTable.finalY + 18;
      if (endY < 272) {
        doc.setDrawColor(200, 200, 210);
        doc.line(14, endY, 75, endY);
        doc.line(130, endY, 195, endY);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(80, 85, 95);
        doc.text('Prepared By (Admin)', 14, endY + 5);
        doc.text('Authorized By (Management)', 130, endY + 5);
      }

      const fileDate = formatPeriodDate(data.dateFrom || dateFrom, 'yyyy-MM');
      doc.save(`Chammery_Monthly_Settlement_${fileDate}.pdf`);
      toast.success('Colorful Settlement Report (PDF) downloaded!');
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to generate PDF report');
    }
  };

  return (
    <div className="pb-28 pt-2 px-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
          Monthly Mess Allocation & Settlement
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Enter total monthly catering bill, calculate price per point, and apply meal cost deductions across all users.
        </p>
      </div>

      {/* Main Calculation & Allocation Input Card */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5E6D3] shadow-sm mb-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4 flex-wrap gap-2">
          <h2 className="font-extrabold text-sm sm:text-base text-[#1A1A2E] flex items-center gap-2">
            <Calculator size={18} className="text-[#E67E22]" />
            <span>Generate Monthly Settlement</span>
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSelectCurrentMonth}
              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#FFF8F0] border border-[#F5E6D3] text-gray-700 hover:bg-gray-100 transition"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={handleSelectPreviousMonth}
              className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#FFF8F0] border border-[#F5E6D3] text-gray-700 hover:bg-gray-100 transition"
            >
              Last Month
            </button>
          </div>
        </div>

        {/* Input Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-bold text-[#1A1A2E] uppercase mb-1.5">
              Period Start Date *
            </label>
            <input
              type="date"
              required
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPreview(null);
              }}
              className="w-full p-2.5 bg-[#FFF8F0]/60 border border-[#F5E6D3] rounded-2xl text-xs sm:text-sm font-bold text-[#1A1A2E] focus:ring-2 focus:ring-[#E67E22] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A2E] uppercase mb-1.5">
              Period End Date *
            </label>
            <input
              type="date"
              required
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPreview(null);
              }}
              className="w-full p-2.5 bg-[#FFF8F0]/60 border border-[#F5E6D3] rounded-2xl text-xs sm:text-sm font-bold text-[#1A1A2E] focus:ring-2 focus:ring-[#E67E22] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1A1A2E] uppercase mb-1.5">
              Chammery Allocated Amount (LKR) *
            </label>
            <div className="relative flex items-center">
              <DollarSign size={16} className="absolute left-3 text-[#27AE60]" />
              <input
                type="number"
                min="0"
                required
                value={totalBudget}
                onChange={(e) => {
                  setTotalBudget(e.target.value);
                  setPreview(null);
                }}
                placeholder="300000"
                className="w-full pl-9 pr-3 py-2.5 bg-[#FFF8F0]/60 border border-[#F5E6D3] rounded-2xl text-xs sm:text-sm font-black text-[#1A1A2E] focus:ring-2 focus:ring-[#E67E22] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Calculate Action */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={calculating}
            onClick={handleCalculatePreview}
            className="w-full sm:w-auto py-3 px-6 bg-[#1A1A2E] hover:bg-black text-white text-xs sm:text-sm font-bold rounded-2xl shadow-md transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
          >
            <Calculator size={16} />
            <span>{calculating ? 'Calculating Points & Price...' : 'Calculate Settlement Preview'}</span>
          </button>
        </div>
      </div>

      {/* Preview Section */}
      {preview && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-[#E67E22]/40 shadow-lg mb-6"
        >
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-5 flex-wrap gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#E67E22] bg-[#E67E22]/10 px-2.5 py-1 rounded-full">
                Settlement Estimation
              </span>
              <h3 className="font-extrabold text-base text-[#1A1A2E] mt-1">
                Settlement Results: {formatPeriodDate(preview.dateFrom, 'MMM d, yyyy')} - {formatPeriodDate(preview.dateTo, 'MMM d, yyyy')}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPDF(preview)}
                className="py-2.5 px-4 bg-[#FFF8F0] hover:bg-[#F5E6D3] border border-[#F5E6D3] text-[#1A1A2E] text-xs font-bold rounded-2xl transition flex items-center gap-1.5"
              >
                <Download size={14} />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="py-2.5 px-5 bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold rounded-2xl shadow-md transition flex items-center gap-1.5 active:scale-95"
              >
                <Lock size={14} />
                <span>Finalize & Deduct Balances</span>
              </button>
            </div>
          </div>

          {/* KPI Banner Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="p-4 rounded-2xl bg-[#FFF8F0] border border-[#F5E6D3]">
              <span className="text-[11px] font-bold text-gray-500 uppercase block">Chammery Budget</span>
              <span className="text-lg font-black text-[#1A1A2E] mt-0.5 block">
                {formatCurrency(preview.totalBudget)}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF8F0] border border-[#F5E6D3]">
              <span className="text-[11px] font-bold text-gray-500 uppercase block">Total Points Consumed</span>
              <span className="text-lg font-black text-[#E67E22] mt-0.5 block">
                {preview.totalPointsUsed} pts
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="text-[11px] font-bold text-amber-800 uppercase block">Price Per 1 Point</span>
              <span className="text-lg font-black text-amber-900 mt-0.5 block">
                LKR {preview.pointPrice.toFixed(2)}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF8F0] border border-[#F5E6D3]">
              <span className="text-[11px] font-bold text-gray-500 uppercase block">Staff Count</span>
              <span className="text-lg font-black text-[#1A1A2E] mt-0.5 block">
                {preview.totalStaffCount} users
              </span>
            </div>
          </div>

          {/* User Breakdown Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-[#FFF8F0]/70 text-gray-600 font-extrabold uppercase">
                  <th className="py-2.5 px-3">Staff User</th>
                  <th className="py-2.5 px-3 text-center">Points Used</th>
                  <th className="py-2.5 px-3 text-right">Point Price</th>
                  <th className="py-2.5 px-3 text-right">Meal Cost (LKR)</th>
                  <th className="py-2.5 px-3 text-right">Prev Balance</th>
                  <th className="py-2.5 px-3 text-right">New Balance</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {preview.userBreakdown?.map((u: any, idx: number) => {
                  const isDeficit = (u.newBalance ?? 0) <= 0;
                  return (
                    <tr key={u.userId || idx} className="hover:bg-[#FFF8F0]/40 transition">
                      <td className="py-3 px-3">
                        <strong className="text-[#1A1A2E] block">{u.name}</strong>
                        <span className="text-[11px] text-gray-400">{u.email}</span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#E67E22]">
                        {u.pointsUsed} pts
                      </td>
                      <td className="py-3 px-3 text-right text-gray-600 font-semibold">
                        LKR {preview.pointPrice.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-[#1A1A2E]">
                        LKR {u.deductionAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3 text-right text-gray-600">
                        LKR {(u.previousBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className={`py-3 px-3 text-right font-extrabold ${isDeficit ? 'text-red-600' : 'text-[#27AE60]'}`}>
                        LKR {(u.newBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                            isDeficit
                              ? 'bg-red-100 text-red-600 border border-red-200'
                              : 'bg-[#27AE60]/10 text-[#27AE60]'
                          }`}
                        >
                          {isDeficit ? 'Deficit' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#F5E6D3] text-center"
            >
              <div className="w-16 h-16 rounded-full bg-[#E67E22]/10 text-[#E67E22] flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={32} />
              </div>

              <h3 className="text-xl font-extrabold text-[#1A1A2E]">
                Finalize & Deduct Balances?
              </h3>
              <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                This will deduct <strong>LKR {preview?.pointPrice?.toFixed(2)}</strong> per point from every staff member’s account for period <strong>{formatPeriodDate(preview?.dateFrom, 'MMM d')} - {formatPeriodDate(preview?.dateTo, 'MMM d, yyyy')}</strong>.
              </p>

              <div className="mt-4 p-3 rounded-2xl bg-[#FFF8F0] border border-[#F5E6D3] text-xs space-y-1 text-left">
                <div className="flex justify-between">
                  <span className="text-gray-500">Chammery Budget:</span>
                  <strong className="text-[#1A1A2E]">{formatCurrency(preview?.totalBudget)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Points Used:</span>
                  <strong className="text-[#E67E22]">{preview?.totalPointsUsed} pts</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Users Settled:</span>
                  <strong className="text-[#1A1A2E]">{preview?.userBreakdown?.length} Staff Members</strong>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-2xl transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={finalizing}
                  onClick={handleFinalizeSettlement}
                  className="flex-1 py-3 bg-[#E67E22] hover:bg-[#D35400] text-white text-xs font-bold rounded-2xl shadow-md transition disabled:opacity-50"
                >
                  {finalizing ? 'Deducting Balances...' : 'Confirm & Apply'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Historical Finalized Settlements */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5E6D3] shadow-sm">
        <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A2E] mb-4 flex items-center gap-2">
          <History size={18} className="text-[#E67E22]" />
          <span>Past Finalized Monthly Settlements</span>
        </h3>

        {loading ? (
          <div className="py-8 text-center text-xs text-gray-400">Loading settlements...</div>
        ) : allocations.length === 0 ? (
          <div className="py-10 text-center text-gray-400 bg-[#FFF8F0]/40 rounded-2xl border border-dashed border-[#F5E6D3]">
            <PieChart size={32} className="mx-auto mb-2 text-gray-300" />
            <p className="text-xs font-bold text-[#1A1A2E]">No finalized settlements yet</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Use the calculation form above to create your first month-end settlement.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {allocations.map((alloc) => (
              <div
                key={alloc._id}
                className="p-4 rounded-2xl bg-[#FFF8F0]/60 border border-[#F5E6D3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm text-[#1A1A2E]">
                      {formatPeriodDate(alloc.dateFrom, 'MMMM yyyy')} Settlement
                    </span>
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase bg-[#27AE60]/10 text-[#27AE60]">
                      {alloc.status || 'closed'}
                    </span>
                  </div>
                  <p className="text-gray-500 mt-0.5">
                    Period: {formatPeriodDate(alloc.dateFrom, 'MMM d, yyyy')} - {formatPeriodDate(alloc.dateTo, 'MMM d, yyyy')}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 text-[11px]">
                    <span className="font-semibold text-gray-500">
                      Budget: <strong className="text-[#1A1A2E]">{formatCurrency(alloc.totalBudget)}</strong>
                    </span>
                    <span>•</span>
                    <span className="font-semibold text-gray-500">
                      Points: <strong className="text-[#E67E22]">{alloc.totalPointsUsed} pts</strong>
                    </span>
                    <span>•</span>
                    <span className="font-semibold text-gray-500">
                      Price/Pt: <strong className="text-amber-700">LKR {Number(alloc.pointPrice || 0).toFixed(2)}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => handleDownloadPDF(alloc)}
                    className="py-2 px-3.5 bg-white hover:bg-[#F5E6D3] text-[#1A1A2E] border border-[#F5E6D3] text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5"
                  >
                    <Download size={13} />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
