import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExhibit} from '../public/exhibit-import.js';
test('spreadsheet paste handles CRLF, negative movements and blank symbols',()=>{
 assert.deepEqual(parseExhibit('Dune Transit\t\t25\t-1.5%\r\n','market'),[{company:'Dune Transit',symbol:'',price:'25',changePercent:'-1.5'}]);
 assert.deepEqual(parseExhibit('"Revenue, Q1",+.25\n"Q2 ""actual""",-2','chart'),[{label:'Revenue, Q1',value:'0.25'},{label:'Q2 "actual"',value:'-2'}]);
});
test('invalid and partial data cannot replace editable rows',()=>{
 for(const value of ['a,0\nb,','a,1\n"b,3','a,2\na,2,1','a,1\nb,Infinity','a,1\n'.repeat(13)])assert.throws(()=>parseExhibit(value,'table'));
 assert.throws(()=>parseExhibit('Test,T,-2,4','market'));
});
