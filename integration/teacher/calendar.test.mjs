import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonTimes,buildCalendar,fold} from './calendar.mjs';

const bell={start:'08:00',duration:40,breaks:{1:5},custom:{3:{start:'09:40',end:'10:20'}}};
test('lesson times follow start, breaks and overrides',()=>{
  assert.deepEqual(lessonTimes(bell,3).map(x=>[x.start,x.end]),[[480,520],[525,565],[580,620]]);
  assert.deepEqual(lessonTimes(null,3),[]);
});
test('weekly events in Baghdad time, without holidays, with alarms',()=>{
  const slots={'1-1':[{id:'a',subject:'الرياضيات',section:'الخامس العلمي — ب'}]};
  const {text,events}=buildCalendar({slots,bell,from:'2027-01-01',until:'2027-01-31',holidays:['2027-01-10'],before:10,atEnd:true,now:0});
  const flat=text.replace(/\r\n /g,'');
  assert.equal(events,1);
  assert.match(flat,/DTSTART:20270103T050000Z\r\nDTEND:20270103T054000Z/); // first Sunday, 08:00 Baghdad
  assert.match(flat,/RRULE:FREQ=WEEKLY;UNTIL=20270131T050000Z/);
  assert.match(flat,/EXDATE:20270110T050000Z\r\n/);
  assert.match(flat,/TRIGGER:-PT10M/);assert.match(flat,/TRIGGER;RELATED=END:PT0M/);
  for(const line of text.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75,line);
});
test('a holiday on the first date moves the start, and no lessons is an error',()=>{
  const slots={'1-1':[{subject:'م',section:'ش'}]};
  const {text}=buildCalendar({slots,bell,from:'2027-01-03',until:'2027-01-20',holidays:['2027-01-03']});
  assert.match(text,/DTSTART:20270110T050000Z/);assert.ok(!text.includes('EXDATE'));
  assert.throws(()=>buildCalendar({slots:{},bell,from:'2027-01-03',until:'2027-01-20'}));
  assert.equal(fold('a'.repeat(80)).split('\r\n').length,2);
});
