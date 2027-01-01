// The teacher's week as a phone-calendar file (.ics), so the phone itself rings, with or without internet.
// Iraq keeps UTC+3 all year, so the times are written in UTC and need no time-zone table.
const pad=n=>String(n).padStart(2,'0');
const minutes=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):null;};

// The same rule as the school day screen: start, duration, breaks and per-lesson overrides.
export function lessonTimes(bell,count){
  let t=minutes(bell?.start);if(t==null)return [];
  const duration=Math.max(10,Math.min(120,Number(bell.duration)||40)),out=[];
  for(let p=1;p<=count;p++){
    const own=bell.custom?.[p],from=minutes(own?.start),to=minutes(own?.end);
    const [start,end]=from!=null&&to!=null&&to>from?[from,to]:[t,t+duration];
    out.push({period:p,start,end});t=end+(Number(bell.breaks?.[p])||0);
  }
  return out;
}

const dayMs=86400000,parse=d=>Date.parse(d+'T00:00:00Z');
const stamp=ms=>{const d=new Date(ms);return d.getUTCFullYear()+pad(d.getUTCMonth()+1)+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+pad(d.getUTCMinutes())+'00Z';};
const utc=(dayStart,mins)=>stamp(dayStart+(mins-180)*60000);
const text=v=>String(v).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
// Lines of a calendar file are at most 75 bytes; Arabic letters take two, so fold by bytes.
export function fold(line){
  const size=c=>new TextEncoder().encode(c).length,out=[''];let used=0;
  for(const c of line){const n=size(c);if(used+n>74){out.push(' ');used=1;}out[out.length-1]+=c;used+=n;}
  return out.join('\r\n');
}

// slots: {"day-period":[{subject,section,id}]}, day 1 = Sunday. from/until/holidays are YYYY-MM-DD.
export function buildCalendar({slots,bell,from,until,holidays=[],before=5,atEnd=false,now=Date.now()}){
  const periods=Math.max(0,...Object.keys(slots).map(k=>Number(k.split('-')[1])));
  const times=lessonTimes(bell,periods),first=parse(from),last=parse(until);
  if(!times.length||!Number.isFinite(first)||!Number.isFinite(last))throw Error('أوقات الحصص أو تاريخ العام غير محددة');
  const off=new Set(holidays),lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NIPPUR//Teacher timetable//AR','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:حصصي'];
  let events=0;
  for(const [key,lessons] of Object.entries(slots).sort()){
    const [day,period]=key.split('-').map(Number),time=times[period-1];
    let start=first;while(new Date(start).getUTCDay()!==day-1)start+=dayMs;
    const dates=[];for(let d=start;d<=last;d+=7*dayMs)dates.push(d);
    const open=dates.filter(d=>!off.has(new Date(d).toISOString().slice(0,10)));
    if(!open.length)continue;
    const skipped=dates.filter(d=>d>open[0]&&!open.includes(d));
    for(const [index,lesson] of lessons.entries()){
      const title='الحصة '+period+' — '+lesson.subject+' — '+lesson.section;
      lines.push('BEGIN:VEVENT','UID:nippur-'+(lesson.id||'x')+'-'+key+'-'+index+'@nippur','DTSTAMP:'+stamp(now),
        'DTSTART:'+utc(open[0],time.start),'DTEND:'+utc(open[0],time.end),
        'RRULE:FREQ=WEEKLY;UNTIL='+utc(last,time.start));
      if(skipped.length)lines.push('EXDATE:'+skipped.map(d=>utc(d,time.start)).join(','));
      lines.push('SUMMARY:'+text(title),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+text('تبدأ: '+title),'TRIGGER:-PT'+Math.max(0,Number(before)||0)+'M','END:VALARM');
      if(atEnd)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+text('انتهت: '+title),'TRIGGER;RELATED=END:PT0M','END:VALARM');
      lines.push('END:VEVENT');events++;
    }
  }
  if(!events)throw Error('لا توجد حصص قادمة ضمن العام الدراسي');
  lines.push('END:VCALENDAR');
  return {text:lines.map(fold).join('\r\n')+'\r\n',events};
}
