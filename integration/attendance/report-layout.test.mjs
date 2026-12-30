import test from 'node:test';import assert from 'node:assert/strict';
import {readStored,toOptions} from './report-layout.mjs';
test('an empty date means today and a cleared role hides its signature',()=>{const o=toOptions({issued:'',role1:'معاون المدير',name1:'',role2:'',name2:'اسم',role3:'مدير المدرسة',name3:'اسم تجريبي'},'30/12/2026');assert.equal(o.printed,'تاريخ الإصدار: 30/12/2026');assert.deepEqual(o.signatureProvider(),['معاون المدير','اسم تجريبي\nمدير المدرسة']);});
test('broken saved settings are ignored',()=>{assert.deepEqual(readStored({getItem:()=>'{'}),{});assert.deepEqual(readStored({getItem:()=>'{"title":"عنوان","year":5}'}),{title:'عنوان'});});
