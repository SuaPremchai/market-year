/* Adapted from shadcn/ui Calendar (MIT), Radix registry.
   Upstream: https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/radix/ui/calendar.tsx
   Uses native buttons and project CSS tokens rather than Tailwind. */
import React, {useEffect,useRef} from "react";
import {createRoot} from "react-dom/client";
import {DayPicker,getDefaultClassNames} from "react-day-picker";
import {th} from "react-day-picker/locale";
import {ChevronLeft,ChevronRight} from "lucide-react";
const localDate=(key)=>{const [y,m,d]=key.split("-").map(Number);return new Date(y,m-1,d,12);};
const keyOf=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const thaiDate=new Intl.DateTimeFormat("th-TH",{dateStyle:"long"});
function CalendarDayButton({className,day,modifiers,...props}){
 const ref=useRef(null);
 useEffect(()=>{if(modifiers.focused)ref.current?.focus();},[modifiers.focused]);
 return <button {...props} ref={ref} className={className} type="button"
     data-date={keyOf(day.date)} data-selected-single={!!modifiers.selected}/>;
}
function Calendar({year,month,active,keys,onChange,onMonthChange}){
 const has=new Set(keys), defaults=getDefaultClassNames();
 return <DayPicker mode="single" required fixedWeeks showOutsideDays={false}
   locale={th} month={new Date(year,month,1,12)} today={new Date(1900,0,1,12)}
   startMonth={new Date(year,0,1,12)} endMonth={new Date(year,11,1,12)}
   selected={active?localDate(active):undefined}
   onMonthChange={d=>onMonthChange(d.getMonth())}
   onSelect={d=>{if(d&&has.has(keyOf(d)))onChange(keyOf(d));}}
   disabled={d=>!has.has(keyOf(d))}
   labels={{labelDayButton:d=>thaiDate.format(d)+(has.has(keyOf(d))?" · มีข้อมูล":" · ไม่มีข้อมูล"),labelPrevious:()=> "เดือนก่อนหน้า",labelNext:()=> "เดือนถัดไป"}}
   formatters={{formatCaption:d=>d.toLocaleDateString("th-TH",{month:"long",year:"numeric"})}}
   classNames={{...defaults,root:defaults.root+" market-shadcn"}}
   components={{
     Root:({rootRef,...props})=><div {...props} ref={rootRef} data-slot="calendar"/>,
     Chevron:({orientation,className})=>orientation==="left"?<ChevronLeft aria-hidden="true" className={className} size={18}/>:<ChevronRight aria-hidden="true" className={className} size={18}/>,
     DayButton:CalendarDayButton
   }}/>;
}
const roots=new WeakMap();
window.marketCalendar=(host,props)=>{
 let root=roots.get(host);
 if(!root){root=createRoot(host);roots.set(host,root);}
 root.render(<Calendar {...props}/>);
};
