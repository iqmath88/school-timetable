// How a student studies. A regular one attends and has daily activity. An external one (انتساب) comes only to sit
// the exams: no attendance, no daily mark, the paper is the month. A dropped one (منقطع) never came: nothing is recorded.
export const STUDY={regular:'منتظم',external:'انتساب',dropped:'منقطع'};
export const studyTag=s=>s?.study_type&&s.study_type!=='regular'?STUDY[s.study_type]||'':'';
export const attends=s=>!studyTag(s);
export const named=(name,s)=>studyTag(s)?name+' ('+studyTag(s)+')':name;
