"use client";

import React, { useState } from "react";
import { PieChart, BarChart, AreaChart } from "./Charts";

interface CollapsibleAnalyticsProps {
  userRole: string;
  stats: any[];
}

export default function CollapsibleAnalytics({
  userRole,
  stats,
}: CollapsibleAnalyticsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDormIndex, setSelectedDormIndex] = useState(0);

  const hasStats = Array.isArray(stats) && stats.length > 0;
  const currentStats = hasStats ? stats[selectedDormIndex] : null;

  // Format charts data dynamically
  const roomChartData = currentStats?.rooms?.counts
    ? [
        { label: "Вільні місця", value: currentStats.rooms.vacantBeds || 0, color: "#10b981" },
        { label: "Зайняті місця", value: currentStats.rooms.occupiedBeds || 0, color: "#8b5cf6" },
        { label: "В ремонті", value: currentStats.rooms.counts.MAINTENANCE * 2 || 0, color: "#f43f5e" },
      ]
    : [];

  const maintenanceCatData = currentStats?.maintenance?.categoryCounts
    ? [
        { label: "Електрика", value: currentStats.maintenance.categoryCounts.ELECTRICAL || 0 },
        { label: "Сантехніка", value: currentStats.maintenance.categoryCounts.PLUMBING || 0 },
        { label: "Меблі", value: currentStats.maintenance.categoryCounts.FURNITURE || 0 },
        { label: "Опалення", value: currentStats.maintenance.categoryCounts.HEATING || 0 },
        { label: "Інше", value: currentStats.maintenance.categoryCounts.OTHER || 0 },
      ]
    : [];

  const paymentStatusData = currentStats?.statusStats
    ? [
        { label: "Сплачені", value: currentStats.statusStats.PAID?.count || 0 },
        { label: "Очікують", value: currentStats.statusStats.PENDING?.count || 0 },
        { label: "Борги", value: currentStats.statusStats.OVERDUE?.count || 0 },
      ]
    : [];

  const paymentTrendData = currentStats?.monthlyTrends || [];

  const masterStatusData = currentStats?.statusCounts
    ? [
        { label: "Відкриті", value: currentStats.statusCounts.OPEN || 0 },
        { label: "В роботі", value: currentStats.statusCounts.IN_PROGRESS || 0 },
        { label: "Вирішені", value: currentStats.statusCounts.RESOLVED || 0 },
        { label: "Закриті", value: currentStats.statusCounts.CLOSED || 0 },
      ]
    : [];

  const categoryCounts = currentStats?.categoryCounts || currentStats?.maintenance?.categoryCounts;

  return (
    <div className="mt-12 text-left border-t border-gray-800 pt-8 animate-fade-in">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 bg-gray-900/40 hover:bg-gray-900/80 rounded-xl border border-gray-800 transition-all duration-300 group cursor-pointer"
        aria-expanded={isOpen}
      >
        <span className="text-lg font-bold text-gray-100 flex items-center gap-2">
          📊 Аналітика та статистика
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
          {!hasStats ? (
            <div className="p-6 text-center text-gray-400 bg-gray-900/20 rounded-xl border border-gray-800/50">
              📭 Немає доступної статистики або ви не закріплені за жодним гуртожитком.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Dormitory Selector for Admin or Multi-assigned Staff */}
              {stats.length > 1 && (
                <div className="flex flex-wrap gap-2 pb-4 border-b border-gray-800/40">
                  {stats.map((dorm, index) => (
                    <button
                      key={dorm.dormitoryId}
                      onClick={() => setSelectedDormIndex(index)}
                      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
                        selectedDormIndex === index
                          ? "bg-purple-600 text-white shadow-lg shadow-purple-500/20 border border-purple-500"
                          : "bg-gray-900/60 text-gray-400 hover:text-gray-200 border border-gray-800"
                      }`}
                    >
                      🏢 {dorm.dormitoryName}
                    </button>
                  ))}
                </div>
              )}

              {stats.length === 1 && (
                <div className="text-xs font-semibold text-gray-400 bg-gray-900/30 px-3 py-1.5 rounded-lg border border-gray-800/40 inline-flex items-center gap-1.5">
                  <span>Статистика для:</span>
                  <span className="text-purple-400">🏢 {currentStats?.dormitoryName}</span>
                </div>
              )}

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

                {(userRole === "ADMIN" || userRole === "ACCOUNTANT") && (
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
          )}
        </div>
      </div>
    </div>
  );
}
