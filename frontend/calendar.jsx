/* Adapted from shadcn/ui Calendar (MIT), Radix registry.
   Upstream: https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/radix/ui/calendar.tsx
   Uses native buttons and project CSS tokens rather than Tailwind. */
import React, {useEffect, useRef} from "react";
import {createRoot} from "react-dom/client";
import {DayPicker, getDefaultClassNames} from "react-day-picker";
import {th, enUS} from "react-day-picker/locale";
import {ChevronLeft, ChevronRight} from "lucide-react";

const localDate = key => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
const keyOf = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");

// Keep component identities stable so selection and month changes preserve focus.
function CalendarRoot({rootRef, ...props}) {
  return <div {...props} ref={rootRef} data-slot="calendar"/>;
}
function Chevron({orientation, className}) {
  const Icon = orientation === "left" ? ChevronLeft : ChevronRight;
  return <Icon aria-hidden="true" className={className} size={19}/>;
}
function CalendarDayButton({className, day, modifiers, ...props}) {
  const ref = useRef(null);
  useEffect(() => { if (modifiers.focused) ref.current?.focus(); }, [modifiers.focused]);
  return <button {...props} ref={ref} className={className} type="button"
    data-date={keyOf(day.date)} data-selected-single={!!modifiers.selected}/>;
}
function Calendar({year, month, active, prices, lang, onChange, onMonthChange}) {
  const thai = lang === "th";
  const locale = thai ? "th-TH" : "en-GB";
  const dates = new Intl.DateTimeFormat(locale, {dateStyle:"long"});
  const caption = new Intl.DateTimeFormat(locale, {month:"long", year:"numeric"});
  const defaults = getDefaultClassNames();
  return <DayPicker mode="single" required showOutsideDays={false}
    locale={thai ? th : enUS} month={new Date(year,month,1,12)} today={new Date(1900,0,1,12)}
    startMonth={new Date(year,0,1,12)} endMonth={new Date(year,11,1,12)}
    selected={active ? localDate(active) : undefined}
    onMonthChange={d => onMonthChange(d.getMonth())}
    onSelect={d => { if (d && prices.has(keyOf(d))) onChange(keyOf(d)); }}
    disabled={d => !prices.has(keyOf(d))}
    labels={{
      labelGrid: d => caption.format(d),
      labelDayButton: d => dates.format(d) + " · " + (prices.get(keyOf(d)) ?? (thai ? "ไม่มีข้อมูล" : "No data")),
      labelPrevious: () => thai ? "เดือนก่อนหน้า" : "Previous month",
      labelNext: () => thai ? "เดือนถัดไป" : "Next month"
    }}
    formatters={{formatCaption: d => caption.format(d)}}
    classNames={{...defaults, root:defaults.root+" market-shadcn"}}
    components={{Root:CalendarRoot, Chevron, DayButton:CalendarDayButton}}
  />;
}
const roots = new WeakMap();
window.marketCalendar = (host, props) => {
  if (!roots.has(host)) roots.set(host, createRoot(host));
  roots.get(host).render(<Calendar {...props}/>);
};
