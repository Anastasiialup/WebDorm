"use client";

import React, { useState } from "react";
import { PieChart, BarChart, AreaChart } from "./Charts";

interface CollapsibleAnalyticsProps {
  userRole: string;
  roomChartData: any[];
  maintenanceCatData: any[];
  paymentStatusData: any[];
  paymentTrendData: any[];
  masterStatusData: any[];
  categoryCounts: any;
}

export default function CollapsibleAnalytics({
  userRole,
  roomChartData,
  maintenanceCatData,
  paymentStatusData,
  paymentTrendData,
  masterStatusData,
  categoryCounts,
}: CollapsibleAnalyticsProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-12 text-left border-t border-gray-800 pt-8 animate-fade-in">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 bg-gray-900/40 hover:bg-gray-900/80 rounded-xl border border-gray-800 transition-all duration-300 group cursor-pointer"
        aria-expanded={isOpen}
      >
        <span className="text-lg font-bold text-gray-100 flex items-center gap-2">
          📊 Аналітика та статистика
          <span className="text-[10px] text-gray-500 font-normal uppercase tracking-wider bg-gray-950 px-2 py-0.5 rounded border border-gray-800/50">
            {isOpen ? "клацніть, щоб згорнути" : "клацніть, щоб розгорнути"}
          </span>
        </span>
        <svg
          className={`w-5 h-5 text-gray-400 group-hover:text-purple-400 transition-transform duration-300 ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Smooth collapsing content */}
      <div
        className={`grid transition-all duration-300 ease-in-out ${
          isOpen
            ? "grid-rows-[1fr] opacity-100 mt-6"
            : "grid-rows-[0fr] opacity-0 overflow-hidden pointer-events-none"
        }`}
      >
        <div className="overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-1">
            {(userRole === "ADMIN" || userRole === "WATCHMAN") && (
              <>
                <PieChart
                  title="Завантаженість кімнат (ліжко-місця)"
                  data={roomChartData}
                />
                <BarChart
                  title="Заявки на ремонт за категоріями"
                  data={maintenanceCatData}
                  color="#3b82f6"
                />
              </>
            )}

            {userRole === "ACCOUNTANT" && (
              <>
                <BarChart
                  title="Кількість платежів за статусами"
                  data={paymentStatusData}
                  color="#a855f7"
                />
                <AreaChart
                  title="Динаміка збору платежів (грн за останні 6 місяців)"
                  data={paymentTrendData}
                  color="#10b981"
                />
              </>
            )}

            {userRole === "MASTER" && (
              <>
                <BarChart
                  title="Статуси моїх призначених ремонтів"
                  data={masterStatusData}
                  color="#f43f5e"
                />
                <PieChart
                  title="Категорії призначених ремонтів"
                  data={[
                    { label: "Електрика", value: categoryCounts?.ELECTRICAL || 0, color: "#f59e0b" },
                    { label: "Сантехніка", value: categoryCounts?.PLUMBING || 0, color: "#06b6d4" },
                    { label: "Меблі", value: categoryCounts?.FURNITURE || 0, color: "#8b5cf6" },
                    { label: "Опалення", value: categoryCounts?.HEATING || 0, color: "#ef4444" },
                    { label: "Інше", value: categoryCounts?.OTHER || 0, color: "#6b7280" },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
