(function(root){"use strict";
function candidates({teachers,timetable,dayId,period,absences,rules,substitutions}){
 if(!dayId||!Number.isInteger(period)||period<1||period>12)throw Error("Invalid slot");
 const busy=new Set(timetable.filter(x=>x.dayId===dayId&&Number(x.period)===period).map(x=>x.teacherId));
 for(const x of substitutions.filter(x=>x.dayId===dayId&&Number(x.period)===period))busy.add(x.substituteId);
 return teachers.filter(t=>!busy.has(t.id)&&!["absent","leave"].includes(absences[t.id])&&!(rules[t.id]?.unavailable?.[dayId]||[]).map(Number).includes(period));
}
function assign(context,lesson,substituteId){
 if(!context.timetable.some(x=>x.dayId===lesson.dayId&&Number(x.period)===Number(lesson.period)&&x.sectionId===lesson.sectionId&&x.teacherId===lesson.teacherId&&x.subjectId===lesson.subjectId))throw Error("Unknown lesson");
 if(!["absent","leave"].includes(context.absences[lesson.teacherId]))throw Error("Teacher not absent");
 if(context.substitutions.some(x=>x.dayId===lesson.dayId&&Number(x.period)===Number(lesson.period)&&x.sectionId===lesson.sectionId))throw Error("Section already covered");
 if(!candidates({...context,dayId:lesson.dayId,period:Number(lesson.period)}).some(t=>t.id===substituteId))throw Error("Substitute unavailable");
 return {...lesson,substituteId};
}
const api={candidates,assign};if(typeof module!=="undefined")module.exports=api;else root.NippurDutyCore=api;
})(globalThis);
