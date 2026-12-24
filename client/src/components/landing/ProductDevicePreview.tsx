import React from 'react';
import { motion } from 'framer-motion';

type ProductDevicePreviewProps = { compact?: boolean };

const BAR_HEIGHTS = [35, 55, 42, 76, 57, 92, 66, 82, 48, 70, 58, 88];

export const ProductDevicePreview: React.FC<ProductDevicePreviewProps> = ({ compact = false }) => (
  <motion.div
    initial={{ opacity: 0, y: 16, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.14 }}
    aria-label="Preview of the Edu Sync web dashboard and mobile student app"
    className={`relative mx-auto w-full ${compact ? 'max-w-[390px] py-2' : 'max-w-[590px] py-3'}`}
  >
    <div className={`relative ${compact ? 'mr-9' : 'mr-14'}`}>
      <div className="overflow-hidden rounded-t-xl border-[5px] border-slate-800 bg-white shadow-xl shadow-slate-900/20">
        <div className="flex h-5 items-center gap-1 border-b border-slate-200 bg-slate-100 px-2">
          <i className="h-1.5 w-1.5 rounded-full bg-rose-400" />
          <i className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <i className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <div className="ml-2 h-2 w-2/5 rounded-full bg-white" />
        </div>
        <div className={`flex bg-[#F7FAF8] ${compact ? 'h-[118px]' : 'h-[175px]'}`}>
          <div className="w-[23%] shrink-0 bg-[#123B31] p-2 text-white">
            <div className="mb-3 flex items-center gap-1">
              <span className="grid h-4 w-4 place-items-center rounded bg-emerald-400 text-[8px] font-black text-emerald-950">E</span>
              <span className="truncate text-[7px] font-extrabold">Edu Sync</span>
            </div>
            {['Overview', 'Academics', 'Attendance', 'People', 'Reports'].map((item, index) => (
              <div
                key={item}
                className={`mb-1 rounded px-1.5 py-1 text-[6px] ${
                  index === 0 ? 'bg-white/15 font-bold text-white' : 'text-emerald-100/75'
                }`}
              >
                {item}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 p-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[6px] font-semibold uppercase tracking-wide text-slate-400">Institution workspace</div>
                <div className="text-[9px] font-black text-slate-800">School overview</div>
              </div>
              <motion.div
                animate={{ scale: [1, 1.15, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="h-5 w-5 rounded-full bg-emerald-100 ring-2 ring-emerald-400/30"
              />
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {['Students', 'Attendance', 'Classes'].map((item, index) => (
                <motion.div
                  key={item}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + index * 0.08 }}
                  className="rounded-md border border-slate-100 bg-white p-1.5"
                >
                  <div className="mb-1 h-2 w-2 rounded-sm" style={{ backgroundColor: ['#078653', '#292D32', '#10B981'][index] }} />
                  <div className="text-[6px] font-bold text-slate-700">{item}</div>
                  <div className="mt-1 h-1 w-4/5 rounded bg-slate-100" />
                </motion.div>
              ))}
            </div>
            <div className="mt-2 rounded-md border border-slate-100 bg-white p-1.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[6px] font-bold text-slate-700">Campus activity</span>
                <span className="h-1 w-6 rounded bg-emerald-100" />
              </div>
              <div className="flex h-7 items-end gap-1">
                {BAR_HEIGHTS.map((height, index) => (
                  <motion.span
                    key={index}
                    initial={{ height: '12%' }}
                    animate={{ height: `${height}%` }}
                    transition={{ duration: 0.55, delay: 0.3 + index * 0.035, ease: 'easeOut' }}
                    className="flex-1 rounded-t-sm bg-emerald-400/80"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="-mx-2 h-2 rounded-b-lg bg-gradient-to-b from-slate-300 to-slate-500 shadow-md" />
      <div className="mx-auto h-1 w-1/4 rounded-b-md bg-slate-400/80" />
    </div>

    <motion.div
      initial={{ opacity: 0, x: 14, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={`absolute bottom-2 right-0 z-10 overflow-hidden rounded-[18px] border-[3px] border-slate-800 bg-white shadow-xl shadow-slate-900/30 ${
        compact ? 'h-[126px] w-[64px]' : 'h-[174px] w-[88px]'
      }`}
    >
      <div className="relative h-full bg-[#F7FAF8] px-1.5 pt-3">
        <div className="absolute left-1/2 top-1 h-1 w-5 -translate-x-1/2 rounded-full bg-slate-800" />
        <div className="text-[6px] font-extrabold text-slate-800">My day</div>
        <div className="mt-1 rounded-md bg-[#145A45] p-1.5 text-white">
          <div className="text-[5px] text-emerald-100">STUDENT PORTAL</div>
          <div className="mt-0.5 text-[7px] font-bold">Welcome back</div>
          <div className="mt-1 h-1 w-3/4 rounded bg-white/30" />
        </div>
        <div className="mt-1.5 rounded-md border border-slate-100 bg-white p-1.5">
          <div className="text-[5px] font-bold text-slate-700">Next on your timetable</div>
          <div className="mt-1 h-1 w-4/5 rounded bg-[#D1FAE5]" />
          <div className="mt-1 h-1 w-1/2 rounded bg-slate-100" />
        </div>
        <div className="mt-1 grid grid-cols-2 gap-1">
          <div className="h-7 rounded-md border border-slate-100 bg-white p-1">
            <div className="h-1 w-2/3 rounded bg-emerald-200" />
            <div className="mt-1 h-1 w-full rounded bg-slate-100" />
          </div>
          <div className="h-7 rounded-md border border-slate-100 bg-white p-1">
            <div className="h-1 w-2/3 rounded bg-amber-200" />
            <div className="mt-1 h-1 w-full rounded bg-slate-100" />
          </div>
        </div>
        <div className="absolute bottom-1 left-2 right-2 flex justify-around">
          <i className="h-1 w-2 rounded bg-emerald-500" />
          <i className="h-1 w-2 rounded bg-slate-300" />
          <i className="h-1 w-2 rounded bg-slate-300" />
        </div>
      </div>
    </motion.div>
  </motion.div>
);
