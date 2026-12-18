(function(root){"use strict";
function create(client,schoolId){
 if(!client||typeof client.from!=="function"||typeof schoolId!=="string"||!schoolId.trim())throw Error("Missing school context");
 async function checked(query){const {data,error}=await query;if(error)throw Error(error.message);return data;}
 async function authorize(){const {data,error}=await client.auth.getUser();if(error||!data?.user)throw Error("Authentication required");const m=await checked(client.from("school_members").select("role").eq("school_id",schoolId).eq("user_id",data.user.id).maybeSingle());if(!m||!["owner","admin"].includes(m.role))throw Error("Not authorized");}
 return Object.freeze({
 async listStudents(){await authorize();return checked(client.from("nippur_students").select("id,name,section_id").eq("school_id",schoolId).order("name").limit(1000));},
 async addStudents(rows){await authorize();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("Invalid roster");const payload=rows.map(s=>({school_id:schoolId,name:s.name,section_id:s.sectionId}));return checked(client.from("nippur_students").insert(payload).select("id,name,section_id"));},
 async saveAttendance(rows){await authorize();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("Invalid attendance batch");const payload=rows.map(r=>{const a=root.NippurStudentAffairs.attendance(r);return {school_id:schoolId,student_id:a.studentId,attendance_date:a.date,period:a.period??0,status:a.status,updated_at:new Date().toISOString()};});return checked(client.from("nippur_attendance").upsert(payload,{onConflict:"school_id,student_id,attendance_date,period"}));},
 async listAttendance(date){await authorize();return checked(client.from("nippur_attendance").select("student_id,attendance_date,period,status").eq("school_id",schoolId).eq("attendance_date",date).limit(1000));}
 });
}
root.NippurStudentCloud={create};
})(globalThis);