'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Users,
  UtensilsCrossed,
  Sparkles,
  BarChart3,
  Sliders,
  DollarSign,
  TrendingUp,
  UserPlus,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  WalletCards,
  ArrowRight,
  History,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { format } from 'date-fns';
import { formatCurrency, getSriLankaDateString } from '@/lib/utils';

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'authenticated' && (session?.user as any)?.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [session, status, router]);

  const [stats, setStats] = useState({
    totalUsers: 0,
    todayBreakfast: 0,
    todayLunch: 0,
    todayDinner: 0,
    todayTotalRequests: 0,
    monthlyPointsUsed: 0,
    monthlyMealPoints: 0,
    monthlyAdjustmentPoints: 0,
  });

  const [treasury, setTreasury] = useState({
    totalStaffBalance: 0,
    currentAllocationBudget: 0,
    availableBalance: 0,
    staffCount: 0,
    totalPointsThisMonth: 0,
    estimatedPointPrice: 0,
  });

  const [previousMonths, setPreviousMonths] = useState<any[]>([]);
  const [showPreviousMonths, setShowPreviousMonths] = useState(true);
  const [cutoffs, setCutoffs] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        const todayStr = getSriLankaDateString(new Date());
        const currentMonth = todayStr.slice(0, 7);

        const [usersRes, dailyRes, cutoffRes, treasuryRes, mealsRes] = await Promise.all([
          fetch('/api/users'),
          fetch(`/api/reports?type=daily&date=${todayStr}`),
          fetch('/api/settings/cutoff'),
          fetch(`/api/admin/treasury?month=${currentMonth}`),
          fetch(`/api/meals?all=true&month=${currentMonth}`),
        ]);

        const safeParse = async (r: Response, fallback: any = {}) => {
          try {
            if (!r.ok) return fallback;
            const txt = await r.text();
            return txt ? JSON.parse(txt) : fallback;
          } catch {
            return fallback;
          }
        };

        const [usersData, dailyData, cutoffData, treasuryData, mealsData] = await Promise.all([
          safeParse(usersRes, { users: [] }),
          safeParse(dailyRes, { reports: [] }),
          safeParse(cutoffRes, { settings: {} }),
          safeParse(treasuryRes, { treasury: {} }),
          safeParse(mealsRes, { requests: [] }),
        ]);

        const monthlyMealPts = treasuryData?.treasury?.mealPointsThisMonth ?? (mealsData.requests || [])
          .filter((m: any) => m.status !== 'cancelled')
          .reduce((sum: number, m: any) => sum + (m.totalPoints || 0), 0);
        const monthlyAdjPts = treasuryData?.treasury?.adjustmentPointsThisMonth ?? (mealsData.totalAdjustmentPoints || 0);
        const monthlyTotalPoints = treasuryData?.treasury?.totalPointsThisMonth ?? (monthlyMealPts + monthlyAdjPts);

        setStats({
          totalUsers: usersData.users ? usersData.users.length : 0,
          todayBreakfast: dailyData.counts ? dailyData.counts.breakfast : 0,
          todayLunch: dailyData.counts ? dailyData.counts.lunch : 0,
          todayDinner: dailyData.counts ? dailyData.counts.dinner : 0,
          todayTotalRequests: dailyData.counts ? dailyData.counts.totalPoints : 0,
          monthlyPointsUsed: monthlyTotalPoints,
          monthlyMealPoints: monthlyMealPts,
          monthlyAdjustmentPoints: monthlyAdjPts,
        });

        if (treasuryData.success && treasuryData.treasury) {
          setTreasury(treasuryData.treasury);
        }
        if (treasuryData.success && Array.isArray(treasuryData.previousMonthsHistory)) {
          setPreviousMonths(treasuryData.previousMonthsHistory);
        }

        if (cutoffData.success) {
          setCutoffs(cutoffData.settings);
        }
      } catch (err) {
        console.error('Error loading admin dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  return (
    <div className="pb-28 pt-2 px-4 max-w-4xl mx-auto">
      {/* Top Banner */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#8B4513] uppercase tracking-wider">
            <ShieldCheck size={16} /> Admin Command Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A2E] tracking-tight mt-0.5">
            Overview & Operations
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/treasury"
            className="py-2.5 px-4 bg-[#FFF8F0] hover:bg-[#F5E6D3] border border-[#F5E6D3] text-[#1A1A2E] text-xs font-bold rounded-2xl shadow-xs flex items-center gap-1.5 transition"
          >
            <WalletCards size={15} className="text-[#E67E22]" />
            <span>Money Summary</span>
          </Link>

          <Link
            href="/admin/users/add"
            className="py-2.5 px-4 bg-[#1A1A2E] hover:bg-black text-white text-xs font-bold rounded-2xl shadow-md flex items-center gap-1.5 transition"
          >
            <UserPlus size={16} />
            <span>Add User</span>
          </Link>
        </div>
      </div>

      {/* Chammery Treasury Money Card (Live User Balances - Budget = Available Reserve) */}
      <motion.div
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#1A1A2E] via-[#2A1F44] to-[#1A1A2E] text-white shadow-xl relative overflow-hidden mb-6 border border-white/10"
      >
        <div className="absolute -right-8 -bottom-8 w-40 h-40 rounded-full bg-[#E67E22]/20 blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <span className="text-xs font-bold text-[#FFDAB9] uppercase tracking-wider flex items-center gap-1.5">
            <WalletCards size={15} className="text-[#E67E22]" />
            Chammery Treasury & Money Summary
          </span>

          <Link
            href="/admin/treasury"
            className="text-xs font-bold text-[#FFDAB9] hover:underline flex items-center gap-1"
          >
            <span>View Full Breakdown</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {/* Box 1: Total Staff Balances Sum */}
          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10">
            <span className="text-[11px] font-bold text-gray-300 uppercase block">Total Staff Balances</span>
            <span className="text-xl sm:text-2xl font-black text-white mt-1 block">
              LKR {treasury.totalStaffBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[10px] text-gray-400 mt-0.5 block">
              {treasury.staffCount} staff member funds
            </span>
          </div>

          {/* Box 2: Month Allocation */}
          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10">
            <span className="text-[11px] font-bold text-amber-200 uppercase block">This Month Budget</span>
            <span className="text-xl sm:text-2xl font-black text-amber-300 mt-1 block">
              - LKR {treasury.currentAllocationBudget.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[10px] text-gray-400 mt-0.5 block">
              Chammery allocated bill
            </span>
          </div>

          {/* Box 3: Net Available Reserve */}
          <div
            className={`p-3.5 rounded-2xl border ${
              treasury.availableBalance < 0
                ? 'bg-red-500/20 border-red-500/30'
                : 'bg-[#27AE60]/20 border-[#27AE60]/40'
            }`}
          >
            <span className="text-[11px] font-bold text-gray-200 uppercase block">Available Reserve</span>
            <span
              className={`text-xl sm:text-2xl font-black mt-1 block ${
                treasury.availableBalance < 0 ? 'text-red-400' : 'text-[#2ECC71]'
              }`}
            >
              LKR {treasury.availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[10px] text-gray-300 mt-0.5 block">
              {treasury.availableBalance < 0 ? 'Deficit / Needs Top-up' : 'Surplus Available'}
            </span>
          </div>

          {/* Box 4: This Month Points Count Only */}
          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10">
            <span className="text-[11px] font-bold text-[#FFDAB9] uppercase block flex items-center justify-between">
              <span>This Month Points</span>
              <span className="text-[9px] bg-[#E67E22] text-white px-1.5 py-0.2 rounded font-bold uppercase">
                {format(new Date(), 'MMM yyyy')}
              </span>
            </span>
            <span className="text-xl sm:text-2xl font-black text-white mt-1 block">
              {stats.monthlyPointsUsed} <span className="text-sm font-semibold text-[#FFDAB9]">pts</span>
            </span>
            <span className="text-[10px] text-gray-300 mt-0.5 block">
              Est. 1 pt = LKR {treasury.estimatedPointPrice > 0 ? treasury.estimatedPointPrice.toFixed(2) : '0.00'}
            </span>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Total Users */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-white p-5 rounded-3xl border border-[#F5E6D3] shadow-sm flex items-center justify-between"
        >
          <div>
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Total Users
            </span>
            <div className="text-2xl font-black text-[#1A1A2E] mt-1">
              {stats.totalUsers}
            </div>
            <Link
              href="/admin/users"
              className="text-[11px] font-bold text-[#E67E22] hover:underline flex items-center gap-0.5 mt-2"
            >
              <span>Manage users</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#E67E22]/10 text-[#E67E22] flex items-center justify-center font-bold">
            <Users size={24} />
          </div>
        </motion.div>

        {/* Today's Meals Requested */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-white p-5 rounded-3xl border border-[#F5E6D3] shadow-sm flex items-center justify-between"
        >
          <div>
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Today's Requests
            </span>
            <div className="text-2xl font-black text-[#1A1A2E] mt-1">
              {stats.todayBreakfast + stats.todayLunch + stats.todayDinner} <span className="text-xs font-normal text-gray-500">meals</span>
            </div>
            <Link
              href="/admin/meal-requests"
              className="text-[11px] font-bold text-[#E67E22] hover:underline flex items-center gap-0.5 mt-2"
            >
              <span>View details</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#27AE60]/10 text-[#27AE60] flex items-center justify-center font-bold">
            <UtensilsCrossed size={24} />
          </div>
        </motion.div>

        {/* This Month Total Points Consumed */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-5 rounded-3xl border border-[#F5E6D3] shadow-sm flex items-center justify-between"
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                This Month Points
              </span>
              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#E67E22]/15 text-[#E67E22]">
                {format(new Date(), 'MMM yyyy')}
              </span>
            </div>
            <div className="text-2xl font-black text-[#1A1A2E] mt-1 flex items-baseline gap-1">
              <span>{stats.monthlyPointsUsed}</span>
              <span className="text-xs font-semibold text-[#8B4513]">pts this month</span>
            </div>
            <div className="text-[10px] text-gray-400 mt-0.5">
              {stats.monthlyAdjustmentPoints} manual adj + {stats.monthlyMealPoints} meal orders
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPreviousMonths(true);
                document.getElementById('previous-months-points')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-[11px] font-bold text-[#E67E22] hover:underline flex items-center gap-0.5 mt-2"
            >
              <span>View previous months ({previousMonths.length})</span>
              <ArrowUpRight size={12} />
            </button>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#8B4513]/10 text-[#8B4513] flex items-center justify-center font-bold">
            <Sparkles size={24} />
          </div>
        </motion.div>
      </div>

      {/* Previous Months Point Counts Section */}
      <div id="previous-months-points" className="bg-white p-5 sm:p-6 rounded-3xl border border-[#F5E6D3] shadow-sm mb-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FFF8F0] border border-[#F5E6D3] text-[#E67E22] flex items-center justify-center">
              <History size={18} />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-[#1A1A2E]">
                Previous Months Point Counts
              </h3>
              <p className="text-[11px] text-gray-500">
                Historical monthly meal points recorded before {format(new Date(), 'MMMM yyyy')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPreviousMonths(!showPreviousMonths)}
            className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#FFF8F0] hover:bg-[#F5E6D3] border border-[#F5E6D3] text-[#1A1A2E] flex items-center gap-1 transition"
          >
            <span>{showPreviousMonths ? 'Hide' : 'Show'}</span>
            {showPreviousMonths ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {showPreviousMonths && (
          <div className="mt-4 pt-4 border-t border-[#F5E6D3]/60">
            {previousMonths.length === 0 ? (
              <div className="py-6 text-center text-xs text-gray-400 bg-[#FFF8F0]/40 rounded-2xl border border-dashed border-[#F5E6D3]">
                No previous months point records found yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {previousMonths.map((pm) => (
                  <Link
                    key={pm.month}
                    href={`/admin/treasury?month=${pm.month}`}
                    className="p-4 rounded-2xl bg-[#FFF8F0]/70 hover:bg-[#FFF8F0] border border-[#F5E6D3] hover:border-[#E67E22] transition flex items-center justify-between gap-3 group"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-xs sm:text-sm text-[#1A1A2E]">
                          {pm.label}
                        </span>
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase ${
                            pm.isSettled
                              ? 'bg-[#27AE60]/15 text-[#27AE60]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {pm.isSettled ? 'Settled' : 'Open'}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500 mt-1">
                        {pm.adjustmentPoints} manual adj + {pm.mealPoints} meal orders
                      </p>
                      {pm.isSettled && pm.pointPrice > 0 && (
                        <p className="text-[10px] text-amber-700 font-semibold mt-0.5">
                          1 pt = LKR {Number(pm.pointPrice).toFixed(2)}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <span className="text-lg sm:text-xl font-black text-[#E67E22] block leading-none">
                        {pm.totalPoints}
                      </span>
                      <span className="text-[10px] font-bold text-[#8B4513] uppercase">pts</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Today's Kitchen Production Summary */}
      <div className="bg-white p-6 rounded-3xl border border-[#F5E6D3] shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-extrabold text-base text-[#1A1A2E]">
              Today’s Kitchen Production Summary
            </h3>
            <p className="text-xs text-gray-500">
              {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
          </div>
          <Link
            href="/admin/meal-requests"
            className="text-xs font-bold text-[#E67E22] hover:underline"
          >
            Full list &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#FFF8F0] p-4 rounded-2xl border border-[#F5E6D3] text-center">
            <span className="text-[11px] font-bold text-[#8B4513] uppercase tracking-wider block">
              Breakfast
            </span>
            <span className="text-2xl font-black text-[#1A1A2E] mt-1 block">
              {stats.todayBreakfast}
            </span>
            <span className="text-[10px] text-gray-500 mt-1 block">
              Cutoff: {cutoffs?.breakfastCutoffTime || '07:00'}
            </span>
          </div>

          <div className="bg-[#FFF6ED] p-4 rounded-2xl border border-[#FFDAB9] text-center">
            <span className="text-[11px] font-bold text-[#E67E22] uppercase tracking-wider block">
              Lunch
            </span>
            <span className="text-2xl font-black text-[#1A1A2E] mt-1 block">
              {stats.todayLunch}
            </span>
            <span className="text-[10px] text-gray-500 mt-1 block">
              Cutoff: {cutoffs?.lunchCutoffTime || '10:00'}
            </span>
          </div>

          <div className="bg-[#FAF5F0] p-4 rounded-2xl border border-[#EFE2D3] text-center">
            <span className="text-[11px] font-bold text-[#1A1A2E] uppercase tracking-wider block">
              Dinner
            </span>
            <span className="text-2xl font-black text-[#1A1A2E] mt-1 block">
              {stats.todayDinner}
            </span>
            <span className="text-[10px] text-gray-500 mt-1 block">
              Cutoff: {cutoffs?.dinnerCutoffTime || '15:00'}
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#F5E6D3]/60 flex items-center justify-between flex-wrap gap-2 text-xs">
          <span className="text-gray-500 font-medium flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#E67E22]" />
            {format(new Date(), 'MMMM yyyy')} Staff Points Consumed (This Month):
          </span>
          <span className="font-extrabold text-[#1A1A2E] bg-[#FFF8F0] px-3 py-1 rounded-xl border border-[#F5E6D3]">
            <span className="text-[#E67E22] font-black">{stats.monthlyPointsUsed}</span> Points ({format(new Date(), 'MMM yyyy')})
          </span>
        </div>
      </div>

      {/* Navigation Quick Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          href="/admin/treasury"
          className="bg-white p-4 rounded-2xl border border-[#F5E6D3] hover:border-[#E67E22] shadow-sm transition flex flex-col items-center text-center group"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A1A2E] to-[#2C2C4E] text-white group-hover:scale-110 flex items-center justify-center mb-2 transition">
            <WalletCards size={20} className="text-[#FFDAB9]" />
          </div>
          <span className="text-xs font-bold text-[#1A1A2E]">Money Summary</span>
          <span className="text-[10px] text-gray-500 mt-0.5">Treasury & Balances</span>
        </Link>

        <Link
          href="/admin/allocation"
          className="bg-white p-4 rounded-2xl border border-[#F5E6D3] hover:border-[#E67E22] shadow-sm transition flex flex-col items-center text-center group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#8B4513]/10 text-[#8B4513] group-hover:scale-110 flex items-center justify-center mb-2 transition">
            <TrendingUp size={20} />
          </div>
          <span className="text-xs font-bold text-[#1A1A2E]">Point Pricing</span>
          <span className="text-[10px] text-gray-500 mt-0.5">Budget & Cost</span>
        </Link>

        <Link
          href="/admin/topup"
          className="bg-white p-4 rounded-2xl border border-[#F5E6D3] hover:border-[#E67E22] shadow-sm transition flex flex-col items-center text-center group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#E67E22]/10 text-[#E67E22] group-hover:scale-110 flex items-center justify-center mb-2 transition">
            <DollarSign size={20} />
          </div>
          <span className="text-xs font-bold text-[#1A1A2E]">Topup Points</span>
          <span className="text-[10px] text-gray-500 mt-0.5">Bulk or single</span>
        </Link>

        <Link
          href="/admin/reports"
          className="bg-white p-4 rounded-2xl border border-[#F5E6D3] hover:border-[#E67E22] shadow-sm transition flex flex-col items-center text-center group"
        >
          <div className="w-10 h-10 rounded-xl bg-[#27AE60]/10 text-[#27AE60] group-hover:scale-110 flex items-center justify-center mb-2 transition">
            <BarChart3 size={20} />
          </div>
          <span className="text-xs font-bold text-[#1A1A2E]">PDF Reports</span>
          <span className="text-[10px] text-gray-500 mt-0.5">Download & Export</span>
        </Link>
      </div>
    </div>
  );
}
